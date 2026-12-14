import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';
import { accessRule, buildAccessMap, decideAccess, planPermissions, type PlanFeatures } from '../core/access/productAccess';
import { currentPermissions } from '../core/access/olderRoles';
import { LOOKUPS, PATHS, REPORTS, RESOURCES, type Product } from '../core/access/registry';
import { applyLimits, type ResourceQuotaRule } from '../core/services/PlanQuotaService';
import { quotaForDocument } from '../core/access/quotaGuard';
import { effectiveHrmsRole, hrmsRoleSeesPayroll } from '../core/services/hrmsAccess';
import { mergeRolePermissions } from '../domains/core/controllers/roleController';
import { requireWorkspaceAdmin } from '../domains/core/middlewares/permissionMiddleware';
import { requestContext } from '../context';
import { validateIntegrationPayload } from '../routes/integrationRoutes';
import { catalogFields, catalogRecordFilter } from '../domains/billing/routes/catalogCollectionRoutes';

const id = '/65f000000000000000000001';
const admin = { isAdmin: true, permissions: {} };
const role = (permissions: Record<string, unknown>) => ({ isAdmin: false, permissions });
const decide = (actor: { isAdmin: boolean; permissions: unknown }, plan: PlanFeatures, method: string, url: string) => {
  const { product, rule } = accessRule(method, '/api/v1/' + url)!;
  return decideAccess(rule, product, actor, plan, (key: Product) => Boolean(plan[key]));
};

test('a view-only invoice user sees invoices and nothing else', () => {
  const plan = { books: ['accounts-sales-invoices', 'accounts-sales-customers', 'accounts-purchases-bills', 'accounts-reports-sales', 'accounts-dashboard-home'] };
  const viewer = role({ apps: { books: true }, books: { sales: { invoices: { view: true, edit: false } } } });
  assert.equal(decide(viewer, plan, 'GET', 'books/sales/invoices'), 'allowed');
  assert.equal(decide(viewer, plan, 'GET', 'books/sales/invoices' + id), 'allowed');
  assert.equal(decide(viewer, plan, 'POST', 'books/sales/invoices'), 'role');
  assert.equal(decide(viewer, plan, 'PUT', 'BOOKS/Sales/Invoices' + id), 'role');
  assert.equal(decide(viewer, plan, 'DELETE', 'books/sales/invoices' + id), 'role');
  assert.equal(decide(viewer, plan, 'GET', 'books/sales/customers'), 'role');
  assert.equal(decide(viewer, plan, 'GET', 'books/purchases/bills'), 'role');
  assert.equal(decide(viewer, plan, 'GET', 'books/reports/sales-summary'), 'role');
  assert.equal(decide(viewer, plan, 'GET', 'books/dashboard'), 'role');
  const closed = role({ apps: { books: false }, books: { sales: { invoices: { view: true } } } });
  assert.equal(decide(closed, plan, 'GET', 'books/sales/invoices'), 'role');
});

test('roles saved in the older format keep exactly the access they were given', () => {
  const plan = { books: ['accounts-banking-accounts', 'accounts-reports-sales', 'accounts-sales-invoices', 'accounts-dashboard-home'],
    inventory: ['inventory-items-list', 'inventory-ops-multi-warehouse', 'inventory-ops-adjustments', 'inventory-fulfillment-packages'] };
  const stored = { apps: { books: true, inventory: true }, books: { banking: { bank_accounts: { view: true } }, reports: { view: true }, sales: { quotes: true } },
    inventory: { items: { view: true, create: true }, warehouses: { view: true }, adjustments: { view: true, create: true } } };
  const actor = role(currentPermissions(stored));
  for (const [method, url] of [['GET', 'books/banking/accounts'], ['GET', 'books/reports/sales-summary'], ['GET', 'books/dashboard'], ['GET', 'inventory/items'],
    ['GET', 'inventory/warehouses' + id], ['GET', 'inventory/inventory/adjustments']]) assert.equal(decide(actor, plan, method, url), 'allowed', url);
  for (const [method, url] of [['GET', 'books/sales/invoices'], ['POST', 'inventory/warehouses'], ['GET', 'inventory/packages']]) {
    assert.equal(decide(actor, plan, method, url), 'role', url);
  }
  assert.deepEqual(stored.books.reports, { view: true });
  assert.deepEqual(currentPermissions(actor.permissions), actor.permissions);
});

