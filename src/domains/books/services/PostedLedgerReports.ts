import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { CurrencyService } from './currencyService';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
const minor = (amount: number) => {
  const value = Math.round(Number(amount) * 100);
  if (!Number.isSafeInteger(value) || Number(amount) < 0) throw fail('Reconcile invalid posted ledger amounts before reporting');
  return value;
};

export async function postedGeneralLedger(orgId: string, endDate?: Date) {
  const currency = await CurrencyService.getBaseCurrency(orgId);
  const cutoff = endDate ? new Date(endDate) : undefined;
  if (cutoff) {
    if (!Number.isFinite(+cutoff)) throw fail('Enter a valid report cutoff date');
    cutoff.setUTCHours(23, 59, 59, 999);
  }
  const [postings, accounts] = await Promise.all([
    LedgerEntry.find({ orgId, status: { $in: ['Posted', 'Void'] }, ...(cutoff ? { date: { $lte: cutoff } } : {}) }).sort({ date: 1, createdAt: 1, _id: 1 }).lean(),
    ChartOfAccount.find({ orgId }).lean()
  ]);
  const legacyVoids = postings.filter(posting => posting.status === 'Void');
  if (legacyVoids.length) {
    const reversals = await LedgerEntry.find({ orgId, status: 'Posted', transactionId: { $in: legacyVoids.map(posting => posting.transactionId + '_VOID') } }).lean();
    const signature = (lines: any[], reverse = false) => JSON.stringify(lines.map(line => [String(line.accountId),
      minor(reverse ? line.credit : line.debit), minor(reverse ? line.debit : line.credit), String(line.contactId || '')]).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))));
    for (const original of legacyVoids) {
      const matches = reversals.filter(reversal => reversal.transactionId === original.transactionId + '_VOID');
      if (matches.length !== 1 || matches[0].currency !== original.currency || new Date(matches[0].date) < new Date(original.date) ||
        signature(original.lines, true) !== signature(matches[0].lines)) throw fail('Reconcile the legacy void and reversal for ' + original.transactionId);
    }
  }
  const byId = new Map(accounts.map(account => [String(account._id), account]));
  const names = new Map<string, typeof accounts>();
  for (const account of accounts) names.set(account.accountName, [...(names.get(account.accountName) || []), account]);
  const running = new Map<string, number>();
  const entries: any[] = [];
  let debitTotal = 0, creditTotal = 0;
  for (const posting of postings) {
    if (posting.currency !== currency) throw fail('Reconcile ledger postings outside the company base currency before reporting');
    const dr = posting.lines.reduce((sum, line) => sum + minor(line.debit), 0);
    const cr = posting.lines.reduce((sum, line) => sum + minor(line.credit), 0);
    if (dr !== cr) throw fail('Reconcile unbalanced ledger posting ' + posting.transactionId);
    for (const [index, line] of posting.lines.entries()) {
      const ref = String(line.accountId);
      const matches = names.get(ref);
      const account = byId.get(ref) || (matches?.length === 1 ? matches[0] : undefined);
      if (!account) throw fail('Reconcile the unavailable or ambiguous ledger account ' + ref);
      const id = String(account._id), debit = minor(line.debit), credit = minor(line.credit);
      const balance = (running.get(id) || 0) + debit - credit;
      if (!Number.isSafeInteger(balance)) throw fail('The report balance exceeds the supported accounting range');
      running.set(id, balance); debitTotal += debit; creditTotal += credit;
      entries.push({ _id: String(posting._id) + ':' + index, ledgerEntryId: String(posting._id),
        lineIndex: index, cashFlowActivityType: line.cashFlowActivityType, cashFlowClassificationHistory: line.cashFlowClassificationHistory,
        date: new Date(posting.date).toISOString().slice(0, 10), accountId: id, accountCode: account.accountCode || '',
        accountName: account.accountName, accountType: account.accountType, transactionType: posting.transactionType,
        transactionId: posting.transactionId, transactionNumber: posting.transactionId, reference: posting.transactionId,
        description: line.description || '', contactId: line.contactId ? String(line.contactId) : undefined,
        debit: debit / 100, credit: credit / 100, runningBalance: balance / 100, currency,
        reversalOfId: posting.reversalOfId ? String(posting.reversalOfId) : undefined });
    }
  }
  return { currency, totalDebit: debitTotal / 100, totalCredit: creditTotal / 100, netMovement: (debitTotal - creditTotal) / 100,
    entries, transactions: entries, basis: 'Posted ledger' };
}

