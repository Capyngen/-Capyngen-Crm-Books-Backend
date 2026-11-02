"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const ERPConfig_1 = __importDefault(require("../core/models/ERPConfig"));
const EnterpriseV3MasterService_1 = require("../core/services/EnterpriseV3MasterService");
const router = (0, express_1.Router)();
// Helper to extract orgId
const getOrgId = (req) => {
    const h = req.headers['x-org-id'];
    const headerVal = Array.isArray(h) ? h[0] : h;
    return String(req.orgId || req.user?.orgId || headerVal || '6aa797278d301b4735f1d322');
};
// 1. Get Dynamic ERP Configuration
router.get('/config', async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const config = await EnterpriseV3MasterService_1.EnterpriseV3MasterService.getConfig(orgId);
        res.json({ success: true, data: config });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
// 2. Update Dynamic ERP Configuration
router.put('/config', async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const updated = await ERPConfig_1.default.findOneAndUpdate({ orgId }, { $set: req.body }, { new: true, upsert: true });
        res.json({ success: true, data: updated });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
// 3. Query Live 3D ATP
router.get('/atp/:itemId', async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const itemId = String(req.params.itemId || '');
        const warehouseId = req.query.warehouseId ? String(req.query.warehouseId) : undefined;
        const atpData = await EnterpriseV3MasterService_1.EnterpriseV3MasterService.calculateATP(orgId, itemId, warehouseId);
        res.json({ success: true, data: atpData });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
// 4. Flow 1: Inbound Receipt (P2P)
router.post('/inbound/receipt', async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const userId = req.user?.id || 'SYSTEM';
        const result = await EnterpriseV3MasterService_1.EnterpriseV3MasterService.executeInboundReceipt({
            orgId,
            ...req.body,
            actor: { userId, role: req.user?.role || 'Warehouse Operator' }
        });
        res.json({ success: true, data: result });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});
// 5. Flow 2: Outbound Fulfillment (O2C)
router.post('/outbound/fulfill', async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const userId = req.user?.id || 'SYSTEM';
        const result = await EnterpriseV3MasterService_1.EnterpriseV3MasterService.executeOutboundFulfillment({
            orgId,
            ...req.body,
            actor: { userId, role: req.user?.role || 'Dispatch Supervisor' }
        });
        res.json({ success: true, data: result });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});
// 6. Flow 3: Ind AS 115 Hybrid Bundle Allocation
router.post('/subscriptions/ssp-allocate', async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const result = await EnterpriseV3MasterService_1.EnterpriseV3MasterService.executeIndAS115SSPAllocation({
            orgId,
            ...req.body
        });
        res.json({ success: true, data: result });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});
// 7. Flow 5: Cycle Count, ADJ_HOLD & Dual-Witness Scrap
router.post('/audits/cycle-count-scrap', async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const userId = req.user?.id || 'SYSTEM';
        const result = await EnterpriseV3MasterService_1.EnterpriseV3MasterService.executeCycleCountAndScrap({
            orgId,
            ...req.body,
            actor: { userId, role: req.user?.role || 'Stock Auditor' }
        });
        res.json({ success: true, data: result });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});
// 8. Flow 6: Returns & RMA
router.post('/returns/rma', async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const userId = req.user?.id || 'SYSTEM';
        const result = await EnterpriseV3MasterService_1.EnterpriseV3MasterService.executeReturnsAndRTO({
            orgId,
            ...req.body,
            actor: { userId, role: req.user?.role || 'RMA Specialist' }
        });
        res.json({ success: true, data: result });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});
// 9. Flow 10: Finance Operations
router.post('/finance/operation', async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const userId = req.user?.id || 'SYSTEM';
        const result = await EnterpriseV3MasterService_1.EnterpriseV3MasterService.executeFinanceOperations({
            orgId,
            ...req.body,
            actor: { userId, role: req.user?.role || 'Finance Executive' }
        });
        res.json({ success: true, data: result });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});
// 10. Flow 11: Ground Exceptions
router.post('/ground/exception', async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const userId = req.user?.id || 'SYSTEM';
        const result = await EnterpriseV3MasterService_1.EnterpriseV3MasterService.executeFlow11GroundExceptions({
            orgId,
            ...req.body,
            actor: { userId, role: req.user?.role || 'Ground Operator' }
        });
        res.json({ success: true, data: result });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});
exports.default = router;
