"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const customerController_1 = require("../controllers/customerController");
const documentEmailController_1 = require("../controllers/documentEmailController");
const router = express_1.default.Router();
router.route('/')
    .get(customerController_1.getCustomers)
    .post(customerController_1.createCustomer);
// Specific customer sub-routes (Placed before /:id generic router to avoid routing conflicts)
router.get('/:id/transactions', customerController_1.getCustomerTransactions);
router.get('/:id/statement', customerController_1.getCustomerStatement);
router.post('/:id/send-statement', (0, documentEmailController_1.createDocumentEmailHandler)('customer_statement'));
router.post('/:id/send-email', (0, documentEmailController_1.createDocumentEmailHandler)('customer_statement'));
router.get('/:id/activity', customerController_1.getCustomerActivity);
router.get('/:id/timeline', customerController_1.getCustomerActivity);
router.get('/:id/history', customerController_1.getCustomerActivity);
router.get('/:id/subscriptions', customerController_1.getCustomerSubscriptions);
router.get('/:id/invoices', customerController_1.getCustomerInvoices);
router.get('/:id/quotes', customerController_1.getCustomerQuotes);
router.get('/:id/sales-orders', customerController_1.getCustomerSalesOrders);
router.get('/:id/orders', customerController_1.getCustomerSalesOrders);
router.get('/:id/payments', customerController_1.getCustomerPayments);
router.get('/:id/credit-notes', customerController_1.getCustomerCreditNotes);
router.get('/:id/portal-link', customerController_1.getCustomerPortalLink);
router.route('/:id')
    .get(customerController_1.getCustomerById)
    .put(customerController_1.updateCustomer)
    .delete(customerController_1.deleteCustomer);
exports.default = router;
