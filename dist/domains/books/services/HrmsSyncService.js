"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HrmsSyncService = void 0;
exports.parseMonthNumber = parseMonthNumber;
const mongoose_1 = __importDefault(require("mongoose"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const PROCESSED_PAYROLL_STATUSES = ['processed', 'approved', 'paid', 'disbursed', 'completed'];
const APPROVED_CLAIM_STATUSES = ['approved', 'paid', 'reimbursed', 'finance_approved', 'manager_approved'];
const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function parseMonthNumber(rawMonth) {
    if (typeof rawMonth === 'number' && rawMonth >= 1 && rawMonth <= 12)
        return rawMonth;
    const str = String(rawMonth || '').trim().toUpperCase();
    const idx = MONTH_NAMES.indexOf(str);
    if (idx >= 0)
        return idx + 1;
    const num = Number(str);
    return num >= 1 && num <= 12 ? num : new Date().getMonth() + 1;
}
class HrmsSyncService {
    /**
     * Reads employees from the shared `employees` collection for the active tenant
     * (supports both HRMS ObjectId companyId and Books string orgId/companyId).
     */
    static async getEmployees(orgId, filters = {}) {
        const db = mongoose_1.default.connection.db;
        if (!db)
            return [];
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(orgId);
        const andConditions = [tenantFilter, { deletedAt: null }];
        if (filters.status) {
            andConditions.push({
                $or: [{ status: filters.status }, { employmentStatus: filters.status }]
            });
        }
        if (filters.department) {
            andConditions.push({ department: filters.department });
        }
        if (filters.search) {
            const s = String(filters.search);
            andConditions.push({
                $or: [
                    { employeeName: { $regex: s, $options: 'i' } },
                    { fullName: { $regex: s, $options: 'i' } },
                    { firstName: { $regex: s, $options: 'i' } },
                    { employeeCode: { $regex: s, $options: 'i' } },
                    { employeeId: { $regex: s, $options: 'i' } },
                    { email: { $regex: s, $options: 'i' } },
                    { jobTitle: { $regex: s, $options: 'i' } },
                    { designation: { $regex: s, $options: 'i' } }
                ]
            });
        }
        const docs = await db.collection('employees').find({ $and: andConditions }).sort({ createdAt: -1 }).toArray();
        const desigIds = docs.map((d) => d.designation || d.positionId).filter((v) => v && mongoose_1.default.isValidObjectId(v));
        const desigDocs = desigIds.length > 0
            ? await db.collection('designations').find({ _id: { $in: desigIds.map((id) => new mongoose_1.default.Types.ObjectId(id)) } }).toArray()
            : [];
        const desigMap = new Map(desigDocs.map((d) => [d._id.toString(), d.designationName || d.name || d.title]));
        return docs.map((d) => {
            const empName = d.employeeName || d.fullName || `${d.firstName || ''} ${d.lastName || ''}`.trim() || d.email || 'Employee';
            const desigId = (d.designation || d.positionId || '').toString();
            const designation = d.jobTitle || desigMap.get(desigId) || (typeof d.designation === 'string' && !mongoose_1.default.isValidObjectId(d.designation) ? d.designation : 'Staff');
            return {
                ...d,
                _id: d._id,
                id: d._id.toString(),
                orgId: (d.orgId || d.companyId || orgId).toString(),
                employeeCode: d.employeeCode || d.employeeId || `EMP-${d._id.toString().slice(-4).toUpperCase()}`,
                employeeName: empName,
                designation,
                department: d.department || 'General',
                status: d.status || d.employmentStatus || (d.isActive === false ? 'Terminated' : 'Active'),
                employmentType: d.employmentType || d.workType || 'Full-Time',
                dateOfJoining: d.dateOfJoining || d.joiningDate || d.createdAt,
                sourceSystem: d.orgId ? 'books' : 'hrms',
            };
        });
    }
    /**
     * Fetches processed/paid HRMS payroll records for a tenant and normalizes them into batch summaries
     * compatible with Books Payroll UI & Financial Reports.
     */
    static async getHrmsPayrollRecords(orgId, opts = {}) {
        const db = mongoose_1.default.connection.db;
        if (!db)
            return [];
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(orgId);
        const andConditions = [tenantFilter];
        if (opts.onlyCompleted !== false) {
            andConditions.push({
                status: { $in: [...PROCESSED_PAYROLL_STATUSES, 'Processed', 'Approved', 'Paid', 'Disbursed', 'Completed'] }
            });
        }
        if (opts.month && String(opts.month).toUpperCase() !== 'ALL') {
            const mNum = parseMonthNumber(opts.month);
            const mStr = MONTH_NAMES[mNum - 1];
            andConditions.push({ $or: [{ month: mStr }, { month: mNum }, { month: String(mNum) }] });
        }
        if (opts.year) {
            andConditions.push({ year: Number(opts.year) });
        }
        return db.collection('payrollrecords').find({ $and: andConditions }).sort({ year: -1, createdAt: -1 }).toArray();
    }
    /**
     * Groups HRMS `payrollrecords` into Books `PayrollBatch`-shaped summary objects.
     */
    static async getHrmsPayrollBatches(orgId, opts = {}) {
        const records = await this.getHrmsPayrollRecords(orgId, { year: opts.year, onlyCompleted: true });
        if (records.length === 0)
            return [];
        const grouped = new Map();
        for (const r of records) {
            const monthNum = parseMonthNumber(r.month);
            const yearNum = Number(r.year || new Date().getFullYear());
            const monthLabel = MONTH_NAMES[monthNum - 1] || String(r.month);
            const key = `${yearNum}-${String(monthNum).padStart(2, '0')}`;
            if (!grouped.has(key)) {
                grouped.set(key, {
                    _id: `hrms_batch_${key}`,
                    batchNumber: `HRMS-PAY-${yearNum}-${String(monthNum).padStart(2, '0')}`,
                    orgId,
                    companyId: orgId,
                    month: monthNum,
                    year: yearNum,
                    payrollPeriod: `${monthLabel} ${yearNum}`,
                    totalEmployees: 0,
                    totalGrossPay: 0,
                    totalDeductions: 0,
                    totalNetPay: 0,
                    totalEmployerPF: 0,
                    totalEmployerESI: 0,
                    totalPT: 0,
                    totalTDS: 0,
                    totalEmployerCost: 0,
                    status: 'Approved',
                    postedToGL: true,
                    source: 'hrms',
                    createdAt: r.createdAt || new Date(),
                });
            }
            const b = grouped.get(key);
            const gross = Number(r.grossSalary || 0);
            const net = Number(r.netPayable || 0);
            const tds = Number(r.taxDeducted || 0);
            const pt = Number(r.ptDeduction || 0);
            const empPf = Number(r.employerPfContribution || 0);
            const empEsi = Number(r.employerEsiContribution || 0);
            const empCost = empPf + empEsi + Number(r.lwfEmployer || 0) + Number(r.employerPfAdminCharges || 0) + Number(r.gratuityProvision || 0);
            b.totalEmployees += 1;
            b.totalGrossPay += gross;
            b.totalNetPay += net;
            b.totalDeductions += Math.max(0, gross - net);
            b.totalEmployerPF += empPf;
            b.totalEmployerESI += empEsi;
            b.totalPT += pt;
            b.totalTDS += tds;
            b.totalEmployerCost += empCost;
            if (String(r.status || '').toLowerCase() === 'paid')
                b.status = 'Disbursed';
        }
        let list = Array.from(grouped.values());
        if (opts.status) {
            list = list.filter((b) => b.status.toLowerCase() === String(opts.status).toLowerCase());
        }
        return list;
    }
    /**
     * Reads HRMS `expenseclaims` collection and normalizes to Books EmployeeExpenseClaim format.
     */
    static async getHrmsExpenseClaims(orgId, filters = {}) {
        const db = mongoose_1.default.connection.db;
        if (!db)
            return [];
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(orgId);
        const andConditions = [tenantFilter];
        if (filters.employeeId) {
            andConditions.push({
                $or: [
                    { employee: filters.employeeId },
                    ...(mongoose_1.default.isValidObjectId(filters.employeeId) ? [{ employee: new mongoose_1.default.Types.ObjectId(filters.employeeId) }] : [])
                ]
            });
        }
        if (filters.approvedOnly) {
            andConditions.push({
                status: { $in: [...APPROVED_CLAIM_STATUSES, 'Approved', 'Paid', 'Reimbursed'] }
            });
        }
        else if (filters.status) {
            andConditions.push({ status: new RegExp(`^${String(filters.status)}$`, 'i') });
        }
        const docs = await db.collection('expenseclaims').find({ $and: andConditions }).sort({ createdAt: -1 }).toArray();
        if (docs.length === 0)
            return [];
        const empIds = docs.map((d) => d.employee).filter((id) => id && mongoose_1.default.isValidObjectId(id));
        const empDocs = empIds.length > 0
            ? await db.collection('employees').find({ _id: { $in: empIds.map((id) => new mongoose_1.default.Types.ObjectId(id)) } }).toArray()
            : [];
        const empMap = new Map(empDocs.map((e) => [e._id.toString(), e]));
        return docs.map((d) => {
            const emp = empMap.get((d.employee || '').toString());
            const empName = emp ? (emp.fullName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email) : 'Employee';
            const empCode = emp?.employeeId || emp?.employeeCode || 'EMP';
            const rawStatus = String(d.status || 'pending').toLowerCase();
            const normalizedStatus = rawStatus === 'approved' ? 'Finance_Approved' :
                rawStatus === 'paid' || rawStatus === 'reimbursed' ? 'Paid' :
                    rawStatus === 'rejected' ? 'Rejected' : 'Submitted';
            const amt = Number(d.amount || 0);
            return {
                _id: d._id,
                claimNumber: `HRMS-CLM-${d._id.toString().slice(-6).toUpperCase()}`,
                orgId: (d.orgId || d.companyId || orgId).toString(),
                companyId: (d.companyId || d.orgId || orgId).toString(),
                employeeId: d.employee,
                employeeCode: empCode,
                employeeName: empName,
                department: emp?.department || 'General',
                title: d.description || d.type || 'Expense Claim',
                category: d.type || 'Expense Claim',
                expenseDate: d.date || d.createdAt,
                items: [{ category: d.type || 'General', description: d.description || '', amount: amt, date: d.date || d.createdAt }],
                totalAmount: amt,
                advanceAdjusted: 0,
                netClaimAmount: amt,
                status: normalizedStatus,
                rawHrmsStatus: d.status,
                currency: d.currency || 'INR',
                source: 'hrms',
                createdAt: d.createdAt,
            };
        });
    }
}
exports.HrmsSyncService = HrmsSyncService;
