import mongoose, { type ClientSession } from 'mongoose';
import Invoice from '../models/Invoice';
import CurrencyAdjustment from '../../books/models/CurrencyAdjustment';
import LedgerEntry from '../../books/models/LedgerEntry';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
export const baseMinor = (foreignMinor: number, rate: number) => {
  const value = Math.round(foreignMinor * rate);
  if (!Number.isSafeInteger(value) || value < 0) throw fail('The converted amount exceeds the supported accounting range');
  return value;
};

export type ReceiptAllocationSnapshot = {
  invoiceId: string; adjustmentId?: string; controlAccountId: string;
  carryingBase: number; bookingBase: number; currency: string;
};

export async function receiptAllocationSnapshot(orgId: string, customer: string, entries: [string, number][],
  currency: string, baseCurrency: string, date: Date, defaultReceivable: string, session: ClientSession) {
  const result: ReceiptAllocationSnapshot[] = [];
  const cutoff = new Date(date); cutoff.setUTCHours(23, 59, 59, 999);
  for (const [id, applied] of entries) {
    const invoice = await Invoice.findOne({ ...scopedIdFilter(id, orgId), customer }).session(session);
    if (!invoice || ['Draft', 'Pending Approval', 'Void'].includes(invoice.status) ||
      ['Draft', 'Pending', 'Rejected'].includes(invoice.approvalStatus || '') || invoice.invoiceType === 'Proforma') {
      throw fail('Choose an issued invoice for the same customer');
    }
    if ((invoice.currency || baseCurrency) !== currency) throw fail('Use a matching foreign-currency settlement flow for this invoice');
    if (invoice.invoiceDate && invoice.invoiceDate > cutoff) throw fail('The receipt date cannot precede the invoice date');
    const balance = Math.round(Number(invoice.balanceDue) * 100);
    if (!Number.isSafeInteger(balance) || applied > balance) throw fail('The payment allocation does not reconcile to the invoice balance');
    const original = await LedgerEntry.find({ orgId, transactionId: id, transactionType: 'Invoice', status: 'Posted' }).session(session);
    if (currency === baseCurrency) {
      if (Number(invoice.exchangeRate || 1) !== 1) throw fail('Reconcile the base-currency invoice booking rate');
      let controlAccountId = defaultReceivable;
      if (original.length) {
        if (original.length !== 1 || original[0].currency !== baseCurrency) throw fail('Reconcile the original invoice base-currency ledger before settlement');
        const control = original[0].lines.filter(line => String(line.contactId) === customer && Math.round(line.debit * 100) === Math.round(invoice.total * 100) && !line.credit);
        if (control.length !== 1 || !await ChartOfAccount.exists({ _id: control[0].accountId, orgId, status: 'Active', accountType: 'Accounts Receivable' }).session(session)) throw fail('Reconcile the original invoice receivable account before settlement');
        controlAccountId = String(control[0].accountId);
      }
      result.push({ invoiceId: id, controlAccountId, carryingBase: applied, bookingBase: applied, currency });
      continue;
    }
    const bookingRate = Number(invoice.exchangeRate);
    if (!Number.isFinite(bookingRate) || bookingRate <= 0) throw fail('Record the original invoice exchange rate before settlement');
    const adjustment = await CurrencyAdjustment.findOne({ orgId, status: { $ne: 'Reversed' }, 'details.transactionId': id })
      .sort({ adjustmentDate: -1, _id: -1 }).session(session);
    if (adjustment && new Date(adjustment.adjustmentDate) > cutoff) throw fail('The receipt date precedes the latest currency adjustment');
    if (adjustment && !await LedgerEntry.exists({ orgId, transactionId: String(adjustment._id), transactionType: 'CurrencyAdjustment', status: 'Posted' }).session(session)) {
      throw fail('Reconcile the currency adjustment ledger before settlement');
    }

    const total = baseMinor(Math.round(invoice.total * 100), bookingRate);
    if (original.length !== 1 || original[0].currency !== baseCurrency) throw fail('Reconcile the original invoice base-currency ledger before settlement');
    const controls = original[0].lines.filter(line => String(line.contactId) === customer && Math.round(line.debit * 100) === total && !line.credit);
    if (controls.length !== 1 || !mongoose.isValidObjectId(controls[0].accountId) ||
      !await ChartOfAccount.exists({ _id: controls[0].accountId, orgId, status: 'Active', accountType: 'Accounts Receivable' }).session(session)) {
      throw fail('Reconcile the original invoice receivable account before settlement');
    }
    const carryingRate = adjustment ? Number(adjustment.newExchangeRate) : bookingRate;
    result.push({ invoiceId: id, currency, adjustmentId: adjustment ? String(adjustment._id) : undefined,
      controlAccountId: String(controls[0].accountId),
      carryingBase: baseMinor(balance, carryingRate) - baseMinor(balance - applied, carryingRate),
      bookingBase: baseMinor(balance, bookingRate) - baseMinor(balance - applied, bookingRate) });
  }
  return result;
}

export async function verifyReceiptValuations(orgId: string, snapshots: ReceiptAllocationSnapshot[], session: ClientSession) {
  for (const source of snapshots) {
    const current = await CurrencyAdjustment.findOne({ orgId, status: { $ne: 'Reversed' }, 'details.transactionId': source.invoiceId })
      .sort({ adjustmentDate: -1, _id: -1 }).session(session);
    if (String(current?._id || '') !== (source.adjustmentId || '')) throw fail('Reverse later currency adjustments before reversing this receipt');
  }
}
