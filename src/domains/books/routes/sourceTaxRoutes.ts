import { Router } from 'express';
import { calculateSourceTax, sourceTaxCatalog, taxSourceKinds } from '../services/SourceTaxCalculation';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import sourceTaxSetupRoutes from './sourceTaxSetupRoutes';
const router = Router();
router.use('/setup', sourceTaxSetupRoutes);
router.use(async (req, res, next) => {
  try {
    const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    const kind = String(req.query.kind || req.body?.kind || ''), app = req.baseUrl.includes('/billing/') ? 'billing' : req.baseUrl.includes('/inventory/') ? 'inventory' : 'books';
    const product = app === 'books' ? 'accounts' : app;
    const sales = kind === 'Invoice' || kind === 'CreditNote', module = sales ? 'sales' : 'purchases';
    const subscription = kind === 'Invoice' && (req.query.resource === 'subscriptions' || req.body?.resource === 'subscriptions');
    const entity = subscription ? 'subscriptions' : kind === 'Invoice' ? 'invoices' : kind === 'CreditNote' ? 'credit_notes' : kind === 'Bill' ? 'bills' : 'vendor_credits';
    const access = actor?.permissions[app]?.[module]?.[entity];
    if (!orgId || !actor || !taxSourceKinds.includes(kind as any) || !workspaceHasProduct(req, product)
      || !actor.isAdmin && ((actor.permissions.apps as any)?.[app] !== true || !(access?.create === true || access?.edit === true))) return res.status(403).json({ message: 'Active product and actual source create/edit permission are required for tax selection' });
    res.locals.taxOrgId = orgId; res.locals.taxKind = kind; next();
  } catch (error) { next(error); }
});
router.get('/catalog', async (_req, res, next) => { try { res.json({ data: await sourceTaxCatalog(res.locals.taxOrgId, res.locals.taxKind) }); } catch (error) { next(error); } });
router.post('/preview', async (req, res, next) => { try { res.json({ data: await calculateSourceTax(res.locals.taxOrgId, res.locals.taxKind, req.body) }); } catch (error) { next(error); } });
export default router;
