import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import Bill from '../../inventory/models/Bill';
import PaymentReceived from '../../billing/models/PaymentReceived';
import CreditNote from '../../billing/models/CreditNote';
import VendorCredit from '../../inventory/models/VendorCredit';
import LedgerEntry from '../models/LedgerEntry';
import Journal from '../models/Journal';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { lockAccountingState } from './accountingState';
import { LedgerService } from './ledgerService';

export type HistoricalPostingKind = 'payments' | 'bills' | 'customer-credits' | 'vendor-credits';
const error = (message: string) => Object.assign(new Error(message), { statusCode: 409 });

function configuration(kind: HistoricalPostingKind): {
  model: mongoose.Model<any>; date: string; number: string; amount: string;
  filter: Record<string, unknown>; keys: string[];
} {
  if (kind === 'payments') return { model: PaymentReceived, date: 'paymentDate', number: 'paymentNumber', amount: 'amount',
    filter: { status: { $in: ['Unused', 'Partially Used', 'Closed'] } }, keys: ['deposit', 'receivable'] };
  if (kind === 'bills') return { model: Bill, date: 'billDate', number: 'billNumber', amount: 'totalAmount',
    filter: { status: { $in: ['Open', 'Partially Paid', 'Paid'] } }, keys: ['payable', 'expense', 'tax'] };
  if (kind === 'customer-credits') return { model: CreditNote, date: 'creditNoteDate', number: 'creditNoteNumber', amount: 'total',
    filter: { status: { $in: ['Open', 'Closed'] } }, keys: ['receivable', 'revenue', 'tax'] };
  if (kind === 'vendor-credits') return { model: VendorCredit, date: 'creditDate', number: 'vendorCreditNumber', amount: 'totalAmount',
    filter: { status: { $in: ['Open', 'Closed'] } }, keys: ['payable', 'expense', 'tax'] };
  throw error('Unsupported historical posting source');
}

function version(document: Record<string, any>, kind: HistoricalPostingKind) {
  const config = configuration(kind);
  return createHash('sha256').update(JSON.stringify([document[config.date], document[config.amount], document.status,
    document.customer, document.vendorId, document.currency, document.exchangeRate, document.subTotal, document.discount,
    document.taxTotal, document.adjustment, document.taxWithheldAmount, document.taxDeducted, document.taxAmount,
    document.bankCharges, document.matchedReceiptBill, document.approvalStatus, document.managedSettlement,
    document.supplierReturnId, document.returnTax])).digest('hex');
}

export async function previewHistoricalPostings(orgId: string, kind: HistoricalPostingKind, cursor?: string) {
  const config = configuration(kind);
  if (cursor && !mongoose.isValidObjectId(cursor)) throw error('Invalid historical posting cursor');
  const documents = await config.model.find({ ...buildTenantFilter(orgId), ...config.filter,
    ...(cursor ? { _id: { $gt: new mongoose.Types.ObjectId(cursor) } } : {}) }).sort({ _id: 1 }).limit(51).lean();
  const page = documents.slice(0, 50);
  const entries = await LedgerEntry.find({ orgId, transactionId: { $in: page.map(document => String(document._id)) } }).select('transactionId').lean();
  return { rows: page.map(document => ({ id: String(document._id), number: document[config.number], date: document[config.date],
    total: document[config.amount], version: version(document, kind),
    managed: Boolean(document.matchedReceiptBill || document.managedSettlement),
    state: entries.some(entry => entry.transactionId === String(document._id)) ? 'Posting exists' :
      document.managedSettlement || document.supplierReturnId ? 'Managed settlement review required' : 'Missing posting' })),
    nextCursor: documents.length > 50 ? String(page[page.length - 1]._id) : null };
}

