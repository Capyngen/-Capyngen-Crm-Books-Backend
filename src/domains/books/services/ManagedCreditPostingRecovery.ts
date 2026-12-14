import { CurrencyService } from './currencyService';
import { creditBaseMinor } from './VendorCreditCurrency';
import { createHash } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';
import VendorCredit from '../../inventory/models/VendorCredit';
import Bill from '../../inventory/models/Bill';
import Journal from '../models/Journal';
import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { resolveManualJournalAccounts } from './manualJournalAccounts';
import { lockAccountingState } from './accountingState';
import { LedgerService } from './ledgerService';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });

export async function previewManagedCreditRecovery(orgId: string, id: string, session?: ClientSession) {
  if (!mongoose.isValidObjectId(id)) throw fail('Select a valid vendor credit');
  const credit = await VendorCredit.findOne({ ...scopedIdFilter(id, orgId), managedSettlement: true, status: { $in: ['Open', 'Closed'] } }).session(session ?? null);
  if (!credit || ['Pending', 'Rejected'].includes(credit.approvalStatus || '')) throw fail('An approved managed vendor credit is required');
  const bill = credit.billId ? await Bill.findOne({ ...scopedIdFilter(String(credit.billId), orgId), vendorId: credit.vendorId,
    status: { $in: ['Open', 'Partially Paid', 'Paid'] } }).session(session ?? null) : null;
  if (!bill || credit.totalAmount > bill.totalAmount) throw fail('Reconcile the managed credit with its original vendor bill');
  const base = await CurrencyService.getBaseCurrency(orgId);
  const sourceCurrency = credit.currency || bill.currency || base;
  const rate = sourceCurrency === base ? 1 : credit.exchangeRate;
  if (!Number.isFinite(rate) || rate! <= 0 || sourceCurrency !== base && (!Number.isFinite(credit.baseTotal) || credit.baseCurrency !== base)) throw fail('Reconcile saved original currency and exchange snapshots before recovery');
  const journals = await Journal.find({ orgId, journalNumber: 'JRN-VendorCredit-' + id, status: 'Published' }).session(session ?? null);
  if (journals.length !== 1 || journals[0].referenceNumber !== credit.vendorCreditNumber) throw fail('Reconcile the original vendor-credit journal before recovery');
  const journal = journals[0];
  const lines: { account: string; debit: number; credit: number; contactId?: string }[] = journal.lineItems.map((line: any) => ({ account: line.account, debit: line.debits, credit: line.credits, contactId: line.contact }));
  await resolveManualJournalAccounts(orgId, lines, session);
  const nativeTotal = Math.round(credit.totalAmount * 100);
  const total = Math.round((credit.baseTotal ?? credit.totalAmount) * 100), postingTotal = credit.postingTotalMinor ?? total;
  const tax = Math.round((credit.returnTax || 0) * 100);
  const net = Math.round(credit.subTotal * 100);
  const accounts = await ChartOfAccount.find({ orgId, _id: { $in: lines.map(line => line.account) } }).session(session ?? null);
  const accountType = (id: string) => accounts.find(account => String(account._id) === id)?.accountType;
  const debit = lines.reduce((sum, line) => sum + Math.round(line.debit * 100), 0);
  const creditTotal = lines.reduce((sum, line) => sum + Math.round(line.credit * 100), 0);
  if (!Number.isSafeInteger(total) || total <= 0 || net + tax + (bill.taxWithheldType === 'TCS' ? 1 : -1) * Math.round((credit.returnWithheld || 0) * 100) !== nativeTotal || debit !== postingTotal || creditTotal !== postingTotal ||
      lines.some(line => !Number.isFinite(line.debit) || !Number.isFinite(line.credit) || line.debit < 0 || line.credit < 0 || (line.debit && line.credit)) ||
      accounts.some(account => account.currency && account.currency !== base)) throw fail('Reconcile source values with the original credit journal');
  const payable = lines.filter(line => accountType(line.account) === 'Accounts Payable');
  if (payable.reduce((sum, line) => sum + Math.round(line.debit * 100), 0) !== total ||
      payable.some(line => String(line.contactId) !== String(credit.vendorId))) throw fail('Reconcile the payable vendor on the original credit journal');
  if (credit.supplierReturnId) {
    if (lines.filter(line => accountType(line.account) === 'Other Current Asset').reduce((sum, line) => sum + Math.round(line.credit * 100), 0) !== (credit.returnClearingBaseMinor ?? creditBaseMinor(net, rate!)) + creditBaseMinor(tax, rate!) + (bill.taxWithheldType === 'TCS' ? creditBaseMinor(Math.round((credit.returnWithheld || 0) * 100), rate!) : 0)) throw fail('Reconcile supplier-return clearing and tax in the original journal');
  } else if (lines.filter(line => line.account === String(credit.creditAccountId)).reduce((sum, line) => sum + Math.round(line.credit * 100), 0) !== creditBaseMinor(net, rate!) || tax) {
    throw fail('Reconcile the original allowance account before recovery');
  }
  const existing = await LedgerEntry.find({ orgId, transactionId: id }).session(session ?? null);
  if (existing.length > 1) throw fail('Reconcile duplicate vendor-credit postings');
  const version = createHash('sha256').update(JSON.stringify([id, credit.totalAmount, credit.subTotal, credit.returnTax,
    credit.status, credit.approvalStatus, String(credit.vendorId), credit.creditAccountId, credit.supplierReturnId,
    String(journal._id), journal.date, lines])).digest('hex');
  return { version, currency: base, date: journal.date, journalNumber: journal.journalNumber, state: existing.length ? 'Posting exists' : 'Missing posting',
    lines: lines.map(line => ({ accountId: line.account, accountName: accounts.find(account => String(account._id) === line.account)?.accountName,
      debit: line.debit, credit: line.credit, contactId: line.contactId })) };
}

export async function recoverManagedCreditPosting(orgId: string, id: string, version: string) {
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const credit = await VendorCredit.findOneAndUpdate(scopedIdFilter(id, orgId), { $inc: { accountingBackfillRevision: 1 } }, { session, returnDocument: 'after', timestamps: false });
    if (!credit) throw fail('Vendor credit not found');
    const preview = await previewManagedCreditRecovery(orgId, id, session);
    if (preview.state === 'Posting exists') return { state: preview.state };
    if (version !== preview.version) throw fail('The vendor credit or journal changed. Review a fresh preview');
    if (await Journal.exists({ orgId, reconciliationKey: { $exists: true }, status: 'Published', date: { $gte: preview.date },
      'lineItems.account': { $in: preview.lines.map(line => line.accountId) } }).session(session)) throw fail('Reconcile the opening position before credit recovery');
    const ledger = await LedgerService.postTransaction(orgId, id, 'VendorCredit', preview.date,
      preview.lines.map(line => ({ accountId: line.accountId, debit: line.debit, credit: line.credit, contactId: line.contactId })), { session, currency: preview.currency });
    credit.postingId = ledger._id;
    await credit.save({ session });
    return { state: 'Recovered' };
  });
}
