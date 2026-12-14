import { getPagination, paginationMeta } from '../../../core/http/apiResponse';
import { Router } from 'express';
import { bankingAccess } from '../controllers/bankingAccess';
import { BankTransfer, recordBankTransfer, reverseBankTransfer } from '../services/BankTransferService';
const router = Router();
router.get('/', async (req, res) => {
  try {
    const { orgId } = await bankingAccess(req, 'banking_accounts', 'view');
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const total = await BankTransfer.countDocuments({ orgId });
    const transfers = await BankTransfer.find({ orgId }).sort({ date: -1, _id: -1 }).skip(skip).limit(limit)
      .populate({ path: 'sourceBankId', match: { orgId }, select: 'accountName' }).populate({ path: 'destinationBankId', match: { orgId }, select: 'accountName' }).lean();
    res.json({ success: true, data: transfers, meta: paginationMeta(page, limit, total) });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
});
router.post('/', async (req, res) => {
  try { const { orgId, actor } = await bankingAccess(req, 'banking_accounts', 'approve'); res.status(201).json(await recordBankTransfer(orgId, req.body, actor)); }
  catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
});
router.post('/:id/reverse', async (req, res) => {
  try { const { orgId, actor } = await bankingAccess(req, 'banking_accounts', 'approve'); res.json(await reverseBankTransfer(orgId, String(req.params.id), String(req.body.reason || ''), actor)); }
  catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
});
export default router;