export async function postedTrialBalance(orgId: string, startDate?: Date, endDate?: Date) {
  const ledger = await postedGeneralLedger(orgId, endDate);
  const start = startDate ? new Date(startDate) : undefined;
  if (start) { if (!Number.isFinite(+start)) throw fail('Enter a valid report start date'); start.setUTCHours(0, 0, 0, 0); }
  if (start && endDate && start > new Date(endDate)) throw fail('The report start date must precede its cutoff');
  const grouped = new Map<string, any>();
  for (const row of ledger.entries) {
    const account = grouped.get(row.accountId) || { accountId: row.accountId, accountCode: row.accountCode,
      accountName: row.accountName, accountType: row.accountType, openingMinor: 0, activityDebitMinor: 0, activityCreditMinor: 0 };
    if (start && new Date(row.date) < start) account.openingMinor += minor(row.debit) - minor(row.credit);
    else { account.activityDebitMinor += minor(row.debit); account.activityCreditMinor += minor(row.credit); }
    grouped.set(row.accountId, account);
  }
  const accounts = [...grouped.values()].map(account => {
    const net = account.openingMinor + account.activityDebitMinor - account.activityCreditMinor;
    return { accountId: account.accountId, accountCode: account.accountCode, accountName: account.accountName, accountType: account.accountType,
      openingBalance: account.openingMinor / 100, activityDebit: account.activityDebitMinor / 100, activityCredit: account.activityCreditMinor / 100,
      debit: Math.max(net, 0) / 100, credit: Math.max(-net, 0) / 100, netBalance: net / 100 };
  });
  const debit = accounts.reduce((sum, account) => sum + minor(account.debit), 0), credit = accounts.reduce((sum, account) => sum + minor(account.credit), 0);
  return { currency: ledger.currency, totalDebit: debit / 100, totalCredit: credit / 100, difference: Math.abs(debit - credit) / 100,
    accounts, rows: accounts, items: accounts, basis: ledger.basis };
}

function accountClass(type: string): 'Asset' | 'Liability' | 'Equity' | 'Income' | 'Expense' {
  if (/expense|cost.*goods sold/i.test(type)) return 'Expense';
  if (/income|revenue/i.test(type)) return 'Income';
  if (/liabil|payable|credit.?card|loan|debt/i.test(type)) return 'Liability';
  if (/equity|capital stock/i.test(type)) return 'Equity';
  if (/asset|receivable|bank|cash|stock|inventory|work in progress|investment|payment clearing/i.test(type)) return 'Asset';
  throw fail('Classify the chart account type before financial reporting: ' + type);
}

