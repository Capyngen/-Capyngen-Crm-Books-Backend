import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import { EventEmitter } from 'node:events';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { PRODUCTS, REPORTS, RESOURCES, reportRule, type Product } from '../core/access/registry';

/** Runs the real application over HTTP against a throwaway local database. Only the Superadmin answer is a fixture. */
const uri = process.env.ERP_TEST_MONGO_URI;
const skip = !uri;
const id = () => new mongoose.Types.ObjectId();
const orgId = id(), otherOrg = id(), planId = id();
const owner = id(), hrAdmin = id(), clerk = id(), titled = id(), outsider = id();
const port = 20000 + Math.floor(Math.random() * 20000);
const secret = randomBytes(48).toString('hex');
const collection = (name: string) => mongoose.connection.collection(name);

const everything = Object.fromEntries(PRODUCTS.map(product => [product, [
  (product === 'books' ? 'accounts' : product) + '-dashboard-home',
  ...Object.values(RESOURCES).flatMap(rules => rules[product]?.features || []),
  ...Object.values(REPORTS[product]).flatMap(name => reportRule(product, name).features)
]])) as Record<Product, string[]>;
let products: Product[] = [...PRODUCTS];
let removed: string[] = [];

/** Same response shape as GET /platform/entitlements. */
function superadmin(url: string) {
  const query = new URL(url).searchParams, host = (query.get('host') || '').split('.');
  const raw = query.get('product') || host[1], product = (raw === 'accounts' ? 'books' : raw) as Product;
  const entitled = products.includes(product);
  return { status: entitled ? 200 : 403, body: { data: {
    company: { id: String(orgId), name: 'QA', subdomain: 'qa-acme', status: 'active' }, subscription: { status: 'active', planName: 'QA', locked: false },
    products: products.map(entry => entry === 'books' ? 'accounts' : entry), product: product === 'books' ? 'accounts' : product, entitled,
    modules: ['all'], features: entitled ? everything[product].filter(feature => !removed.includes(feature)) : []
  } } };
}

const realGet = https.get;
let restoreClock = () => {};
/** Entitlements are cached for 30 seconds; moving the clock makes a Superadmin change visible without waiting. */
function refreshPlan() {
  const now = Date.now;
  const previous = restoreClock;
  Date.now = () => now() + 31_000;
  restoreClock = () => { Date.now = now; previous(); };
}

async function call(user: mongoose.Types.ObjectId, method: string, path: string, body?: unknown, org = orgId) {
  const product = /^(books|billing|inventory)/.exec(path)?.[0] || 'books';
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }), headers: {
    'Content-Type': 'application/json', 'x-subdomain': 'qa-acme', 'x-product': product, 'x-org-id': String(org),
    Authorization: 'Bearer ' + jwt.sign({ _id: String(user), companyId: String(org) }, secret, { expiresIn: '1h' })
  } });
  return { status: response.status, body: await response.json().catch(() => null) as any };
}
let customer: string;
const invoice = (product: Product, extra = {}) => call(owner, 'POST', product + '/sales/invoices', {
  invoiceNumber: 'QA-' + randomBytes(6).toString('hex'), customer, invoiceDate: new Date().toISOString(), dueDate: new Date().toISOString(),
  status: 'Draft', currency: 'INR', items: [{ name: 'Work', quantity: 1, rate: 100, amount: 100 }], subTotal: 100, total: 100, ...extra });
const limit = (limits: Record<string, number>) => collection('plans').updateOne({ _id: planId }, { $set: { limits } });

