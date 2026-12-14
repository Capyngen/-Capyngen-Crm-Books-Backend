import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import vendorRoutes from '../domains/books/routes/vendorRoutes';
import { apiContract } from '../core/middlewares/apiContract';
import { verifyCapyngenToken } from '../core/middlewares/hrmsAuth';
import Vendor from '../domains/inventory/models/Vendor';
import VendorReview from '../domains/inventory/models/VendorReview';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import { Role } from '../domains/core/models/Role';
import { UserOrganization } from '../domains/core/models/UserOrganization';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import { LedgerService } from '../domains/books/services/ledgerService';
import { lockPurchasingVendor } from '../domains/inventory/services/VendorMasterService';
import { vendorDocumentBalances } from '../domains/inventory/services/VendorBalances';

test('vendor document balances retain currency separation and flag unknown legacy balances', () => {
  const balance = vendorDocumentBalances([
    { vendorId: 'supplier', currency: 'INR', balanceDue: 100 }, { vendorId: 'supplier', currency: 'USD', balanceDue: 200 }
  ], [{ vendorId: 'supplier', currency: 'USD', remainingCredits: 25 }])('supplier', 'INR');
  assert.equal(balance.payables, 100); assert.equal(balance.unusedCredits, 0);
  assert.equal(balance.balancesByCurrency.find(row => row.currency === 'USD')?.payables, 200);
  assert.equal(balance.balancesByCurrency.find(row => row.currency === 'USD')?.unusedCredits, 25);
  assert.equal(balance.needsReconciliation, false);
  assert.equal(vendorDocumentBalances([{ vendorId: 'supplier', currency: 'INR' }], [])('supplier', 'INR').needsReconciliation, true);
  assert.equal(vendorDocumentBalances([{ vendorId: 'supplier', balanceDue: 100 }], [])('supplier', 'INR').needsReconciliation, true);
});

