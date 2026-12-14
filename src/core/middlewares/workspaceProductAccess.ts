import type { Request, Response, NextFunction } from 'express';
import { getWorkspaceActor } from '../services/workspaceActor';
import { parseEntitlementProduct, workspaceHasProduct } from './entitlements';

export const requireWorkspaceProductAccess = (product: string) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!workspaceHasProduct(req, product)) return res.status(403).json({ success: false, code: 'PRODUCT_NOT_ACTIVE', message: 'This product is not active in the workspace' });
    const orgId = String((req as any).org?._id || '');
    const actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!actor) return res.status(403).json({ success: false, message: 'Active workspace membership is required' });
    const key = parseEntitlementProduct(product) === 'accounts' ? 'books' : product;
    const apps = actor.permissions.apps as unknown as Record<string, unknown> | undefined;
    if (!actor.isAdmin && apps?.[key] !== true && !(key === 'books' && apps?.accounts === true))
      return res.status(403).json({ success: false, code: 'PRODUCT_ROLE_DENIED', message: 'Your workspace role does not grant access to this product' });
    (req as any).workspaceActor = actor;
    return next();
  } catch (error) { next(error); }
};
