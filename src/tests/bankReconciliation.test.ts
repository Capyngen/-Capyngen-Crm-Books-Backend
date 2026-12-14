import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { recordBankTransfer, reverseBankTransfer, BankTransfer } from '../domains/books/services/BankTransferService';
import { saveBankingRule } from '../domains/books/routes/bankingRuleRoutes';
import { bankingAccess } from '../domains/books/controllers/bankingAccess';
import { saveBankAccount, removeUnusedBankAccount } from '../domains/books/services/BankAccountService';
import { importStatementLines, reconcileStatementLine, unmatchStatementLine, statementMatchSuggestions, bankRuleMatches } from '../domains/books/services/BankReconciliationService';
import BankAccount from '../domains/books/models/BankAccount';
import { BankStatementLine } from '../domains/books/models/BankStatementLine';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import { LedgerService } from '../domains/books/services/ledgerService';
import TransactionLock from '../domains/books/models/TransactionLock';

test('bank rules honor scope, direction and all/any conditions without inferred AI postings', () => {
  const rule = { isActive: true, bankAccountId: 'bank-a', transactionType: 'Withdrawal', matchType: 'All', conditions: [
    { field: 'Description', operator: 'Contains', value: 'rent' }, { field: 'Amount', operator: 'IsGreaterThan', value: '100' }
  ] };
  const feed = { bankAccountId: 'bank-a', amount: -150, description: 'Office rent' };
  assert.equal(bankRuleMatches(rule, feed), true);
  assert.equal(bankRuleMatches(rule, { ...feed, bankAccountId: 'bank-b' }), false);
  assert.equal(bankRuleMatches(rule, { ...feed, amount: 150 }), false);
  assert.equal(bankRuleMatches(rule, { ...feed, amount: -50 }), false);
  assert.equal(bankRuleMatches({ ...rule, matchType: 'Any' }, { ...feed, amount: -50 }), true);
});

const uri = process.env.ERP_TEST_MONGO_URI;
test('bank import, matching, categorization and unmatching reconcile atomically without duplicate cash', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_banking_' + orgId });
  try {
    await BankStatementLine.init();
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    const bank = await saveBankAccount(orgId, undefined, { accountName: 'QA Operating', openingBalance: 100, openingBalanceDate: '2026-11-01' });
    const bankId = String(bank._id), bankLedger = String(bank.chartOfAccountId);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: bankId }), 1);
    const expense = await ChartOfAccount.create({ orgId, accountName: 'QA Bank Fees', accountType: 'Expense' });
    const ar = await ChartOfAccount.create({ orgId, accountName: 'QA Customer AR', accountType: 'Accounts Receivable' });
    await assert.rejects(saveBankAccount(orgId, bankId, { openingBalance: 999 }), /financial setup/);
    await assert.rejects(saveBankAccount('other-company', undefined, { accountName: 'QA Cross Tenant', chartOfAccountId: bankLedger }), /base currency/);
    const statement = [{ date: '2026-12-01', description: 'QA receipt deposit', amount: 88, bankTransactionId: 'BANK-QA-1' },
      { date: '2026-12-02', description: 'QA bank fee', amount: -10, bankTransactionId: 'BANK-QA-2' }];
    await importStatementLines(orgId, bankId, statement, 'qa-statement', 'qa');
    assert.equal((await importStatementLines(orgId, bankId, statement, 'qa-statement', 'qa')).importedCount, 0);
    await assert.rejects(importStatementLines(orgId, bankId, [{ ...statement[0], amount: 99 }], 'qa-statement', 'qa'), /different statement/);
    assert.equal((await importStatementLines(orgId, bankId, statement, 'qa-overlap', 'qa')).importedCount, 0);
    assert.equal((await BankAccount.findById(bankId))?.currentBalance, 178);
    const receipt = await LedgerService.postTransaction(orgId, 'qa-real-receipt', 'PaymentReceived', new Date('2026-12-01'), [
      { accountId: bankLedger, debit: 88 }, { accountId: String(expense._id), debit: 2 }, { accountId: String(ar._id), credit: 90 }
    ]);
    const deposit = await BankStatementLine.findOne({ orgId, bankTransactionId: 'BANK-QA-1' });
    const fee = await BankStatementLine.findOne({ orgId, bankTransactionId: 'BANK-QA-2' });
    const suggestions = await statementMatchSuggestions(orgId, deposit!);
    assert.deepEqual(suggestions.map(row => row.ledgerEntryId), [String(receipt._id)]);
    await Promise.all([reconcileStatementLine(orgId, String(deposit!._id), { ledgerEntryId: String(receipt._id) }, 'qa'), reconcileStatementLine(orgId, String(deposit!._id), { ledgerEntryId: String(receipt._id) }, 'qa')]);
    assert.equal(await LedgerEntry.countDocuments({ orgId }), 2, 'matching must not post cash again');
    await unmatchStatementLine(orgId, String(deposit!._id), 'qa', 'QA unmatch existing receipt');
    assert.equal(await LedgerEntry.countDocuments({ orgId }), 2, 'unmatching must preserve the original receipt');
    assert.equal((await LedgerEntry.findById(receipt._id))?.status, 'Posted');
    await assert.rejects(reconcileStatementLine('other-company', String(fee!._id), { accountId: String(expense._id) }, 'qa'), /workspace/);
    await assert.rejects(reconcileStatementLine(orgId, String(fee!._id), { accountId: String(ar._id) }, 'qa'), /settlement first/);
    await Promise.all([reconcileStatementLine(orgId, String(fee!._id), { accountId: String(expense._id) }, 'qa'), reconcileStatementLine(orgId, String(fee!._id), { accountId: String(expense._id) }, 'qa')]);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionType: 'BankReconciliation' }), 1);
    await Promise.all([unmatchStatementLine(orgId, String(fee!._id), 'qa', 'QA undo fee'), unmatchStatementLine(orgId, String(fee!._id), 'qa', 'QA duplicate undo')]);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionType: 'BankReconciliationReversal' }), 1);
    assert.equal((await BankAccount.findById(bankId))?.unreconciledBalance, 78);
    await assert.rejects(removeUnusedBankAccount(orgId, bankId), /Deactivate/);
    const withoutIds = [{ date: '2026-12-03', description: 'QA two legitimate identical charges', amount: -1 }, { date: '2026-12-03', description: 'QA two legitimate identical charges', amount: -1 }];
    assert.equal((await importStatementLines(orgId, bankId, withoutIds, 'qa-no-ids-1', 'qa')).importedCount, 2);
    assert.equal((await importStatementLines(orgId, bankId, withoutIds, 'qa-no-ids-2', 'qa')).importedCount, 0);
    const card = await saveBankAccount(orgId, undefined, { accountName: 'QA Card', accountType: 'CreditCard', openingBalance: 200, openingBalanceDate: '2026-11-01' });
    await importStatementLines(orgId, String(card._id), [{ date: '2026-12-03', description: 'QA card fee', amount: -50 }]);
    assert.equal((await BankAccount.findById(card._id))?.currentBalance, 250);
    const cardOpening = await LedgerEntry.findOne({ orgId, transactionId: String(card._id) });
    assert.equal(cardOpening?.lines.find(line => String(line.accountId) === String(card.chartOfAccountId))?.credit, 200);
    await TransactionLock.create({ orgId, allLockDate: new Date('2026-12-31') });
    const before = await BankAccount.countDocuments({ orgId });
    await assert.rejects(saveBankAccount(orgId, undefined, { accountName: 'QA Failed Opening', openingBalance: 50, openingBalanceDate: '2026-12-01' }), /locked/);
    assert.equal(await BankAccount.countDocuments({ orgId }), before);
    assert.equal(await ChartOfAccount.countDocuments({ orgId, accountName: 'Bank - QA Failed Opening' }), 0);
    await assert.rejects(reconcileStatementLine(orgId, String(fee!._id), { accountId: String(expense._id) }, 'qa'), /locked/);
    assert.equal((await BankStatementLine.findById(fee!._id))?.reconciliationStatus, 'Unreconciled');
  } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});


