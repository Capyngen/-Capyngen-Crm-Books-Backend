import type { Request } from 'express';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';

export async function customerAccess(req: Request, action: string) {
  const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  if (!orgId || !actor) throw Object.assign(new Error('Authenticated workspace is required'), { statusCode: 401 });
  const product = /\/api\/v1\/(books|billing|inventory)\b/.exec(req.baseUrl)?.[1] || 'books';
  const permission = actor.permissions[product];
  const can = (entity: string, key = 'view') => actor.isAdmin || permission?.sales?.[entity]?.[key] === true;
  const related = {
    invoices: can('invoices'), quotes: can('quotes'), salesOrders: can('sales_orders'),
    paymentsReceived: can('payments_received') || actor.isAdmin || permission?.payments?.payments_received?.view === true,
    creditNotes: can('credit_notes'), subscriptions: can(product === 'billing' ? 'subscriptions' : 'recurring_invoices')
  };
  const statement = can('customers') && related.invoices && related.paymentsReceived && related.creditNotes;
  if (!(action === 'statement' ? statement : can('customers', action))) throw Object.assign(new Error('Customer ' + action + ' permission is required'), { statusCode: 403 });
  return { orgId, actor, related, capabilities: { view: can('customers'), create: can('customers', 'create'), edit: can('customers', 'edit'), delete: can('customers', 'delete'), statement } };
}
