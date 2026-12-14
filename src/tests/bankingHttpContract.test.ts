import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { apiContract } from '../core/middlewares/apiContract';
import { verifyCapyngenToken, requireFeature } from '../core/middlewares/hrmsAuth';
import bankAccountRoutes from '../domains/books/routes/bankAccountRoutes';
import reconciliationRoutes from '../domains/books/routes/reconciliationRoutes';
import openingBalanceRoutes from '../domains/books/routes/openingBalanceRoutes';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import LedgerEntry from '../domains/books/models/LedgerEntry';

const uri = process.env.ERP_TEST_MONGO_URI;
test('banking HTTP contracts preserve envelopes, database pagination, identity and reconciled ledger history', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId()), otherOrg = String(new mongoose.Types.ObjectId());
  const oldSecret = process.env.ACCESS_TOKEN_SECRET, oldMode = process.env.NODE_ENV;
  const secret = randomBytes(48).toString('hex'); process.env.ACCESS_TOKEN_SECRET = secret; process.env.NODE_ENV = 'test';
  await mongoose.connect(uri!, { dbName: 'erp_test_banking_http_' + orgId });
  const app = express();
  // Entitlements are controlled fixtures here; live-plan browser acceptance is separate.
  let features = ['accounts-banking-accounts', 'accounts-banking-reconciliation', 'accounts-accountant-chart-of-accounts'];
  app.use(express.json(), apiContract, verifyCapyngenToken, (req: any, _res, next) => {
    req.tenant = { entitled: true, features, products: ['accounts'], subscription: { locked: false } }; next();
  });
  app.use('/api/v1/books/banking/accounts', requireFeature('accounts-banking-accounts'), bankAccountRoutes);
  app.use('/api/v1/books/reconciliation', requireFeature('accounts-banking-reconciliation'), reconciliationRoutes);
  app.use('/api/v1/books/accountant/opening-balances', openingBalanceRoutes);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.listening ? resolve() : server.once('listening', resolve));
  const address = server.address(); assert.ok(address && typeof address !== 'string');
  const origin = 'http://127.0.0.1:' + address.port;
  try {
    await OrganizationSettings.create([{ orgId, baseCurrency: 'INR' }, { orgId: otherOrg, baseCurrency: 'INR' }]);
    const employee = new mongoose.Types.ObjectId(), outsider = new mongoose.Types.ObjectId();
    await mongoose.connection.collection('employees').insertMany([
      { _id: employee, companyId: new mongoose.Types.ObjectId(orgId), role: 'Admin' },
      { _id: outsider, companyId: new mongoose.Types.ObjectId(otherOrg), role: 'Admin' }
    ]);
    const token = jwt.sign({ _id: String(employee), companyId: orgId }, secret);
    const otherToken = jwt.sign({ _id: String(outsider), companyId: otherOrg }, secret);
    const call = async (path: string, method = 'GET', body?: unknown, auth = token) => {
      const response = await fetch(origin + '/api/v1/books/' + path, { method, headers: {
        Authorization: 'Bearer ' + auth, 'Content-Type': 'application/json', 'x-org-id': otherOrg
      }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      return { status: response.status, body: await response.json() as any };
    };
    const [equity] = await ChartOfAccount.create([{ orgId, accountName: 'QA HTTP Equity', accountType: 'Equity', status: 'Active' }]);
    const config = await call('banking/accounts/configuration');
    assert.equal(config.status, 200); assert.equal(config.body.data.currency, 'INR');
    assert.ok(Array.isArray(config.body.data.ledgerAccounts));
    const created = await call('banking/accounts', 'POST', { accountName: 'QA HTTP Bank', accountType: 'Checking', currency: 'INR',
      openingBalance: 0, openingBalanceDate: '2026-12-13', feedSource: 'Manual' });
    assert.equal(created.status, 201, JSON.stringify(created.body)); const bankId = created.body.data._id; assert.ok(bankId);
    const list = await call('banking/accounts?limit=1&page=1');
    assert.equal(list.body.data.length, 1); assert.equal(list.body.meta.totalCount, 1); assert.equal(list.body.meta.limit, 1);
    const emptyPage = await call('banking/accounts?limit=1&page=2');
    assert.deepEqual(emptyPage.body.data, []); assert.equal(emptyPage.body.meta.totalCount, 1);
    assert.equal((await call('banking/accounts/' + bankId, 'GET', undefined, otherToken)).status, 404);
    const history = await call('accountant/opening-balances');
    assert.equal(history.status, 200, JSON.stringify(history.body)); assert.equal(history.body.meta.totalCount, 0); assert.deepEqual(history.body.data, []);
    const input = { bankAccountId: bankId, requestId: 'qa-http-import', statements: [
      { date: '2026-12-13', description: 'QA HTTP capital', amount: 75, bankTransactionId: 'qa-http-1' }
    ] };
    const imported = await call('banking/accounts/import-statement', 'POST', input);
    assert.equal(imported.status, 201); assert.equal(imported.body.data.importedCount, 1);
    assert.equal((await call('banking/accounts/import-statement', 'POST', input)).body.data.duplicateCount, 1);
    const feeds = await call('reconciliation/feeds?limit=100');
    assert.equal(feeds.body.data.length, 1); const feedId = feeds.body.data[0]._id;
    const posted = await call('reconciliation/feeds/' + feedId + '/confirm', 'POST', { accountId: String(equity._id) });
    assert.equal(posted.status, 200); assert.equal(await LedgerEntry.countDocuments({ orgId }), 1);
    const reversed = await call('reconciliation/feeds/' + feedId + '/unmatch', 'POST', { reason: 'QA HTTP reversal' });
    assert.equal(reversed.status, 200); assert.equal(await LedgerEntry.countDocuments({ orgId }), 2);
    const final = await call('reconciliation/feeds?limit=100');
    assert.equal(final.body.data[0].reconciliationStatus, 'Unreconciled');
    features = [];
    assert.equal((await call('banking/accounts')).status, 403);
    assert.equal((await call('reconciliation/feeds')).status, 403);
  } finally {
    server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve()));
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
    if (oldSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET; else process.env.ACCESS_TOKEN_SECRET = oldSecret;
    if (oldMode === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = oldMode;
  }
});