export async function postedProfitAndLoss(orgId: string, startDate?: Date, endDate?: Date) {
  const ledger = await postedGeneralLedger(orgId, endDate);
  const start = startDate ? new Date(startDate) : undefined;
  if (start && !Number.isFinite(+start)) throw fail('Enter a valid report start date');
  start?.setUTCHours(0, 0, 0, 0);
  if (start && endDate && start > new Date(endDate)) throw fail('The report start date must precede its cutoff');
  const grouped = new Map<string, any>();
  for (const row of ledger.entries) {
    if ((start && new Date(row.date) < start) || /^YearEndClosing/.test(row.transactionType)) continue;
    const classification = accountClass(row.accountType);
    if (!['Income', 'Expense'].includes(classification)) continue;
    const account = grouped.get(row.accountId) || { accountId: row.accountId, accountCode: row.accountCode, accountName: row.accountName,
      accountType: row.accountType, category: classification === 'Income' ? 'Operating Income' : /cost.*goods sold/i.test(row.accountType) ? 'Cost of Goods Sold' : 'Operating Expenses', minor: 0 };
    account.minor += classification === 'Income' ? minor(row.credit) - minor(row.debit) : minor(row.debit) - minor(row.credit);
    grouped.set(row.accountId, account);
  }
  const accounts = [...grouped.values()].map(({ minor: amount, ...account }) => ({ ...account, amount: amount / 100, balance: amount / 100 }));
  const section = (category: string) => {
    const selected = accounts.filter(account => account.category === category);
    const breakdown: Record<string, number> = {};
    for (const account of selected) breakdown[account.accountName] = (breakdown[account.accountName] || 0) + account.amount;
    return { total: selected.reduce((sum, account) => sum + Math.round(account.amount * 100), 0) / 100, breakdown };
  };
  const operatingIncome = section('Operating Income'), costOfGoodsSold = section('Cost of Goods Sold'), operatingExpenses = section('Operating Expenses');
  const detail = (category: string) => accounts.filter(account => account.category === category).map(account => ({ ...account, code: account.accountCode }));
  const grossProfit = Math.round((operatingIncome.total - costOfGoodsSold.total) * 100) / 100;
  return { currency: ledger.currency, basis: ledger.basis, operatingIncome, costOfGoodsSold, operatingExpenses,
    grossProfit, netProfit: Math.round((grossProfit - operatingExpenses.total) * 100) / 100, accounts,
    details: { revenueAccounts: detail('Operating Income'), cogsAccounts: detail('Cost of Goods Sold'), expenseAccounts: detail('Operating Expenses') } };
}

export async function postedBalanceSheet(orgId: string, endDate?: Date) {
  const ledger = await postedGeneralLedger(orgId, endDate);
  const grouped = new Map<string, any>();
  let unclosedEarnings = 0;
  for (const row of ledger.entries) {
    const category = accountClass(row.accountType), net = minor(row.debit) - minor(row.credit);
    if (category === 'Income' || category === 'Expense') { unclosedEarnings -= net; continue; }
    const account = grouped.get(row.accountId) || { accountId: row.accountId, accountCode: row.accountCode,
      accountName: row.accountName, accountType: row.accountType, category, subCategory: row.accountType, minor: 0 };
    account.minor += category === 'Asset' ? net : -net;
    grouped.set(row.accountId, account);
  }
  const accounts: any[] = [...grouped.values()].map(({ minor: amount, ...account }) => ({ ...account, balance: amount / 100 }));
  const total = (predicate: (account: any) => boolean) => accounts.filter(predicate).reduce((sum, account) => sum + Math.round(account.balance * 100), 0) / 100;
  const totalAssets = total(account => account.category === 'Asset'), totalLiabilities = total(account => account.category === 'Liability');
  const ownerEquity = total(account => account.category === 'Equity'), retainedEarnings = unclosedEarnings / 100;
  if (unclosedEarnings) accounts.push({ accountId: 'derived-unclosed-earnings', accountCode: '', accountName: 'Unclosed earnings from posted income and expenses',
    accountType: 'Equity', category: 'Equity', subCategory: 'Unclosed Earnings', balance: retainedEarnings, derived: true });
  const fixedAssets = total(account => account.category === 'Asset' && /fixed|non.current|intangible|work in progress|investment|^other asset$|deferred tax/i.test(account.accountType));
  const longTermLiabilities = total(account => account.category === 'Liability' && /non.current|deferred tax/i.test(account.accountType));
  const totalEquity = Math.round((ownerEquity + retainedEarnings) * 100) / 100;
  const totalLiabilitiesAndEquity = Math.round((totalLiabilities + totalEquity) * 100) / 100;
  return { currency: ledger.currency, basis: ledger.basis, totalAssets, totalLiabilities, totalEquity, totalLiabilitiesAndEquity,
    difference: Math.round((totalAssets - totalLiabilitiesAndEquity) * 100) / 100,
    assets: { total: totalAssets, currentAssets: Math.round((totalAssets - fixedAssets) * 100) / 100, fixedAssets,
      cashAndCashEquivalents: total(account => account.category === 'Asset' && /bank|cash/i.test(account.accountType)),
      accountsReceivable: total(account => account.accountType === 'Accounts Receivable'),
      inventoryAsset: total(account => /^(stock|inventory|inventory asset)$/i.test(account.accountType)), accounts: accounts.filter(account => account.category === 'Asset') },
    liabilities: { total: totalLiabilities, currentLiabilities: Math.round((totalLiabilities - longTermLiabilities) * 100) / 100, longTermLiabilities,
      accountsPayable: total(account => account.accountType === 'Accounts Payable'), accounts: accounts.filter(account => account.category === 'Liability') },
    equity: { total: totalEquity, ownerEquity, retainedEarnings, accounts: accounts.filter(account => account.category === 'Equity') }, accounts };
}