before(async () => {
  if (skip) return;
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const target = new URL(uri!); target.pathname = '/erp_test_access_' + orgId;
  // Set before the application loads .env, which never replaces values that already exist.
  Object.assign(process.env, { MONGODB_URI: String(target), PORT: String(port), ACCESS_TOKEN_SECRET: secret, NODE_ENV: 'test',
    SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '', AWS_ACCESS_KEY_ID: '', AWS_SECRET_ACCESS_KEY: '', ORINITE_PLATFORM_KEY: 'qa' });
  (https as any).get = (url: string, _options: unknown, done: (response: any) => void) => {
    const request = Object.assign(new EventEmitter(), { destroy() {} }), answer = superadmin(String(url));
    const response = Object.assign(new EventEmitter(), { statusCode: answer.status });
    setImmediate(() => { done(response); response.emit('data', JSON.stringify(answer.body)); response.emit('end'); });
    return request;
  };
  await import('../app');
  await mongoose.connection.asPromise();
  assert.equal(mongoose.connection.name, 'erp_test_access_' + orgId);
  await collection('companyprofiles').insertMany([
    { _id: orgId, companyName: 'QA', subdomain: 'qa-acme', createdBy: owner }, { _id: otherOrg, companyName: 'Other', subdomain: 'qa-other' }]);
  await collection('organizationsettings').insertOne({ orgId: String(orgId), baseCurrency: 'INR' });
  await collection('plans').insertOne({ _id: planId, name: 'QA', limits: {} });
  await collection('subscriptions').insertOne({ companyId: orgId, planId, status: 'active' });
  const person = (_id: mongoose.Types.ObjectId, email: string, role: string, companyId = orgId, extra = {}) =>
    ({ _id, email, role, companyId, firstName: email.split('@')[0], lastName: 'QA', isActive: true, employeeStatus: 'Active', ...extra });
  await collection('employees').insertMany([
    person(owner, 'owner@example.invalid', 'Admin', orgId, { isWorkspaceOwner: true }), person(hrAdmin, 'hradmin@example.invalid', 'Admin'),
    person(clerk, 'clerk@example.invalid', 'Employee'), person(titled, 'titled@example.invalid', 'Sales Manager Admin'),
    person(outsider, 'outsider@example.invalid', 'Employee', otherOrg, { password: await bcrypt.hash('original-password', 4) })
  ] as any[]);
  for (let attempt = 0; attempt < 50; attempt++) {
    if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false)) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  const created = await call(owner, 'POST', 'books/sales/customers', { name: 'QA Customer', displayName: 'QA Customer', currency: 'INR' });
  assert.ok([200, 201].includes(created.status), JSON.stringify(created.body));
  customer = String((created.body.data || created.body)._id);
});

after(async () => {
  if (skip) return;
  (https as any).get = realGet; restoreClock();
  if (mongoose.connection.name.startsWith('erp_test_access_')) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  setTimeout(() => process.exit(), 500).unref();
});

test('owner and HRMS administrator administer every product; a job title does not', { skip }, async () => {
  for (const user of [owner, hrAdmin]) for (const product of PRODUCTS) {
    const me = await call(user, 'GET', product + '/me');
    assert.equal(me.status, 200, JSON.stringify(me.body)); assert.equal(me.body.data.isAdmin, true);
    assert.deepEqual(me.body.data.access.items.actions.slice(0, 4), ['view', 'create', 'edit', 'delete'], product);
  }
  assert.equal((await call(titled, 'GET', 'books/me')).body.data.isAdmin, false);
  assert.equal((await call(titled, 'GET', 'books/sales/invoices')).status, 403);
  assert.equal((await call(titled, 'GET', 'rbac/users')).status, 403);
});

