import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { Router } from 'express';
import {
  reverseAdjustment, getAdjustmentOptions, submitAdjustment, createAdjustment,
  getAdjustments,
  getAdjustmentById,
  updateAdjustment,
  deleteAdjustment
} from '../../inventory/controllers/inventoryAdjustmentController';

const router = Router();
router.use(async (req, res, next) => {
  try { const actor = await getWorkspaceActor(req, String((req as any).org?._id || ''));
    const action = req.method === 'GET' ? 'view' : req.path.endsWith('/reverse') ? 'approve' : req.path.endsWith('/submit') ? 'edit' : req.method === 'DELETE' ? 'delete' : req.method === 'POST' ? 'create' : 'edit';
    const apps = actor?.permissions.apps as unknown as Record<string, unknown> | undefined;
    if (!actor || !workspaceHasProduct(req, 'inventory') || (!actor.isAdmin && (apps?.inventory !== true || actor.permissions.inventory?.warehousing?.adjustments?.[action] !== true))) return res.status(403).json({ success: false, message: 'Active Inventory and explicit adjustment ' + action + ' permission are required' });
    next();
  } catch (error) { next(error); }
});
router.get('/options', getAdjustmentOptions);
router.post('/:id/submit', submitAdjustment);
router.post('/:id/reverse', reverseAdjustment);

router.route('/')
  .get(getAdjustments)
  .post(createAdjustment);

router.route('/:id')
  .get(getAdjustmentById)
  .put(updateAdjustment)
  .delete(deleteAdjustment);

export default router;
