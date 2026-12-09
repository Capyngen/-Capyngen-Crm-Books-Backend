"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteMileageExpense = exports.updateMileageExpense = exports.getMileageExpenseById = exports.getMileageExpenses = exports.createMileageExpense = void 0;
const MileageExpense_1 = __importDefault(require("../models/MileageExpense"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const createMileageExpense = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const doc = await MileageExpense_1.default.create({ ...req.body, orgId, companyId: orgId });
        res.status(201).json({ success: true, data: doc });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.createMileageExpense = createMileageExpense;
const getMileageExpenses = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const docs = await MileageExpense_1.default.find((0, tenantFilter_1.buildTenantFilter)(orgId))
            .populate('vendorId', 'displayName companyName')
            .populate('customerId', 'displayName')
            .sort({ date: -1, createdAt: -1 });
        res.status(200).json({ success: true, count: docs.length, data: docs });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.getMileageExpenses = getMileageExpenses;
const getMileageExpenseById = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const doc = await MileageExpense_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId))
            .populate('vendorId', 'displayName')
            .populate('customerId', 'displayName');
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Mileage Expense not found' });
        }
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.getMileageExpenseById = getMileageExpenseById;
const updateMileageExpense = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const doc = await MileageExpense_1.default.findOneAndUpdate((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId), { ...req.body, orgId, companyId: orgId }, { new: true, runValidators: true });
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Mileage Expense not found' });
        }
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.updateMileageExpense = updateMileageExpense;
const deleteMileageExpense = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const doc = await MileageExpense_1.default.findOneAndDelete((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId));
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Mileage Expense not found' });
        }
        res.status(200).json({ success: true, data: {} });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.deleteMileageExpense = deleteMileageExpense;
