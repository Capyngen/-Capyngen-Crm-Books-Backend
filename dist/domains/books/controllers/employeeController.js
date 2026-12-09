"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOrgHierarchy = exports.deleteEmployee = exports.updateEmployee = exports.createEmployee = exports.getEmployeeById = exports.getEmployees = void 0;
const Employee_1 = __importDefault(require("../models/Employee"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const HrmsSyncService_1 = require("../services/HrmsSyncService");
const getEmployees = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const employees = await HrmsSyncService_1.HrmsSyncService.getEmployees(orgId, {
            status: req.query.status ? String(req.query.status) : undefined,
            department: req.query.department ? String(req.query.department) : undefined,
            search: req.query.search ? String(req.query.search) : undefined,
        });
        res.json({ success: true, data: employees, count: employees.length });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Server Error' });
    }
};
exports.getEmployees = getEmployees;
const getEmployeeById = async (req, res) => {
    try {
        const employee = await Employee_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), req));
        if (!employee) {
            return res.status(404).json({ success: false, message: 'Employee not found' });
        }
        res.json({ success: true, data: employee });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Server Error' });
    }
};
exports.getEmployeeById = getEmployeeById;
const createEmployee = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        let employeeCode = req.body.employeeCode;
        if (!employeeCode) {
            const count = await Employee_1.default.countDocuments((0, tenantFilter_1.buildTenantFilter)(orgId));
            employeeCode = `EMP-${String(count + 1).padStart(3, '0')}`;
        }
        const firstName = req.body.firstName || req.body.employeeName?.split(' ')[0] || 'Employee';
        const lastName = req.body.lastName || req.body.employeeName?.split(' ').slice(1).join(' ') || '';
        const employeeName = req.body.employeeName || `${firstName} ${lastName}`.trim();
        const employee = new Employee_1.default({
            ...req.body,
            orgId,
            companyId: orgId,
            employeeCode,
            firstName,
            lastName,
            employeeName
        });
        const saved = await employee.save();
        res.status(201).json({ success: true, data: saved });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Bad Request' });
    }
};
exports.createEmployee = createEmployee;
const updateEmployee = async (req, res) => {
    try {
        if (req.body.firstName || req.body.lastName) {
            const fn = req.body.firstName || '';
            const ln = req.body.lastName || '';
            if (!req.body.employeeName) {
                req.body.employeeName = `${fn} ${ln}`.trim();
            }
        }
        const updated = await Employee_1.default.findOneAndUpdate((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), req), req.body, { new: true });
        if (!updated) {
            return res.status(404).json({ success: false, message: 'Employee not found' });
        }
        res.json({ success: true, data: updated });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Bad Request' });
    }
};
exports.updateEmployee = updateEmployee;
const deleteEmployee = async (req, res) => {
    try {
        const deleted = await Employee_1.default.findOneAndUpdate((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), req), { status: 'Terminated' }, { new: true });
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Employee not found' });
        }
        res.json({ success: true, message: 'Employee deactivated successfully', data: deleted });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Server Error' });
    }
};
exports.deleteEmployee = deleteEmployee;
const getOrgHierarchy = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const employees = await HrmsSyncService_1.HrmsSyncService.getEmployees(orgId);
        const active = employees.filter((e) => e.status !== 'Terminated');
        const empMap = new Map();
        active.forEach((e) => empMap.set(e._id.toString(), { ...e, reportees: [] }));
        const rootNodes = [];
        empMap.forEach((emp) => {
            if (emp.managerId && empMap.has(emp.managerId.toString())) {
                empMap.get(emp.managerId.toString()).reportees.push(emp);
            }
            else {
                rootNodes.push(emp);
            }
        });
        res.json({ success: true, data: rootNodes });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Server Error' });
    }
};
exports.getOrgHierarchy = getOrgHierarchy;
