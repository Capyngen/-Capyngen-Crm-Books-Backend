import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { classifyCashFlow } from '../domains/books/services/CashFlowClassification';
import TransactionLock from '../domains/books/models/TransactionLock';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import { LedgerService } from '../domains/books/services/ledgerService';
import { postedGeneralLedger, postedTrialBalance, postedProfitAndLoss, postedBalanceSheet, postedCashFlow } from '../domains/books/services/PostedLedgerReports';
import { receiptAmounts } from '../domains/billing/services/ReceiptAmounts';
import { AdvancedReportsService } from '../domains/books/services/advancedReportsService';

test('receipt cash amounts use actual withholding, charges and booking rate', () => {
  assert.deepEqual(receiptAmounts({ amount: 50, taxAmount: 5, bankCharges: 1, exchangeRate: 95, baseTotal: 4750, settlementVersion: 1 }), {
    grossAmount: 50, withholding: 5, bankCharges: 1, netDeposit: 44, baseGrossAmount: 4750, baseWithholding: 475, baseBankCharges: 95, baseNetDeposit: 4180
  });
  assert.throws(() => receiptAmounts({ amount: 10, bankCharges: 11 }), /deductions/);
});

const uri = process.env.ERP_TEST_MONGO_URI;
test('posted ledger reports retain reversals, date cutoffs and opening balances without synthetic accounts', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_ledger_reports_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    const [bank, equity] = await ChartOfAccount.create([
      { orgId, accountName: 'QA Bank', accountType: 'Bank' }, { orgId, accountName: 'QA Equity', accountType: 'Equity' }
    ]);
    const original = await LedgerService.postTransaction(orgId, 'qa-opening', 'Manual Journal', new Date('2026-11-01'), [
      { accountId: String(bank._id), debit: 100 }, { accountId: String(equity._id), credit: 100 }
    ]);
    await LedgerService.postTransaction(orgId, 'qa-reversal', 'Manual Journal Reversal', new Date('2026-12-01'), [
      { accountId: String(bank._id), credit: 100 }, { accountId: String(equity._id), debit: 100 }
    ], { reversalOfId: original._id as mongoose.Types.ObjectId });
    const asOf = await postedTrialBalance(orgId, undefined, new Date('2026-11-30'));
    assert.equal(asOf.totalDebit, 100); assert.equal(asOf.totalCredit, 100); assert.equal(asOf.difference, 0);
    const december = await postedTrialBalance(orgId, new Date('2026-12-01'), new Date('2026-12-31'));
    const cash = december.accounts.find(row => row.accountId === String(bank._id));
    assert.equal(cash?.openingBalance, 100); assert.equal(cash?.activityCredit, 100); assert.equal(cash?.netBalance, 0);
    const gl = await postedGeneralLedger(orgId);
    assert.equal(gl.entries.length, 4); assert.equal(gl.totalDebit, 200); assert.equal(gl.totalCredit, 200);
    assert.equal(gl.entries.filter(row => row.accountId === String(bank._id)).at(-1)?.runningBalance, 0);
    assert.equal(gl.entries.at(-1)?.reversalOfId, String(original._id));
    const journalReport = await AdvancedReportsService.getJournalReport(orgId);
    assert.equal(journalReport.totalJournals, 2);
    assert.equal(journalReport.totalDebit, gl.totalDebit);
    assert.equal(journalReport.totalCredit, gl.totalCredit);
    assert.equal(journalReport.entries.length, gl.entries.length);
    assert.equal(journalReport.journals[0]._id, String(original._id));
    assert.equal(journalReport.journals[0].lineItems[0].accountId, String(bank._id));
    assert.equal(journalReport.entries[0].journalNumber, 'qa-opening');
    assert.equal(journalReport.entries.at(-1)?.reversalOfId, String(original._id));
    await LedgerEntry.create({ orgId: 'other-company', transactionId: 'qa-other', transactionType: 'Invoice', date: new Date(), lines: [] });
    assert.equal((await postedGeneralLedger(orgId)).entries.length, 4);
    const generic = await LedgerService.postTransaction(orgId, 'qa-generic-void', 'Invoice', new Date('2026-11-02'), [
      { accountId: String(bank._id), debit: 50 }, { accountId: String(equity._id), credit: 50 }
    ]);
    const voided = await Promise.all([LedgerService.voidTransaction(orgId, 'qa-generic-void', new Date('2026-12-02')), LedgerService.voidTransaction(orgId, 'qa-generic-void', new Date('2026-12-02'))]);
    assert.equal(String(voided[0]?._id), String(voided[1]?._id));
    assert.equal((await LedgerEntry.findById(generic._id))?.status, 'Posted');
    assert.equal((await postedTrialBalance(orgId)).totalDebit, 0);
    const legacy = await LedgerEntry.create({ orgId, transactionId: 'qa-legacy-void', transactionType: 'Invoice', date: new Date('2026-11-03'), status: 'Void', lines: [
      { accountId: String(bank._id), debit: 25 }, { accountId: String(equity._id), credit: 25 }
    ] });
    await LedgerEntry.create({ orgId, transactionId: 'qa-legacy-void_VOID', transactionType: 'Invoice', date: new Date('2026-12-03'), lines: [
      { accountId: String(bank._id), credit: 25 }, { accountId: String(equity._id), debit: 25 }
    ] });
    assert.ok((await postedGeneralLedger(orgId, new Date('2026-11-30'))).entries.some(row => row.ledgerEntryId === String(legacy._id)));
    assert.equal((await postedTrialBalance(orgId)).totalDebit, 0);
    await LedgerEntry.create({ orgId, transactionId: 'qa-orphan', transactionType: 'Invoice', date: new Date(), lines: [
      { accountId: 'missing-account', debit: 1 }, { accountId: String(equity._id), credit: 1 }
    ] });
    await assert.rejects(postedGeneralLedger(orgId), /unavailable or ambiguous/);
  } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});


