"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteRecurringExpense = exports.updateRecurringExpense = exports.getRecurringExpenseById = exports.getRecurringExpenses = exports.createRecurringExpense = void 0;
const RecurringExpense_1 = __importDefault(require("../models/RecurringExpense"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const createRecurringExpense = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const doc = await RecurringExpense_1.default.create({ ...req.body, orgId, companyId: orgId });
        res.status(201).json({ success: true, data: doc });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.createRecurringExpense = createRecurringExpense;
const getRecurringExpenses = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const docs = await RecurringExpense_1.default.find((0, tenantFilter_1.buildTenantFilter)(orgId))
            .populate('vendorId', 'displayName companyName')
            .populate('customerId', 'displayName')
            .sort({ createdAt: -1 });
        res.status(200).json({ success: true, count: docs.length, data: docs });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.getRecurringExpenses = getRecurringExpenses;
const getRecurringExpenseById = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const doc = await RecurringExpense_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId))
            .populate('vendorId', 'displayName')
            .populate('customerId', 'displayName');
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Recurring Expense not found' });
        }
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.getRecurringExpenseById = getRecurringExpenseById;
const updateRecurringExpense = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const doc = await RecurringExpense_1.default.findOneAndUpdate((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId), { ...req.body, orgId, companyId: orgId }, { new: true, runValidators: true });
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Recurring Expense not found' });
        }
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.updateRecurringExpense = updateRecurringExpense;
const deleteRecurringExpense = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const doc = await RecurringExpense_1.default.findOneAndDelete((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId));
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Recurring Expense not found' });
        }
        res.status(200).json({ success: true, data: {} });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.deleteRecurringExpense = deleteRecurringExpense;
