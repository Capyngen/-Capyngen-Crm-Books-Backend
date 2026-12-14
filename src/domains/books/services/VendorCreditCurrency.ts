import mongoose, { type ClientSession } from 'mongoose';
import { CurrencyService } from './currencyService';
import CurrencyAdjustment from '../models/CurrencyAdjustment';
import { ChartOfAccount } from '../models/ChartOfAccount';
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
  if (bill.currency === base) return 1;
  const adjustment = await CurrencyAdjustment.findOne({ orgId, adjustedCurrency: bill.currency, status: { $ne: 'Reversed' }, 'details.transactionId': String(bill._id) }).sort({ adjustmentDate: -1, _id: -1 }).session(session);
  if (adjustment && +new Date(adjustment.adjustmentDate) > +date) throw fail('Resolve later currency revaluation before this settlement');
  const rate = adjustment ? adjustment.newExchangeRate : bill.exchangeRate;
  creditBaseMinor(1, rate);
  return rate;
}
export async function creditFxLine(orgId: string, signedDebitMinor: number, unrealized: boolean, session: ClientSession) {
  if (!Number.isSafeInteger(signedDebitMinor)) throw fail('Exchange difference exceeds the supported accounting range');
  const name = unrealized ? 'Unrealized Exchange Gain/Loss' : 'Realized Exchange Gain/Loss';
  const accounts = await ChartOfAccount.find({ orgId, status: 'Active', $or: [{ systemAccountType: name }, { accountName: name }] }).session(session);
  if (accounts.length > 1) throw fail('Reconcile ambiguous exchange account mapping');
  if (accounts[0] && !['Expense', 'Other Expense', 'Income', 'Other Income'].includes(accounts[0].accountType)) throw fail('Configure an income or expense exchange-difference account');
  const account = accounts[0] || await new ChartOfAccount({ orgId, accountName: name, accountType: 'Expense', systemAccountType: name, status: 'Active', isSystemAccount: true }).save({ session });
  return { accountId: String(account._id), debit: Math.max(0, signedDebitMinor) / 100, credit: Math.max(0, -signedDebitMinor) / 100 };
}
