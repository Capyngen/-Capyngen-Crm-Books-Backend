import { settleNativeBankLines } from '../../books/services/BankNativeSettlement';
import { BankStatementLine } from '../../books/models/BankStatementLine';
import { basePortion, creditBaseMinor, creditFxLine, billCurrentRate } from '../../books/services/VendorCreditCurrency';
import { createHash } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';
import CreditNote from '../models/CreditNote';
import Invoice from '../models/Invoice';
import LedgerEntry from '../../books/models/LedgerEntry';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import { LedgerService } from '../../books/services/ledgerService';
import { CurrencyService } from '../../books/services/currencyService';
import { lockAccountingState } from '../../books/services/accountingState';
import { validateTransactionLock } from '../../books/services/transactionLockService';
import { scopedIdFilter, buildTenantFilter } from '../../../core/utils/tenantFilter';
import { getDepositAccount } from './ManualCustomerReceiptService';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
const cents = (value: unknown) => {
  const amount = Number(value), result = Math.round(amount * 100);
  if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(result) || Math.abs(amount * 100 - result) > 1e-6) throw fail('Enter a valid non-negative credit amount');
  return result;
};

export function customerCreditAvailable(credit: any) {
  return cents(credit.total) - (credit.appliedToInvoices || []).reduce((sum: number, row: any) => sum + cents(row.amountApplied), 0)
    - (credit.refunds || []).filter((row: any) => !row.reversedAt).reduce((sum: number, row: any) => sum + cents(row.amount), 0);
}

async function source(orgId: string, id: string, session: ClientSession) {
  if (!mongoose.isValidObjectId(id)) throw fail('Credit note not found');
  const credit = await CreditNote.findOne(scopedIdFilter(id, orgId)).session(session);
  if (!credit || !['Open', 'Closed'].includes(credit.status) || credit.approvalStatus !== 'Approved') throw fail('Select an approved posted credit note in this workspace');
  const base = await CurrencyService.getBaseCurrency(orgId);
  if (credit.currency !== base && (!Number.isFinite(credit.exchangeRate) || credit.exchangeRate! <= 0 || !Number.isFinite(credit.baseTotal))) throw fail('Reconcile the original credit booking-rate snapshot');
  const originals = await LedgerEntry.find({ orgId, transactionId: id, transactionType: 'CreditNote', status: 'Posted' }).session(session);
  if (originals.length !== 1 || originals[0].currency !== base ||
    originals[0].lines.reduce((sum, line) => sum + cents(line.debit), 0) !== cents(credit.baseTotal ?? credit.total) ||
    originals[0].lines.reduce((sum, line) => sum + cents(line.credit), 0) !== cents(credit.baseTotal ?? credit.total)) throw fail('Reconcile the original credit-note ledger before settlement');
  const controls = originals[0].lines.filter(line => String(line.contactId) === String(credit.customer) && cents(line.credit) === cents(credit.baseTotal ?? credit.total) && !line.debit);
  if (controls.length !== 1 || !mongoose.isValidObjectId(controls[0].accountId) ||
    !await ChartOfAccount.exists({ _id: controls[0].accountId, orgId, status: 'Active', accountType: 'Accounts Receivable' }).session(session)) throw fail('Reconcile the credit receivable account');
  if (customerCreditAvailable(credit) < 0) throw fail('Reconcile the credit allocations and refunds');
  return { credit, original: originals[0], receivable: String(controls[0].accountId), base };
}

