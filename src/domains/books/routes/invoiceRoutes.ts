import express from 'express';
import { requireProduct } from '../../../core/middlewares/entitlements';
import { reverseShipmentInvoice } from '../../billing/controllers/shipmentInvoiceController';
import {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  deleteInvoice
,
  consolidateInvoices,
  analyzeRisk,
  sendInvoiceEmail
} from '../../billing/controllers/invoiceController';

const router = express.Router();

router.route('/')
  .post(createInvoice)
  .get(getInvoices);

router.post('/:id/send-email', sendInvoiceEmail);
router.post('/:id/void-shipment-invoice', requireProduct('billing'), reverseShipmentInvoice);

router.route('/:id')
  .get(getInvoiceById)
  .put(updateInvoice)
  .delete(deleteInvoice);

export default router;

router.post('/consolidate', consolidateInvoices);
router.get('/:id/risk-analysis', analyzeRisk);
