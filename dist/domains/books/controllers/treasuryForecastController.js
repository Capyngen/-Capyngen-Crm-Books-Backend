"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCashForecast = void 0;
const TreasuryForecastService_1 = require("../services/TreasuryForecastService");
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const getOrgId = (req) => {
    const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
    if (!orgId)
        throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
    return orgId;
};
const getCashForecast = async (req, res) => {
    try {
        const orgId = getOrgId(req);
        const horizon = Number(req.query.days) || 90;
        const forecast = await TreasuryForecastService_1.TreasuryForecastService.getTreasuryForecast(orgId, horizon);
        res.json(forecast);
    }
    catch (error) {
        res.status(500).json({ message: error.message || 'Error generating cash forecast' });
    }
};
exports.getCashForecast = getCashForecast;
