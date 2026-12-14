import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import express from 'express';
import { getAccounts, getAccountById, getAccountLedger, createAccount, updateAccount, deleteAccount } from '../controllers/chartOfAccountController';
import { requireProduct } from '../../../core/middlewares/entitlements';
import { previewBillRecovery, applyBillRecovery } from '../controllers/openingBalanceController';
import { previewVendorCreditRecovery, applyVendorCreditRecovery } from '../controllers/openingBalanceController';
import { applyOpeningBalance, previewOpeningBalance, previewHistoricalInvoices, applyHistoricalInvoices, historicalPostingHandlers } from '../controllers/openingBalanceController';

const router = express.Router();
router.get('/matched-bill-recovery/:id/preview', requireProduct('accounts'), previewBillRecovery);
router.post('/matched-bill-recovery/:id/apply', requireProduct('accounts'), applyBillRecovery);
router.get('/vendor-credit-recovery/:id/preview', requireProduct('accounts'), previewVendorCreditRecovery);
router.post('/vendor-credit-recovery/:id/apply', requireProduct('accounts'), applyVendorCreditRecovery);
router.post('/opening-balances/preview', requireProduct('accounts'), previewOpeningBalance);
router.post('/opening-balances/apply', requireProduct('accounts'), applyOpeningBalance);
router.get('/historical-invoices/preview', requireProduct('accounts'), previewHistoricalInvoices);
router.post('/historical-invoices/apply', requireProduct('accounts'), applyHistoricalInvoices);
const payments = historicalPostingHandlers('payments');
const bills = historicalPostingHandlers('bills');
router.get('/historical-payments/preview', requireProduct('accounts'), payments.preview);
router.post('/historical-payments/apply', requireProduct('accounts'), payments.apply);
router.get('/historical-bills/preview', requireProduct('accounts'), bills.preview);
router.post('/historical-bills/apply', requireProduct('accounts'), bills.apply);
const customerCredits = historicalPostingHandlers('customer-credits');
const vendorCredits = historicalPostingHandlers('vendor-credits');
router.get('/historical-customer-credits/preview', requireProduct('accounts'), customerCredits.preview);
router.post('/historical-customer-credits/apply', requireProduct('accounts'), customerCredits.apply);
router.get('/historical-vendor-credits/preview', requireProduct('accounts'), vendorCredits.preview);
router.post('/historical-vendor-credits/apply', requireProduct('accounts'), vendorCredits.apply);
router.use(async (req, res, next) => {
  try {
    const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!orgId || !actor) return res.status(401).json({ message: 'Authenticated workspace is required' });
    const action = req.method === 'GET' ? 'view' : req.method === 'POST' ? 'create' : req.method === 'DELETE' ? 'delete' : 'edit';
    if (!actor.isAdmin && actor.permissions.books?.accountant?.chart_of_accounts?.[action] !== true)
      return res.status(403).json({ message: 'chart_of_accounts ' + action + ' permission is required' });
    next();
  } catch (error) { next(error); }
});
router.get('/', getAccounts);
router.get('/:id/ledger', getAccountLedger);
router.get('/:id', getAccountById);
router.post('/', createAccount);
router.put('/:id', updateAccount);
router.delete('/:id', deleteAccount);
export default router;
