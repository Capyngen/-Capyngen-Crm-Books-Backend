import { Router } from 'express';
import { requireFeature } from '../../../core/middlewares/hrmsAuth';
import {
  createReceiptSupplierReturn, listReceiptSupplierReturns, supplierReturnAction
} from '../controllers/supplierReturnController';
import {
  getPurchaseReceives,
  getPurchaseReceiveById,
  createPurchaseReceive,
  getPurchaseOrderReceiveLines,
  inspectPurchaseReceive,
  confirmPurchaseReceivePrint,
  getPutawayReceiptLines
} from '../controllers/purchaseReceiveController';

const router = Router();

router.get('/', getPurchaseReceives);
router.get('/purchase-orders/:poId/lines', getPurchaseOrderReceiveLines);
router.post('/:id/confirm-print', confirmPurchaseReceivePrint);
router.post('/:id/inspect', inspectPurchaseReceive);
const returns = '/:id/supplier-returns';
router.use(returns, requireFeature('inventory-procurement-purchase-receives'));
router.route(returns).get(listReceiptSupplierReturns).post(createReceiptSupplierReturn);
router.post(returns + '/:returnId/dispatch', supplierReturnAction('dispatch'));
router.post(returns + '/:returnId/acknowledge', supplierReturnAction('acknowledge'));
router.post(returns + '/:returnId/cancel', supplierReturnAction('cancel'));
router.get('/:id/putaway-lines', getPutawayReceiptLines);
router.get('/:id', getPurchaseReceiveById);
router.post('/', createPurchaseReceive);

export default router;
