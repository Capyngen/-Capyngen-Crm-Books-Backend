import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import express from 'express';
import { 
  getCycleCounts, 
  getCycleCountById, 
  createCycleCount, 
  submitCountResults, 
  reconcileCycleCount 
} from '../../inventory/controllers/cycleCountController';

const router = express.Router({ mergeParams: true });
router.use(async (req, res, next) => {
  try { const actor = await getWorkspaceActor(req, String((req as any).org?._id || ''));
    const action = req.method === 'GET' ? 'view' : req.path.endsWith('/reconcile') ? 'approve' : req.path.endsWith('/submit') ? 'edit' : 'create';
    const apps = actor?.permissions.apps as unknown as Record<string, unknown> | undefined;
    if (!actor || !workspaceHasProduct(req, 'inventory') || (!actor.isAdmin && (apps?.inventory !== true || actor.permissions.inventory?.warehousing?.cycle_counts?.[action] !== true))) return res.status(403).json({ success: false, message: 'Active Inventory and explicit cycle-count ' + action + ' permission are required' });
    next();
  } catch (error) { next(error); }
});

router.route('/')
  .get(getCycleCounts)
  .post(createCycleCount);

router.route('/:id')
  .get(getCycleCountById);

router.post('/:id/submit', submitCountResults);
router.post('/:id/reconcile', reconcileCycleCount);

export default router;