async function changeInvoice(orgId: string, credit: any, invoiceId: string, amount: number, undo: boolean, session: ClientSession, base: string) {
  const invoice = await Invoice.findOne({ ...scopedIdFilter(invoiceId, orgId), customer: credit.customer }).session(session);
  if (!invoice || ['Draft', 'Pending Approval', 'Void'].includes(invoice.status) ||
    ['Draft', 'Pending', 'Rejected'].includes(invoice.approvalStatus || '') || invoice.invoiceType === 'Proforma' ||
    (invoice.currency || base) !== (credit.currency || base)) throw fail('Select an issued invoice for this customer in the credit currency');
  const next = cents(invoice.balanceDue) + (undo ? amount : -amount);
  if (next < 0 || next > cents(invoice.total)) throw fail('Credit allocation exceeds the outstanding invoice balance');
  const date = new Date(), originalBalance = cents(invoice.balanceDue);
  if (new Date(invoice.invoiceDate).toISOString().slice(0, 10) > date.toISOString().slice(0, 10)) throw fail('Credit settlement cannot precede the invoice');
  const posting = await LedgerEntry.findOne({ orgId, transactionId: String(invoice._id), transactionType: 'Invoice', status: 'Posted' }).session(session);
  const control = posting?.lines.filter(line => String(line.contactId) === String(credit.customer) && line.debit > 0);
  if (!control || control.length !== 1 || posting?.currency !== base) throw fail('Reconcile the original invoice AR posting');
  const currentRate = await billCurrentRate(orgId, invoice, date, session), bookingRate = invoice.exchangeRate || 1;
  const carrying = undo ? creditBaseMinor(next, currentRate) - creditBaseMinor(originalBalance, currentRate) : basePortion(originalBalance, amount, currentRate);
  const booking = undo ? creditBaseMinor(next, bookingRate) - creditBaseMinor(originalBalance, bookingRate) : basePortion(originalBalance, amount, bookingRate);
  const available = customerCreditAvailable(credit), creditBase = undo ? creditBaseMinor(available + amount, credit.exchangeRate || 1) - creditBaseMinor(available, credit.exchangeRate || 1) : basePortion(available, amount, credit.exchangeRate || 1);
  const creditPosting = await LedgerEntry.findOne({ orgId, transactionId: String(credit._id), transactionType: 'CreditNote', status: 'Posted' }).session(session);
  const creditControl = creditPosting?.lines.find(line => String(line.contactId) === String(credit.customer) && line.credit > 0);
  if (!creditControl || String(creditControl.accountId) !== String(control[0].accountId)) throw fail('Invoice and credit must use the same AR control account');
  const direction = undo ? -1 : 1, signed = (value: number) => ({ debit: Math.max(0, value) / 100, credit: Math.max(0, -value) / 100 });
  if (carrying !== creditBase || carrying !== booking) {
    const lines = [{ accountId: String(control[0].accountId), ...signed(-direction * carrying), contactId: String(credit.customer) }, { accountId: String(control[0].accountId), ...signed(direction * creditBase), contactId: String(credit.customer) }];
    if (booking !== creditBase) lines.push(await creditFxLine(orgId, direction * (booking - creditBase), false, session) as any);
    if (carrying !== booking) lines.push(await creditFxLine(orgId, direction * (carrying - booking), true, session) as any);
    const ledger = await LedgerService.postTransaction(orgId, 'credit-allocation:' + String(new mongoose.Types.ObjectId()), 'CreditNoteAllocation', date, lines, { session, currency: base });
    const history = credit.get('settlementHistory') || []; credit.set('settlementHistory', [...history, { invoiceId, amount: amount / 100, action: undo ? 'Unapply' : 'Apply', date, ledgerId: String(ledger._id) }]);
  }
  invoice.balanceDue = next / 100;
  invoice.status = next === 0 ? 'Paid' : next === cents(invoice.total) ? 'Open' : 'PartiallyPaid';
  await invoice.save({ session });
}

export async function allocateCustomerCredit(orgId: string, id: string, entries?: { invoiceId: string; amountApplied: number }[], requestId?: string) {
  if (requestId !== undefined && !/^[\w-]{1,100}$/.test(requestId)) throw fail('Enter a valid allocation request ID');
  const requestHash = createHash('sha256').update(JSON.stringify(entries ?? 'auto')).digest('hex');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const { credit, base } = await source(orgId, id, session);
    await validateTransactionLock(orgId, 'Sales', new Date());
    if (requestId) {
      const prior = credit.allocationRequests?.find(row => row.requestId === requestId);
      if (prior) { if (prior.requestHash !== requestHash) throw fail('This allocation request ID belongs to another request'); return credit; }
    }
    let available = customerCreditAvailable(credit);
    if (entries !== undefined && (!Array.isArray(entries) || entries.length > 200)) throw fail('Select valid credit allocations');
    if (entries === undefined) {
      const invoices = await Invoice.find({ ...buildTenantFilter(orgId), customer: credit.customer,
        status: { $in: ['Open', 'Sent', 'Viewed', 'PartiallyPaid', 'Overdue'] }, balanceDue: { $gt: 0 },
        approvalStatus: 'Approved', invoiceType: { $ne: 'Proforma' },
        $and: [{ $or: [{ currency: credit.currency || base }, ...(credit.currency === base ? [{ currency: { $exists: false } }] : [])] }] }).sort({ invoiceDate: 1, _id: 1 }).session(session);
      entries = [];
      for (const invoice of invoices) {
        const amount = Math.min(available, cents(invoice.balanceDue));
        if (amount) entries.push({ invoiceId: String(invoice._id), amountApplied: amount / 100 });
        available -= amount;
        if (!available) break;
      }
      available = customerCreditAvailable(credit);
    }
    const seen = new Set<string>();
    for (const entry of entries) {
      const amount = cents(entry?.amountApplied), invoiceId = String(entry?.invoiceId || '');
      if (!amount || !mongoose.isValidObjectId(invoiceId) || seen.has(invoiceId) || amount > available) throw fail('Select each invoice once within the available credit balance');
      seen.add(invoiceId);
      await changeInvoice(orgId, credit, invoiceId, amount, false, session, base);
      const existing = credit.appliedToInvoices?.find(row => String(row.invoiceId) === invoiceId);
      if (existing) existing.amountApplied = (cents(existing.amountApplied) + amount) / 100;
      else { credit.appliedToInvoices ||= []; credit.appliedToInvoices.push({ invoiceId: new mongoose.Types.ObjectId(invoiceId), amountApplied: amount / 100 }); }
      available -= amount;
    }
    if (requestId) { credit.allocationRequests ||= []; credit.allocationRequests.push({ requestId, requestHash }); }
    credit.status = available ? 'Open' : 'Closed';
    return credit.save({ session });
  });
}

