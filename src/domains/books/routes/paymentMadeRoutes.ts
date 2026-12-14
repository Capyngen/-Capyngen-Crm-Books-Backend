import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { Router } from 'express';
import {
  paymentRecoveryHandler, vendorAdvanceHandler, getPaymentsMade,
  getPaymentMadeById,
  processDisbursement,
  sendRemittanceAdvice,
  createPaymentMade,
  updatePaymentMade,
  deletePaymentMade
} from '../controllers/paymentMadeController';

const router = Router();
router.use(async (req, res, next) => {
  try { const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    const action = req.method === 'POST' && req.path === '/advances' ? 'create' : req.method !== 'GET' && (req.path.startsWith('/advances') || req.path.endsWith('/posting-recovery')) ? 'approve' : req.method === 'GET' ? 'view' : req.method === 'DELETE' ? 'delete' : req.method === 'POST' && req.path === '/' ? 'create' : 'edit';
    const apps = actor?.permissions.apps as unknown as Record<string, unknown> | undefined;
    if (!actor || !workspaceHasProduct(req, 'accounts') || (!actor.isAdmin && (apps?.books !== true || actor.permissions.books?.purchases?.payments_made?.[action] !== true))) return res.status(403).json({ message: 'Active Books and explicit supplier payment permission are required' });
    next();
  } catch (error) { next(error); }
});

router.get('/advances', vendorAdvanceHandler);
router.post('/advances', vendorAdvanceHandler);
router.post('/advances/:advanceId/actions', vendorAdvanceHandler);

router.route('/')
  .get(getPaymentsMade)
  .post(createPaymentMade);

router.get('/:id/posting-recovery', paymentRecoveryHandler);
router.post('/:id/posting-recovery', paymentRecoveryHandler);
router.route('/:id/disburse').post(processDisbursement);
router.route('/:id/remittance').post(sendRemittanceAdvice);
router.route('/:id/send-email').post(sendRemittanceAdvice);

router.route('/:id')
  .get(getPaymentMadeById)
  .put(updatePaymentMade)
  .delete(deletePaymentMade);

export default router;
