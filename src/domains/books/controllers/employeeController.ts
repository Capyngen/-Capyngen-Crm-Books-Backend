import { Request, Response } from 'express';
import Employee from '../models/Employee';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { HrmsSyncService } from '../services/HrmsSyncService';

export const getEmployees = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }

    const employees = await HrmsSyncService.getEmployees(orgId, {
      status: req.query.status ? String(req.query.status) : undefined,
      department: req.query.department ? String(req.query.department) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
    });

    res.json({ success: true, data: employees, count: employees.length });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server Error' });
  }
};

export const getEmployeeById = async (req: Request, res: Response) => {
  try {
    const employee = await Employee.findOne(scopedIdFilter(String(req.params.id), req));
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }
    res.json({ success: true, data: employee });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server Error' });
  }
};

export const createEmployee = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }

    let employeeCode = req.body.employeeCode;
    if (!employeeCode) {
      const count = await Employee.countDocuments(buildTenantFilter(orgId));
      employeeCode = `EMP-${String(count + 1).padStart(3, '0')}`;
    }

    const firstName = req.body.firstName || req.body.employeeName?.split(' ')[0] || 'Employee';
    const lastName = req.body.lastName || req.body.employeeName?.split(' ').slice(1).join(' ') || '';
    const employeeName = req.body.employeeName || `${firstName} ${lastName}`.trim();

    const employee = new Employee({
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
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Bad Request' });
  }
};

export const updateEmployee = async (req: Request, res: Response) => {
  try {
    if (req.body.firstName || req.body.lastName) {
      const fn = req.body.firstName || '';
      const ln = req.body.lastName || '';
      if (!req.body.employeeName) {
        req.body.employeeName = `${fn} ${ln}`.trim();
      }
    }

    const updated = await Employee.findOneAndUpdate(
      scopedIdFilter(String(req.params.id), req),
      req.body,
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }
    res.json({ success: true, data: updated });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Bad Request' });
  }
};

export const deleteEmployee = async (req: Request, res: Response) => {
  try {
    const deleted = await Employee.findOneAndUpdate(
      scopedIdFilter(String(req.params.id), req),
      { status: 'Terminated' },
      { new: true }
    );
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }
    res.json({ success: true, message: 'Employee deactivated successfully', data: deleted });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server Error' });
  }
};

export const getOrgHierarchy = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }

    const employees = await HrmsSyncService.getEmployees(orgId);
    const active = employees.filter((e: any) => e.status !== 'Terminated');

    const empMap = new Map<string, any>();
    active.forEach((e: any) => empMap.set(e._id.toString(), { ...e, reportees: [] }));

    const rootNodes: any[] = [];
    empMap.forEach((emp) => {
      if (emp.managerId && empMap.has(emp.managerId.toString())) {
        empMap.get(emp.managerId.toString()).reportees.push(emp);
      } else {
        rootNodes.push(emp);
      }
    });

    res.json({ success: true, data: rootNodes });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server Error' });
  }
};
