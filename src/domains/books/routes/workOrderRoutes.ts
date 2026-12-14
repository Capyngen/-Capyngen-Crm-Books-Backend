import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import express from 'express';
import { 
  reverseWorkOrder, getProductionChargeOptions,
  getWorkOrders, 
  getWorkOrderById, 
  createWorkOrder, 
  updateWorkOrder, 
  deleteWorkOrder,
  completeWorkOrder,
  getBOMExplosion
} from '../../inventory/controllers/workOrderController';

const router = express.Router({ mergeParams: true });
router.use(async (req, res, next) => {
  try {
    if (!workspaceHasProduct(req, 'inventory')) return res.status(403).json({ success: false, message: 'Inventory is required for production' });
    const actor = await getWorkspaceActor(req, String((req as any).org?._id || ''));
    const action = req.method === 'GET' ? 'view' : req.path.endsWith('/complete') || req.path.endsWith('/reverse') ? 'approve' : req.method === 'DELETE' ? 'delete' : req.method === 'POST' ? 'create' : 'edit';
    const apps = actor?.permissions.apps as unknown as Record<string, unknown> | undefined;
    if (!actor || (!actor.isAdmin && (apps?.inventory !== true || actor.permissions.inventory?.manufacturing?.work_orders?.[action] !== true))) return res.status(403).json({ success: false, message: 'Inventory work-order ' + action + ' permission is required' });
    next();
  } catch (error) { next(error); }
});

router.get('/charge-options', getProductionChargeOptions);
router.get('/bom-explosion/:itemId', getBOMExplosion);

router.route('/')
  .get(getWorkOrders)
  .post(createWorkOrder);

router.post('/:id/complete', completeWorkOrder);
router.post('/:id/reverse', reverseWorkOrder);

router.route('/:id')
  .get(getWorkOrderById)
  .put(updateWorkOrder)
  .delete(deleteWorkOrder);

export default router;