const uri = process.env.ERP_TEST_MONGO_URI;
test('vendor master, onboarding, reviews and payable statements preserve roles, tenants and actual history over HTTP', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId()), otherOrg = String(new mongoose.Types.ObjectId());
  const oldSecret = process.env.ACCESS_TOKEN_SECRET; const secret = randomBytes(48).toString('hex'); process.env.ACCESS_TOKEN_SECRET = secret;
  await mongoose.connect(uri!, { dbName: 'erp_test_vendor_master_' + orgId });
  const app = express(); app.use(express.json(), apiContract, verifyCapyngenToken);
  for (const product of ['books', 'billing', 'inventory']) app.use('/api/v1/' + product + '/purchases/vendors', vendorRoutes);
  app.use((failure: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => res.status(failure.statusCode || 500).json({ message: failure.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.listening ? resolve() : server.once('listening', resolve));
  const address = server.address(); assert.ok(address && typeof address !== 'string'); const origin = 'http://127.0.0.1:' + address.port;
  try {
    await Promise.all([VendorReview.init(), Vendor.init(), Role.init(), UserOrganization.init()]);
    await OrganizationSettings.create([{ orgId, baseCurrency: 'INR' }, { orgId: otherOrg, baseCurrency: 'INR' }]);
    const admin = new mongoose.Types.ObjectId(), outsider = new mongoose.Types.ObjectId(), editor = new mongoose.Types.ObjectId();
    await mongoose.connection.collection('employees').insertMany([
      { _id: admin, companyId: new mongoose.Types.ObjectId(orgId), role: 'Admin', email: 'qa-admin@example.invalid' },
      { _id: outsider, companyId: new mongoose.Types.ObjectId(otherOrg), role: 'Admin', email: 'qa-outsider@example.invalid' },
      { _id: editor, companyId: new mongoose.Types.ObjectId(orgId), role: 'Employee', email: 'qa-editor@example.invalid' }
    ]);
    const role = await Role.create({ orgId, name: 'Vendor clerk', permissions: { books: { purchases: { vendors: { view: true, create: true, edit: true } } } } });
    await UserOrganization.create({ orgId, userId: editor, email: 'qa-editor@example.invalid', roleId: role._id, status: 'Active' });
    const token = jwt.sign({ _id: String(admin), companyId: orgId }, secret), otherToken = jwt.sign({ _id: String(outsider), companyId: otherOrg }, secret);
    const editorToken = jwt.sign({ _id: String(editor), companyId: orgId }, secret);
    const call = async (suffix = '', method = 'GET', body?: unknown, auth = token, product = 'books') => {
      const response = await fetch(origin + '/api/v1/' + product + '/purchases/vendors' + suffix, { method,
        headers: { Authorization: 'Bearer ' + auth, 'Content-Type': 'application/json', 'x-org-id': otherOrg },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      return { status: response.status, body: await response.json() as any };
    };
    assert.equal((await call('/configuration', 'GET', undefined, editorToken)).body.data.baseCurrency, 'INR');
    const create = await call('', 'POST', { displayName: 'QA supplier', email: 'qa-supplier@example.invalid', creditLimit: 0 });
    assert.equal(create.status, 201, JSON.stringify(create.body)); const id = create.body.data._id;
    assert.equal(create.body.data.onboardingStatus, 'Draft'); assert.equal(create.body.data.rating.reviewCount, 0);
    assert.equal(create.body.data.portalAccess, false); assert.equal(create.body.data.createdBy, String(admin));
    assert.equal((await call('/' + id, 'PUT', { orgId: otherOrg })).status, 409);
    assert.equal((await call('/' + id, 'PUT', { rating: { score: 5, reviewCount: 999 } })).status, 409);
    assert.equal((await call('/' + id, 'PUT', { openingBalance: 100 })).status, 409);
    assert.equal((await call('/' + id, 'PUT', { portalAccessStatus: 'Active', portalAccess: true })).status, 409);
    const vendorB = await call('', 'POST', { displayName: 'QA other supplier' }, otherToken);
    assert.equal(vendorB.status, 201);
    for (const child of ['', '/transactions', '/statement', '/activity', '/bills', '/purchase-orders', '/payments', '/credits']) {
      assert.equal((await call('/' + vendorB.body.data._id + child)).status, 404, child);
    }
    await mongoose.connection.collection('bills').insertOne({ orgId: otherOrg, vendorId: new mongoose.Types.ObjectId(id), billNumber: 'CORRUPT-CROSS-TENANT', totalAmount: 999, billDate: new Date(), status: 'Open' });
    const related = await call('/' + id + '/transactions');
    assert.equal(related.body.data.bills.length, 0);
    for (const product of ['books', 'billing', 'inventory']) assert.equal((await call('/' + id, 'GET', undefined, token, product)).status, 200);
    assert.equal((await call('/' + id, 'GET', undefined, editorToken, 'inventory')).status, 403);
    const restricted = await call('/' + id, 'GET', undefined, editorToken);
    assert.equal(restricted.body.data.financialSummaryRestricted, true); assert.equal(restricted.body.data.payables, null);
    assert.equal((await call('/' + id + '/statement', 'GET', undefined, editorToken)).status, 403);
    for (const child of ['/bills', '/purchase-orders', '/payments', '/credits']) {
      assert.equal((await call('/' + id + child, 'GET', undefined, editorToken)).status, 403);
    }
    const hidden = await call('/' + id + '/transactions', 'GET', undefined, editorToken);
    assert.equal(hidden.body.data.bills.length, 0); assert.equal(hidden.body.data.restrictedSections.length, 4);
    assert.equal((await call('/' + id + '/onboarding', 'POST', { status: 'Approved', notes: 'Attempt to skip review' })).status, 409);
    assert.equal((await call('/' + id + '/onboarding', 'POST', { status: 'UnderReview', notes: 'KYC ready for review' }, editorToken)).status, 200);
    assert.equal((await call('/' + id + '/onboarding', 'POST', { status: 'Approved', notes: 'Clerk cannot approve' }, editorToken)).status, 403);
    assert.equal((await call('/' + id + '/onboarding', 'POST', { status: 'Approved', notes: 'Reviewed actual master details' })).status, 200);
    const approved = await call('/' + id);
    assert.equal(approved.body.data.onboardingHistory.length, 2); assert.equal(approved.body.data.portalAccessStatus, 'Not Invited');
    await mongoose.connection.transaction(session => lockPurchasingVendor(orgId, id, session, true));
    const evaluation = { requestId: 'qa-review-1', deliveryScore: 4, qualityScore: 2, priceScore: 3 };
    const reviews = await Promise.all([call('/' + id + '/ratings', 'POST', evaluation, editorToken), call('/' + id + '/ratings', 'POST', evaluation, editorToken)]);
    assert.equal(reviews[0].status, 201); assert.equal(reviews[1].status, 201);
    assert.equal(String(reviews[0].body.data.review._id), String(reviews[1].body.data.review._id));
    assert.equal(reviews[0].body.data.rating.reviewCount, 1); assert.equal(reviews[0].body.data.rating.score, 3);
    assert.equal((await call('/' + id + '/ratings', 'POST', { ...evaluation, qualityScore: 5 })).status, 409);
    assert.equal((await call('/' + id + '/ratings', 'POST', { ...evaluation, requestId: 'qa-review-2', deliveryScore: 5, qualityScore: 5, priceScore: 5 })).status, 201);
    const summary = await call('/' + id); assert.equal(summary.body.data.rating.reviewCount, 2); assert.equal(summary.body.data.rating.score, 4); assert.equal(summary.body.data.reviews.length, 2);
    const [bank, payable, expense] = await ChartOfAccount.create([
      { orgId, accountName: 'QA bank', accountType: 'Bank' }, { orgId, accountName: 'QA AP', accountType: 'Accounts Payable' },
      { orgId, accountName: 'QA purchases', accountType: 'Expense' }
    ]);
    const post = (key: string, date: string, amount: number) => LedgerService.postTransaction(orgId, key, 'Bill', new Date(date), [
      { accountId: String(expense._id), debit: amount }, { accountId: String(payable._id), credit: amount, contactId: id }
    ]);
    await post('qa-prior-bill', '2026-11-01', 100); await post('qa-current-bill', '2026-12-01', 300);
    const payment = await LedgerService.postTransaction(orgId, 'qa-payment', 'PaymentMade', new Date('2026-12-02'), [
      { accountId: String(payable._id), debit: 80, contactId: id }, { accountId: String(bank._id), credit: 80 }
    ]);
    await LedgerService.postTransaction(orgId, 'qa-payment-reversed', 'PaymentMadeReversal', new Date('2026-12-03'), [
      { accountId: String(payable._id), credit: 80, contactId: id }, { accountId: String(bank._id), debit: 80 }
    ], { reversalOfId: payment._id as mongoose.Types.ObjectId });
    const statement = await call('/' + id + '/statement?startDate=2026-12-02&endDate=2026-12-31');
    assert.equal(statement.status, 200); assert.equal(statement.body.data.openingBalance, 400); assert.equal(statement.body.data.closingBalance, 400);
    assert.equal(statement.body.data.totalDebit, 80); assert.equal(statement.body.data.totalCredit, 80); assert.equal(statement.body.data.transactions.length, 2);
    assert.equal(statement.body.data.currency, 'INR');
    assert.equal((await call('/' + id + '/statement?startDate=bad')).status, 400);
    const second = await call('', 'POST', { displayName: 'QA second supplier' });
    assert.equal((await call('/archive', 'POST', { ids: [id, vendorB.body.data._id] })).status, 404);
    assert.equal((await Vendor.findById(id))?.get('deletedAt'), undefined);
    assert.equal((await call('/archive', 'POST', { ids: [id, second.body.data._id] }, editorToken)).status, 403);
    const archived = await call('/archive', 'POST', { ids: [id, second.body.data._id] });
    assert.equal(archived.status, 200); assert.equal(archived.body.data.archivedCount, 2);
    const archivedDate = (await Vendor.findById(id))?.get('deletedAt')?.toISOString();
    assert.equal((await call('/' + id, 'DELETE')).status, 200);
    assert.equal((await Vendor.findById(id))?.get('deletedAt')?.toISOString(), archivedDate);
    assert.ok((await Vendor.findById(id))?.get('deletedAt')); assert.equal((await call('')).body.meta.totalCount, 0);
    assert.equal((await call('/' + id + '/statement')).body.data.closingBalance, 400);
    await assert.rejects(mongoose.connection.transaction(session => lockPurchasingVendor(orgId, id, session, true)), /active vendor/);
    assert.equal((await call('/' + id, 'PUT', { displayName: 'Cannot edit archived profile' })).status, 404);
  } finally {
    server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve()));
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
    if (oldSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET; else process.env.ACCESS_TOKEN_SECRET = oldSecret;
  }
});
