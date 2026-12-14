import express from 'express';
import { requireProduct } from '../../../core/middlewares/entitlements';
import { listOpeningBalances, previewOpeningBalance, applyOpeningBalance } from '../controllers/openingBalanceController';

const router = express.Router();
router.use(requireProduct('accounts'));
router.get('/', listOpeningBalances);
router.post('/preview', previewOpeningBalance);
router.post('/apply', applyOpeningBalance);
export default router;
