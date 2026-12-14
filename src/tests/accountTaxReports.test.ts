import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { randomBytes } from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { superadminAnswers } from './support/superadmin';
import taxRoutes from '../domains/books/routes/gstComplianceRoutes';
import accountRoutes from '../domains/books/routes/chartOfAccountRoutes';
import { verifyCapyngenToken } from '../core/middlewares/hrmsAuth';
import { apiContract } from '../core/middlewares/apiContract';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import { LedgerService } from '../domains/books/services/ledgerService';
import Customer from '../domains/billing/models/Customer';
import Vendor from '../domains/inventory/models/Vendor';

const uri = process.env.ERP_TEST_MONGO_URI;
test('account ledger and tax working papers return scoped source records without invented balances or portal matches', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId()), otherOrg = String(new mongoose.Types.ObjectId());
  const previousSecret = process.env.ACCESS_TOKEN_SECRET, secret = randomBytes(48).toString('hex');
  process.env.ACCESS_TOKEN_SECRET = secret;
  await mongoose.connect(uri!, { dbName: 'erp_test_account_tax_' + orgId });
  const app = express(); app.use(express.json(), apiContract, verifyCapyngenToken, (req: any, _res, next) => {
    req.tenant = { entitled: true, products: ['accounts'], company: { id: orgId, subdomain: 'qa-tax' }, subscription: { locked: false } }; next();
  });
  // Tax routes ask Superadmin directly; only that answer is a fixture.
  superadminAnswers(orgId, ['accounts-accountant-tax-compliance']);
  app.use('/api/v1/books/tax-compliance', taxRoutes); app.use('/api/v1/books/chart-of-accounts', accountRoutes);
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => res.status(error.statusCode || 500).json({ message: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.listening ? resolve() : server.once('listening', resolve));
  const address = server.address(); assert.ok(address && typeof address !== 'string');
  try {
    const admin = new mongoose.Types.ObjectId(), clerk = new mongoose.Types.ObjectId();
    await mongoose.connection.collection('employees').insertMany([
      { _id: admin, companyId: new mongoose.Types.ObjectId(orgId), role: 'Admin', email: 'qa-admin@example.invalid' },
      { _id: clerk, companyId: new mongoose.Types.ObjectId(orgId), role: 'Employee', email: 'qa-clerk@example.invalid' }
    ]);
    const call = async (path: string, user = admin, method = 'GET', body?: unknown) => {
      const response = await fetch('http://127.0.0.1:' + address.port + '/api/v1/books/' + path, {
        method, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt.sign({ _id: String(user), companyId: orgId }, secret), 'x-org-id': otherOrg }
      });
      return { status: response.status, body: await response.json() as any };
    };
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    const [bank, income, foreign] = await ChartOfAccount.create([
      { orgId, accountName: 'QA bank', accountType: 'Bank' }, { orgId, accountName: 'QA income', accountType: 'Income' },
      { orgId: otherOrg, accountName: 'Foreign bank', accountType: 'Bank' }
    ]);
    const original = await LedgerService.postTransaction(orgId, 'qa-income', 'Invoice', new Date('2026-12-01'), [
      { accountId: String(bank._id), debit: 123.45 }, { accountId: String(income._id), credit: 123.45 }
    ]);
    const ledger = await call('chart-of-accounts/' + bank._id + '/ledger');
    assert.equal(ledger.status, 200); assert.equal(ledger.body.data.netDebitBalance, 123.45);
    assert.equal(ledger.body.data.totalDebits, 123.45); assert.equal(ledger.body.data.entries.length, 1);
    assert.equal(ledger.body.data.entries[0].ledgerEntryId, String(original._id));
    assert.equal((await call('chart-of-accounts/' + foreign._id + '/ledger')).status, 404);
    assert.equal((await call('chart-of-accounts/' + bank._id + '/ledger', clerk)).status, 403);
    assert.equal((await call('tax-compliance/gstr-1', clerk)).status, 403);
    assert.equal((await call('chart-of-accounts/' + bank._id, admin, 'DELETE')).status, 409);
    assert.ok(await ChartOfAccount.findById(bank._id));
    assert.equal((await call('chart-of-accounts/' + bank._id, admin, 'PUT', { orgId: otherOrg })).status, 409);
    assert.equal((await call('chart-of-accounts/' + bank._id, admin, 'PUT', { accountType: 'Income' })).status, 409);
    const metadata = await call('chart-of-accounts/' + bank._id, admin, 'PUT', { description: 'QA reviewed bank account' });
    assert.equal(metadata.status, 200); assert.equal(metadata.body.data.description, 'QA reviewed bank account');
    const created = await call('chart-of-accounts', admin, 'POST', { accountName: 'QA unused', accountType: 'Expense' });
    assert.equal(created.status, 201); const unusedId = created.body.data._id;
    assert.equal((await call('chart-of-accounts', admin, 'POST', { accountName: 'QA unused', accountType: 'Expense' })).status, 409);
    assert.equal((await call('chart-of-accounts/' + unusedId, admin, 'PUT', { parentAccount: unusedId })).status, 409);
    assert.equal((await call('chart-of-accounts/' + unusedId, admin, 'PUT', { parentAccount: String(foreign._id) })).status, 404);
    assert.equal((await call('chart-of-accounts/' + unusedId, admin, 'DELETE')).status, 200);
    assert.equal(await ChartOfAccount.findById(unusedId), null);
    const customer = await Customer.create({ companyId: orgId, name: 'QA customer', gstin: '29ABCDE1234F1Z5' });
    const vendor = await Vendor.create({ orgId, displayName: 'QA vendor', currency: 'INR' });
    await mongoose.connection.collection('invoices').insertMany([
      { orgId, customer: customer._id, invoiceNumber: 'QA-ISSUED', invoiceDate: new Date('2026-12-05'), status: 'Open', currency: 'INR', subTotal: 100, taxTotal: 18, total: 118 },
      ...['Draft', 'Void', 'Pending Approval'].map(status => ({ orgId, customer: customer._id, invoiceNumber: 'QA-' + status, invoiceDate: new Date('2026-12-05'), status, currency: 'INR', taxTotal: 999, total: 999 })),
      { orgId: otherOrg, customer: customer._id, invoiceNumber: 'FOREIGN', invoiceDate: new Date('2026-12-05'), status: 'Open', currency: 'INR', taxTotal: 999 },
      { orgId, customer: customer._id, invoiceNumber: 'OLD', invoiceDate: new Date('2026-11-30'), status: 'Open', currency: 'INR', taxTotal: 999 }
    ]);
    await mongoose.connection.collection('creditnotes').insertOne({ orgId, customer: customer._id, creditNoteNumber: 'QA-CREDIT',
      creditNoteDate: new Date('2026-12-06'), status: 'Open', currency: 'INR', subTotal: 20, taxTotal: 3.6, total: 23.6 });
    await mongoose.connection.collection('bills').insertMany([
      { orgId, vendorId: vendor._id, billNumber: 'QA-BILL', billDate: new Date('2026-12-05'), status: 'Open', currency: 'INR', subTotal: 80, totalAmount: 94.4, taxWithheldType: 'TDS', taxWithheldAmount: 3.4 },
      { orgId, vendorId: vendor._id, billNumber: 'QA-OLD-BILL', billDate: new Date('2026-09-30'), status: 'Open', currency: 'INR', totalAmount: 100, taxWithheldType: 'TDS', taxWithheldAmount: 99 }
    ]);
    const outward = await call('tax-compliance/gstr-1?month=12&year=2026');
    assert.equal(outward.status, 200); assert.equal(outward.body.data.records.length, 2);
    assert.equal(outward.body.data.summary.recordedINRTax, 14.4); assert.equal(outward.body.data.filingReady, false);
    assert.ok(outward.body.data.records.every((row: any) => row.igst === null && row.placeOfSupply === null));
    const purchases = await call('tax-compliance/gstr-2b?month=12&year=2026');
    assert.equal(purchases.body.data.records.length, 1); assert.equal(purchases.body.data.records[0].tax, null);
    assert.equal(purchases.body.data.records[0].eligibleITC, null); assert.equal(purchases.body.data.portalStatementImported, false);
    assert.match(purchases.body.data.records[0].portalMatchStatus, /No statement imported/);
    const overview = await call('tax-compliance/gstr-3b?month=12&year=2026');
    assert.equal(overview.body.data.summary.netTaxPayable, null);
    const withholding = await call('tax-compliance/tds-26q?quarter=3&year=2026');
    assert.equal(withholding.body.data.summary.recordedINRWithholding, 3.4);
    assert.equal(withholding.body.data.records[0].section, null); assert.equal(withholding.body.data.records[0].rate, null);
    assert.equal((await call('tax-compliance/gstr-1?month=13')).status, 400);
    assert.equal((await call('tax-compliance/tds-26q?quarter=5')).status, 400);
  } finally {
    mock.restoreAll();
    server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve()));
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
    if (previousSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET; else process.env.ACCESS_TOKEN_SECRET = previousSecret;
  }
});
