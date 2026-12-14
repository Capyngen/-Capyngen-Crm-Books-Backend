import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import Invoice from '../domains/billing/models/Invoice';
import Customer from '../domains/billing/models/Customer';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import Journal from '../domains/books/models/Journal';
import TransactionLock from '../domains/books/models/TransactionLock';
import { previewInvoiceBackfill, backfillInvoices } from '../domains/books/services/InvoiceBackfillService';

const uri = process.env.ERP_TEST_MONGO_URI;
test('historical invoice backfill prevents duplicates, stale approval and opening-position overlap', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_invoice_backfill_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([Invoice.init(), LedgerEntry.init(), Journal.init()]);
    const customer = await Customer.create({ orgId, name: 'QA historical customer', type: 'individual' });
    const accounts = await ChartOfAccount.create([
      { orgId, accountName: 'QA AR', accountType: 'Accounts Receivable' },
      { orgId, accountName: 'QA Revenue', accountType: 'Income' },
      { orgId, accountName: 'QA Tax', accountType: 'Other Current Liability' }
    ]);
    const mapping = { receivable: String(accounts[0]._id), revenue: String(accounts[1]._id), tax: String(accounts[2]._id) };
    const makeInvoice = (number: string) => Invoice.create({ orgId, companyId: orgId, customer: customer._id, invoiceNumber: number,
      invoiceDate: new Date('2026-11-01'), subTotal: 100, taxTotal: 18, total: 118, balanceDue: 118, status: 'Open' });
    const first = await makeInvoice('QA-HISTORY-1');
    const preview = await previewInvoiceBackfill(orgId);
    const versions = Object.fromEntries(preview.rows.map(row => [row.id, row.version]));
    await Promise.all([backfillInvoices(orgId, [String(first._id)], mapping, versions), backfillInvoices(orgId, [String(first._id)], mapping, versions)]);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: String(first._id) }), 1);
    assert.equal((await previewInvoiceBackfill(orgId)).rows[0].state, 'Posting exists');
    const second = await makeInvoice('QA-HISTORY-2');
    const next = await previewInvoiceBackfill(orgId);
    const nextVersions = Object.fromEntries(next.rows.map(row => [row.id, row.version]));
    await Invoice.updateOne({ _id: second._id }, { $set: { subTotal: 200, total: 218 } });
    await assert.rejects(backfillInvoices(orgId, [String(second._id)], mapping, nextVersions), /invoice changed/);
    const refreshed = Object.fromEntries((await previewInvoiceBackfill(orgId)).rows.map(row => [row.id, row.version]));
    await Journal.create({ orgId, journalNumber: 'QA-OPENING', date: new Date('2026-12-01'), notes: 'QA opening', reportingMethod: 'accrual',
      status: 'Published', reconciliationKey: 'qa-opening', lineItems: [{ account: mapping.receivable, debits: 1, credits: 0 }] });
    await assert.rejects(backfillInvoices(orgId, [String(second._id)], mapping, refreshed), /opening balance reconciliation/);
    await Journal.deleteMany({ orgId, journalNumber: 'QA-OPENING' });
    await TransactionLock.create({ orgId, allLockDate: new Date('2026-12-01') });
    await assert.rejects(backfillInvoices(orgId, [String(second._id)], mapping, refreshed), /locked/);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: String(second._id) }), 0);
    await assert.rejects(backfillInvoices(String(new mongoose.Types.ObjectId()), [String(first._id)], mapping, versions), /active INR accounts/);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
