import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import Journal from '../domains/books/models/Journal';
import TransactionLock from '../domains/books/models/TransactionLock';
import { LedgerService } from '../domains/books/services/ledgerService';
import { previewOpeningBalances, postOpeningBalances } from '../domains/books/services/OpeningBalanceReconciliation';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';

const uri = process.env.ERP_TEST_MONGO_URI;
test('opening balances reconcile existing postings with stale preview and duplicate protection', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_opening_reconciliation_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([Journal.init(), LedgerEntry.init(), ChartOfAccount.init()]);
    const [cash, equity] = await ChartOfAccount.create([
      { orgId, accountName: 'QA Cash', accountType: 'Cash', status: 'Active' },
      { orgId, accountName: 'QA Equity', accountType: 'Equity', status: 'Active' }
    ]);
    const date = '2026-12-01';
    await LedgerService.postTransaction(orgId, 'legacy-opening', 'Manual Journal', new Date(date), [
      { accountId: 'QA Cash', debit: 40 }, { accountId: 'QA Equity', credit: 40 }
    ]);
    const input = { date, targets: [{ accountId: String(cash._id), debit: 100, credit: 0 },
      { accountId: String(equity._id), debit: 0, credit: 100 }] };
    const preview = await previewOpeningBalances(orgId, input);
    assert.equal(preview.rows.find(row => row.accountId === String(cash._id))?.adjustment, 60);
    const request = { ...input, version: preview.version, requestId: 'qa-opening-01' };
    const journals = await Promise.all([postOpeningBalances(orgId, request, 'qa'), postOpeningBalances(orgId, request, 'qa')]);
    assert.equal(String(journals[0]._id), String(journals[1]._id));
    assert.equal(await Journal.countDocuments({ orgId }), 1);
    assert.equal(await LedgerEntry.countDocuments({ orgId }), 2);
    assert.ok((await previewOpeningBalances(orgId, input)).rows.every(row => row.adjustment === 0));
    await assert.rejects(postOpeningBalances(orgId, { ...request, targets: input.targets.map(line => ({ ...line, debit: line.debit * 2, credit: line.credit * 2 })) }, 'qa'), /different reconciliation/);
    const next = { date, targets: input.targets.map(line => ({ ...line, debit: line.debit * 2, credit: line.credit * 2 })) };
    const stale = await previewOpeningBalances(orgId, next);
    await LedgerService.postTransaction(orgId, 'later-entry', 'Manual Journal', new Date(date), [
      { accountId: String(cash._id), debit: 10 }, { accountId: String(equity._id), credit: 10 }
    ]);
    await assert.rejects(postOpeningBalances(orgId, { ...next, version: stale.version, requestId: 'qa-opening-02' }, 'qa'), /Balances changed/);
    await assert.rejects(previewOpeningBalances(String(new mongoose.Types.ObjectId()), input), /currency|Currency/);
    await TransactionLock.create({ orgId, allLockDate: new Date('2026-12-02') });
    await assert.rejects(previewOpeningBalances(orgId, next), /locked/);
    const dollarOrg = String(new mongoose.Types.ObjectId());
    await OrganizationSettings.create({ orgId: dollarOrg, baseCurrency: 'USD' });
    const [dollarCash, dollarEquity] = await ChartOfAccount.create([
      { orgId: dollarOrg, accountName: 'Dollar cash', accountType: 'Cash', currency: 'USD' },
      { orgId: dollarOrg, accountName: 'Dollar equity', accountType: 'Equity', currency: 'USD' }
    ]);
    const dollarInput = { date, targets: [{ accountId: String(dollarCash._id), debit: 200, credit: 0 },
      { accountId: String(dollarEquity._id), debit: 0, credit: 200 }] };
    const dollarPreview = await previewOpeningBalances(dollarOrg, dollarInput);
    assert.equal(dollarPreview.currency, 'USD');
    const dollarJournal = await postOpeningBalances(dollarOrg, { ...dollarInput, version: dollarPreview.version, requestId: 'dollar-opening' }, 'qa');
    assert.equal(dollarJournal.currency, 'USD');
    assert.equal((await LedgerEntry.findOne({ orgId: dollarOrg, transactionId: String(dollarJournal._id) }))?.currency, 'USD');
    assert.ok((await previewOpeningBalances(dollarOrg, dollarInput)).rows.every(row => row.adjustment === 0));
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
