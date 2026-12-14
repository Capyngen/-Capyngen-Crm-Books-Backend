import type { Request, Response, NextFunction } from 'express';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { requestContext } from '../../../context';

type SettingsAction = 'view' | 'create' | 'edit' | 'delete';

/** Users, roles and permissions are decided by workspace administrators only; a role can never grant this. */
export const requireWorkspaceAdmin = (_req: Request, res: Response, next: NextFunction) => {
  const ctx = requestContext.getStore();
  if (!ctx?.userId || !ctx.orgId) return res.status(401).json({ success: false, message: 'Authenticated workspace context is required' });
  if (ctx.isAdmin === true) return next();
  return res.status(403).json({ success: false, code: 'WORKSPACE_ADMIN_REQUIRED', message: 'Only a workspace administrator can manage users, roles and permissions.' });
};

export const requirePermission = (module: string, entity: string, action: SettingsAction = 'view') =>
  (req: Request, res: Response, next: NextFunction) => {
    const ctx = requestContext.getStore();
    if (!ctx?.userId || !ctx.orgId) {
      return res.status(401).json({ success: false, message: 'Authenticated workspace context is required' });
    }
    if (ctx.isAdmin) return next();

    const permissions = ctx.permissions || {};
    const scopes = [permissions, ...['books', 'billing', 'inventory'].flatMap(product =>
      !(req as any).tenant || workspaceHasProduct(req, product) ? [permissions[product]] : []
    )];
    const permitted = scopes.some(scope => {
      const group = scope?.[module];
      const resource = group?.[entity];
      return group === true || group?.full === true || resource === true ||
        resource?.full === true || resource?.[action] === true;
    });
    if (permitted) return next();

    return res.status(403).json({ success: false, message: 'Missing permission to ' + action + ' ' + entity + '.' });
  };
