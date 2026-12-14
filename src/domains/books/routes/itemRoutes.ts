import { itemMasterAccess } from '../../../core/middlewares/itemMasterAccess';
import { Router } from 'express';
import { 
  previewItemTracking, reconcileItemTracking, previewItemHistoricalCost, postItemHistoricalCost,
  createItem, 
  getItems, 
  getItemById, 
  updateItem,
  deleteItem,
  assembleKit,
  getItemMovements,
  getItemTransactions,
  getItemActivity
} from '../../inventory/controllers/itemController';

const router = Router();
router.use(itemMasterAccess);

// Sub-routes declared before /:id parameter to avoid CastError
router.get('/item-groups', (req, res) => res.status(501).json({ success: false, message: 'This catalog workflow is not implemented' }));
router.get('/composite-items', (req, res) => res.status(501).json({ success: false, message: 'This catalog workflow is not implemented' }));
router.get('/price-lists', (req, res) => res.status(501).json({ success: false, message: 'This catalog workflow is not implemented' }));
router.get('/preferences', (req, res) => res.status(501).json({ success: false, message: 'Item preferences are not implemented' }));
router.get('/reorder-items', (req, res) => res.status(501).json({ success: false, message: 'This catalog workflow is not implemented' }));

router.route('/')
  .get(getItems)
  .post(createItem);

router.get('/:id/tracking-reconciliation', previewItemTracking);
router.post('/:id/tracking-reconciliation', reconcileItemTracking);
router.get('/:id/cost-reconciliation', previewItemHistoricalCost);
router.post('/:id/cost-reconciliation', postItemHistoricalCost);
router.get('/:id/movements', getItemMovements);
router.get('/:id/transactions', getItemTransactions);
router.get('/:id/activity', getItemActivity);
router.get('/:id/timeline', getItemActivity);
router.get('/:id/history', getItemActivity);
router.post('/:id/assemble', assembleKit);

router.route('/:id')
  .get(getItemById)
  .put(updateItem)
  .delete(deleteItem);

export default router;
