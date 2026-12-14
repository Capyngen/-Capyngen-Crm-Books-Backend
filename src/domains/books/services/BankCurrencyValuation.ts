import mongoose, { type ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import BankAccount from '../models/BankAccount';
import LedgerEntry from '../models/LedgerEntry';
import { LedgerService } from './ledgerService';
import { lockAccountingState } from './accountingState';
import { CurrencyService } from './currencyService';
import { creditFxLine } from './VendorCreditCurrency';
import { bankContext } from './BankReconciliationService';
const schema = new mongoose.Schema({ orgId: String, bankId: String, currency: String, baseCurrency: String, date: Date, rate: Number, nativeMinor: Number,
  currentBaseMinor: Number, targetBaseMinor: Number, version: String, requestId: String, fingerprint: String, reason: String, actorId: String,
  ledgerId: mongoose.Schema.Types.ObjectId, status: { type: String, enum: ['Posted', 'Reversed'], default: 'Posted' },
  reversal: { date: Date, reason: String, actorId: String, ledgerId: mongoose.Schema.Types.ObjectId }
}, { timestamps: true });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
export const BankValuation = mongoose.models.BankValuation || mongoose.model('BankValuation', schema);
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
async function position(orgId: string, id: string, date: Date, session?: ClientSession) {
  const { bank, base } = await bankContext(orgId, id, session);
  if (bank.currency === base) throw fail('Select a foreign-currency bank account');
  if (!Number.isFinite(+date) || date > new Date()) throw fail('Enter a valid valuation date on or before today');
  const entries = await LedgerEntry.find({ orgId, status: 'Posted', 'lines.accountId': { $in: [String(bank.chartOfAccountId), bank.chartOfAccountId] } }).session(session || null).lean();
  const day = date.toISOString().slice(0, 10);
  if (entries.some(row => row.date.toISOString().slice(0, 10) > day)) throw fail('Later bank movements exist; select the current valuation date');
  const lines = entries.flatMap(row => row.lines.filter(line => String(line.accountId) === String(bank.chartOfAccountId)));
  if (entries.some(row => row.currency !== base) || lines.some(line => line.nativeCurrency !== bank.currency || typeof line.nativeAmount !== 'number')) throw fail('Reconcile original native/base bank movement snapshots before valuation');
  const nativeMinor = lines.reduce((sum, row) => sum + Math.round(row.nativeAmount! * 100), 0), currentBaseMinor = lines.reduce((sum, row) => sum + Math.round(row.debit * 100) - Math.round(row.credit * 100), 0);
  if (![nativeMinor, currentBaseMinor].every(Number.isSafeInteger)) throw fail('Bank balance exceeds the supported accounting range');
  return { bank, base, entries, nativeMinor, currentBaseMinor, version: createHash('sha256').update(JSON.stringify([bank._id, entries])).digest('hex') };
}
export async function previewBankValuation(orgId: string, id: string, date: Date) {
  const { bank, base, nativeMinor, currentBaseMinor, version } = await position(orgId, id, date);
  return { bankId: id, currency: bank.currency, baseCurrency: base, nativeMinor, currentBaseMinor, version, date,
    history: await BankValuation.find({ orgId, bankId: id }).sort({ date: -1, _id: -1 }).lean() };
}
export async function postBankValuation(orgId: string, id: string, actorId: string, input: any) {
  if (typeof input.requestId !== 'string' || !/^[\w-]{1,100}$/.test(input.requestId) || typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 1000 || typeof input.rate !== 'number' || !Number.isFinite(input.rate) || input.rate <= 0) throw fail('Record the actual closing exchange rate, evidence and stable request ID');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const fingerprint = createHash('sha256').update(JSON.stringify([id, input])).digest('hex'), prior = await BankValuation.findOne({ orgId, requestId: input.requestId }).session(session);
    if (prior) { if (prior.fingerprint !== fingerprint) throw fail('Valuation request ID belongs to different details'); return prior; }
    const date = new Date(input.date), state = await position(orgId, id, date, session);
    if (state.version !== input.version) throw fail('Bank balance changed; refresh the closing review');
    const target = Math.round(state.nativeMinor * input.rate), difference = target - state.currentBaseMinor;
    if (!Number.isSafeInteger(target) || !difference) throw fail('No supported exchange adjustment is needed');
    const recordId = new mongoose.Types.ObjectId();
    const ledger = await LedgerService.postTransaction(orgId, String(recordId), 'BankCurrencyRevaluation', date, [
      { accountId: String(state.bank.chartOfAccountId), debit: Math.max(0, difference) / 100, credit: Math.max(0, -difference) / 100, nativeAmount: 0, nativeCurrency: state.bank.currency },
      await creditFxLine(orgId, -difference, true, session)
    ], { session, currency: state.base });
    return new BankValuation({ _id: recordId, orgId, bankId: id, currency: state.bank.currency, baseCurrency: state.base, date, rate: input.rate, nativeMinor: state.nativeMinor,
      currentBaseMinor: state.currentBaseMinor, targetBaseMinor: target, version: state.version, requestId: input.requestId, fingerprint, reason: input.reason.trim(), actorId, ledgerId: ledger._id }).save({ session });
  });
}
export async function reverseBankValuation(orgId: string, valuationId: string, actorId: string, reason: string) {
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 500) throw fail('Provide an exchange valuation reversal reason');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const row = await BankValuation.findOne({ _id: valuationId, orgId }).session(session);
    if (!row) throw fail('Bank valuation not found'); if (row.status === 'Reversed') return row;
    const { bank } = await bankContext(orgId, row.bankId, session), original = await LedgerEntry.findOne({ _id: row.ledgerId, orgId, status: 'Posted' }).session(session);
    const reversed = await BankValuation.find({ orgId, bankId: row.bankId, status: 'Reversed' }).session(session);
    const reversedIds = reversed.flatMap(entry => [entry.ledgerId, entry.reversal?.ledgerId]).filter(Boolean).map(value => new mongoose.Types.ObjectId(String(value)));
    if (!original || await LedgerEntry.exists({ orgId, _id: { $nin: [new mongoose.Types.ObjectId(String(row.ledgerId)), ...reversedIds] }, createdAt: { $gt: original.createdAt }, 'lines.accountId': { $in: [String(bank.chartOfAccountId), bank.chartOfAccountId] }, transactionType: { $ne: 'BankCurrencyRevaluationReversal' } }).session(session)) throw fail('Resolve later bank postings/valuations before reversing this closing valuation');
    const date = new Date(), ledger = await LedgerService.postTransaction(orgId, 'bank-valuation-reversal:' + valuationId, 'BankCurrencyRevaluationReversal', date,
      original.lines.map(line => ({ accountId: String(line.accountId), debit: line.credit, credit: line.debit, nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency })), { session, currency: original.currency, reversalOfId: original._id });
    row.status = 'Reversed'; row.reversal = { date, actorId, reason: reason.trim(), ledgerId: ledger._id }; return row.save({ session });
  });
}
