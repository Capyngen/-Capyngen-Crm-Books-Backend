import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import BankAccount from '../models/BankAccount';
import { BankStatementLine } from '../models/BankStatementLine';
import { ChartOfAccount } from '../models/ChartOfAccount';
import LedgerEntry from '../models/LedgerEntry';
import { LedgerService } from './ledgerService';
import { CurrencyService } from './currencyService';
import { lockAccountingState } from './accountingState';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
export async function saveBankAccount(orgId: string, id: string | undefined, input: Record<string, any>) {
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const base = await CurrencyService.getBaseCurrency(orgId);
    let bank = id ? await BankAccount.findOne({ _id: id, orgId }).session(session) : null;
    if (id && !bank) throw fail('Bank account not found in this workspace');
    if (Object.keys(input).some(field => ['orgId', 'companyId', '_id', 'currentBalance', 'reconciledBalance', 'unreconciledBalance'].includes(field))) throw fail('Provide bank details; statement and financial balances are calculated by their workflows');
    if (bank) {
      for (const field of ['chartOfAccountId', 'openingBalance', 'accountType', 'currency']) {
        if (input[field] !== undefined && String(input[field]) !== String(bank.get(field))) throw fail('Use opening-balance reconciliation or a new bank account to change its financial setup');
      }
      if (input.openingBalanceDate && +new Date(input.openingBalanceDate) !== +new Date(bank.openingBalanceDate)) throw fail('The opening-balance date retains its posted history');
    }
    const name = String(input.accountName ?? bank?.accountName ?? '').trim();
    if (!name || name.length > 150) throw fail('Enter a bank account name of at most 150 characters');
    if (await BankAccount.exists({ orgId, accountName: name, ...(bank ? { _id: { $ne: bank._id } } : {}) }).collation({ locale: 'en', strength: 2 }).session(session)) throw fail('Use a unique bank account name');
    if (!bank) {
      const currency = String(input.currency || base).toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) throw fail('Enter the actual bank currency');
      const type = input.accountType || 'Checking';
      if (!['Checking', 'Savings', 'Current', 'CreditCard', 'Cash', 'Overdraft'].includes(type)) throw fail('Select a valid bank account type');
      const balance = Number(input.openingBalance ?? 0), date = new Date(input.openingBalanceDate || Date.now());
      if (!Number.isSafeInteger(Math.round(balance * 100)) || Math.abs(balance * 100 - Math.round(balance * 100)) > 1e-6 || !Number.isFinite(+date)) throw fail('Enter a valid opening balance and date');
      const bankId = new mongoose.Types.ObjectId();
      const expectedType = type === 'CreditCard' ? 'Credit Card' : type === 'Cash' ? 'Cash' : 'Bank';
      let chart;
      if (input.chartOfAccountId) chart = await ChartOfAccount.findOne({ _id: input.chartOfAccountId, orgId, status: 'Active', accountType: expectedType }).session(session);
      else {
        if (await ChartOfAccount.exists({ orgId, accountName: 'Bank - ' + name }).session(session)) throw fail('Link the existing bank chart account explicitly');
        chart = await new ChartOfAccount({ orgId, accountName: 'Bank - ' + name, accountType: expectedType, currency, status: 'Active' }).save({ session });
      }
      if (!chart || (chart.currency && chart.currency !== currency)) throw fail('Select an active company ledger account with the matching type and currency');
      if (await BankAccount.exists({ orgId, chartOfAccountId: { $in: [String(chart._id), chart._id] } }).session(session)) throw fail('This chart account already belongs to another bank account');
      bank = new BankAccount({ _id: bankId, orgId, accountName: name, accountType: type, currency, chartOfAccountId: chart._id,
        openingBalance: Math.round(balance * 100) / 100, openingBalanceDate: date, currentBalance: balance, reconciledBalance: balance, unreconciledBalance: 0 });
      const exchangeRate = await CurrencyService.getExchangeRate(orgId, currency, date);
      bank.set('openingExchangeRate', exchangeRate); bank.set('openingBaseBalance', Math.round(balance * exchangeRate * 100) / 100);
      if (date > new Date()) throw fail('Bank opening cannot be future dated');
      if (balance && await LedgerEntry.exists({ orgId, 'lines.accountId': { $in: [String(chart._id), chart._id] } }).session(session)) throw fail('This chart already has financial history; use reviewed opening reconciliation instead of posting another bank opening');
      if (balance) {
        const offsets = await ChartOfAccount.find({ orgId, accountName: 'Opening Balance Offset' }).limit(2).session(session);
        if (offsets.length > 1 || (offsets[0] && (offsets[0].accountType !== 'Equity' || offsets[0].status !== 'Active'))) throw fail('Configure a unique active opening-balance equity account');
        const equity = offsets[0] || await new ChartOfAccount({ _id: new mongoose.Types.ObjectId(createHash('sha256').update(orgId + ':bank-opening-equity').digest('hex').slice(0, 24)), orgId,
          accountName: 'Opening Balance Offset', accountType: 'Equity', status: 'Active', isSystemAccount: true }).save({ session });
        const signed = (type === 'CreditCard' ? -1 : 1) * Math.round(bank.openingBalance * exchangeRate * 100) / 100;
        await LedgerService.postTransaction(orgId, String(bankId), 'BankOpeningBalance', date, [
          { accountId: String(chart._id), nativeAmount: (type === 'CreditCard' ? -1 : 1) * bank.openingBalance, nativeCurrency: currency, debit: Math.max(signed, 0), credit: Math.max(-signed, 0) },
          { accountId: String(equity._id), debit: Math.max(-signed, 0), credit: Math.max(signed, 0) }
        ], { session, currency: base });
      }
    }
    bank.accountName = name;
    for (const field of ['accountNumber', 'bankName', 'ifscCode', 'swiftCode', 'branch']) if (input[field] !== undefined) bank.set(field, String(input[field]));
    if (input.feedSource !== undefined) {
      if (!['Manual', 'CSV'].includes(input.feedSource)) throw fail('Use manual or CSV statement import');
      bank.feedSource = input.feedSource;
    }
    if (input.status !== undefined) {
      if (!['Active', 'Inactive'].includes(input.status)) throw fail('Select an active or inactive bank status');
      if (bank.status !== input.status) await ChartOfAccount.updateOne({ _id: bank.chartOfAccountId, orgId }, { $set: { status: input.status } }, { session });
      bank.status = input.status;
    }
    if (input.isPrimary !== undefined) {
      if (typeof input.isPrimary !== 'boolean') throw fail('Enter a valid primary-bank selection');
      if (input.isPrimary) await BankAccount.updateMany({ orgId, _id: { $ne: bank._id } }, { $set: { isPrimary: false } }, { session });
      if (input.isPrimary && bank.status !== 'Active') throw fail('Only an active bank account can be primary');
      bank.isPrimary = input.isPrimary;
    }
    if (bank.status === 'Inactive') bank.isPrimary = false;
    return bank.save({ session });
  });
}

export async function removeUnusedBankAccount(orgId: string, id: string) {
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const bank = await BankAccount.findOne({ _id: id, orgId }).session(session);
    if (!bank) throw fail('Bank account not found');
    if (bank.openingBalance || await BankStatementLine.exists({ orgId, bankAccountId: id }).session(session) ||
      await LedgerEntry.exists({ orgId, 'lines.accountId': { $in: [String(bank.chartOfAccountId), bank.chartOfAccountId] } }).session(session)) throw fail('Deactivate a bank account with financial or statement history');
    await bank.deleteOne({ session });
  });
}
