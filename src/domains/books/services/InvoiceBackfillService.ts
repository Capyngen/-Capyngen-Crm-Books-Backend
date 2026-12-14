import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import Invoice, { type IInvoice } from '../../billing/models/Invoice';
import Journal from '../models/Journal';
import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { LedgerService } from './ledgerService';
import { lockAccountingState } from './accountingState';

const issued: IInvoice['status'][] = ['Open', 'Sent', 'Viewed', 'Paid', 'PartiallyPaid', 'Overdue'];
type Mapping = { receivable: string; revenue: string; tax: string };
const backfillError = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
function version(invoice: Pick<IInvoice, 'invoiceDate' | 'customer' | 'subTotal' | 'discount' | 'taxTotal' | 'adjustment' | 'total' | 'status' | 'currency' | 'taxWithheldAmount'>) {
  return createHash('sha256').update(JSON.stringify([invoice.invoiceDate, String(invoice.customer), invoice.subTotal,
    invoice.discount, invoice.taxTotal, invoice.adjustment, invoice.total, invoice.status, invoice.currency, invoice.taxWithheldAmount])).digest('hex');
}

export async function previewInvoiceBackfill(orgId: string, cursor?: string) {
  if (cursor && !mongoose.isValidObjectId(cursor)) throw backfillError('Invalid invoice cursor');
  const invoices = await Invoice.find({ ...buildTenantFilter(orgId), status: { $in: issued }, invoiceType: { $nin: ['Proforma', 'Retainer'] },
    ...(cursor ? { _id: { $gt: new mongoose.Types.ObjectId(cursor) } } : {}) }).sort({ _id: 1 }).limit(51).lean();
  const page = invoices.slice(0, 50);
  const entries = await LedgerEntry.find({ orgId, transactionId: { $in: page.map(invoice => String(invoice._id)) } }).select('transactionId lines').lean();
  return { rows: page.map(invoice => {
    const matches = entries.filter(entry => entry.transactionId === String(invoice._id));
    return { id: String(invoice._id), number: invoice.invoiceNumber, date: invoice.invoiceDate, total: invoice.total,
      balanceDue: invoice.balanceDue, source: invoice.source, currency: invoice.currency || 'INR', version: version(invoice),
      state: !matches.length ? 'Missing posting' : matches.length > 1 ? 'Multiple postings require review' : 'Posting exists' };
  }), nextCursor: invoices.length > 50 ? String(page[page.length - 1]._id) : null };
}

export async function backfillInvoices(orgId: string, ids: string[], mapping: Mapping, versions: Record<string, string>) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 50 || new Set(ids).size !== ids.length || ids.some(id => !mongoose.isValidObjectId(id))) {
    throw backfillError('Select between 1 and 50 distinct invoices');
  }
  const selected = [mapping?.receivable, mapping?.revenue, mapping?.tax];
  if (new Set(selected).size !== 3 || selected.some(id => !mongoose.isValidObjectId(id))) throw backfillError('Select distinct receivable, revenue and tax accounts');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const accounts = await ChartOfAccount.find({ orgId, _id: { $in: selected }, status: 'Active',
      $or: [{ currency: 'INR' }, { currency: { $in: [null, ''] } }] }).session(session);
    if (accounts.length !== 3) throw backfillError('Choose active INR accounts in this workspace');
    if (accounts.find(account => String(account._id) === mapping.receivable)?.accountType !== 'Accounts Receivable') throw backfillError('Select an Accounts Receivable account');
    if (!['Income', 'Other Income'].includes(accounts.find(account => String(account._id) === mapping.revenue)?.accountType || '')) throw backfillError('Select an income account for invoice revenue');
    if (accounts.find(account => String(account._id) === mapping.tax)?.accountType !== 'Other Current Liability') throw backfillError('Select a liability account for output tax');
    const result = [];
    for (const id of [...ids].sort()) {
      const invoice = await Invoice.findOne(scopedIdFilter(id, orgId)).session(session);
      if (!invoice || !issued.includes(invoice.status) || ['Proforma', 'Retainer'].includes(invoice.invoiceType || '') ||
          ['Pending', 'Rejected'].includes(invoice.approvalStatus || '')) throw backfillError('An invoice is unavailable, awaiting approval or has changed status');
      const prior = await LedgerEntry.find({ orgId, transactionId: id }).session(session);
      if (prior.length) {
        if (prior.length !== 1) throw backfillError('Reconcile multiple existing postings before backfill');
        result.push({ id, state: 'Posting exists' });
        continue;
      }
      if (versions?.[id] !== version(invoice)) throw backfillError('The invoice changed. Refresh and review its backfill preview');
      if (await Journal.exists({ orgId, reconciliationKey: { $exists: true }, status: 'Published', date: { $gte: invoice.invoiceDate },
        'lineItems.account': { $in: selected } }).session(session)) {
        throw backfillError('An opening balance reconciliation may already cover this invoice. Reconcile its opening position before backfill');
      }
      if ((invoice.currency && invoice.currency !== 'INR') || (invoice.exchangeRate && invoice.exchangeRate !== 1) || invoice.taxWithheldAmount) {
        throw backfillError('Reconcile currency and withholding before backfilling this invoice');
      }
      const minor = (value: number) => Math.round(value * 100);
      const total = minor(invoice.total);
      const tax = minor(invoice.taxTotal || 0);
      const expected = minor(invoice.subTotal) - minor(invoice.discount || 0) + tax + minor(invoice.adjustment || 0);
      if (!Number.isSafeInteger(total) || total <= 0 || tax < 0 || total < tax || total !== expected) throw backfillError('Invoice totals require reconciliation before backfill');
      await LedgerService.postTransaction(orgId, id, 'Invoice', invoice.invoiceDate, [
        { accountId: mapping.receivable, debit: total / 100, contactId: String(invoice.customer) },
        { accountId: mapping.revenue, credit: (total - tax) / 100 },
        ...(tax ? [{ accountId: mapping.tax, credit: tax / 100 }] : [])
      ], { session });
      invoice.postingStatus = 'Posted';
      await invoice.save({ session });
      result.push({ id, state: 'Posted' });
    }
    return result;
  });
}