test('financial statements reconcile posted earnings, noncash expenses, capital and cash transfers', { skip: !uri }, async () => {
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_financial_statements_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    const types = [['Bank', 'Bank'], ['Cash', 'Cash'], ['Capital', 'Equity'], ['AR', 'Accounts Receivable'], ['Sales', 'Income'],
      ['Fees', 'Expense'], ['Machine', 'Fixed Asset'], ['Depreciation', 'Expense'], ['Accumulated depreciation', 'Fixed Asset'], ['Retained earnings', 'Equity']];
    const accounts = await ChartOfAccount.create(types.map(([accountName, accountType]) => ({ orgId, accountName, accountType })));
    const id = (name: string) => String(accounts.find(account => account.accountName === name)!._id);
    const post = async (key: string, type: string, date: string, entries: [string, number, number][]) => LedgerService.postTransaction(orgId, key, type, new Date(date), entries.map(([name, debit, credit]) => ({ accountId: id(name), debit, credit })));
    await post('opening', 'Manual Journal', '2026-11-01', [['Bank', 1000, 0], ['Capital', 0, 1000]]);
    await post('invoice', 'Invoice', '2026-12-01', [['AR', 300, 0], ['Sales', 0, 300]]);
    await post('receipt', 'PaymentReceived', '2026-12-02', [['Bank', 180, 0], ['Fees', 20, 0], ['AR', 0, 200]]);
    await post('machine', 'Manual Journal', '2026-12-03', [['Machine', 500, 0], ['Bank', 0, 500]]);
    await post('drawings', 'Manual Journal', '2026-12-04', [['Capital', 100, 0], ['Bank', 0, 100]]);
    await post('depreciation', 'Manual Journal', '2026-12-05', [['Depreciation', 50, 0], ['Accumulated depreciation', 0, 50]]);
    await post('internal-cash-transfer', 'BankTransfer', '2026-12-06', [['Cash', 100, 0], ['Bank', 0, 100]]);
    const start = new Date('2026-12-01'), end = new Date('2026-12-30');
    const profit = await postedProfitAndLoss(orgId, start, end);
    assert.equal(profit.operatingIncome.total, 300); assert.equal(profit.operatingExpenses.total, 70); assert.equal(profit.netProfit, 230);
    const balance = await postedBalanceSheet(orgId, end);
    assert.equal(balance.assets.cashAndCashEquivalents, 580); assert.equal(balance.assets.fixedAssets, 450); assert.equal(balance.assets.accountsReceivable, 100);
    assert.equal(balance.totalAssets, 1130); assert.equal(balance.totalLiabilitiesAndEquity, 1130); assert.equal(balance.difference, 0);
    assert.equal(balance.equity.ownerEquity, 900); assert.equal(balance.equity.retainedEarnings, 230);
    const cash = await postedCashFlow(orgId, start, end);
    assert.equal(cash.beginningCash, 1000); assert.equal(cash.netCashFlow, -420); assert.equal(cash.endingCash, 580);
    assert.equal(cash.operations.total, 180); assert.equal(cash.investing.total, -500); assert.equal(cash.financing.total, -100);
    assert.equal(cash.items.some(row => row.transactionId === 'internal-cash-transfer'), false);
    assert.equal(cash.items.some(row => row.transactionId === 'depreciation'), false);
    await post('close-year', 'YearEndClosing', '2026-12-31', [['Sales', 300, 0], ['Fees', 0, 20], ['Depreciation', 0, 50], ['Retained earnings', 0, 230]]);
    assert.equal((await postedProfitAndLoss(orgId, start, new Date('2026-12-31'))).netProfit, 230);
    const closed = await postedBalanceSheet(orgId, new Date('2026-12-31'));
    assert.equal(closed.equity.retainedEarnings, 0); assert.equal(closed.totalEquity, 1130); assert.equal(closed.difference, 0);
    const payable = await ChartOfAccount.create({ orgId, accountName: 'AP', accountType: 'Accounts Payable' });
    accounts.push(payable);
    await post('asset-on-credit', 'Bill', '2027-01-02', [['Machine', 100, 0], ['AP', 0, 100]]);
    const payment = await post('asset-payment', 'PaymentMade', '2027-01-03', [['AP', 100, 0], ['Bank', 0, 100]]);
    const janStart = new Date('2027-01-01'), janEnd = new Date('2027-01-31');
    assert.equal((await postedCashFlow(orgId, janStart, janEnd)).unclassified.total, -100);
    await assert.rejects(classifyCashFlow('another-company', String(payment._id), 0, 'Investing', 'QA asset payment', 'qa'), /not found/);
    await classifyCashFlow(orgId, String(payment._id), 0, 'Investing', 'QA asset payment', 'qa');
    assert.equal((await postedCashFlow(orgId, janStart, janEnd)).investing.total, -100);
    const reversal = await LedgerService.voidTransaction(orgId, 'asset-payment', new Date('2027-01-04'));
    assert.equal(reversal?.lines[0].cashFlowActivityType, 'Investing');
    assert.equal((await postedCashFlow(orgId, janStart, janEnd)).investing.total, 0);
    await classifyCashFlow(orgId, String(payment._id), 0, 'Operating', 'QA reclassification', 'qa');
    assert.equal((await LedgerEntry.findById(reversal?._id))?.lines[0].cashFlowActivityType, 'Operating');
    assert.equal((await LedgerEntry.findById(payment._id))?.lines[0].cashFlowClassificationHistory?.length, 2);
    await TransactionLock.create({ orgId, allLockDate: new Date('2027-01-31') });
    await assert.rejects(classifyCashFlow(orgId, String(payment._id), 0, 'Investing', 'QA locked', 'qa'), /locked/);

  } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
