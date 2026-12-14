import { CurrencyService } from '../../books/services/currencyService';
import ExchangeRate from '../../books/models/ExchangeRate';
import express from 'express';
import { customerAccess } from '../services/CustomerWorkspaceAccess';
import {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerTransactions,
  getCustomerStatement,
  getCustomerActivity,
  getCustomerSubscriptions,
  getCustomerInvoices,
  getCustomerQuotes,
  getCustomerSalesOrders,
  getCustomerPayments,
  getCustomerCreditNotes,
  getCustomerPortalLink
} from '../controllers/customerController';
import { createDocumentEmailHandler } from '../controllers/documentEmailController';

const router = express.Router();
router.use(async (req, _res, next) => {
  try {
    const action = req.method === 'GET' ? 'view' : req.method === 'DELETE' ? 'delete' : req.method === 'POST' && req.path === '/' ? 'create' : 'edit';
    await customerAccess(req, action);
    if (/\/(?:statement|send-statement|send-email)$/.test(req.path)) await customerAccess(req, 'statement');
    if (/\/portal-link$/.test(req.path)) { await customerAccess(req, 'edit'); await customerAccess(req, 'statement'); }
    next();
  } catch (error) { next(error); }
});

router.get('/configuration', async (req, res, next) => {
  try {
    const { orgId, capabilities } = await customerAccess(req, 'view');
    const baseCurrency = await CurrencyService.getBaseCurrency(orgId);
    const currencies = await ExchangeRate.distinct('currency', { orgId });
    res.json({ success: true, data: { baseCurrency, currencies: [...new Set([baseCurrency, ...currencies.filter(value => /^[A-Z]{3}$/.test(value))])], capabilities } });
  } catch (error) { next(error); }
});

router.route('/')
  .get(getCustomers)
  .post(createCustomer);

// Specific customer sub-routes (Placed before /:id generic router to avoid routing conflicts)
router.get('/:id/transactions', getCustomerTransactions);
router.get('/:id/statement', getCustomerStatement);
router.post('/:id/send-statement', createDocumentEmailHandler('customer_statement'));
router.post('/:id/send-email', createDocumentEmailHandler('customer_statement'));
router.get('/:id/activity', getCustomerActivity);
router.get('/:id/timeline', getCustomerActivity);
router.get('/:id/history', getCustomerActivity);
router.get('/:id/subscriptions', getCustomerSubscriptions);
router.get('/:id/invoices', getCustomerInvoices);
router.get('/:id/quotes', getCustomerQuotes);
router.get('/:id/sales-orders', getCustomerSalesOrders);
router.get('/:id/orders', getCustomerSalesOrders);
router.get('/:id/payments', getCustomerPayments);
router.get('/:id/credit-notes', getCustomerCreditNotes);
router.get('/:id/portal-link', getCustomerPortalLink);

router.route('/:id')
  .get(getCustomerById)
  .put(updateCustomer)
  .delete(deleteCustomer);

export default router;