export async function unapplyCustomerCredit(orgId: string, id: string, invoiceId: string) {
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const { credit, base } = await source(orgId, id, session);
    await validateTransactionLock(orgId, 'Sales', new Date());
    const entries = credit.appliedToInvoices?.filter(row => String(row.invoiceId) === invoiceId) || [];
    const total = entries.reduce((sum, row) => sum + cents(row.amountApplied), 0);
    if (!total) return credit;
    await changeInvoice(orgId, credit, invoiceId, total, true, session, base);
    credit.appliedToInvoices = credit.appliedToInvoices?.filter(row => String(row.invoiceId) !== invoiceId);
    credit.status = 'Open';
    return credit.save({ session });
  });
}

export async function refundCustomerCredit(orgId: string, id: string, input: { amount: number; bankAmount?: number; date: string; depositTo: string; reference?: string; requestId: string }, actor: string) {
  const amount = cents(input.amount), date = new Date(input.date);
  if (!amount || !input.depositTo || !Number.isFinite(+date) || !/^[\w-]{1,100}$/.test(input.requestId || '')) throw fail('Enter the refund amount, date, bank account and request ID');
  const hash = createHash('sha256').update(JSON.stringify([amount, date.toISOString(), input.depositTo, input.reference || '', input.bankAmount])).digest('hex');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const { credit, original, receivable, base } = await source(orgId, id, session);
    const prior = credit.refunds?.find(row => row.requestId === input.requestId);
    if (prior) { if (prior.requestHash !== hash) throw fail('This refund request ID belongs to another refund'); return credit; }
    if (amount > customerCreditAvailable(credit) || date < new Date(original.date)) throw fail('Refund must fit the available credit and follow its posting date');
    await validateTransactionLock(orgId, 'Banking', date);
    if (!mongoose.isValidObjectId(input.depositTo)) throw fail('Select an actual saved bank/cash account');
    const bank = await getDepositAccount(orgId, input.depositTo, session);
    const account = await ChartOfAccount.findById(bank).session(session);
    const currency = credit.currency || base, bankCurrency = account?.currency || base;
    if (![base, currency].includes(bankCurrency)) throw fail('Select a bank in the base or credit currency');
    if (date > new Date()) throw fail('Refund cannot be future dated');
    const bankAmount = bankCurrency === currency ? amount : cents(input.bankAmount);
    if (!bankAmount || (bankCurrency !== currency && (!Number.isFinite(input.bankAmount) || input.bankAmount! <= 0))) throw fail('Enter the actual bank-currency refund amount');
    const bankBase = creditBaseMinor(bankAmount, await CurrencyService.getExchangeRate(orgId, bankCurrency, date));
    const carrying = basePortion(customerCreditAvailable(credit), amount, credit.exchangeRate || 1);
    const lines = [{ accountId: receivable, debit: carrying / 100, credit: 0, contactId: String(credit.customer) }, { accountId: bank, nativeAmount: -bankAmount / 100, nativeCurrency: bankCurrency, debit: 0, credit: bankBase / 100 }];
    if (bankBase !== carrying) lines.push(await creditFxLine(orgId, bankBase - carrying, false, session) as any);
    await settleNativeBankLines(orgId, lines, date, session);
    const ledger = await LedgerService.postTransaction(orgId, id + '_REFUND_' + input.requestId, 'CreditNoteRefund', date, lines, { session, currency: base });
    credit.refunds ||= [];
    credit.refunds.push({ date, amount: amount / 100, bankAmount: bankAmount / 100, baseAmount: lines.reduce((sum, row) => sum + row.debit, 0), bankCurrency, reference: input.reference, requestId: input.requestId, requestHash: hash, ledgerId: String(ledger._id), actor });
    credit.status = customerCreditAvailable(credit) ? 'Open' : 'Closed';
    return credit.save({ session });
  });
}