test('an administrator gives an employee a view-only role, which only views, and the change is recorded', { skip }, async () => {
  const role = await call(owner, 'POST', 'rbac/roles', { name: 'Invoice viewer', permissions: { apps: { books: true },
    settings: { users: { full: true }, roles: { full: true } }, books: { sales: { invoices: { view: true } } } } });
  assert.equal(role.status, 201, JSON.stringify(role.body));
  assert.deepEqual(role.body.data.permissions.settings || {}, {});
  const roleId = role.body.data._id;
  const assigned = await call(hrAdmin, 'PATCH', `rbac/users/${clerk}/books-role`, { roleId });
  assert.equal(assigned.status, 200, JSON.stringify(assigned.body));
  const draft = await invoice('books'); assert.equal(draft.status, 201, JSON.stringify(draft.body));
  const path = 'books/sales/invoices/' + (draft.body.data || draft.body)._id;
  assert.equal((await call(clerk, 'GET', 'books/sales/invoices')).status, 200);
  assert.equal((await call(clerk, 'GET', path)).status, 200);
  for (const [method, url] of [['POST', 'books/sales/invoices'], ['PUT', path], ['DELETE', path], ['GET', 'books/sales/customers'], ['GET', 'books/dashboard'],
    ['GET', 'billing/sales/invoices'], ['GET', 'rbac/roles'], ['PATCH', `rbac/users/${clerk}/books-role`], ['POST', 'rbac/users/invite'], ['GET', 'rbac/history']]) {
    assert.equal((await call(clerk, method, url, method === 'GET' ? undefined : { roleId })).status, 403, method + ' ' + url);
  }
  const me = await call(clerk, 'GET', 'books/me');
  assert.deepEqual(me.body.data.access.invoices.actions, ['view']); assert.deepEqual(me.body.data.planPermissions, []);
  const history = await call(owner, 'GET', 'rbac/history');
  assert.ok(history.body.data.some((entry: any) => entry.type === 'User' && entry.changedBy === 'hradmin QA' && entry.newValues.roleName === 'Invoice viewer'));
  assert.equal((await call(owner, 'PATCH', `rbac/users/${outsider}/books-role`, { roleId })).status, 404);
  assert.equal((await call(owner, 'DELETE', 'rbac/users/' + clerk)).status, 200);
  assert.ok(await collection('employees').findOne({ _id: clerk }));
  assert.equal((await call(clerk, 'GET', 'books/sales/invoices')).status, 403);
});

test('inviting creates a new login and never touches an existing account', { skip }, async () => {
  const roleId = (await call(owner, 'GET', 'rbac/roles')).body.data.find((role: any) => role.name === 'Invoice viewer')._id;
  const invite = (email: string, password = 'a-new-password') => call(owner, 'POST', 'rbac/users/invite', { name: 'New Person', email, password, roleId });
  assert.equal((await invite('new@example.invalid')).status, 201);
  assert.equal((await invite('new@example.invalid')).status, 409);
  assert.equal((await invite('short@example.invalid', 'short')).status, 400);
  assert.equal((await invite('outsider@example.invalid')).status, 409);
  const other = await collection('employees').findOne({ _id: outsider });
  assert.ok(await bcrypt.compare('original-password', other!.password)); assert.equal(String(other!.companyId), String(otherOrg));
  const login = await collection('employees').findOne({ email: 'new@example.invalid' });
  assert.equal((await call(login!._id, 'GET', 'books/sales/invoices')).status, 200);
  await limit({ maxUsers: 1 });
  assert.equal((await invite('over@example.invalid')).status, 403);
  assert.equal(await collection('employees').findOne({ email: 'over@example.invalid' }), null);
  await limit({});
});

test('an invoice limit is exact across products and parallel requests, and voiding does not free a place', { skip }, async () => {
  const used = await collection('invoices').countDocuments({ orgId: String(orgId) });
  await limit({ maxInvoicesPerMonth: used + 5 });
  const results = await Promise.all(Array.from({ length: 15 }, (_, index) => invoice(PRODUCTS[index % 3])));
  const statuses = results.map(result => result.status);
  assert.equal(statuses.filter(status => status === 201).length, 5, JSON.stringify(results.filter(r => ![201, 403].includes(r.status))[0] || statuses));
  assert.equal(await collection('invoices').countDocuments({ orgId: String(orgId) }), used + 5);
  const refused = results.find(result => result.status !== 201)!;
  assert.equal(refused.status, 403); assert.equal(refused.body.code, 'PLAN_LIMIT_REACHED');
  const quota = (await call(owner, 'GET', 'billing/me')).body.data.planQuota.quotas.find((entry: any) => entry.key === 'invoices');
  assert.deepEqual([quota.used, quota.limit], [used + 5, used + 5]);
  await collection('invoices').updateOne({ orgId: String(orgId) }, { $set: { status: 'Void' } });
  assert.equal((await invoice('books')).status, 403);
  // A company limit wins over the plan limit, and zero is unlimited.
  await collection('subscriptions').updateOne({ companyId: orgId }, { $set: { limits: { maxInvoicesPerMonth: used + 6 } } });
  assert.equal((await invoice('inventory')).status, 201); assert.equal((await invoice('inventory')).status, 403);
  await collection('subscriptions').updateOne({ companyId: orgId }, { $set: { limits: { maxInvoicesPerMonth: 0 } } });
  assert.equal((await invoice('books')).status, 201);
  await collection('subscriptions').updateOne({ companyId: orgId }, { $unset: { limits: '' } }); await limit({});
});

