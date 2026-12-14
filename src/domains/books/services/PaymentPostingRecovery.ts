import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import PaymentMade from '../models/PaymentMade';
import Journal from '../models/Journal';
import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { CurrencyService } from './currencyService';
import { lockAccountingState } from './accountingState';
import { LedgerService } from './ledgerService';
import { purchaseAmountMinor } from './PurchaseMatchLedger';
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
export async function previewPaymentRecovery(orgId: string, id: string, session?: mongoose.ClientSession) {
  const payment = await PaymentMade.findOne({ ...scopedIdFilter(id, orgId), status: 'Closed' }).session(session || null);
  if (!payment || payment.paymentType !== 'Bill Payment') throw fail('Select a posted supplier bill payment');
  const base = await CurrencyService.getBaseCurrency(orgId);
  if ((payment.currency || base) !== base && (!payment.postingTotalMinor || payment.baseCurrency !== base || !payment.settlementSnapshots?.length)) throw fail('Foreign historical payments need their original bank, rate and allocation snapshots before recovery');
  const journals = await Journal.find({ orgId, journalNumber: 'JRN-PaymentMade-' + id, status: 'Published' }).session(session || null);
  if (journals.length !== 1 || journals[0].referenceNumber !== payment.paymentNumber || journals[0].reversedById || journals[0].currency && journals[0].currency !== base) throw fail('Reconcile the one actual original published payment journal first');
  const lines: { accountId: string; debit: number; credit: number; contactId?: string; nativeAmount?: number; nativeCurrency?: string; releasedBankUnrealizedMinor?: number }[] = [];
  for (const row of journals[0].lineItems) {
    const reference = String(row.account), account = await ChartOfAccount.find({ orgId, $or: [{ _id: mongoose.isValidObjectId(reference) ? reference : null }, { accountName: reference }] }).session(session || null);
    if (account.length !== 1) throw fail('Reconcile ambiguous or missing historical account mapping');
    lines.push({ accountId: String(account[0]._id), debit: row.debits || 0, credit: row.credits || 0, contactId: row.contact ? String(row.contact) : undefined });
  }
  if (payment.bankCurrency && payment.bankAmount !== undefined) { const bank = lines.filter(row => row.accountId === String(payment.paidThroughAccountId) && row.credit > 0); if (bank.length !== 1) throw fail('Reconcile original bank movement for recovery'); bank[0].nativeAmount = -(Math.round(payment.bankAmount * 100) + Math.round((payment.bankCharges || 0) * 100)) / 100; bank[0].nativeCurrency = payment.bankCurrency; bank[0].releasedBankUnrealizedMinor = payment.bankReleasedUnrealizedMinor || 0; }
  const debit = lines.reduce((sum, row) => sum + purchaseAmountMinor(row.debit), 0), credit = lines.reduce((sum, row) => sum + purchaseAmountMinor(row.credit), 0);
  const expected = payment.postingTotalMinor ?? purchaseAmountMinor(payment.amount);
  if (!expected || debit !== credit || debit !== expected || !lines.some(row => row.debit > 0 && row.contactId === String(payment.vendorId))) throw fail('Reconcile historical journal values and supplier allocations before recovery');
  const existing = await LedgerEntry.find({ orgId, transactionId: id }).session(session || null);
  if (existing.length > 1) throw fail('Resolve duplicate original payment postings');
  const version = createHash('sha256').update(JSON.stringify([payment.toObject(), journals[0].toObject(), lines, existing])).digest('hex');
  return { id, number: payment.paymentNumber, date: payment.paymentDate, currency: base, lines, version, state: existing.length ? 'Already posted; no duplicate will be created' : 'Original journal available for reviewed recovery' };
}
export async function recoverPaymentPosting(orgId: string, id: string, actorId: string, input: any) {
  if (typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 1000) throw fail('Recovery evidence/reason is required');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const preview = await previewPaymentRecovery(orgId, id, session);
    const prior = await mongoose.connection.collection('paymentpostingrecoveries').findOne({ orgId, paymentId: id }, { session });
    if (prior) return prior;
    if (input.version !== preview.version) throw fail('Payment or original journal changed; refresh the recovery preview');
    const ledger = await LedgerService.postTransaction(orgId, id, 'PaymentMade', preview.date, preview.lines, { session, currency: preview.currency });
    await PaymentMade.updateOne(scopedIdFilter(id, orgId), { $set: { settlementLedgerEntryId: ledger._id } }, { session });
    const review = { orgId, paymentId: id, actorId, date: new Date(), reason: input.reason.trim(), version: preview.version, ledgerId: ledger._id };
    await mongoose.connection.collection('paymentpostingrecoveries').insertOne(review, { session }); return review;
  });
}
