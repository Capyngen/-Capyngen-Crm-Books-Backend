import { getEntitlementsByProduct, workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { hasEntitledFeature } from '../../../core/middlewares/hrmsAuth';
import type { Request, Response, NextFunction } from 'express';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { receiptError } from '../services/PurchaseReceivingService';
import { createSupplierReturn, getSupplierReturns, transitionSupplierReturn } from '../services/SupplierReturnService';

async function allowsBilledSupplierReturn(req: Request) {
  if (!workspaceHasProduct(req, 'accounts')) return false;
  const subdomain = (req as any).tenant?.company?.subdomain;
  if (!subdomain) return false;
  const result = await getEntitlementsByProduct(subdomain, 'accounts', false).catch(() => null);
  return result?.status === 200 && result.data?.entitled === true && !result.data.subscription?.locked &&
    hasEntitledFeature(result.data?.features, 'accounts-purchases-vendor-credits');
}

async function returnAccess(req: Request) {
  const orgId = resolveStrictOrgId(req);
  const actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  if (!orgId || !actor) throw receiptError('An authenticated Inventory workspace is required', 401);
  const scopes = ['purchases', 'fulfillment', 'procurement'].map(module =>
    actor.permissions.inventory?.[module]?.purchase_receives);
  const can = (action: string) => actor.isAdmin || scopes.some(permissions => permissions?.[action] === true);
  const capabilities = { create: can('create'), dispatch: can('edit'), cancel: can('delete') };
  if (!can('view') && !Object.values(capabilities).some(Boolean)) {
    throw receiptError('Purchase Receives permission is required', 403);
  }
  return { orgId, actor: { userId: actor.id, name: actor.name, role: actor.role }, capabilities };
}

export async function listReceiptSupplierReturns(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId, capabilities } = await returnAccess(req);
    const billId = typeof req.query.billId === 'string' ? req.query.billId : undefined;
    const data = await getSupplierReturns(orgId, String(req.params.id), billId);
    if ((billId || data.billOptions.length) && !await allowsBilledSupplierReturn(req)) {
      if (billId) throw receiptError('Billed returns require the Vendor Credits feature in Books', 403);
      data.billOptions = [];
    }
    res.json({ success: true, data: { ...data, capabilities } });
  } catch (error) { next(error); }
}

export async function createReceiptSupplierReturn(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId, actor, capabilities } = await returnAccess(req);
    if (!capabilities.create) throw receiptError('Purchase Receives create permission is required', 403);
    if (req.body?.billId && !await allowsBilledSupplierReturn(req)) {
      throw receiptError('Billed returns require the Vendor Credits feature in Books', 403);
    }
    const data = await createSupplierReturn(orgId, String(req.params.id), req.body, actor);
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
}

export function supplierReturnAction(action: 'dispatch' | 'acknowledge' | 'cancel') {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { orgId, actor, capabilities } = await returnAccess(req);
      if (!(action === 'cancel' ? capabilities.cancel : capabilities.dispatch)) {
        throw receiptError('You do not have permission to ' + action + ' this return', 403);
      }
      const value = action === 'cancel' ? req.body?.reason : req.body?.reference;
      const data = await transitionSupplierReturn(orgId, String(req.params.id), String(req.params.returnId), action, value, actor, action === 'dispatch' ? () => allowsBilledSupplierReturn(req) : undefined);
      res.json({ success: true, data });
    } catch (error) { next(error); }
  };
}
