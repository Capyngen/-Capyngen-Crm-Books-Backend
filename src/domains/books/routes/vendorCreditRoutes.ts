import { getEntitlementsByProduct, workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { hasEntitledFeature } from '../../../core/middlewares/hrmsAuth';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { Router } from 'express';
import {
  reverseSupplierRefund, createVendorCredit,
  getVendorCredits,
  getVendorCreditById,
  updateVendorCredit,
  deleteVendorCredit, getCreditBillOptions, allocateVendorCredit, reverseVendorCredit, postSupplierReturnCredit, supplierReturnRefund
} from '../../inventory/controllers/vendorCreditController';

const router = Router();

router.use(async (req, res, next) => {
  try {
    const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!orgId || !actor) return res.status(401).json({ message: 'Authenticated workspace is required' });
    const product = 'books';
    const apps = actor.permissions.apps as unknown as Record<string, unknown> | undefined;
    if (!workspaceHasProduct(req, 'accounts') || (!actor.isAdmin && apps?.books !== true)) return res.status(403).json({ message: 'Financial supplier credits belong to active Books with Books app access' });
    const subdomain = (req as any).tenant?.company?.subdomain;
    if (!subdomain) return res.status(403).json({ message: 'Verified workspace entitlement is required' });
    const entitlement = await getEntitlementsByProduct(subdomain, 'accounts', req.method === 'GET');
    if (entitlement.status !== 200 || entitlement.data?.entitled !== true || entitlement.data.subscription?.locked || String(entitlement.data.company?.id) !== orgId || !hasEntitledFeature(entitlement.data.features, 'accounts-purchases-vendor-credits')) return res.status(403).json({ message: 'Active Books vendor credit feature is required' });
    const action = req.method === 'GET' ? 'view' : req.method === 'DELETE' ? 'delete' : req.method === 'POST' && req.path === '/' ? 'create' : 'edit';
    const permissions = actor.permissions[product]?.purchases?.vendor_credits;
    const financialAction = req.method === 'POST' && /\/(allocations|reverse|post-supplier-return|return-refund)(\/reverse)?$/.test(req.path);
    const allowed = financialAction ? req.path.endsWith('/post-supplier-return') ? permissions?.approve === true : permissions?.approve === true || permissions?.delete === true || (!req.path.endsWith('/reverse') && req.body?.action !== 'Unapply' && permissions?.edit === true) : permissions?.[action] === true;
    if (!actor.isAdmin && !allowed)
      return res.status(403).json({ message: 'Vendor credit ' + action + ' permission is required' });
    next();
  } catch (error) { next(error); }
});
router.get('/:id/allocations', getCreditBillOptions);
router.post('/:id/allocations', allocateVendorCredit);
router.post('/:id/reverse', reverseVendorCredit);
router.post('/:id/post-supplier-return', postSupplierReturnCredit);
router.get('/:id/return-refund', supplierReturnRefund);
router.post('/:id/return-refund', supplierReturnRefund);
router.post('/:id/return-refund/reverse', reverseSupplierRefund);

router.route('/')
  .get(getVendorCredits)
  .post(createVendorCredit);

router.route('/:id')
  .get(getVendorCreditById)
  .put(updateVendorCredit)
  .delete(deleteVendorCredit);

export default router;
