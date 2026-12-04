import { Request, Response } from 'express';
import mongoose from 'mongoose';
import PayrollBatch from '../models/PayrollBatch';
import Payslip from '../models/Payslip';
import { PayrollService } from '../services/PayrollService';
import { StatutoryComplianceService } from '../services/StatutoryComplianceService';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { HrmsSyncService, parseMonthNumber } from '../services/HrmsSyncService';

export const processPayrollBatch = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const month = Number(req.body.month);
    const year = Number(req.body.year || new Date().getFullYear());
    const processedBy = (req as any).user?.email || 'Payroll Admin';

    if (!month || month < 1 || month > 12) {
      return res.status(400).json({ success: false, message: 'Valid month (1-12) is required' });
    }

    const result = await PayrollService.runPayrollBatch(orgId, month, year, processedBy);
    res.status(201).json({
      success: true,
      message: `Payroll processed successfully for ${result.batch.payrollPeriod}`,
      data: result.batch,
      payslipsCount: result.payslips.length
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Payroll processing failed' });
  }
};

export const getPayrollBatches = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const andConditions: any[] = [buildTenantFilter(orgId)];
    if (req.query.year) {
      andConditions.push({ year: Number(req.query.year) });
    }
    if (req.query.status) {
      andConditions.push({ status: req.query.status });
    }

    const [nativeBatches, hrmsBatches] = await Promise.all([
      PayrollBatch.find({ $and: andConditions }).sort({ year: -1, month: -1 }).lean(),
      HrmsSyncService.getHrmsPayrollBatches(orgId, {
        year: req.query.year ? Number(req.query.year) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
      })
    ]);

    // Merge without duplicating periods that already exist as native PayrollBatch
    const existingPeriods = new Set(nativeBatches.map((b: any) => `${b.year}-${b.month}`));
    const merged = [
      ...nativeBatches,
      ...hrmsBatches.filter((hb: any) => !existingPeriods.has(`${hb.year}-${hb.month}`))
    ].sort((a: any, b: any) => (b.year - a.year) || (b.month - a.month));

    res.json({ success: true, data: merged, count: merged.length });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server Error' });
  }
};

