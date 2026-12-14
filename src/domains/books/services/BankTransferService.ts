import { settleNativeBankLines } from './BankNativeSettlement';
import { CurrencyService } from './currencyService';
import { creditBaseMinor, creditFxLine } from './VendorCreditCurrency';
import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import LedgerEntry from '../models/LedgerEntry';
import { BankStatementLine } from '../models/BankStatementLine';
import { bankContext } from './BankReconciliationService';
import { LedgerService } from './ledgerService';
import { lockAccountingState } from './accountingState';

const schema = new mongoose.Schema({
  orgId: { type: String, required: true }, number: { type: String, required: true }, sourceBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BankAccount', required: true },
  destinationBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BankAccount', required: true }, amount: { type: Number, required: true }, currency: String, destinationAmount: Number, sourceCurrency: String, destinationCurrency: String, postingTotalMinor: Number, sourceBaseMinor: Number, destinationBaseMinor: Number,
  date: { type: Date, required: true }, notes: String, actor: String, requestId: String, requestHash: String,
  ledgerEntryId: mongoose.Schema.Types.ObjectId, status: { type: String, enum: ['Posted', 'Reversed'], default: 'Posted' },
  reversal: { date: Date, reason: String, actor: String, ledgerEntryId: mongoose.Schema.Types.ObjectId }
}, { timestamps: true });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
export const BankTransfer = mongoose.models.BankTransfer || mongoose.model('BankTransfer', schema);
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });

/** Record a transfer already made outside ERP. This does not initiate a bank payment. */
export async function recordBankTransfer(orgId: string, input: any, actor: string) {
  const amount = Number(input.amount), date = new Date(input.date);
  if (!Number.isSafeInteger(Math.round(amount * 100)) || amount <= 0 || !/^\d+(?:\.\d{1,2})?$/.test(String(input.amount)) ||
    !Number.isFinite(+date) || typeof input.requestId !== 'string' || !/^[\w-]{1,100}$/.test(input.requestId)) throw fail('Enter a positive transfer amount, date and request ID');
  const source = String(input.sourceBankId || ''), destination = String(input.destinationBankId || '');
  if (source === destination) throw fail('Select two different company bank accounts');
  const notes = String(input.notes || '');
  if (notes.length > 500) throw fail('Keep transfer notes within 500 characters');
  const hash = createHash('sha256').update(JSON.stringify([source, destination, Math.round(amount * 100), date.toISOString(), notes, input.destinationAmount])).digest('hex');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const existing = await BankTransfer.findOne({ orgId, requestId: input.requestId }).session(session);
    if (existing) { if (existing.requestHash !== hash) throw fail('This transfer request ID belongs to another transfer'); return existing; }
    const from = await bankContext(orgId, source, session), to = await bankContext(orgId, destination, session);
    if (String(from.account._id) === String(to.account._id)) throw fail('Source and destination must have separate ledger accounts');
    const id = new mongoose.Types.ObjectId();
    if (date > new Date()) throw fail('Transfer cannot be future dated');
    const destinationAmount = from.bank.currency === to.bank.currency ? amount : Number(input.destinationAmount);
    if (!Number.isFinite(destinationAmount) || destinationAmount <= 0 || Math.abs(destinationAmount * 100 - Math.round(destinationAmount * 100)) > 1e-6) throw fail('Enter the actual destination amount in its bank currency');
    const fromBase = creditBaseMinor(Math.round(amount * 100), await CurrencyService.getExchangeRate(orgId, from.bank.currency, date));
    const toBase = creditBaseMinor(Math.round(destinationAmount * 100), await CurrencyService.getExchangeRate(orgId, to.bank.currency, date));
    const lines: any[] = [{ accountId: String(to.account._id), debit: toBase / 100, nativeAmount: destinationAmount, nativeCurrency: to.bank.currency }, { accountId: String(from.account._id), credit: fromBase / 100, nativeAmount: -amount, nativeCurrency: from.bank.currency }];
    if (fromBase !== toBase) lines.push(await creditFxLine(orgId, fromBase - toBase, false, session));
    await settleNativeBankLines(orgId, lines, date, session);
    const ledger = await LedgerService.postTransaction(orgId, String(id), 'BankTransfer', date, lines, { session, currency: from.base });
    return new BankTransfer({ _id: id, orgId, number: 'BT-' + String(id).slice(-12).toUpperCase(), sourceBankId: source, destinationBankId: destination,
      amount, destinationAmount, sourceCurrency: from.bank.currency, destinationCurrency: to.bank.currency, sourceBaseMinor: fromBase, destinationBaseMinor: toBase, postingTotalMinor: lines.reduce((sum, line) => sum + Math.round((line.debit || 0) * 100), 0), currency: from.base, date, notes, actor, requestId: input.requestId, requestHash: hash, ledgerEntryId: ledger._id, status: 'Posted' }).save({ session });
  });
}

export async function reverseBankTransfer(orgId: string, id: string, reason: string, actor: string) {
  if (!reason.trim() || reason.length > 500 || !mongoose.isValidObjectId(id)) throw fail('Select a transfer and enter a reversal reason');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const transfer = await BankTransfer.findOne({ _id: id, orgId }).session(session);
    if (!transfer) throw fail('Bank transfer not found in this workspace');
    if (transfer.status === 'Reversed') return transfer;
    if (await BankStatementLine.exists({ orgId, $or: [{ matchedLedgerEntryId: transfer.ledgerEntryId }, { 'matchAllocations.ledgerEntryId': transfer.ledgerEntryId }], reconciliationStatus: 'Reconciled' }).session(session)) throw fail('Unmatch the transfer bank-statement lines before recording a correction');
    const original = await LedgerEntry.findOne({ _id: transfer.ledgerEntryId, orgId, transactionType: 'BankTransfer', status: 'Posted' }).session(session);
    if (original && (original.currency !== transfer.currency || original.lines.length < 2 ||
      Math.round(original.lines.reduce((sum, line) => sum + line.debit, 0) * 100) !== (transfer.postingTotalMinor ?? Math.round(transfer.amount * 100)) ||
      Math.round(original.lines.reduce((sum, line) => sum + line.credit, 0) * 100) !== (transfer.postingTotalMinor ?? Math.round(transfer.amount * 100)))) throw fail('Reconcile the original transfer ledger before reversal');
    const date = new Date();
    if (!original || date < new Date(original.date)) throw fail('The original posted transfer is unavailable or future dated');
    const ledger = await LedgerService.postTransaction(orgId, id + '_REVERSAL', 'BankTransferReversal', date,
      original.lines.map(line => ({ accountId: String(line.accountId), nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency, releasedBankUnrealizedMinor: line.releasedBankUnrealizedMinor !== undefined ? -line.releasedBankUnrealizedMinor : undefined, debit: line.credit, credit: line.debit })),
      { session, currency: original.currency, reversalOfId: original._id as mongoose.Types.ObjectId });
    transfer.status = 'Reversed'; transfer.reversal = { date, reason: reason.trim(), actor, ledgerEntryId: ledger._id };
    return transfer.save({ session });
  });
}
