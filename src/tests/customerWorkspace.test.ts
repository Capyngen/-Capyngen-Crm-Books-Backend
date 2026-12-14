import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import customerRoutes from '../domains/books/routes/customerRoutes';
import { verifyCapyngenToken } from '../core/middlewares/hrmsAuth';
import Customer from '../domains/billing/models/Customer';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import { Role } from '../domains/core/models/Role';
import { UserOrganization } from '../domains/core/models/UserOrganization';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import { LedgerService } from '../domains/books/services/ledgerService';

const uri = process.env.ERP_TEST_MONGO_URI;
test('customer reads isolate tenants, enforce financial permissions and retain posted AR history', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId()), otherOrg = String(new mongoose.Types.ObjectId());
  const previousSecret = process.env.ACCESS_TOKEN_SECRET;
  const secret = randomBytes(48).toString('hex'); process.env.ACCESS_TOKEN_SECRET = secret;
  await mongoose.connect(uri!, { dbName: 'erp_test_customer_' + orgId });
  const app = express(); app.use(express.json(), verifyCapyngenToken);
  for (const product of ['books', 'billing', 'inventory']) app.use('/api/v1/' + product + '/sales/customers', customerRoutes);
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => res.status(error.statusCode || 500).json({ message: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.listening ? resolve() : server.once('listening', resolve));
  const address = server.address(); assert.ok(address && typeof address !== 'string');
  try {
    const admin = new mongoose.Types.ObjectId(), clerk = new mongoose.Types.ObjectId();
    await OrganizationSettings.create({ orgId, baseCurrency: 'USD' });
    await mongoose.connection.collection('employees').insertMany([
      { _id: admin, companyId: new mongoose.Types.ObjectId(orgId), role: 'Admin', email: 'qa-admin@example.invalid' },
      { _id: clerk, companyId: new mongoose.Types.ObjectId(orgId), role: 'Employee', email: 'qa-clerk@example.invalid' }
    ]);
    const role = await Role.create({ orgId, name: 'Customer reader', permissions: { books: { sales: { customers: { view: true } } } } });
    await UserOrganization.create({ orgId, userId: clerk, email: 'qa-clerk@example.invalid', roleId: role._id, status: 'Active' });
    const token = (id: mongoose.Types.ObjectId) => jwt.sign({ _id: String(id), companyId: orgId }, secret);
    const call = async (suffix: string, user = admin, product = 'books', method = 'GET', body?: unknown) => {
      const response = await fetch('http://127.0.0.1:' + address.port + '/api/v1/' + product + '/sales/customers' + suffix, {
        method, headers: { Authorization: 'Bearer ' + token(user), 'Content-Type': 'application/json', 'x-org-id': otherOrg },
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
      });
      return { status: response.status, body: await response.json() as any };
    };
    const customer = await Customer.create({ companyId: orgId, name: 'QA customer', currency: 'USD' });
    const other = await Customer.create({ companyId: otherOrg, name: 'Foreign customer', currency: 'USD' });
    const id = String(customer._id);
    await mongoose.connection.collection('invoices').insertMany([
      { orgId, customer: customer._id, currency: 'USD', balanceDue: 100, status: 'Sent' },
      { orgId, customer: customer._id, currency: 'EUR', balanceDue: 200, status: 'Sent' },
      { orgId: otherOrg, customer: customer._id, currency: 'USD', balanceDue: 999, status: 'Sent' }
    ]);
    for (const product of ['books', 'billing', 'inventory']) {
      const profile = await call('/' + id, admin, product);
      assert.equal(profile.status, 200); assert.equal(profile.body.data.receivables, 100);
      assert.equal(profile.body.data.balancesByCurrency.find((row: any) => row.currency === 'EUR').receivables, 200);
      assert.equal((await call('/' + id + '/transactions', admin, product)).body.data.invoices.length, 2);
      for (const suffix of ['', '/transactions', '/statement', '/activity', '/invoices', '/payments', '/credit-notes']) {
        assert.equal((await call('/' + other._id + suffix, admin, product)).status, 404, product + suffix);
      }
    }
    const restricted = await call('/' + id, clerk);
    assert.equal(restricted.body.data.receivables, null); assert.equal(restricted.body.data.financialSummaryRestricted, true);
    assert.equal((await call('', clerk)).body.data[0].unusedCredits, null);
    const hidden = await call('/' + id + '/transactions', clerk);
    assert.equal(hidden.body.data.invoices.length, 0); assert.ok(hidden.body.data.restrictedSections.includes('invoices'));
    for (const suffix of ['/statement', '/invoices', '/portal-link']) assert.equal((await call('/' + id + suffix, clerk)).status, 403);
    assert.equal((await call('/' + id + '/send-statement', clerk, 'books', 'POST', {})).status, 403);
    assert.equal((await call('/' + id, admin, 'books', 'PUT', { companyId: otherOrg })).status, 409);
    assert.equal((await call('/' + id, admin, 'books', 'DELETE')).status, 409);
    assert.ok(await Customer.findById(id));
    const created = await call('', admin, 'books', 'POST', { displayName: 'QA native customer', currency: 'USD',
      companyId: otherOrg, createdBy: 'forged', receivables: 999, portalAccessStatus: 'Active',
      customFields: [{ label: 'Purchase reference', value: 'PO-QA-1' }] });
    assert.equal(created.status, 201); assert.equal(created.body.data.companyId, orgId);
    assert.equal(created.body.data.createdBy, String(admin)); assert.equal(created.body.data.receivables, 0);
    assert.equal(created.body.data.portalAccess, false); assert.equal(created.body.data.customFields[0].value, 'PO-QA-1');
    assert.equal((await call('/' + created.body.data._id, admin, 'books', 'DELETE')).status, 200);
    const crm = await Customer.create({ companyId: orgId, name: 'CRM owned', source: 'crm' });
    assert.equal((await call('/' + crm._id, admin, 'books', 'DELETE')).status, 409);
    assert.ok(await Customer.findById(crm._id));
    assert.equal((await call('', admin, 'books', 'POST', { displayName: 'Unsupported opening', openingBalance: 100 })).status, 409);
    const [ar, income, bank] = await ChartOfAccount.create([
      { orgId, accountName: 'QA AR', accountType: 'Accounts Receivable' },
      { orgId, accountName: 'QA revenue', accountType: 'Income' },
      { orgId, accountName: 'QA bank', accountType: 'Bank' }
    ]);
    await LedgerService.postTransaction(orgId, 'qa-invoice', 'Invoice', new Date('2026-12-01'), [
      { accountId: String(ar._id), debit: 400, contactId: id }, { accountId: String(income._id), credit: 400 }
    ]);
    const payment = await LedgerService.postTransaction(orgId, 'qa-receipt', 'PaymentReceived', new Date('2026-12-02'), [
      { accountId: String(ar._id), credit: 80, contactId: id }, { accountId: String(bank._id), debit: 80 }
    ]);
    await LedgerService.postTransaction(orgId, 'qa-receipt-reversed', 'PaymentReceivedReversal', new Date('2026-12-03'), [
      { accountId: String(ar._id), debit: 80, contactId: id }, { accountId: String(bank._id), credit: 80 }
    ], { reversalOfId: payment._id as mongoose.Types.ObjectId });
    const statement = await call('/' + id + '/statement?startDate=2026-12-02&endDate=2026-12-31');
    assert.equal(statement.status, 200); assert.equal(statement.body.data.currency, 'USD');
    assert.equal(statement.body.data.openingBalance, 400); assert.equal(statement.body.data.closingBalance, 400);
    assert.equal(statement.body.data.transactions.length, 2); assert.equal(statement.body.data.totalCredit, 80);
    assert.equal((await call('/' + id + '/statement?startDate=invalid')).status, 400);
  } finally {
    server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve()));
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
    if (previousSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET; else process.env.ACCESS_TOKEN_SECRET = previousSecret;
  }
});