test('a feature switched off in Superadmin is closed for everyone, including administrators', () => {
  const plan = { books: ['accounts-sales-quotes'], inventory: ['inventory-fulfillment-sales-orders'] };
  assert.equal(decide(admin, plan, 'GET', 'books/sales/invoices'), 'plan');
  assert.equal(decide(admin, plan, 'POST', 'books/sales/quotes' + id + '/convert-to-invoice'), 'plan');
  assert.equal(decide(admin, plan, 'GET', 'books/reports/balance-sheet'), 'plan');
  assert.equal(decide(admin, { books: ['accounts-reports-sales'] }, 'GET', 'books/dashboard'), 'plan');
  // Inventory has no invoice key of its own, so it cannot reopen what Books has switched off.
  assert.equal(decide(admin, plan, 'GET', 'inventory/sales/invoices'), 'plan');
  assert.equal(decide(admin, { inventory: plan.inventory }, 'GET', 'inventory/sales/invoices'), 'allowed');
});

test('a product outside the plan gives no access through another product', () => {
  const billing = { billing: ['billing-sales-invoices', 'billing-expenses-list'] };
  assert.equal(decide(admin, billing, 'GET', 'billing/purchases/bills'), 'plan');
  assert.equal(decide(admin, billing, 'GET', 'billing/reports/balance-sheet'), 'plan');
  assert.equal(decide(admin, { ...billing, books: ['accounts-purchases-bills'] }, 'GET', 'billing/purchases/bills'), 'allowed');
});

test('a document creator can pick customers and items without opening those modules', () => {
  const plan = { books: ['accounts-sales-invoices', 'accounts-sales-customers', 'accounts-items-list'] };
  const creator = role({ apps: { books: true }, books: { sales: { invoices: { create: true } } } });
  assert.equal(decide(creator, plan, 'GET', 'books/sales/customers?limit=50'), 'allowed');
  assert.equal(decide(creator, plan, 'GET', 'books/items'), 'allowed');
  assert.equal(decide(creator, plan, 'GET', 'books/sales/customers' + id + '/statement'), 'role');
  const map = buildAccessMap('books', creator, plan, product => product === 'books');
  assert.deepEqual(map.invoices, { plan: true, actions: ['view', 'create'] });
  assert.deepEqual(map.customers, { plan: true, actions: [] });
  assert.deepEqual(map.bills, { plan: false, actions: [] });
});

test('variants and kits follow their own Inventory plan keys', () => {
  const plan = { inventory: ['inventory-items-list', 'inventory-items-variants'] };
  const map = buildAccessMap('inventory', admin, plan, product => product === 'inventory');
  assert.equal(map['items/variants'].plan, true);
  assert.deepEqual(map['items/bom-kits'], { plan: false, actions: [] });
  const enabled = planPermissions(plan, product => product === 'inventory');
  assert.deepEqual(enabled.sort(), ['inventory.items.items', 'inventory.items.variants']);
});

test('write requests resolve to the action on the affected record and unknown routes are administrator-only', () => {
  const rule = (method: string, url: string) => accessRule(method, '/api/v1/' + url)!.rule;
  assert.deepEqual(rule('DELETE', 'inventory/purchases/bills' + id), { resource: 'bills', actions: ['delete'] });
  assert.deepEqual(rule('POST', 'books/inter-company' + id + '/approve'), { resource: 'interCompany', actions: ['approve'] });
  assert.deepEqual(rule('GET', 'books/banking/rules'), { resource: 'bankRules', actions: ['view'], lookup: true });
  assert.deepEqual(rule('GET', 'books/accountant/opening-balances'), { resource: 'chartOfAccounts', actions: ['view'], lookup: true });
  for (const url of ['books/unknown-route', 'books/constructor', 'books/hrms/payroll/batches']) {
    assert.equal(rule('GET', url), 'admin'); assert.equal(rule('POST', url), 'admin');
  }
  assert.equal(accessRule('GET', '/api/v1/bookshelf'), null);
});

test('every mounted product route is covered by the registry', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src/app.ts'), 'utf8');
  const guard = source.indexOf('enforceProductAccess, dynamicPlanQuotaInterceptor');
  assert.ok(guard > 0);
  const mounted = [...source.slice(guard).matchAll(/'(\/api\/v1\/(?:books|billing|inventory)\/[^']+)'/g)].map(match => match[1]);
  assert.ok(mounted.length > 150);
  const uncovered = mounted.filter(url => accessRule('GET', url)?.rule === 'admin' && !url.includes('/apps/'));
  assert.deepEqual(uncovered, []);
  for (const name of [...Object.values(PATHS), ...Object.keys(LOOKUPS), ...Object.values(LOOKUPS).flat()]) assert.ok(RESOURCES[name], name);
  for (const [product, file] of [['books', 'books/routes/reportsRoutes'], ['billing', 'billing/routes/billingReportsRoutes'],
    ['inventory', 'inventory/routes/inventoryReportsRoutes']] as [Product, string][]) {
    const routes = fs.readFileSync(path.join(process.cwd(), 'src/domains', file + '.ts'), 'utf8');
    for (const [, name] of routes.matchAll(/router\.get\('\/([a-z-]+)'/g)) assert.ok(name === 'drilldown' || REPORTS[product][name], `${product} report ${name}`);
  }
});

