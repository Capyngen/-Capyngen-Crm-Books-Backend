import { createHash } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';
import Bill from '../../inventory/models/Bill';
import Journal from '../models/Journal';
import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from './accountingState';
import { resolveManualJournalAccounts } from './manualJournalAccounts';
import { LedgerService } from './ledgerService';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });

export async function previewMatchedBillRecovery(orgId: string, id: string, session?: ClientSession) {
  if (!mongoose.isValidObjectId(id)) throw fail('Select a valid matched bill');
  const bill = await Bill.findOne({ ...scopedIdFilter(id, orgId), matchedReceiptBill: true,
    status: { $in: ['Open', 'Partially Paid', 'Paid'] } }).session(session ?? null);
  if (!bill || ['Pending', 'Rejected'].includes(bill.approvalStatus || '')) throw fail('An approved matched bill is required');
  const journals = await Journal.find({ orgId, journalNumber: 'JRN-Bill-' + id, status: 'Published' }).session(session ?? null);
  if (journals.length !== 1) throw fail('Reconcile the original matched-bill journal before recovery');
  const journal = journals[0];
  if (journal.referenceNumber !== bill.billNumber) throw fail('The saved journal does not reference this matched bill');
  const lines: { account: string; debit: number; credit: number; contactId?: string }[] = journal.lineItems.map((line: any) => ({ account: line.account, debit: line.debits, credit: line.credits, contactId: line.contact }));
  await resolveManualJournalAccounts(orgId, lines, session);
  const debit = lines.reduce((sum: number, line: any) => sum + Math.round(line.debit * 100), 0);
  const credit = lines.reduce((sum: number, line: any) => sum + Math.round(line.credit * 100), 0);
  if (!lines.length || lines.some((line: any) => !Number.isFinite(line.debit) || !Number.isFinite(line.credit) || line.debit < 0 || line.credit < 0 || (line.debit && line.credit)) ||
      debit !== credit || credit !== Math.round(bill.totalAmount * 100)) throw fail('Reconcile saved journal amounts with the matched bill');
  if (lines.some(line => line.credit > 0 && String(line.contactId) !== String(bill.vendorId))) throw fail('Reconcile the original payable contact with the matched bill vendor');
  const accounts = await ChartOfAccount.find({ orgId, _id: { $in: lines.map(line => line.account) } }).select('accountName accountType currency').session(session ?? null);
  if (accounts.some(account => account.currency && account.currency !== 'INR')) throw fail('Reconcile source currency before journal recovery');
  const net = bill.lineItems.reduce((sum: number, line: any) => sum + Number(line.matchedAmountMinor), 0);
  const tax = Math.round(Number(bill.taxTotal || 0) * 100);
  const accountType = (id: string) => accounts.find(account => String(account._id) === id)?.accountType;
  const grniDebit = lines.filter(line => accountType(line.account) === 'Other Current Liability').reduce((sum, line) => sum + Math.round(line.debit * 100), 0);
  const inputTaxDebit = lines.filter(line => accountType(line.account) === 'Other Current Asset').reduce((sum, line) => sum + Math.round(line.debit * 100), 0);
  const payableCredit = lines.filter(line => accountType(line.account) === 'Accounts Payable').reduce((sum, line) => sum + Math.round(line.credit * 100), 0);
  if (!Number.isSafeInteger(net) || net < 0 || net + tax !== credit || grniDebit !== net || inputTaxDebit !== tax || payableCredit !== credit) {
    throw fail('Reconcile the receipt match amounts, tax and original GRNI accounts before recovery');
  }
  const entries = await LedgerEntry.find({ orgId, transactionId: id }).session(session ?? null);
  if (entries.length > 1) throw fail('Reconcile multiple postings before recovery');
  const version = createHash('sha256').update(JSON.stringify([id, bill.totalAmount, bill.status, bill.approvalStatus,
    String(bill.vendorId), bill.taxTotal, bill.lineItems, String(journal._id), journal.date, lines])).digest('hex');
  return { billNumber: bill.billNumber, journalNumber: journal.journalNumber, date: journal.date, version,
    state: entries.length ? 'Posting exists' : 'Missing posting',
    lines: lines.map(line => ({ accountId: line.account, accountName: accounts.find(account => String(account._id) === line.account)?.accountName,
      debit: line.debit, credit: line.credit, contactId: line.contactId })) };
}

export async function recoverMatchedBillPosting(orgId: string, id: string, version: string) {
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const bill = await Bill.findOneAndUpdate(scopedIdFilter(id, orgId), { $inc: { settlementRevision: 1 } },
      { session, returnDocument: 'after', timestamps: false });
    if (!bill) throw fail('Bill not found');
    const preview = await previewMatchedBillRecovery(orgId, id, session);
    if (preview.state === 'Posting exists') return { state: preview.state };
    if (version !== preview.version) throw fail('The matched bill or journal changed. Refresh the recovery preview');
    if (await Journal.exists({ orgId, reconciliationKey: { $exists: true }, status: 'Published', date: { $gte: preview.date },
      'lineItems.account': { $in: preview.lines.map(line => line.accountId) } }).session(session)) throw fail('Reconcile the opening position before restoring this posting');
    await LedgerService.postTransaction(orgId, id, 'Bill', preview.date, preview.lines.map(line => ({
      accountId: line.accountId, debit: line.debit, credit: line.credit, contactId: line.contactId
    })), { session });
    return { state: 'Recovered' };
  });
}
