import { Request, Response } from 'express';
import { LeaveApplication, LeaveBalance } from '../models/Leave';
import Employee from '../models/Employee';
import Attendance from '../models/Attendance';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

export const applyLeave = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const { employeeId, leaveType, startDate, endDate, totalDays, reason } = req.body;

    const emp = await Employee.findOne(scopedIdFilter(String(employeeId), orgId));
    if (!emp) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const application = new LeaveApplication({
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
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Bad Request' });
  }
};

export const getLeaveApplications = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const query: any = { ...buildTenantFilter(orgId) };

    if (req.query.employeeId) {
      query.employeeId = req.query.employeeId;
    }
    if (req.query.status) {
      query.status = req.query.status;
    }

    const applications = await LeaveApplication.find(query).sort({ createdAt: -1 });
    res.json({ success: true, data: applications, count: applications.length });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server Error' });
  }
};

export const approveLeave = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const { id } = req.params;
    const approver = (req as any).user?.email || (req as any).user?._id;

    const app = await LeaveApplication.findOne(scopedIdFilter(String(id), orgId));
    if (!app) {
      return res.status(404).json({ success: false, message: 'Leave application not found' });
    }

    if (app.status !== 'Pending') {
      return res.status(409).json({ success: false, message: `Leave application is already ${app.status}` });
    }

    app.status = 'Approved';
    app.approvedBy = approver;
    app.approvalDate = new Date();
    await app.save();

    // Deduct from LeaveBalance if applicable
    const year = new Date(app.startDate).getFullYear();
    let balance = await LeaveBalance.findOne({ employeeId: app.employeeId, year });
    if (!balance) {
      balance = new LeaveBalance({
        orgId: app.orgId,
        companyId: app.companyId,
        employeeId: app.employeeId,
        year
      });
    }

    if (app.leaveType === 'Paid Leave') {
      balance.paidLeave.used += app.totalDays;
      balance.paidLeave.balance = Math.max(0, balance.paidLeave.allocated - balance.paidLeave.used);
    } else if (app.leaveType === 'Casual Leave') {
      balance.casualLeave.used += app.totalDays;
      balance.casualLeave.balance = Math.max(0, balance.casualLeave.allocated - balance.casualLeave.used);
    } else if (app.leaveType === 'Sick Leave') {
      balance.sickLeave.used += app.totalDays;
      balance.sickLeave.balance = Math.max(0, balance.sickLeave.allocated - balance.sickLeave.used);
    } else if (app.leaveType === 'Loss of Pay') {
      balance.lossOfPay.used += app.totalDays;
    }

    await balance.save();

    // Sync to Attendance records for the leave period
    const start = new Date(app.startDate);
    const end = new Date(app.endDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateOnly = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      await Attendance.findOneAndUpdate(
        { employeeId: app.employeeId, date: dateOnly },
        {
          orgId: app.orgId,
          companyId: app.companyId,
          employeeId: app.employeeId,
          employeeCode: app.employeeCode,
          employeeName: app.employeeName,
          date: dateOnly,
          status: 'On Leave',
          notes: `${app.leaveType} Approved`
        },
        { upsert: true, new: true }
      );
    }

    res.json({ success: true, message: 'Leave approved successfully', data: app });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Bad Request' });
  }
};

export const rejectLeave = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const { id } = req.params;
    const { rejectionReason } = req.body;

    const app = await LeaveApplication.findOne(scopedIdFilter(String(id), orgId));
    if (!app) {
      return res.status(404).json({ success: false, message: 'Leave application not found' });
    }

    if (app.status !== 'Pending') {
      return res.status(409).json({ success: false, message: `Leave application is already ${app.status}` });
    }

    app.status = 'Rejected';
    app.rejectionReason = rejectionReason || 'Not approved by manager';
    app.approvedBy = (req as any).user?.email || (req as any).user?._id;
    app.approvalDate = new Date();
    await app.save();

    res.json({ success: true, message: 'Leave application rejected', data: app });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Bad Request' });
  }
};

export const getLeaveBalances = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const employeeId = String(req.params.employeeId || req.query.employeeId || '');
    if (!employeeId) {
      return res.status(400).json({ success: false, message: 'employeeId is required' });
    }
    const year = Number(req.query.year || new Date().getFullYear());

    let balance = await LeaveBalance.findOne({ ...buildTenantFilter(orgId), employeeId, year });
    if (!balance) {
      const emp = await Employee.findOne(scopedIdFilter(employeeId, orgId));
      balance = new LeaveBalance({
        orgId: emp?.orgId || orgId,
        companyId: emp?.companyId || orgId,
        employeeId,
        year
      });
      await balance.save();
    }

    res.json({ success: true, data: balance });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server Error' });
  }
};