export async function postedCashFlow(orgId: string, startDate?: Date, endDate?: Date) {
  const ledger = await postedGeneralLedger(orgId, endDate);
  const start = startDate ? new Date(startDate) : undefined;
  if (start && !Number.isFinite(+start)) throw fail('Enter a valid report start date');
  start?.setUTCHours(0, 0, 0, 0);
  if (start && endDate && start > new Date(endDate)) throw fail('The report start date must precede its cutoff');
  const transactions = new Map<string, any[]>();
  for (const row of ledger.entries) transactions.set(row.ledgerEntryId, [...(transactions.get(row.ledgerEntryId) || []), row]);
  let opening = 0, movement = 0;
  const items: any[] = [];
  for (const lines of transactions.values()) {
    const cash = lines.filter(line => /bank|cash/i.test(line.accountType));
    if (!cash.length) continue;
    const delta = cash.reduce((sum, line) => sum + minor(line.debit) - minor(line.credit), 0);
    if (start && new Date(lines[0].date) < start) { opening += delta; continue; }
    movement += delta;
    if (!delta) continue; // A transfer between company cash accounts has no external cash flow.
    for (const line of lines.filter(row => !cash.includes(row))) {
      const amount = minor(line.credit) - minor(line.debit);
      if (!amount) continue;
      const type = line.accountType;
      const activityType = line.cashFlowActivityType || (/equity|non.current liability|loan|debt/i.test(type) ? 'Financing' :
        /fixed|non.current asset|intangible|work in progress|investment/i.test(type) ? 'Investing' :
        /accounts payable|accounts receivable|other current asset|other current liability/i.test(type) && !/^(PaymentReceived|CreditNoteRefund)/.test(line.transactionType) ? 'Unclassified' : 'Operating');
      items.push({ ...line, activityType, inflow: Math.max(amount, 0) / 100, outflow: Math.max(-amount, 0) / 100, netAmount: amount / 100 });
    }
  }
  const section = (type: string) => { const selected = items.filter(item => item.activityType === type); return {
    total: selected.reduce((sum, item) => sum + Math.round(item.netAmount * 100), 0) / 100, items: selected }; };
  return { currency: ledger.currency, basis: ledger.basis, beginningCash: opening / 100, netCashFlow: movement / 100,
    endingCash: (opening + movement) / 100, operations: section('Operating'), investing: section('Investing'), financing: section('Financing'),
    unclassified: section('Unclassified'), requiresClassification: items.some(item => item.activityType === 'Unclassified'), items, accounts: items };
}
