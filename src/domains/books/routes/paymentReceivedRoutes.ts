import express from 'express';
import {
  createPaymentReceived,
  getPaymentsReceived,
  getPaymentReceivedById,
  updatePaymentReceived,
  deletePaymentReceived,
  reversePaymentReceived,
  getPaymentDepositAccounts,
  autoAllocateCreditNote,
  processGatewayPayment
} from '../../billing/controllers/paymentReceivedController';
import { createDocumentEmailHandler } from '../../billing/controllers/documentEmailController';

const router = express.Router();

router.route('/')
  .post(createPaymentReceived)
  .get(getPaymentsReceived);

router.get('/deposit-accounts', getPaymentDepositAccounts);

router.route('/:id')
  .get(getPaymentReceivedById)
  .put(updatePaymentReceived)
  .delete(deletePaymentReceived);

export default router;

router.post('/gateway-payment', processGatewayPayment);
router.post('/allocate-credit-note/:creditNoteId', autoAllocateCreditNote);
router.post('/:id/reverse', reversePaymentReceived);
router.post('/:id/send-email', createDocumentEmailHandler('payment_received'));
