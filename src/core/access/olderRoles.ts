import { ITEM_PAGES, PRODUCTS, REPORTS, reportRule, RESOURCES, type Product } from './registry';

/** Entities that were renamed in the role matrix. */
const RENAMED: Partial<Record<Product, Record<string, string>>> = {
  books: { 'banking.bank_accounts': 'banking.banking_accounts', 'inventory.adjustments': 'inventory.inventory_adjustments' },
};

const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'export'];

const matrixPaths = (product: Product) => [...new Set([
  ...[...Object.values(RESOURCES), ...Object.values(ITEM_PAGES).map(page => page.rule)].flatMap(rules => rules[product]?.permissions || []),
  ...Object.values(REPORTS[product]).flatMap(name => reportRule(product, name).permissions)
])];

/**
 * Roles saved before the current matrix keep actions directly on a feature (inventory.warehouses.view) or on all
 * reports (reports.view). This returns the same grants in the current module.entity.action shape, so those roles keep
 * working and the role editor shows them. Saving the role stores the current shape.
 */
export function currentPermissions<T>(stored: T): T {
  if (!stored || typeof stored !== 'object') return stored;
  const permissions = structuredClone(stored) as Record<string, any>;
  for (const product of PRODUCTS) {
    const modules = permissions[product];
    if (!modules || typeof modules !== 'object') continue;
    const paths = matrixPaths(product);
    const grant = (path: string, actions: Record<string, boolean>) => {
      const [module, entity] = path.split('.');
      const group = modules[module] ||= {};
      if (typeof group !== 'object') return;
      group[entity] = typeof group[entity] === 'object' ? { ...actions, ...group[entity] } : group[entity] ?? actions;
    };
    for (const [from, to] of Object.entries(RENAMED[product] || {})) {
      const [module, entity] = from.split('.'), actions = modules[module]?.[entity];
      if (!actions || typeof actions !== 'object') continue;
      delete modules[module][entity];
      grant(to, actions);
    }
    for (const [key, group] of Object.entries<any>({ ...modules })) {
      if (!group || typeof group !== 'object') continue;
      const actions = Object.fromEntries(Object.entries(group).filter(([name, value]) => ACTIONS.includes(name) && typeof value === 'boolean')) as Record<string, boolean>;
      if (!Object.keys(actions).length) continue;
      const targets = paths.filter(path => path.split('.').includes(key));
      if (!targets.length) continue;
      for (const name of Object.keys(actions)) delete group[name];
      if (!Object.keys(group).length) delete modules[key];
      targets.forEach(path => grant(path, { ...actions }));
    }
  }
  return permissions as T;
}
