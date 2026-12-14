import { Router } from 'express';
import { requireProduct } from '../../../core/middlewares/entitlements';
import { requireFeature } from '../../../core/middlewares/hrmsAuth';
import {
  previewPurchaseOrderCommercials,
  getPurchaseOrderCommercialOptions, createPurchaseCallOff, cancelPurchaseCallOff,
  getPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  updatePurchaseOrder,
  deletePurchaseOrder,
  requestPOApproval,
  approvePOManager,
  recordBlanketPORelease,
  convertToBill,
  getVendorBillMatch,
  matchVendorBill,
  convertToReceive
} from '../../inventory/controllers/purchaseOrderController';
import { createDocumentEmailHandler } from '../../billing/controllers/documentEmailController';

const router = Router();
router.post('/commercial-preview', previewPurchaseOrderCommercials);
router.get('/commercial-options', getPurchaseOrderCommercialOptions);
router.post('/:id/releases/:releaseId/call-off', createPurchaseCallOff);
router.post('/:id/cancel-call-off', cancelPurchaseCallOff);

router.route('/')
  .get(getPurchaseOrders)
  .post(createPurchaseOrder);

router.route('/:id')
  .get(getPurchaseOrderById)
  .put(updatePurchaseOrder)
  .delete(deletePurchaseOrder);

router.post('/:id/request-approval', requestPOApproval);
router.post('/:id/approve', approvePOManager);
router.post('/:id/releases', recordBlanketPORelease);
router.post('/:id/convert-to-bill', convertToBill);
router.route('/:id/bill-match')
  .get(requireProduct('accounts'), requireFeature('accounts-purchases-bills'), getVendorBillMatch)
  .post(requireProduct('accounts'), requireFeature('accounts-purchases-bills'), matchVendorBill);
router.post('/:id/convert-to-receive', requireProduct('inventory'), convertToReceive);
router.post('/:id/send-email', createDocumentEmailHandler('purchase_order'));

export default router;
