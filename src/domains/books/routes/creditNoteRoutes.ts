import express from 'express';
import { customerCreditAction, customerCreditOptions } from '../../billing/controllers/customerCreditActions';
import {
  createCreditNote,
  getCreditNotes,
  getCreditNoteById,
  updateCreditNote,
  deleteCreditNote
} from '../../billing/controllers/creditNoteController';
import { createDocumentEmailHandler } from '../../billing/controllers/documentEmailController';

const router = express.Router();

router.route('/')
  .post(createCreditNote)
  .get(getCreditNotes);

router.get('/:id/settlement-options', customerCreditOptions);
router.post('/:id/apply', customerCreditAction('apply'));
router.post('/:id/unapply', customerCreditAction('unapply'));
router.post('/:id/refunds', customerCreditAction('refund'));
router.post('/:id/refunds/:requestId/reverse', customerCreditAction('reverse-refund'));
router.post('/:id/reverse', customerCreditAction('reverse'));

router.post('/:id/send-email', createDocumentEmailHandler('credit_note'));

router.route('/:id')
  .get(getCreditNoteById)
  .put(updateCreditNote)
  .delete(deleteCreditNote);

export default router;
