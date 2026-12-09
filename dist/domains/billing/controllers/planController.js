"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deletePlan = exports.updatePlan = exports.createPlan = exports.getPlanById = exports.getPlans = void 0;
const Plan_1 = __importDefault(require("../models/Plan"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const getPlans = async (req, res) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const plans = await Plan_1.default.find(tenantFilter).sort({ createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: plans.length, data: plans });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
exports.getPlans = getPlans;
const getPlanById = async (req, res) => {
    try {
        const plan = await Plan_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), req)).lean();
        if (!plan)
            return res.status(404).json({ success: false, message: 'Plan not found' });
        res.status(200).json({ success: true, data: plan });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
exports.getPlanById = getPlanById;
const createPlan = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const payload = {
            ...req.body,
            orgId,
            companyId: orgId,
        };
        const plan = new Plan_1.default(payload);
        await plan.save();
        res.status(201).json({ success: true, data: plan });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.createPlan = createPlan;
const updatePlan = async (req, res) => {
    try {
        const plan = await Plan_1.default.findOneAndUpdate((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), req), req.body, { new: true, runValidators: true });
        if (!plan)
            return res.status(404).json({ success: false, message: 'Plan not found' });
        res.status(200).json({ success: true, data: plan });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.updatePlan = updatePlan;
const deletePlan = async (req, res) => {
    try {
        const plan = await Plan_1.default.findOneAndDelete((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), req));
        if (!plan)
            return res.status(404).json({ success: false, message: 'Plan not found' });
        res.status(200).json({ success: true, data: {} });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
exports.deletePlan = deletePlan;
