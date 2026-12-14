import type { Request } from 'express';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';

export async function bankingAccess(req: Request, resource: 'banking_accounts' | 'banking_rules' | 'reconciliation', action: string) {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Authenticated workspace is required'), { statusCode: 401 });
  const actor = await getWorkspaceActor(req, orgId);
  const can = (key: string) => Boolean(actor?.isAdmin || actor?.permissions.books?.banking?.[resource]?.[key] === true);
  if (!actor || !(action === 'configure' ? ['view', 'create', 'edit'].some(can) : can(action))) throw Object.assign(new Error('Books banking ' + action + ' permission is required'), { statusCode: 403 });
  return { orgId, actor: actor.id, capabilities: { view: can('view'), create: can('create'), edit: can('edit'), delete: can('delete'), approve: can('approve') } };
}
