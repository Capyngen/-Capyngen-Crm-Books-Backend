"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const FiscalYear_1 = require("../models/FiscalYear");
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const router = express_1.default.Router();
router.get('/test-fiscal', async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const years = await FiscalYear_1.FiscalYear.find((0, tenantFilter_1.buildTenantFilter)(orgId));
        res.json({ count: years.length, years });
    }
    catch (e) {
        res.status(500).json({ error: e.message });
    }
});
exports.default = router;
