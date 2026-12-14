import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { LedgerService } from '../domains/books/services/ledgerService';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import { BulkUpdateService } from '../domains/books/services/bulkUpdateService';
import Invoice from '../domains/billing/models/Invoice';
import Branch from '../domains/books/models/Branch';
import AuditLog from '../domains/books/models/AuditLog';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';

const uri = process.env.ERP_TEST_MONGO_URI;
test('postings reject destructive retries and bulk branch changes never erase issued accounting', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId()), foreignOrg = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_immutable_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'USD' });
    await ChartOfAccount.create([{ orgId, accountName: 'Cash', accountType: 'Cash' }, { orgId, accountName: 'Income', accountType: 'Income' }]);
    const date = new Date('2026-12-01');
    const lines = [{ accountId: 'Cash', debit: 100 }, { accountId: 'Income', credit: 100 }];
    const posts = await Promise.all([1, 2].map(() => LedgerService.postTransaction(orgId, 'source-1', 'Invoice', date, lines)));
    assert.equal(String(posts[0]._id), String(posts[1]._id)); assert.equal(posts[0].currency, 'USD');
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: 'source-1' }), 1);
    await assert.rejects(LedgerService.postTransaction(orgId, 'source-1', 'Invoice', date, [
      { accountId: 'Cash', debit: 200 }, { accountId: 'Income', credit: 200 }
    ]), /already has a posting/);
    assert.equal((await LedgerEntry.findById(posts[0]._id))?.lines[0].debit, 100);
    const invalid = [
      [{ accountId: 'Cash', debit: 100 }, { accountId: 'Income', credit: 99.99 }],
      [{ accountId: 'Cash', debit: -100 }, { accountId: 'Income', credit: -100 }],
      [{ accountId: 'Cash', debit: Number.NaN }, { accountId: 'Income', credit: 100 }],
      [{ accountId: 'Cash', debit: 100.001 }, { accountId: 'Income', credit: 100.001 }],
      [{ accountId: 'Cash', debit: 100, credit: 100 }], []
    ];
    for (const rows of invalid) await assert.rejects(LedgerService.postTransaction(orgId, 'invalid', 'Invoice', date, rows));
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: 'invalid' }), 0);
    await assert.rejects(LedgerService.deleteTransaction(orgId, 'source-1'), /cannot be deleted/);
    const reversal = await LedgerService.voidTransaction(orgId, 'source-1', new Date('2026-12-02'));
    assert.equal(String((await LedgerService.voidTransaction(orgId, 'source-1', new Date('2026-12-03')))?._id), String(reversal?._id));
    assert.equal(await LedgerEntry.countDocuments({ orgId }), 2);
    assert.equal((await LedgerEntry.findById(posts[0]._id))?.status, 'Posted');
    const branch = await Branch.create({ orgId, branchName: 'QA branch' });
    const customer = new mongoose.Types.ObjectId();
    const invoice = (tenant: string, number: string) => Invoice.create({ orgId: tenant, invoiceNumber: number, customer,
      invoiceDate: date, status: 'Draft', total: 100, subTotal: 100, balanceDue: 100, createdBy: 'qa-actor' });
    const first = await invoice(orgId, 'QA-1'), second = await invoice(orgId, 'QA-2'), foreign = await invoice(foreignOrg, 'QA-X');
    const reassign = (ids: string[]) => BulkUpdateService.bulkUpdateInvoices(orgId, 'qa-actor', ids, { branchId: String(branch._id) });
    await assert.rejects(reassign([String(first._id), String(foreign._id)]), /not found in this workspace/);
    assert.equal((await Invoice.findById(first._id))?.branchId, undefined);
    assert.equal(await AuditLog.countDocuments({ orgId }), 0);
    await LedgerService.postTransaction(orgId, String(second._id), 'Invoice', date, lines);
    await assert.rejects(reassign([String(first._id), String(second._id)]), /Only unposted drafts/);
    assert.equal((await Invoice.findById(first._id))?.branchId, undefined);
    assert.equal((await reassign([String(first._id)])).updatedCount, 1);
    assert.equal((await reassign([String(first._id)])).updatedCount, 0);
    assert.equal(await AuditLog.countDocuments({ orgId }), 1);
    assert.equal(await LedgerEntry.countDocuments({ orgId }), 3);
  } finally {
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
  }
});