export const getPayrollBatchById = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const id = String(req.params.id);

    if (id.startsWith('hrms_batch_')) {
      const [yearStr, monthStr] = id.replace('hrms_batch_', '').split('-');
      const yearNum = Number(yearStr);
      const monthNum = Number(monthStr);
      const [batches, records, employees] = await Promise.all([
        HrmsSyncService.getHrmsPayrollBatches(orgId, { year: yearNum }),
        HrmsSyncService.getHrmsPayrollRecords(orgId, { month: monthNum, year: yearNum, onlyCompleted: true }),
        HrmsSyncService.getEmployees(orgId)
      ]);
      const batch = batches.find((b: any) => b._id === id);
      if (!batch) {
        return res.status(404).json({ success: false, message: 'Payroll batch not found' });
      }
      const empMap = new Map(employees.map((e: any) => [e._id.toString(), e]));
      const payslips = records.map((r: any) => {
        const emp = empMap.get((r.employee || '').toString());
        return {
          _id: r._id,
          payslipNumber: `PS-${yearNum}-${String(monthNum).padStart(2, '0')}-${String(r._id).slice(-4).toUpperCase()}`,
          employeeId: r.employee,
          employeeCode: emp?.employeeCode || 'EMP',
          employeeName: emp?.employeeName || 'Employee',
          email: emp?.email || '',
          department: emp?.department || 'General',
          designation: emp?.designation || 'Staff',
          month: parseMonthNumber(r.month),
          year: yearNum,
          payrollPeriod: batch.payrollPeriod,
          grossSalary: Number(r.grossSalary || 0),
          totalDeductions: Math.max(0, Number(r.grossSalary || 0) - Number(r.netPayable || 0)),
          netPayable: Number(r.netPayable || 0),
          epfEmployee: Number(r.pfDeduction || 0),
          esiEmployee: Number(r.esiDeduction || 0),
          professionalTax: Number(r.ptDeduction || 0),
          tds: Number(r.taxDeducted || 0),
          status: r.status === 'Paid' ? 'Paid' : 'Approved',
        };
      });
      return res.json({ success: true, data: { batch, payslips } });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Invalid batch ID' });
    }
    const batch = await PayrollBatch.findOne(scopedIdFilter(id, orgId));
    if (!batch) {
      return res.status(404).json({ success: false, message: 'Payroll batch not found' });
    }

    const payslips = await Payslip.find({ batchId: batch._id, ...buildTenantFilter(orgId) }).sort({ employeeCode: 1 });
    res.json({
      success: true,
      data: {
        batch,
        payslips
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server Error' });
  }
};

export const approvePayrollBatch = async (req: Request, res: Response) => {
  try {
    const approvedBy = (req as any).user?.email || 'Finance Manager';
    const batch = await PayrollService.approvePayrollBatch(req.params.id as string, approvedBy);
    res.json({
      success: true,
      message: `Payroll batch ${batch.batchNumber} approved and posted to General Ledger`,
      data: batch
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Approval failed' });
  }
};

export const disbursePayrollBatch = async (req: Request, res: Response) => {
  try {
    const { bankName, referenceNumber, disbursementDate } = req.body;
    if (!bankName || !referenceNumber) {
      return res.status(400).json({ success: false, message: 'Bank name and reference number are required' });
    }

    const batch = await PayrollService.disbursePayrollBatch(req.params.id as string, {
      bankName,
      referenceNumber,
      disbursementDate: disbursementDate ? new Date(disbursementDate) : new Date()
    });

    res.json({
      success: true,
      message: `Payroll batch disbursed and reconciled against Bank in General Ledger`,
      data: batch
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Disbursement failed' });
  }
};

export const downloadBankDisbursementFile = async (req: Request, res: Response) => {
  try {
    const format = (req.query.format as any) || 'HDFC';
    const csvContent = await PayrollService.generateBankDisbursementFile(req.params.id as string, format);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="disbursement_${req.params.id}_${format}.csv"`);
    res.status(200).send(csvContent);
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Bank file generation failed' });
  }
};

export const downloadEPF_ECRFile = async (req: Request, res: Response) => {
  try {
    const payslips = await Payslip.find({ batchId: req.params.id as string });
    if (!payslips || payslips.length === 0) {
      return res.status(404).json({ success: false, message: 'No payslips found for this batch' });
    }

    const ecrText = StatutoryComplianceService.generateEPF_ECRFile(payslips);
    res.setHeader('Content-Type', 'text/plain');
    res.setHeader('Content-Disposition', `attachment; filename="EPF_ECR_${req.params.id}.txt"`);
    res.status(200).send(ecrText);
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'ECR generation failed' });
  }
};

export const downloadESICReturn = async (req: Request, res: Response) => {
  try {
    const payslips = await Payslip.find({ batchId: req.params.id as string });
    if (!payslips || payslips.length === 0) {
      return res.status(404).json({ success: false, message: 'No payslips found for this batch' });
    }

    const esicCsv = StatutoryComplianceService.generateESICReturn(payslips);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="ESIC_Return_${req.params.id}.csv"`);
    res.status(200).send(esicCsv);
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'ESIC return generation failed' });
  }
};

export const getPayslipById = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    let payslip: any = await Payslip.findOne(scopedIdFilter(String(req.params.id), orgId));
    if (!payslip && mongoose.connection.db && mongoose.isValidObjectId(String(req.params.id))) {
      payslip = await mongoose.connection.db.collection('payrollrecords').findOne(scopedIdFilter(String(req.params.id), orgId));
    }
    if (!payslip) {
      return res.status(404).json({ success: false, message: 'Payslip not found' });
    }
    res.json({ success: true, data: payslip });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server Error' });
  }
};
