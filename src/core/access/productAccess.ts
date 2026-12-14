import type { NextFunction, Request, Response } from 'express';
import { getWorkspaceActor } from '../services/workspaceActor';
import { getEntitlementsByProduct, parseEntitlementProduct, workspaceHasProduct } from '../middlewares/entitlements';
import { featurePrefix, GROUPS, ITEM_PAGES, LOOKUPS, PATHS, PRODUCTS, REPORTS, reportRule, RESOURCES, type FeatureRule, type Product, type ProductRules } from './registry';

type Action = 'view' | 'create' | 'edit' | 'delete' | 'approve';
type Actor = { isAdmin: boolean; permissions: unknown };
export type PlanFeatures = Partial<Record<Product, string[]>>;

/** These routers check the write action inside the route or controller. Plan feature and read access are still checked here. */
const SELF_GUARDED = new Set(['items', 'customers', 'vendors', 'payments', 'payments-received', 'payments-made', 'vendor-credits', 'credit-notes',
  'recurring-invoices', 'subscriptions', 'inventory-adjustments', 'adjustments', 'landed-costs', 'cycle-counts',
  'chart-of-accounts', 'accounts', 'banking', 'banking-rules', 'rules', 'reconciliation', 'opening-balances', 'tax-compliance',
  'taxes', 'currency-adjustments', 'work-orders', 'returns']);

/** Workspace-level routes that resolve their own access, or hold nothing beyond the signed-in user's own context. */
const OPEN = new Set(['me', 'notifications', 'plan-quotas', 'quick-guide', 'approvals', 'source-tax', 'cost-accounting']);
/** Setup values that most forms need. Reading them is open; changing them is not. */
const REFERENCE = new Set(['taxes', 'branches', 'dimensions', 'fiscal-calendars', 'warehouses']);

/** Converting a document needs permission to create the resulting document. */
const CONVERSIONS: Record<string, string> = {
  'convert-to-invoice': 'invoices', 'invoice-timesheets': 'invoices', 'convert-to-sales-order': 'salesOrders',
  'convert-to-delivery-challan': 'deliveryChallans', 'convert-to-bill': 'bills', 'bill-match': 'bills',
  'convert-to-receive': 'purchaseReceives',
};
const READ_ONLY = new Set(['preview', 'commercial-preview', 'check-threshold', 'send-email', 'send-statement', 'ocr']);

export type AccessRule =
  | 'open' | 'admin'
  /** actions null: the handler checks the action itself. lookup: a list or single-record read that forms may use. */
  | { resource: string; actions: Action[] | null; lookup?: boolean }
  /** dashboard: company figures on the home page; needs the Home Dashboard plan key and access to any report. */
  | { report: string | null; dashboard?: true };