test('company limits replace plan limits, zero means unlimited and absent values keep the plan', () => {
  const rules = new Map<string, ResourceQuotaRule>();
  applyLimits(rules, { limits: { maxInvoicesPerMonth: 200, maxCustomers: 50, maxVendors: 0 }, resourceLimits: [{ key: 'projects', limit: 5, period: 'total' }] }, 'plan');
  assert.deepEqual([rules.get('invoices')?.limit, rules.get('invoices')?.period, rules.get('projects')?.limit, rules.has('vendors')], [200, 'monthly', 5, false]);
  applyLimits(rules, { resourceLimits: [{ key: 'invoices', limit: 500, period: 'monthly' }, { key: 'customers', limit: 0 }, { key: 'unknown', limit: 1 }] }, 'company');
  assert.deepEqual([rules.get('invoices')?.limit, rules.get('invoices')?.source, rules.has('customers'), rules.get('projects')?.limit, rules.has('unknown')],
    [500, 'company', false, 5, false]);
  applyLimits(rules, null, 'company');
  assert.equal(rules.get('invoices')?.limit, 500);
});

test('limits count manual journals but never journals the system posts', () => {
  assert.deepEqual(quotaForDocument('invoices', {}), { key: 'invoices', units: 1 });
  assert.deepEqual(quotaForDocument('booksjournals', { isManual: true }), { key: 'journals', units: 1 });
  assert.equal(quotaForDocument('booksjournals', {}), null);
  assert.equal(quotaForDocument('ledgerentries', {}), null);
});

test('only administrators manage users and roles, and no role can grant it', () => {
  const status = (isAdmin: boolean) => {
    let code = 0;
    const res: any = { status(value: number) { code = value; return res; }, json() { return res; } };
    requestContext.run({ orgId: 'A', userId: 'u', isAdmin, permissions: { settings: { users: { full: true }, roles: { full: true } } } },
      () => requireWorkspaceAdmin({} as Request, res, () => { code = 200; }));
    return code;
  };
  assert.equal(status(true), 200); assert.equal(status(false), 403);
  const req = { tenant: { entitled: true, products: ['accounts'], subscription: {} } } as unknown as Request;
  const merged = mergeRolePermissions(req, { settings: { users: { edit: true }, roles: { full: true }, documents: { view: true } },
    books: { settings: { full: true, users: { edit: true } }, sales: { invoices: { view: true } } } });
  assert.deepEqual(merged.settings, { documents: { view: true } });
  assert.deepEqual(merged.books, { settings: {}, sales: { invoices: { view: true } } });
});

test('integration payloads cannot name another company', () => {
  const run = (req: any) => {
    let status = 200, next = false;
    const res: any = { status: (code: number) => { status = code; return res; }, json: () => res };
    validateIntegrationPayload(req, res, () => { next = true; });
    return { status, next };
  };
  assert.deepEqual(run({ org: { _id: 'A' }, body: { companyId: 'B' } }), { status: 403, next: false });
  assert.deepEqual(run({ org: { _id: 'A' }, body: { companyId: 'A' } }), { status: 200, next: true });
  assert.deepEqual(run({ body: { companyId: 'A' }, headers: { 'x-org-id': 'A' } }), { status: 401, next: false });
});

test('catalog writes keep the company and identity of a record', () => {
  assert.deepEqual(catalogFields({ name: 'Ten off', orgId: 'B', companyId: 'B', _id: 'x', $set: {}, 'a.b': 1 }), { name: 'Ten off' });
  const filter = catalogRecordFilter('coupon-1', '65f000000000000000000001');
  assert.equal(filter.$and.length, 2);
  assert.match(JSON.stringify(filter.$and[1]), /65f000000000000000000001/);
});

test('salary reports follow the HRMS role and its payroll permission', () => {
  assert.equal(effectiveHrmsRole('hr_head'), 'HR Head');
  assert.equal(effectiveHrmsRole('Product Owner'), 'Employee');
  assert.equal(effectiveHrmsRole('People Partner', 'HR'), 'HR');
  assert.equal(effectiveHrmsRole('Custom', 'Admin'), 'Employee');
  assert.equal(hrmsRoleSeesPayroll('HR', { manage_payroll: true }), true);
  assert.equal(hrmsRoleSeesPayroll('HR', {}), false);
  assert.equal(hrmsRoleSeesPayroll('Manager', { manage_payroll: true }), false);
});
