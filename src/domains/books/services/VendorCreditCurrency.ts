import { systemAccount } from './systemAccounts';
import mongoose, { type ClientSession } from 'mongoose';
import { CurrencyService } from './currencyService';
import CurrencyAdjustment from '../models/CurrencyAdjustment';
import { purchaseAmountMinor } from './PurchaseMatchLedger';
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
export function creditBaseMinor(amountMinor: number, rate: number) {
  const value = Math.round(amountMinor * rate);
  if (!Number.isFinite(rate) || rate <= 0 || !Number.isSafeInteger(value) || value < 0) throw fail('Reconcile the saved exchange-rate snapshot');
  return value;
}
export function basePortion(balanceMinor: number, amountMinor: number, rate: number) {
  if (amountMinor < 0 || amountMinor > balanceMinor) throw fail('Settlement exceeds its actual remaining native amount');
  return creditBaseMinor(balanceMinor, rate) - creditBaseMinor(balanceMinor - amountMinor, rate);
}
export async function billCurrentRate(orgId: string, bill: any, date: Date, session: ClientSession) {
  const base = await CurrencyService.getBaseCurrency(orgId);
  if (!bill.currency || bill.currency === base) return 1; // Documents saved before currencies were recorded are in the base currency.
  const adjustment = await CurrencyAdjustment.findOne({ orgId, adjustedCurrency: bill.currency, status: { $ne: 'Reversed' }, 'details.transactionId': String(bill._id) }).sort({ adjustmentDate: -1, _id: -1 }).session(session);
  if (adjustment && +new Date(adjustment.adjustmentDate) > +date) throw fail('Resolve later currency revaluation before this settlement');
  const rate = adjustment ? adjustment.newExchangeRate : bill.exchangeRate;
  creditBaseMinor(1, rate);
  return rate;
}
export async function creditFxLine(orgId: string, signedDebitMinor: number, unrealized: boolean, session: ClientSession) {
  if (!Number.isSafeInteger(signedDebitMinor)) throw fail('Exchange difference exceeds the supported accounting range');
  const name = unrealized ? 'Unrealized Exchange Gain/Loss' : 'Realized Exchange Gain/Loss';
  const accountId = await systemAccount(orgId, name, 'Expense', session, ['Expense', 'Other Expense', 'Income', 'Other Income']);
  return { accountId, debit: Math.max(0, signedDebitMinor) / 100, credit: Math.max(0, -signedDebitMinor) / 100 };
}
