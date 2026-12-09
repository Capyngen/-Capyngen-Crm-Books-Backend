"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPayslipById = exports.downloadESICReturn = exports.downloadEPF_ECRFile = exports.downloadBankDisbursementFile = exports.disbursePayrollBatch = exports.approvePayrollBatch = exports.getPayrollBatchById = exports.getPayrollBatches = exports.processPayrollBatch = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const PayrollBatch_1 = __importDefault(require("../models/PayrollBatch"));
const Payslip_1 = __importDefault(require("../models/Payslip"));
const PayrollService_1 = require("../services/PayrollService");
const StatutoryComplianceService_1 = require("../services/StatutoryComplianceService");
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const HrmsSyncService_1 = require("../services/HrmsSyncService");
const processPayrollBatch = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const month = Number(req.body.month);
        const year = Number(req.body.year || new Date().getFullYear());
        const processedBy = req.user?.email || 'Payroll Admin';
        if (!month || month < 1 || month > 12) {
            return res.status(400).json({ success: false, message: 'Valid month (1-12) is required' });
        }
        const result = await PayrollService_1.PayrollService.runPayrollBatch(orgId, month, year, processedBy);
        res.status(201).json({
            success: true,
            message: `Payroll processed successfully for ${result.batch.payrollPeriod}`,
            data: result.batch,
            payslipsCount: result.payslips.length
        });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Payroll processing failed' });
    }
};
exports.processPayrollBatch = processPayrollBatch;
const getPayrollBatches = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const andConditions = [(0, tenantFilter_1.buildTenantFilter)(orgId)];
        if (req.query.year) {
            andConditions.push({ year: Number(req.query.year) });
        }
        if (req.query.status) {
            andConditions.push({ status: req.query.status });
        }
        const [nativeBatches, hrmsBatches] = await Promise.all([
            PayrollBatch_1.default.find({ $and: andConditions }).sort({ year: -1, month: -1 }).lean(),
            HrmsSyncService_1.HrmsSyncService.getHrmsPayrollBatches(orgId, {
                year: req.query.year ? Number(req.query.year) : undefined,
                status: req.query.status ? String(req.query.status) : undefined,
            })
        ]);
        // Merge without duplicating periods that already exist as native PayrollBatch
        const existingPeriods = new Set(nativeBatches.map((b) => `${b.year}-${b.month}`));
        const merged = [
            ...nativeBatches,
            ...hrmsBatches.filter((hb) => !existingPeriods.has(`${hb.year}-${hb.month}`))
        ].sort((a, b) => (b.year - a.year) || (b.month - a.month));
        res.json({ success: true, data: merged, count: merged.length });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Server Error' });
    }
};
exports.getPayrollBatches = getPayrollBatches;
const getPayrollBatchById = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const id = String(req.params.id);
        if (id.startsWith('hrms_batch_')) {
            const [yearStr, monthStr] = id.replace('hrms_batch_', '').split('-');
            const yearNum = Number(yearStr);
            const monthNum = Number(monthStr);
            const [batches, records, employees] = await Promise.all([
                HrmsSyncService_1.HrmsSyncService.getHrmsPayrollBatches(orgId, { year: yearNum }),
                HrmsSyncService_1.HrmsSyncService.getHrmsPayrollRecords(orgId, { month: monthNum, year: yearNum, onlyCompleted: true }),
                HrmsSyncService_1.HrmsSyncService.getEmployees(orgId)
            ]);
            const batch = batches.find((b) => b._id === id);
            if (!batch) {
                return res.status(404).json({ success: false, message: 'Payroll batch not found' });
            }
            const empMap = new Map(employees.map((e) => [e._id.toString(), e]));
            const payslips = records.map((r) => {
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
                    month: (0, HrmsSyncService_1.parseMonthNumber)(r.month),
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
        if (!mongoose_1.default.isValidObjectId(id)) {
            return res.status(404).json({ success: false, message: 'Invalid batch ID' });
        }
        const batch = await PayrollBatch_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(id, orgId));
        if (!batch) {
            return res.status(404).json({ success: false, message: 'Payroll batch not found' });
        }
        const payslips = await Payslip_1.default.find({ batchId: batch._id, ...(0, tenantFilter_1.buildTenantFilter)(orgId) }).sort({ employeeCode: 1 });
        res.json({
            success: true,
            data: {
                batch,
                payslips
            }
        });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Server Error' });
    }
};
exports.getPayrollBatchById = getPayrollBatchById;
const approvePayrollBatch = async (req, res) => {
    try {
        const approvedBy = req.user?.email || 'Finance Manager';
        const batch = await PayrollService_1.PayrollService.approvePayrollBatch(req.params.id, approvedBy);
        res.json({
            success: true,
            message: `Payroll batch ${batch.batchNumber} approved and posted to General Ledger`,
            data: batch
        });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Approval failed' });
    }
};
exports.approvePayrollBatch = approvePayrollBatch;
const disbursePayrollBatch = async (req, res) => {
    try {
        const { bankName, referenceNumber, disbursementDate } = req.body;
        if (!bankName || !referenceNumber) {
            return res.status(400).json({ success: false, message: 'Bank name and reference number are required' });
        }
        const batch = await PayrollService_1.PayrollService.disbursePayrollBatch(req.params.id, {
            bankName,
            referenceNumber,
            disbursementDate: disbursementDate ? new Date(disbursementDate) : new Date()
        });
        res.json({
            success: true,
            message: `Payroll batch disbursed and reconciled against Bank in General Ledger`,
            data: batch
        });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Disbursement failed' });
    }
};
exports.disbursePayrollBatch = disbursePayrollBatch;
const downloadBankDisbursementFile = async (req, res) => {
    try {
        const format = req.query.format || 'HDFC';
        const csvContent = await PayrollService_1.PayrollService.generateBankDisbursementFile(req.params.id, format);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="disbursement_${req.params.id}_${format}.csv"`);
        res.status(200).send(csvContent);
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Bank file generation failed' });
    }
};
exports.downloadBankDisbursementFile = downloadBankDisbursementFile;
const downloadEPF_ECRFile = async (req, res) => {
    try {
        const payslips = await Payslip_1.default.find({ batchId: req.params.id });
        if (!payslips || payslips.length === 0) {
            return res.status(404).json({ success: false, message: 'No payslips found for this batch' });
        }
        const ecrText = StatutoryComplianceService_1.StatutoryComplianceService.generateEPF_ECRFile(payslips);
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Content-Disposition', `attachment; filename="EPF_ECR_${req.params.id}.txt"`);
        res.status(200).send(ecrText);
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'ECR generation failed' });
    }
};
exports.downloadEPF_ECRFile = downloadEPF_ECRFile;
const downloadESICReturn = async (req, res) => {
    try {
        const payslips = await Payslip_1.default.find({ batchId: req.params.id });
        if (!payslips || payslips.length === 0) {
            return res.status(404).json({ success: false, message: 'No payslips found for this batch' });
        }
        const esicCsv = StatutoryComplianceService_1.StatutoryComplianceService.generateESICReturn(payslips);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="ESIC_Return_${req.params.id}.csv"`);
        res.status(200).send(esicCsv);
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'ESIC return generation failed' });
    }
};
exports.downloadESICReturn = downloadESICReturn;
const getPayslipById = async (req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        let payslip = await Payslip_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId));
        if (!payslip && mongoose_1.default.connection.db && mongoose_1.default.isValidObjectId(String(req.params.id))) {
            payslip = await mongoose_1.default.connection.db.collection('payrollrecords').findOne((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId));
        }
        if (!payslip) {
            return res.status(404).json({ success: false, message: 'Payslip not found' });
        }
        res.json({ success: true, data: payslip });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Server Error' });
    }
};
exports.getPayslipById = getPayslipById;
