import express from 'express';
import {
  createDeliveryChallan,
  getDeliveryChallans,
  getDeliveryChallanById,
  updateDeliveryChallan,
  deleteDeliveryChallan,
  convertToInvoice
} from '../../inventory/controllers/deliveryChallanController';
import { createDocumentEmailHandler } from '../../billing/controllers/documentEmailController';

const router = express.Router();

router.route('/')
  .post(createDeliveryChallan)
  .get(getDeliveryChallans);

router.route('/:id')
  .get(getDeliveryChallanById)
  .put(updateDeliveryChallan)
  .delete(deleteDeliveryChallan);

router.post('/:id/convert-to-invoice', convertToInvoice);
router.post('/:id/send-email', createDocumentEmailHandler('delivery_challan'));

export default router;
