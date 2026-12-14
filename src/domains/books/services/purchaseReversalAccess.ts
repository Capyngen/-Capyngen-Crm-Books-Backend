import type { Request } from 'express';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';

export async function getPurchaseReversalActor(req: Request, orgId: string, entity: 'bills' | 'payments_made' | 'vendor_credits', allowEdit = false) {
  const actor = await getWorkspaceActor(req, orgId);
  if (!actor) return null;
  const product = entity === 'vendor_credits' ? 'books' : /\/api\/v1\/(books|billing|inventory)\b/.exec(req.baseUrl)?.[1] || 'books';
  const permissions = actor.permissions[product]?.purchases?.[entity];
  return actor.isAdmin || permissions?.approve === true || permissions?.delete === true ||
    (allowEdit && permissions?.edit === true) ? { id: actor.id, name: actor.name } : null;
}
