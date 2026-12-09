"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteMachine = exports.updateMachine = exports.createMachine = exports.getMachineById = exports.getMachines = void 0;
const Machine_1 = __importDefault(require("../models/Machine"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
function resolveOrgId(req) {
    const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
    if (!orgId)
        throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
    return orgId;
}
const getMachines = async (req, res, next) => {
    try {
        const orgId = resolveOrgId(req);
        const docs = await Machine_1.default.find((0, tenantFilter_1.buildTenantFilter)(orgId)).sort({ createdAt: -1 });
        res.status(200).json({ success: true, count: docs.length, data: docs });
    }
    catch (error) {
        next(error);
    }
};
exports.getMachines = getMachines;
const getMachineById = async (req, res, next) => {
    try {
        const orgId = resolveOrgId(req);
        const doc = await Machine_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId));
        if (!doc)
            return res.status(404).json({ success: false, message: 'Not found' });
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.getMachineById = getMachineById;
const createMachine = async (req, res, next) => {
    try {
        const orgId = resolveOrgId(req);
        if (orgId && req.body)
            req.body.orgId = orgId;
        const doc = await Machine_1.default.create(req.body);
        res.status(201).json({ success: true, data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.createMachine = createMachine;
const updateMachine = async (req, res, next) => {
    try {
        const orgId = resolveOrgId(req);
        const filter = { _id: req.params.id };
        if (orgId)
            filter.$or = [{ orgId }, { companyId: orgId }];
        const doc = await Machine_1.default.findOneAndUpdate(filter, req.body, { new: true, runValidators: true });
        if (!doc)
            return res.status(404).json({ success: false, message: 'Not found' });
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.updateMachine = updateMachine;
const deleteMachine = async (req, res, next) => {
    try {
        const orgId = resolveOrgId(req);
        const filter = { _id: req.params.id };
        if (orgId)
            filter.$or = [{ orgId }, { companyId: orgId }];
        const doc = await Machine_1.default.findOneAndDelete(filter);
        if (!doc)
            return res.status(404).json({ success: false, message: 'Not found' });
        res.status(200).json({ success: true, data: {} });
    }
    catch (error) {
        next(error);
    }
};
exports.deleteMachine = deleteMachine;
