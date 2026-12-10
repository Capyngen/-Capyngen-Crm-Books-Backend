"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const customerController_1 = require("../../billing/controllers/customerController");
const documentEmailController_1 = require("../../billing/controllers/documentEmailController");
const router = (0, express_1.Router)();
router.route('/')
    .get(customerController_1.getCustomers)
    .post(customerController_1.createCustomer);
router.get('/:id/transactions', customerController_1.getCustomerTransactions);
router.get('/:id/statement', customerController_1.getCustomerStatement);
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
router.post('/:id/send-statement', (0, documentEmailController_1.createDocumentEmailHandler)('customer_statement'));
router.post('/:id/send-email', (0, documentEmailController_1.createDocumentEmailHandler)('customer_statement'));
router.route('/:id')
    .get(customerController_1.getCustomerById)
    .put(customerController_1.updateCustomer)
    .delete(customerController_1.deleteCustomer);
exports.default = router;
