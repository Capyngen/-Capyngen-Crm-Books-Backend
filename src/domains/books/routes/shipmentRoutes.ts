import express from 'express';
import { requireProduct } from '../../../core/middlewares/entitlements';
import { createShipmentInvoice, previewShipmentInvoice } from '../../billing/controllers/shipmentInvoiceController';
import { 
  getShipments, 
  getShipmentById, 
  createShipment, 
  updateShipment, 
  deleteShipment, 
  integrateCarrier,
  getPackingSlip
} from '../../inventory/controllers/shipmentController';

const router = express.Router({ mergeParams: true });

router.route('/')
  .get(getShipments)
  .post(createShipment);

router.route('/:id/carrier').post(integrateCarrier);
router.route('/:id/packing-slip').get(getPackingSlip);
router.route('/:id/billing-invoice')
  .get(requireProduct('billing'), previewShipmentInvoice)
  .post(requireProduct('billing'), createShipmentInvoice);

router.route('/:id')
  .get(getShipmentById)
  .put(updateShipment)
  .delete(deleteShipment);

export default router;
