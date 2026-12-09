"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getLeaveBalances = exports.rejectLeave = exports.approveLeave = exports.getLeaveApplications = exports.applyLeave = void 0;
const Leave_1 = require("../models/Leave");
const Employee_1 = __importDefault(require("../models/Employee"));
const Attendance_1 = __importDefault(require("../models/Attendance"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const applyLeave = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const { employeeId, leaveType, startDate, endDate, totalDays, reason } = req.body;
        const emp = await Employee_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(String(employeeId), orgId));
        if (!emp) {
            return res.status(404).json({ success: false, message: 'Employee not found' });
        }
        const application = new Leave_1.LeaveApplication({
            orgId,
            companyId: orgId,
            employeeId,
            employeeName: emp.employeeName,
            employeeCode: emp.employeeCode,
            leaveType,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            totalDays: Number(totalDays || 1),
            reason,
            status: 'Pending'
        });
        const saved = await application.save();
        res.status(201).json({ success: true, data: saved });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Bad Request' });
    }
};
exports.applyLeave = applyLeave;
const getLeaveApplications = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const query = { ...(0, tenantFilter_1.buildTenantFilter)(orgId) };
        if (req.query.employeeId) {
            query.employeeId = req.query.employeeId;
        }
        if (req.query.status) {
            query.status = req.query.status;
        }
        const applications = await Leave_1.LeaveApplication.find(query).sort({ createdAt: -1 });
        res.json({ success: true, data: applications, count: applications.length });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Server Error' });
    }
};
exports.getLeaveApplications = getLeaveApplications;
const approveLeave = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const { id } = req.params;
        const approver = req.body.approvedBy || req.user?.email || 'HR Admin';
        const app = await Leave_1.LeaveApplication.findOne((0, tenantFilter_1.scopedIdFilter)(String(id), orgId));
        if (!app) {
            return res.status(404).json({ success: false, message: 'Leave application not found' });
        }
        app.status = 'Approved';
        app.approvedBy = approver;
        app.approvalDate = new Date();
        await app.save();
        // Deduct from LeaveBalance if applicable
        const year = new Date(app.startDate).getFullYear();
        let balance = await Leave_1.LeaveBalance.findOne({ employeeId: app.employeeId, year });
        if (!balance) {
            balance = new Leave_1.LeaveBalance({
                orgId: app.orgId,
                companyId: app.companyId,
                employeeId: app.employeeId,
                year
            });
        }
        if (app.leaveType === 'Paid Leave') {
            balance.paidLeave.used += app.totalDays;
            balance.paidLeave.balance = Math.max(0, balance.paidLeave.allocated - balance.paidLeave.used);
        }
        else if (app.leaveType === 'Casual Leave') {
            balance.casualLeave.used += app.totalDays;
            balance.casualLeave.balance = Math.max(0, balance.casualLeave.allocated - balance.casualLeave.used);
        }
        else if (app.leaveType === 'Sick Leave') {
            balance.sickLeave.used += app.totalDays;
            balance.sickLeave.balance = Math.max(0, balance.sickLeave.allocated - balance.sickLeave.used);
        }
        else if (app.leaveType === 'Loss of Pay') {
            balance.lossOfPay.used += app.totalDays;
        }
        await balance.save();
        // Sync to Attendance records for the leave period
        const start = new Date(app.startDate);
        const end = new Date(app.endDate);
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            const dateOnly = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
            await Attendance_1.default.findOneAndUpdate({ employeeId: app.employeeId, date: dateOnly }, {
                orgId: app.orgId,
                companyId: app.companyId,
                employeeId: app.employeeId,
                employeeCode: app.employeeCode,
                employeeName: app.employeeName,
                date: dateOnly,
                status: 'On Leave',
                notes: `${app.leaveType} Approved`
            }, { upsert: true, new: true });
        }
        res.json({ success: true, message: 'Leave approved successfully', data: app });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Bad Request' });
    }
};
exports.approveLeave = approveLeave;
const rejectLeave = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const { id } = req.params;
        const { rejectionReason, approvedBy } = req.body;
        const app = await Leave_1.LeaveApplication.findOne((0, tenantFilter_1.scopedIdFilter)(String(id), orgId));
        if (!app) {
            return res.status(404).json({ success: false, message: 'Leave application not found' });
        }
        app.status = 'Rejected';
        app.rejectionReason = rejectionReason || 'Not approved by manager';
        app.approvedBy = approvedBy || req.user?.email || 'HR Admin';
        app.approvalDate = new Date();
        await app.save();
        res.json({ success: true, message: 'Leave application rejected', data: app });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Bad Request' });
    }
};
exports.rejectLeave = rejectLeave;
const getLeaveBalances = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const employeeId = String(req.params.employeeId || req.query.employeeId || '');
        if (!employeeId) {
            return res.status(400).json({ success: false, message: 'employeeId is required' });
        }
        const year = Number(req.query.year || new Date().getFullYear());
        let balance = await Leave_1.LeaveBalance.findOne({ ...(0, tenantFilter_1.buildTenantFilter)(orgId), employeeId, year });
        if (!balance) {
            const emp = await Employee_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(employeeId, orgId));
            balance = new Leave_1.LeaveBalance({
                orgId: emp?.orgId || orgId,
                companyId: emp?.companyId || orgId,
                employeeId,
                year
            });
            await balance.save();
        }
        res.json({ success: true, data: balance });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Server Error' });
    }
};
exports.getLeaveBalances = getLeaveBalances;