test('bank transfers and rule configuration keep tenant, permissions, retry and reconciliation history', { skip: !uri }, async () => {
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_bank_transfers_' + orgId });
  try {
    await Promise.all([BankTransfer.init(), BankStatementLine.init()]);
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    const from = await saveBankAccount(orgId, undefined, { accountName: 'QA Transfer From', openingBalance: 100, openingBalanceDate: '2026-11-01' });
    const to = await saveBankAccount(orgId, undefined, { accountName: 'QA Transfer To' });
    const expense = await ChartOfAccount.create({ orgId, accountName: 'QA Bank Rule Expense', accountType: 'Expense' });
    await assert.rejects(bankingAccess({ org: { _id: orgId }, user: { _id: String(new mongoose.Types.ObjectId()), role: 'Manager' }, headers: {} } as any, 'banking_accounts', 'approve'), /permission/);
    const admin = await bankingAccess({ org: { _id: orgId }, user: { _id: 'qa-admin', role: 'Admin' }, headers: {} } as any, 'banking_accounts', 'approve');
    assert.equal(admin.capabilities.approve, true);
    const rule = await saveBankingRule(orgId, undefined, { ruleName: 'QA Fees', bankAccountId: from._id, assignAccountId: expense._id, transactionType: 'Withdrawal', matchType: 'All', conditions: [{ field: 'Description', operator: 'Contains', value: 'fee' }] });
    assert.equal(rule.ruleName, 'QA Fees');
    await assert.rejects(saveBankingRule('other-company', String(rule._id), { ruleName: 'QA takeover' }), /workspace/);
    const input = { sourceBankId: String(from._id), destinationBankId: String(to._id), amount: 30, date: '2026-12-01', requestId: 'qa-transfer' };
    const [first, repeated] = await Promise.all([recordBankTransfer(orgId, input, 'qa'), recordBankTransfer(orgId, input, 'qa')]);
    assert.equal(String(first._id), String(repeated._id));
    assert.equal(await BankTransfer.countDocuments({ orgId }), 1);
    await assert.rejects(recordBankTransfer(orgId, { ...input, amount: 31 }, 'qa'), /another transfer/);
    await importStatementLines(orgId, String(from._id), [{ date: '2026-12-01', description: 'QA transfer withdrawal', amount: -30 }]);
    const feed = await BankStatementLine.findOne({ orgId, bankAccountId: from._id });
    await reconcileStatementLine(orgId, String(feed!._id), { ledgerEntryId: String(first.ledgerEntryId) }, 'qa');
    await assert.rejects(reverseBankTransfer(orgId, String(first._id), 'QA reverse', 'qa'), /Unmatch/);
    await unmatchStatementLine(orgId, String(feed!._id), 'qa', 'QA transfer correction');
    await Promise.all([reverseBankTransfer(orgId, String(first._id), 'QA reverse transfer', 'qa'), reverseBankTransfer(orgId, String(first._id), 'QA duplicate', 'qa')]);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionType: 'BankTransferReversal' }), 1);
    assert.equal((await BankTransfer.findById(first._id))?.status, 'Reversed');
    assert.equal((await BankAccount.findById(from._id))?.currentBalance, 70, 'record corrections do not rewrite imported bank statements');
  } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