export async function backfillHistoricalPostings(orgId: string, kind: HistoricalPostingKind, ids: string[],
  mapping: Record<string, string>, versions: Record<string, string>) {
  const config = configuration(kind);
  if (!Array.isArray(ids) || !ids.length || ids.length > 50 || new Set(ids).size !== ids.length || ids.some(id => !mongoose.isValidObjectId(id))) throw error('Select between 1 and 50 distinct records');
  const creditKind = kind === 'customer-credits' || kind === 'vendor-credits';
  const accountIds = config.keys.filter(key => key !== 'tax' || !creditKind || mapping?.tax).map(key => mapping?.[key]);
  if (new Set(accountIds).size !== accountIds.length || accountIds.some(id => !mongoose.isValidObjectId(id))) throw error('Select distinct accounts for the posting');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const accounts = await ChartOfAccount.find({ orgId, _id: { $in: accountIds }, status: 'Active',
      $or: [{ currency: 'INR' }, { currency: { $in: [null, ''] } }] }).session(session);
    if (accounts.length !== accountIds.length) throw error('Select active INR accounts from this workspace');
    const type = (key: string) => accounts.find(account => String(account._id) === mapping[key])?.accountType || '';
    if (kind === 'payments' && (type('receivable') !== 'Accounts Receivable' || !['Bank', 'Cash', 'Bank Account', 'Cash Account', 'Cash and Bank', 'Other Current Asset'].includes(type('deposit')))) throw error('Select receivable and cash or bank deposit accounts');
    if (kind === 'bills' && (type('payable') !== 'Accounts Payable' || !['Expense', 'Cost of Goods Sold', 'Other Expense', 'Other Current Asset', 'Stock', 'Inventory'].includes(type('expense')) || type('tax') !== 'Other Current Asset')) throw error('Select payable, expense or inventory, and input-tax asset accounts');
    if (kind === 'customer-credits' && (type('receivable') !== 'Accounts Receivable' || !['Income', 'Other Income'].includes(type('revenue')) || (mapping.tax && type('tax') !== 'Other Current Liability'))) throw error('Select receivable, income and output-tax accounts for customer credits');
    if (kind === 'vendor-credits' && (type('payable') !== 'Accounts Payable' || !['Expense', 'Cost of Goods Sold', 'Other Expense', 'Other Current Asset', 'Stock', 'Inventory'].includes(type('expense')) || (mapping.tax && type('tax') !== 'Other Current Asset'))) throw error('Select payable, expense and input-tax accounts for vendor credits');
    const result = [];
    for (const id of [...ids].sort()) {
      const document = await config.model.findOneAndUpdate({ ...scopedIdFilter(id, orgId), ...config.filter },
        { $inc: { accountingBackfillRevision: 1 } }, { session, returnDocument: 'after', timestamps: false });
      if (!document) throw error('A selected source is unavailable or has changed status');
      const existing = await LedgerEntry.find({ orgId, transactionId: id }).session(session);
      if (existing.length) {
        if (existing.length > 1) throw error('Reconcile multiple existing postings before backfill');
        result.push({ id, state: 'Posting exists' });
        continue;
      }
      if (versions?.[id] !== version(document.toObject(), kind)) throw error('Source values changed. Refresh the preview');
      if (['Pending', 'Rejected'].includes(document.get('approvalStatus') || '')) throw error('Resolve the source approval before backfill');
      if ((document.get('currency') && document.get('currency') !== 'INR') ||
          (document.get('exchangeRate') && document.get('exchangeRate') !== 1) || document.get('taxWithheldAmount') ||
          document.get('taxDeducted') || document.get('taxAmount') || document.get('bankCharges')) throw error('Reconcile currency, withholding and charges before backfill');
      if (document.get('matchedReceiptBill')) throw error('Reconcile receipt-matched bills through their GRNI posting workflow');
      if (document.get('managedSettlement') || document.get('supplierReturnId')) throw error('Recover this managed vendor credit through its original settlement journal');
      const date = document.get(config.date);
      if (await Journal.exists({ orgId, reconciliationKey: { $exists: true }, status: 'Published', date: { $gte: date },
        'lineItems.account': { $in: accountIds } }).session(session)) throw error('An opening balance may already cover this record. Reconcile that position first');
      const total = Math.round(Number(document.get(config.amount)) * 100);
      const tax = Math.round(Number(document.get('taxTotal') || 0) * 100);
      if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(tax) || tax < 0 || tax > total) throw error('Reconcile the source amounts before posting');
      if (creditKind && tax && !mapping.tax) throw error('Select a tax account for this taxed credit');
      const contactId = String(document.get(kind === 'payments' || kind === 'customer-credits' ? 'customer' : 'vendorId'));
      const lines = kind === 'customer-credits' ? [
        { accountId: mapping.revenue, debit: (total - tax) / 100 },
        ...(tax ? [{ accountId: mapping.tax, debit: tax / 100 }] : []),
        { accountId: mapping.receivable, credit: total / 100, contactId }
      ] : kind === 'vendor-credits' ? [
        { accountId: mapping.payable, debit: total / 100, contactId }, { accountId: mapping.expense, credit: (total - tax) / 100 },
        ...(tax ? [{ accountId: mapping.tax, credit: tax / 100 }] : [])
      ] : kind === 'payments' ? [
        { accountId: mapping.deposit, debit: total / 100 }, { accountId: mapping.receivable, credit: total / 100, contactId }
      ] : [
        { accountId: mapping.expense, debit: (total - tax) / 100 },
        ...(tax ? [{ accountId: mapping.tax, debit: tax / 100 }] : []),
        { accountId: mapping.payable, credit: total / 100, contactId }
      ];
      if (kind === 'bills' && total !== Math.round(Number(document.get('subTotal')) * 100) - Math.round(Number(document.get('discount') || 0) * 100) + tax + Math.round(Number(document.get('adjustment') || 0) * 100)) throw error('Reconcile the bill subtotal and adjustments before posting');
      if (kind === 'customer-credits' || kind === 'vendor-credits') {
        const expected = Math.round(Number(document.get('subTotal')) * 100) - Math.round(Number(document.get('discount') || 0) * 100) + Math.round(Number(document.get('adjustment') || 0) * 100);
        if (total !== expected + tax || document.get('returnTax')) throw error('Reconcile credit tax and adjustments before backfill');
      }
      const transactionType = kind === 'payments' ? 'PaymentReceived' : kind === 'bills' ? 'Bill' : kind === 'customer-credits' ? 'CreditNote' : 'VendorCredit';
      await LedgerService.postTransaction(orgId, id, transactionType, date, lines, { session });
      result.push({ id, state: 'Posted' });
    }
    return result;
  });
}
