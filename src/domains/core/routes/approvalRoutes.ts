import { Router } from 'express';
import { requireEntitlement, workspaceHasProduct } from '../../../core/middlewares/entitlements';
import Invoice from '../../billing/models/Invoice';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import {
  getRules,
  updateRule,
  getPendingApprovals,
  getPendingCount,
  getDocumentApprovalStatus,
  getDocumentTimeline,
  submitForApproval,
  approveTransaction,
  rejectTransaction
} from '../controllers/approvalController';

const router = Router();

router.use(['/approve', '/reject', '/submit'], requireEntitlement, async (req, res, next) => {
  try {
    if (req.body?.module === 'invoices' && await Invoice.exists({
      _id: req.body.documentId, orgId: resolveStrictOrgId(req), shipmentId: { $exists: true }
    }) && !workspaceHasProduct(req, 'billing')) {
      return res.status(403).json({ success: false, message: 'Activate Billing to review shipment invoices.' });
    }
    next();
  } catch (error) { next(error); }
});

router.get('/rules', getRules);
router.put('/rules/:module', updateRule);
router.get('/pending', getPendingApprovals);
router.get('/pending-count', getPendingCount);
router.get('/document/:module/:documentId', getDocumentApprovalStatus);
router.get('/timeline/:module/:documentId', getDocumentTimeline);
router.post('/submit', submitForApproval);
router.post('/approve', approveTransaction);
router.post('/reject', rejectTransaction);

export default router;
