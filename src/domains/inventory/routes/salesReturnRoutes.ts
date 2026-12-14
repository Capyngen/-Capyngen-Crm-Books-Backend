import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import express from 'express';
import {
  reversePhysicalDisposition, getHeldReturnStock, disposeReturnStock,
  getSalesReturns,
  getSalesReturnById,
  createSalesReturn,
  updateSalesReturn,
  deleteSalesReturn,
  receiveAndRestock, getSerializedRmaOptions
} from '../controllers/salesReturnController';

const router = express.Router({ mergeParams: true });
router.use(async (req, res, next) => {
  try {
    if (!workspaceHasProduct(req, 'inventory')) return res.status(403).json({ success: false, message: 'Inventory is required for physical returns' });
    const actor = await getWorkspaceActor(req, String((req as any).org?._id || ''));
    if (!actor) return res.status(403).json({ success: false, message: 'Active workspace membership is required' });
    const action = req.method === 'GET' ? 'view' : req.path.endsWith('/disposition') || req.path.endsWith('/reverse-disposition') ? 'approve' : req.path.endsWith('/receive') || req.method === 'PUT' ? 'edit' : req.method === 'DELETE' ? 'delete' : 'create';
    const apps = actor.permissions.apps as unknown as Record<string, unknown> | undefined;
    if (!actor.isAdmin && (apps?.inventory !== true || !['sales', 'fulfillment'].some(module => actor.permissions.inventory?.[module]?.sales_returns?.[action] === true)))
      return res.status(403).json({ success: false, message: 'Inventory sales-return ' + action + ' permission is required' });
    next();
  } catch (error) { next(error); }
});


router.route('/')
  .get(getSalesReturns)
  .post(createSalesReturn);

router.get('/serial-options', getSerializedRmaOptions);

router.route('/:id')
  .get(getSalesReturnById)
  .put(updateSalesReturn)
  .delete(deleteSalesReturn);

router.post('/:id/receive', receiveAndRestock);
router.get('/:id/held-stock', getHeldReturnStock);
router.post('/:id/disposition', disposeReturnStock);
router.post('/:id/:requestId/reverse-disposition', reversePhysicalDisposition);

export default router;
