import express from 'express';
import {
  createRecurringInvoice,
  getRecurringInvoices,
  getRecurringInvoiceById,
  updateRecurringInvoice,
  deleteRecurringInvoice,
  generateSubscriptionRenewal
} from '../../billing/controllers/recurringInvoiceController';
import { createDocumentEmailHandler } from '../../billing/controllers/documentEmailController';

const router = express.Router();

router.route('/')
  .post(createRecurringInvoice)
  .get(getRecurringInvoices);

router.post('/:id/send-email', createDocumentEmailHandler('recurring_invoice'));
router.post('/:id/generate-renewal', generateSubscriptionRenewal);

router.route('/:id')
  .get(getRecurringInvoiceById)
  .put(updateRecurringInvoice)
  .delete(deleteRecurringInvoice);

export default router;