test('switching a feature or product off in Superadmin closes it for administrators and keeps the data', { skip }, async () => {
  const before = await collection('invoices').countDocuments({});
  removed = ['accounts-sales-invoices']; refreshPlan();
  assert.equal((await call(owner, 'GET', 'books/sales/invoices')).body.code, 'FEATURE_NOT_ACTIVE');
  assert.equal((await invoice('books')).status, 403);
  assert.equal((await call(owner, 'GET', 'books/me')).body.data.access.invoices.plan, false);
  assert.equal((await call(owner, 'GET', 'books/sales/customers')).status, 200);
  removed = []; products = ['books']; refreshPlan();
  assert.equal((await call(owner, 'GET', 'books/sales/invoices')).status, 200);
  assert.equal((await call(owner, 'GET', 'billing/sales/invoices')).status, 403);
  assert.equal((await call(owner, 'GET', 'inventory/items')).status, 403);
  products = [...PRODUCTS]; refreshPlan();
  assert.equal((await call(owner, 'GET', 'billing/sales/invoices')).status, 200);
  assert.equal(await collection('invoices').countDocuments({}), before);
});

test('Books has no HR pages, and another company is never reachable', { skip }, async () => {
  for (const path of ['employees', 'payroll/batches', 'leaves', 'attendance', 'expense-claims']) {
    assert.ok([403, 404].includes((await call(owner, 'GET', 'books/hrms/' + path)).status), path);
  }
  assert.ok([401, 403].includes((await call(owner, 'GET', 'books/sales/invoices', undefined, otherOrg)).status));
  assert.ok([401, 403].includes((await call(outsider, 'GET', 'books/sales/invoices', undefined, otherOrg)).status));
});

test('every main list page answers for an administrator', { skip }, async () => {
  const failures: string[] = [];
  const pages: Record<Product, string> = {
    books: 'items sales/customers sales/quotes sales/sales-orders sales/invoices sales/recurring-invoices sales/delivery-challans sales/payments-received sales/credit-notes purchases/vendors purchases/expenses purchases/recurring-expenses purchases/purchase-orders purchases/bills purchases/recurring-bills purchases/payments-made purchases/vendor-credits time-tracking/projects time-tracking/time-entries banking/accounts banking/rules accountant/journals accountant/chart-of-accounts accountant/budgets inter-company dashboard audit-trail ' + Object.keys(REPORTS.books).map(name => 'reports/' + name).join(' '),
    billing: 'customers items plans addons coupons pricing-widgets sales/subscriptions sales/invoices sales/quotes sales/credit-notes payments expenses events dashboard ' + Object.keys(REPORTS.billing).map(name => 'reports/' + name).join(' '),
    inventory: 'items warehouses transfer-orders inventory/adjustments inventory/cycle-counts inventory/landed-costs move-orders putaways fulfillment packages shipments sales/sales-orders sales/returns purchases/purchase-orders purchases/receives purchases/vendors work-orders mrp routings machines dashboard ' + Object.keys(REPORTS.inventory).filter(name => name !== 'putaway-storage').map(name => 'reports/' + name).join(' ')
  };
  for (const product of PRODUCTS) for (const page of pages[product].split(' ')) {
    const result = await call(owner, 'GET', product + '/' + page);
    if (result.status !== 200) failures.push(`${result.status} ${product}/${page} ${result.body?.message || ''}`);
  }
  assert.deepEqual(failures, []);
});
