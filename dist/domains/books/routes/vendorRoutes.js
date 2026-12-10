"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const vendorController_1 = require("../../inventory/controllers/vendorController");
const documentEmailController_1 = require("../../billing/controllers/documentEmailController");
const router = (0, express_1.Router)();
router.route('/')
    .get(vendorController_1.getVendors)
    .post(vendorController_1.createVendor);
router.get('/:id/transactions', vendorController_1.getVendorTransactions);
router.get('/:id/statement', vendorController_1.getVendorStatement);
router.get('/:id/activity', vendorController_1.getVendorActivity);
router.get('/:id/timeline', vendorController_1.getVendorActivity);
router.get('/:id/history', vendorController_1.getVendorActivity);
router.get('/:id/bills', vendorController_1.getVendorBills);
router.get('/:id/purchase-orders', vendorController_1.getVendorPurchaseOrders);
router.get('/:id/orders', vendorController_1.getVendorPurchaseOrders);
router.get('/:id/payments', vendorController_1.getVendorPayments);
router.get('/:id/credits', vendorController_1.getVendorCredits);
router.get('/:id/vendor-credits', vendorController_1.getVendorCredits);
router.post('/:id/onboarding', vendorController_1.updateVendorOnboarding);
router.post('/:id/send-statement', (0, documentEmailController_1.createDocumentEmailHandler)('vendor_statement'));
router.post('/:id/send-email', (0, documentEmailController_1.createDocumentEmailHandler)('vendor_statement'));
router.route('/:id')
    .get(vendorController_1.getVendorById)
    .put(vendorController_1.updateVendor)
    .delete(vendorController_1.deleteVendor);
exports.default = router;
