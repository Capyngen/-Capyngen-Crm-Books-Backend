import mongoose, { type ClientSession } from 'mongoose';
import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { CurrencyService } from './currencyService';
import { creditFxLine } from './VendorCreditCurrency';
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
/** Settle an actual native movement against the existing monetary carrying pool.
 * The original spot value stays in the source; only the bank carrying line and
 * its proven realized/unrealized exchange transfer change here. */
export async function settleNativeBankLines(orgId: string, lines: any[], date: Date, session: ClientSession) {
  const base = await CurrencyService.getBaseCurrency(orgId), seen = new Set<string>();
  for (const line of [...lines]) {
    if (!line.nativeCurrency || line.nativeCurrency === base || !line.nativeAmount) continue;
    if (seen.has(line.accountId)) throw fail('Combine actual native bank movements per account before settlement');
    seen.add(line.accountId);
    const account = await ChartOfAccount.findOne({ _id: line.accountId, orgId, status: 'Active', accountType: { $in: ['Bank', 'Cash', 'Bank Account', 'Cash Account', 'Cash and Bank'] } }).session(session);
    if (!account || account.currency !== line.nativeCurrency) throw fail('Native bank movement must match its actual active chart currency');
    const entries = await LedgerEntry.find({ orgId, status: 'Posted', 'lines.accountId': { $in: [line.accountId, new mongoose.Types.ObjectId(line.accountId)] } }).session(session).lean();
    if (entries.some(entry => entry.currency !== base || entry.date.toISOString().slice(0, 10) > date.toISOString().slice(0, 10))) throw fail('Reconcile later bank postings before backdating a native-currency settlement');
    const bankLines = entries.flatMap(entry => entry.lines.filter(row => String(row.accountId) === line.accountId));
    if (bankLines.some(row => row.nativeCurrency !== line.nativeCurrency || typeof row.nativeAmount !== 'number')) throw fail('Recover actual historical native bank snapshots before settling this currency pool');
    const native = bankLines.reduce((sum, row) => sum + Math.round(row.nativeAmount! * 100), 0), carrying = bankLines.reduce((sum, row) => sum + Math.round(row.debit * 100) - Math.round(row.credit * 100), 0);
    const movement = Math.round(line.nativeAmount * 100), spot = Math.round((line.debit || 0) * 100) - Math.round((line.credit || 0) * 100);
    if (!native && carrying || native && carrying && Math.sign(native) !== Math.sign(carrying)) throw fail('Review inconsistent native/base bank balances with a closing valuation before settlement');
    if (!native || Math.sign(native) === Math.sign(movement)) continue;
    const disposed = Math.min(Math.abs(native), Math.abs(movement));
    const oldPortion = disposed === Math.abs(native) ? carrying : Math.round(carrying * disposed / Math.abs(native));
    const remainingMovement = Math.abs(movement) - disposed;
    const remainderSpot = remainingMovement ? Math.round(spot * remainingMovement / Math.abs(movement)) : 0;
    const delta = -oldPortion + remainderSpot;
    const valuationPool = entries.filter(entry => ['BankCurrencyRevaluation', 'BankCurrencyRevaluationReversal'].includes(entry.transactionType)).flatMap(entry => entry.lines.filter(row => String(row.accountId) === line.accountId)).reduce((sum, row) => sum + Math.round(row.debit * 100) - Math.round(row.credit * 100), 0)
      - bankLines.reduce((sum, row) => sum + (row.releasedBankUnrealizedMinor || 0), 0);
    const released = disposed === Math.abs(native) ? valuationPool : Math.round(valuationPool * disposed / Math.abs(native));
    if (![delta, released, spot].every(Number.isSafeInteger)) throw fail('Native bank carrying value exceeds supported precision');
    line.debit = Math.max(0, delta) / 100; line.credit = Math.max(0, -delta) / 100; line.releasedBankUnrealizedMinor = released;
    const realizedDebit = spot - delta - released;
    if (realizedDebit) lines.push(await creditFxLine(orgId, realizedDebit, false, session));
    if (released) lines.push(await creditFxLine(orgId, released, true, session));
  }
}
