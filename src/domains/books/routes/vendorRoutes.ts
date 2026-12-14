import { Router } from 'express';
import { vendorAccess } from '../../inventory/services/VendorMasterService';
import {
  createVendor,
  bulkArchiveVendors,
  getVendorConfiguration,
  getVendors,
  getVendorById,
  updateVendor,
  deleteVendor,
  getVendorTransactions,
  getVendorStatement,
  getVendorActivity,
  getVendorBills,
  getVendorPurchaseOrders,
  getVendorPayments,
  getVendorCredits,
  updateVendorOnboarding,
  reviewVendor
} from '../../inventory/controllers/vendorController';
import { createDocumentEmailHandler } from '../../billing/controllers/documentEmailController';

const router = Router();
router.use(async (req, _res, next) => {
  try {
    const action = req.path === '/archive' ? 'delete' : req.path === '/configuration' && req.method === 'GET' ? 'configure' : req.method === 'GET' ? 'view' : req.method === 'DELETE' ? 'delete' :
      req.method === 'POST' && req.path === '/' ? 'create' :
      req.path.endsWith('/onboarding') && ['Approved', 'Rejected'].includes(req.body?.status) ? 'approve' : 'edit';
    await vendorAccess(req, action); next();
  } catch (error) { next(error); }
});
router.get('/configuration', getVendorConfiguration);
router.post('/archive', bulkArchiveVendors);

router.route('/')
  .get(getVendors)
  .post(createVendor);

router.get('/:id/transactions', getVendorTransactions);
router.get('/:id/statement', getVendorStatement);
router.get('/:id/activity', getVendorActivity);
router.get('/:id/timeline', getVendorActivity);
router.get('/:id/history', getVendorActivity);
router.get('/:id/bills', getVendorBills);
router.get('/:id/purchase-orders', getVendorPurchaseOrders);
router.get('/:id/orders', getVendorPurchaseOrders);
router.get('/:id/payments', getVendorPayments);
router.get('/:id/credits', getVendorCredits);
router.get('/:id/vendor-credits', getVendorCredits);
router.post('/:id/onboarding', updateVendorOnboarding);
router.post('/:id/ratings', reviewVendor);
router.post('/:id/send-statement', createDocumentEmailHandler('vendor_statement'));
router.post('/:id/send-email', createDocumentEmailHandler('vendor_statement'));

router.route('/:id')
  .get(getVendorById)
  .put(updateVendor)
  .delete(deleteVendor);

export default router;