/** Resolves what a product request needs. Express matches routes case-insensitively, so this does too. */
export function accessRule(method: string, url: string): { product: Product; rule: AccessRule } | null {
  const match = /^\/api\/v1\/(books|billing|inventory)(?:\/([^?#]*))?(?:[?#]|$)/i.exec(url);
  if (!match) return null;
  const product = match[1].toLowerCase() as Product;
  const parts = (match[2] || '').toLowerCase().split('/').filter(Boolean);
  const verb = method.toUpperCase();
  const read = ['GET', 'HEAD', 'OPTIONS'].includes(verb);
  const result = (rule: AccessRule) => ({ product, rule });
  while (parts.length > 1 && GROUPS.has(parts[0])) parts.shift();
  let [head = '', ...rest] = parts;
  if (head === 'banking' && ['rules', 'reconciliation'].includes(rest[0])) head = rest.shift()!;
  else if (head === 'banking' && rest[0] === 'feeds') head = 'reconciliation';
  const last = rest[rest.length - 1] || '';

  if (OPEN.has(head)) return result('open');
  if (head === 'reports') return result({ report: rest[0] || null });
  if (head === 'dashboard') return result(read ? { report: null, dashboard: true } : 'admin');
  if (head === 'audit-trail') return result(read ? { report: 'activity-log' } : 'admin');
  let resource = Object.hasOwn(PATHS, head) ? PATHS[head] : undefined;
  if (!resource) return result('admin');
  if (head === 'expenses' && rest[0] === 'recurring') { resource = 'recurringExpenses'; rest = rest.slice(1); }

  if (read) {
    if (REFERENCE.has(head) || last === 'configuration') return result('open');
    return result({ resource, actions: ['view'], lookup: rest.length <= 1 });
  }
  if (resource === 'ai') return result(last === 'replenish' ? { resource: 'purchaseOrders', actions: ['create'] } : { resource, actions: ['view'] });
  if (resource === 'mrp') return result({ resource, actions: ['create'] });
  // Actions with a dedicated permission check in their own handler.
  if (SELF_GUARDED.has(head) ||
    resource === 'invoices' && ['consolidate', 'void-shipment-invoice'].includes(last) ||
    resource === 'shipments' && last === 'billing-invoice' ||
    resource === 'bills' && last === 'reverse' ||
    resource === 'purchaseOrders' && last === 'approve' ||
    resource === 'purchaseReceives' && rest[1] === 'supplier-returns') return result({ resource, actions: null });

  if (verb === 'DELETE') return result({ resource, actions: ['delete'] });
  if (verb !== 'POST') return result({ resource, actions: ['edit'] });
  if (Object.hasOwn(CONVERSIONS, last)) return result({ resource: CONVERSIONS[last], actions: ['create'] });
  if (READ_ONLY.has(last)) return result({ resource, actions: ['view', 'create'] });
  if (resource === 'yearEnd' || last === 'depreciation-run') return result({ resource, actions: ['approve', 'create'] });
  if (last === 'reverse') return result({ resource, actions: ['approve', 'delete'] });
  if (last === 'approve') return result({ resource, actions: ['approve'] });
  if (last === 'request-approval') return result({ resource, actions: ['create', 'edit'] });
  // A POST to a collection creates; a POST below a record changes that record.
  const creates = rest.length === 0 || ['bulk', 'scenarios', 'categories'].includes(last) || resource === 'events';
  return result({ resource, actions: creates ? ['create'] : ['edit'] });
}

const hasProduct = (req: Request, product: Product) => workspaceHasProduct(req, featurePrefix(product));

/** Plan features of one product. Each list is the one Superadmin returned for that product. */
async function planFeatures(req: Request, product: Product): Promise<string[]> {
  if (!hasProduct(req, product)) return [];
  const tenant = (req as any).tenant;
  if (parseEntitlementProduct(tenant.product) === parseEntitlementProduct(product)) return tenant.features || [];
  const found = await getEntitlementsByProduct(tenant.company.subdomain, featurePrefix(product));
  const data = found.data;
  const valid = found.status === 200 && data?.entitled && !data.subscription?.locked && data.company?.id === tenant.company?.id;
  return valid ? data!.features || [] : [];
}

/** Loaded once per request, before the request's tenant is pointed at the product in the URL. */
async function loadPlan(req: Request): Promise<PlanFeatures> {
  return (req as any).workspacePlan ||= Object.fromEntries(
    await Promise.all(PRODUCTS.map(async product => [product, await planFeatures(req, product)])));
}

type Active = (product: Product) => boolean;
type Candidate = { product: Product; rule: FeatureRule };

/** Enabled rules: the product's own, or the owning products' when this product does not define the feature. */
function enabledRules(rules: ProductRules, product: Product, plan: PlanFeatures, active: Active): Candidate[] {
  const owners = rules[product] ? [product] : PRODUCTS.filter(key => rules[key] && active(key));
  return owners.map(key => ({ product: key, rule: rules[key]! })).filter(({ product: key, rule }) => {
    const deciders = (rule.decidedBy || []).filter(active);
    return (deciders.length ? deciders : [key]).some(source => rules[source]?.features.some(feature => plan[source]?.includes(feature)));
  });
}

function grants(actor: Actor, { product, rule }: Candidate, actions: string[] | 'any') {
  if (actor.isAdmin) return true;
  const permissions = (actor.permissions || {}) as Record<string, any>;
  if (permissions.apps?.[product] !== true && !(product === 'books' && permissions.apps?.accounts === true)) return false;
  return rule.permissions.some(path => {
    const [module, entity] = path.split('.');
    const group = module === 'settings' ? permissions.settings : permissions[product]?.[module];
    const entry = group?.[entity];
    return group === true || group?.full === true || entry === true || entry?.full === true ||
      (actions === 'any' ? Object.values(entry || {}).includes(true) : actions.some(action => entry?.[action] === true));
  });
}

export type AccessDecision = 'allowed' | 'plan' | 'role';

/** Plan first, then role. Holding any action on a feature includes seeing it. */
export function decideAccess(rule: AccessRule, product: Product, actor: Actor, plan: PlanFeatures, active: Active): AccessDecision {
  if (rule === 'open') return 'allowed';
  if (rule === 'admin') return actor.isAdmin ? 'allowed' : 'role';
  if ('report' in rule) {
    if (rule.dashboard && !plan[product]?.includes(`${featurePrefix(product)}-dashboard-home`)) return 'plan';
    const own = REPORTS[product];
    let candidates: Candidate[] = [];
    if (!rule.report || rule.report === 'drilldown') {
      candidates = [...new Set(Object.values(own))].map(name => ({ product, rule: reportRule(product, name) }));
    } else if (Object.hasOwn(own, rule.report)) {
      candidates = [{ product, rule: reportRule(product, own[rule.report]) }];
    } else if (Object.hasOwn(REPORTS.books, rule.report) && active('books')) {
      // Billing and Inventory also serve shared Books reports, which stay under the Books plan and role.
      candidates = [{ product: 'books', rule: reportRule('books', REPORTS.books[rule.report]) }];
    }
    const enabled = candidates.filter(entry => entry.rule.features.some(feature => plan[entry.product]?.includes(feature)));
    return !enabled.length ? 'plan' : enabled.some(entry => grants(actor, entry, 'any')) ? 'allowed' : 'role';
  }
  const rules = enabledRules(RESOURCES[rule.resource], product, plan, active);
  const actions = rule.actions?.includes('view') ? 'any' : rule.actions;
  if (rules.length && (actions === null || rules.some(entry => grants(actor, entry, actions || [])))) return 'allowed';
  if (rule.lookup && (LOOKUPS[rule.resource] || []).some(dependent =>
    enabledRules(RESOURCES[dependent], product, plan, active).some(entry => grants(actor, entry, ['create', 'edit'])))) return 'allowed';
  return rules.length ? 'role' : 'plan';
}

/** Without the Inventory product, variants and kits are part of the Books or Billing item list. */
function itemClassInPlan(itemClass: unknown, plan: PlanFeatures, active: Active) {
  const page = Object.values(ITEM_PAGES).find(entry => entry.itemClasses.includes(String(itemClass)));
  return !page || !active('inventory') || enabledRules(page.rule, 'inventory', plan, active).length > 0;
}

/** Enforces Superadmin plan features and the role matrix on every Books, Billing and Inventory request. */
export const enforceProductAccess = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resolved = accessRule(req.method, req.originalUrl);
    if (!resolved) return res.status(404).json({ success: false, message: 'Unknown product route' });
    const { product, rule } = resolved;
    const actor = await getWorkspaceActor(req, String((req as any).org?._id || ''));
    if (!actor) return res.status(403).json({ success: false, message: 'Active workspace membership is required' });
    const plan = await loadPlan(req);
    // Route-level feature checks below this point see the features of the product in the URL.
    (req as any).tenant = { ...(req as any).tenant, product: featurePrefix(product), features: plan[product] };
    const active = (key: Product) => hasProduct(req, key);
    let decision = decideAccess(rule, product, actor, plan, active);
    if (decision === 'allowed' && req.method === 'POST' && !itemClassInPlan(req.body?.itemClass, plan, active)) decision = 'plan';
    if (decision !== 'allowed') return res.status(403).json(decision === 'plan'
      ? { success: false, code: 'FEATURE_NOT_ACTIVE', message: 'This feature is not included in your workspace plan.' }
      : { success: false, code: 'RESOURCE_PERMISSION_DENIED', message: rule === 'admin' ? 'Workspace administrator permission is required for this action'
        : 'Your workspace role does not allow this action. Ask an administrator for access.' });
  } catch (error) {
    console.error('[ProductAccess]', error instanceof Error ? error.message : error);
    return res.status(503).json({ success: false, message: 'Unable to verify workspace access. Try again shortly.' });
  }
  return next();
};

export type AccessMap = Record<string, { plan: boolean; actions: string[] }>;

/** What the signed-in user can do, keyed by URL segment, so menus and pages follow the same rules as the API. */
export function buildAccessMap(product: Product, actor: Actor, plan: PlanFeatures, active: Active): AccessMap {
  const map: AccessMap = {};
  for (const [segment, resource] of Object.entries(PATHS)) {
    const rules = enabledRules(RESOURCES[resource], product, plan, active);
    const visible = rules.some(entry => grants(actor, entry, 'any'));
    map[segment] = { plan: rules.length > 0, actions: visible
      ? ['view', ...['create', 'edit', 'delete', 'approve', 'export'].filter(action => rules.some(entry => grants(actor, entry, [action])))] : [] };
  }
  for (const [name, page] of Object.entries(ITEM_PAGES)) {
    if (product !== 'inventory') continue;
    const rules = enabledRules(page.rule, product, plan, active);
    const visible = map.items.actions.length > 0 && rules.some(entry => grants(actor, entry, 'any'));
    map['items/' + name] = { plan: rules.length > 0, actions: visible ? map.items.actions : [] };
  }
  const report = (name: string | null) => {
    const decision = decideAccess({ report: name }, product, actor, plan, active);
    return { plan: decision !== 'plan', actions: decision === 'allowed' ? ['view', 'export'] : [] };
  };
  for (const name of Object.keys(REPORTS[product])) map['reports/' + name] = report(name);
  map.reports = report(null);
  // The home page itself always opens; without access it shows a plain start page instead of company figures.
  map.dashboard = { plan: true, actions: decideAccess({ report: null, dashboard: true }, product, actor, plan, active) === 'allowed' ? ['view', 'export'] : [] };
  return map;
}

/** Role-matrix entries ("product.module.entity") that the company's plan switches on. The role editor locks the others. */
export function planPermissions(plan: PlanFeatures, active: Active): string[] {
  const found = new Set<string>();
  for (const product of PRODUCTS.filter(active)) {
    for (const rules of [...Object.values(RESOURCES), ...Object.values(ITEM_PAGES).map(page => page.rule)]) {
      for (const { rule } of rules[product] ? enabledRules(rules, product, plan, active) : []) rule.permissions.forEach(path => found.add(`${product}.${path}`));
    }
    for (const name of new Set(Object.values(REPORTS[product]))) {
      const rule = reportRule(product, name);
      if (rule.features.some(feature => plan[product]?.includes(feature))) found.add(`${product}.${rule.permissions[0]}`);
    }
  }
  return [...found];
}

/** Access details for /me, which resolves entitlements outside the product guard. */
export async function workspaceAccess(subdomain: string, orgId: string, products: string[], product: Product, actor: Actor) {
  const tenant = { entitled: true, products, product: '', company: { id: orgId, subdomain }, subscription: {} };
  const req = { tenant } as unknown as Request;
  const plan = await loadPlan(req);
  const active = (key: Product) => hasProduct(req, key);
  return { access: buildAccessMap(product, actor, plan, active), planPermissions: actor.isAdmin ? planPermissions(plan, active) : [] };
}
