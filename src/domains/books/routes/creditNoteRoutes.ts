import express from 'express';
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

router.post('/:id/send-email', createDocumentEmailHandler('credit_note'));

router.route('/:id')
  .get(getCreditNoteById)
  .put(updateCreditNote)
  .delete(deleteCreditNote);

export default router;
