import type { Request } from 'express';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { getEntitlementsByProduct, workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { hasEntitledFeature } from '../../../core/middlewares/hrmsAuth';
export async function taxAccess(req: Request, resource: 'taxes' | 'tax_compliance', action: string) {
  const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  const fail = () => Object.assign(new Error('Active Books, the actual tax feature and explicit tax resource permission are required'), { statusCode: 403 });
  const apps = actor?.permissions.apps as unknown as Record<string, unknown> | undefined;
  if (!orgId || !actor || !workspaceHasProduct(req, 'accounts') || !actor.isAdmin && (apps?.books !== true || actor.permissions.books?.accountant?.[resource]?.[action] !== true)) throw fail();
  const subdomain = (req as any).tenant?.company?.subdomain;
  if (!subdomain) throw fail();
  const entitlement = await getEntitlementsByProduct(subdomain, 'accounts', req.method === 'GET');
  if (entitlement.status !== 200 || entitlement.data?.entitled !== true || entitlement.data.subscription?.locked || String(entitlement.data.company?.id) !== orgId || !hasEntitledFeature(entitlement.data.features, resource === 'taxes' ? 'accounts-accountant-taxes' : 'accounts-accountant-tax-compliance')) throw fail();
  return { orgId, actor };
}
