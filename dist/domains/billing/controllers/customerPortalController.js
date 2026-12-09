"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOpenInvoices = exports.getStatementOfAccount = exports.getSecurePortalLink = void 0;
const CustomerPortalService_1 = require("../../billing/services/CustomerPortalService");
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const getSecurePortalLink = async (req, res) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const origin = req.headers.origin || (req.get('host') ? `${req.protocol}://${req.get('host')}` : process.env.FRONTEND_URL || '');
        const link = await CustomerPortalService_1.CustomerPortalService.generateSecurePortalLink(req.params.customerId, tenantFilter, origin);
        res.status(200).json({ success: true, link });
    }
    catch (e) {
        res.status(400).json({ success: false, message: e.message });
    }
};
exports.getSecurePortalLink = getSecurePortalLink;
const getStatementOfAccount = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const orgId = req.portalOrgId || (0, tenantFilter_1.resolveStrictOrgId)(req) || undefined;
        const soa = await CustomerPortalService_1.CustomerPortalService.getStatementOfAccount(req.params.customerId, new Date(startDate), new Date(endDate), orgId);
        res.status(200).json({ success: true, data: soa });
    }
    catch (e) {
        res.status(400).json({ success: false, message: e.message });
    }
};
exports.getStatementOfAccount = getStatementOfAccount;
const getOpenInvoices = async (req, res) => {
    try {
        const orgId = req.portalOrgId || (0, tenantFilter_1.resolveStrictOrgId)(req) || undefined;
        const invoices = await CustomerPortalService_1.CustomerPortalService.getOpenInvoices(req.params.customerId, orgId);
        res.status(200).json({ success: true, data: invoices });
    }
    catch (e) {
        res.status(400).json({ success: false, message: e.message });
    }
};
exports.getOpenInvoices = getOpenInvoices;