export async function reverseCustomerCredit(orgId: string, id: string, reason: string, actor: string) {
  if (!reason?.trim() || reason.trim().length > 500) throw fail('Provide a reversal reason of at most 500 characters');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const prior = await CreditNote.findOne({ ...scopedIdFilter(id, orgId), status: 'Void', 'reversal.ledgerId': { $exists: true } }).session(session);
    if (prior) return prior;
    const { credit, original, base } = await source(orgId, id, session);
    if (credit.refunds?.some(row => !row.reversedAt)) throw fail('Reverse customer refunds before reversing this credit');
    const date = new Date();
    if (new Date(original.date) > date) throw fail('Reverse a credit on or after its posting date');
    await validateTransactionLock(orgId, 'Sales', date);
    if (credit.appliedToInvoices?.length) throw fail('Unapply invoice allocations before reversing this credit');
    const ledger = await LedgerService.postTransaction(orgId, id + '_REVERSAL', 'CreditNoteReversal', date,
      original.lines.map(line => ({ accountId: String(line.accountId), nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency, releasedBankUnrealizedMinor: line.releasedBankUnrealizedMinor !== undefined ? -line.releasedBankUnrealizedMinor : undefined, debit: line.credit, credit: line.debit, contactId: line.contactId ? String(line.contactId) : undefined })),
      { session, currency: base, reversalOfId: original._id as mongoose.Types.ObjectId });
    credit.set({ status: 'Void', reversal: { date, reason: reason.trim(), actor, ledgerId: String(ledger._id), restoredAllocations: credit.appliedToInvoices } });
    credit.appliedToInvoices = [];
    return credit.save({ session });
  });
}

export async function reverseCustomerRefund(orgId: string, id: string, requestId: string, reason: string, actor: string) {
  if (!reason?.trim() || reason.trim().length > 500) throw fail('Provide a refund reversal reason');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const { credit, base } = await source(orgId, id, session);
    const refund = credit.refunds?.find(row => row.requestId === requestId);
    if (!refund?.ledgerId) throw fail('Refund not found on this credit');
    if (refund.reversedAt) return credit;
    const original = await LedgerEntry.findOne({ _id: refund.ledgerId, orgId, transactionType: 'CreditNoteRefund', status: 'Posted' }).session(session);
    if (!original || original.currency !== base || original.lines.reduce((sum, line) => sum + cents(line.debit), 0) !== cents(refund.baseAmount ?? refund.amount)) throw fail('Reconcile the original refund ledger');
    if (await BankStatementLine.exists({ orgId, reconciliationStatus: 'Reconciled', $or: [{ matchedLedgerEntryId: original._id }, { 'matchAllocations.ledgerEntryId': original._id }] }).session(session)) throw fail('Unmatch the refund bank movement before reversal');
    const date = new Date();
    if (new Date(original.date) > date) throw fail('Reverse a refund on or after its posting date');
    await validateTransactionLock(orgId, 'Banking', date);
    await LedgerService.postTransaction(orgId, id + '_REFUND_' + requestId + '_REVERSAL', 'CreditNoteRefundReversal', date,
      original.lines.map(line => ({ accountId: String(line.accountId), nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency, releasedBankUnrealizedMinor: line.releasedBankUnrealizedMinor !== undefined ? -line.releasedBankUnrealizedMinor : undefined, debit: line.credit, credit: line.debit, contactId: line.contactId ? String(line.contactId) : undefined })),
      { session, currency: base, reversalOfId: original._id as mongoose.Types.ObjectId });
    refund.reversedAt = date; refund.reversalReason = reason.trim(); refund.reversedBy = actor;
    credit.status = 'Open';
    return credit.save({ session });
  });
}
