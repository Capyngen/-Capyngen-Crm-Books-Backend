import { taxAccess } from '../services/TaxAccess';
import express from 'express';
import {
  getTaxAccounts, getTaxes,
  createTax,
  deleteTax,
  getWithholdingTaxes,
  createWithholdingTax,
  deleteWithholdingTax
} from '../controllers/taxController';

const router = express.Router();
router.use(async (req, _res, next) => { try { await taxAccess(req, 'taxes', req.method === 'GET' ? 'view' : req.method === 'DELETE' ? 'delete' : 'create'); next(); } catch (error) { next(error); } });
router.get('/accounts', getTaxAccounts);

router.get('/', getTaxes);
router.post('/', createTax);
router.delete('/:id', deleteTax);

router.get('/withholding', getWithholdingTaxes);
router.post('/withholding', createWithholdingTax);
router.delete('/withholding/:id', deleteWithholdingTax);

export default router;
