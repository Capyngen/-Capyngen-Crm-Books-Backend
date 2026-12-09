"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProfitByItem = exports.getSalesSummaryByDate = exports.getSalesBySalesPerson = exports.getMovementOfEquity = exports.getBusinessPerformanceRatios = exports.getHorizontalBS = exports.getHorizontalPL = exports.getCashFlow = exports.getBalanceSheet = exports.getPayrollDrilldownReport = exports.getProfitAndLoss = exports.getDetailedGeneralLedger = exports.getAccountTypeSummary = exports.getAccountTransactions = exports.getDayBook = exports.getJournalReport = exports.getGeneralLedger = exports.getTrialBalance = exports.checkPayrollAccess = exports.extractOrgId = exports.resolveTargetCompany = exports.getLiveForexRate = void 0;
const advancedReportsService_1 = require("../services/advancedReportsService");
const mongoose_1 = __importDefault(require("mongoose"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const LedgerEntry_1 = __importDefault(require("../models/LedgerEntry"));
const Invoice_1 = __importDefault(require("../../billing/models/Invoice"));
const Bill_1 = __importDefault(require("../../inventory/models/Bill"));
const Expense_1 = __importDefault(require("../models/Expense"));
const context_1 = require("../../../context");
const https_1 = __importDefault(require("https"));
// Live Forex exchange rate cache
let cachedForex = null;
const getLiveForexRate = async (base = 'USD', target = 'INR') => {
    const now = Date.now();
    // Cache for 15 minutes to avoid excessive external network calls
    if (cachedForex && (now - cachedForex.fetchedAt) < 15 * 60 * 1000) {
        return { rate: cachedForex.rate, date: cachedForex.date };
    }
    try {
        const fetchPromise = new Promise((resolve) => {
            const req = https_1.default.get(`https://open.er-api.com/v6/latest/${base}`, { timeout: 3000 }, (res) => {
                let raw = '';
                res.on('data', chunk => raw += chunk);
                res.on('end', () => {
                    try {
                        const json = JSON.parse(raw);
                        if (json && json.rates && json.rates[target]) {
                            const liveRate = Number(Number(json.rates[target]).toFixed(2));
                            const dateStr = json.time_last_update_utc || new Date().toUTCString();
                            resolve({ rate: liveRate, date: dateStr });
                        }
                        else {
                            resolve({ rate: 95.32, date: new Date().toUTCString() });
                        }
                    }
                    catch (e) {
                        resolve({ rate: 95.32, date: new Date().toUTCString() });
                    }
                });
            });
            req.on('error', () => resolve({ rate: 95.32, date: new Date().toUTCString() }));
            req.on('timeout', () => {
                req.destroy();
                resolve({ rate: 95.32, date: new Date().toUTCString() });
            });
        });
        const result = await fetchPromise;
        cachedForex = { rate: result.rate, date: result.date, fetchedAt: now };
        return result;
    }
    catch (err) {
        return { rate: 95.32, date: new Date().toUTCString() };
    }
};
exports.getLiveForexRate = getLiveForexRate;
// Multi-tenant resolver: extracts the active company from Subdomain, x-org-id header, token or context
const resolveTargetCompany = async (req) => {
    const db = mongoose_1.default.connection.db;
    if (!db)
        return null;
    // 1. Check Subdomain (from x-subdomain header, origin, referer, or host)
    const xSubdomain = req.headers['x-subdomain'] || '';
    const origin = req.headers.origin || req.headers.referer || '';
    const host = req.headers['x-forwarded-host'] || req.headers.host || '';
    let subdomain = xSubdomain ? xSubdomain.trim().toLowerCase() : '';
    if (!subdomain && origin) {
        const originMatch = origin.match(/https?:\/\/([a-zA-Z0-9_-]+)\.books\.orinite\.com/);
        if (originMatch && originMatch[1] && originMatch[1] !== 'books') {
            subdomain = originMatch[1].toLowerCase();
        }
    }
    if (!subdomain && host) {
        const hostMatch = String(host).match(/^([a-zA-Z0-9_-]+)\.books\.orinite\.com/);
        if (hostMatch && hostMatch[1] && hostMatch[1] !== 'books') {
            subdomain = hostMatch[1].toLowerCase();
        }
    }
    if (subdomain) {
        const comp = await db.collection('companyprofiles').findOne({ subdomain });
        if (comp)
            return comp;
    }
    // 2. Check x-org-id, x-company-id, or x-organization-id header
    const headerOrgId = (req.headers['x-org-id'] || req.headers['x-company-id'] || req.headers['x-organization-id']);
    if (headerOrgId && mongoose_1.default.Types.ObjectId.isValid(headerOrgId)) {
        const comp = await db.collection('companyprofiles').findOne({ _id: new mongoose_1.default.Types.ObjectId(headerOrgId) });
        if (comp)
            return comp;
    }
    // 3. Check (req as any).org?._id or requestContext
    const ctxOrgId = req.org?._id || context_1.requestContext.getStore()?.orgId;
    if (ctxOrgId && mongoose_1.default.Types.ObjectId.isValid(ctxOrgId)) {
        const comp = await db.collection('companyprofiles').findOne({ _id: new mongoose_1.default.Types.ObjectId(ctxOrgId) });
        if (comp)
            return comp;
    }
    // 4. Check query params (companyId, orgId, organizationId)
    const queryCompanyId = (req.query.companyId || req.query.orgId || req.query.organizationId);
    if (queryCompanyId && mongoose_1.default.Types.ObjectId.isValid(queryCompanyId)) {
        const comp = await db.collection('companyprofiles').findOne({ _id: new mongoose_1.default.Types.ObjectId(queryCompanyId) });
        if (comp)
            return comp;
    }
    // 5. Check Authorization Bearer JWT token
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
            const decoded = jsonwebtoken_1.default.decode(authHeader.substring(7));
            const tokenCompanyId = decoded?.companyId || decoded?.company?._id || decoded?.orgId;
            if (tokenCompanyId && mongoose_1.default.Types.ObjectId.isValid(tokenCompanyId)) {
                const comp = await db.collection('companyprofiles').findOne({ _id: new mongoose_1.default.Types.ObjectId(tokenCompanyId) });
                if (comp)
                    return comp;
            }
        }
        catch { }
    }
    return null;
};
exports.resolveTargetCompany = resolveTargetCompany;
const HrmsSyncService_1 = require("../services/HrmsSyncService");
const EmployeeExpenseClaim_1 = __importDefault(require("../models/EmployeeExpenseClaim"));
const Item_1 = __importDefault(require("../../inventory/models/Item"));
const PayrollBatch_1 = __importDefault(require("../models/PayrollBatch"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const extractOrgId = async (req) => {
    const verifiedOrg = (0, tenantFilter_1.resolveStrictOrgId)(req);
    if (verifiedOrg)
        return verifiedOrg;
    const comp = await (0, exports.resolveTargetCompany)(req);
    if (comp?._id)
        return String(comp._id);
    return '';
};
exports.extractOrgId = extractOrgId;
// ERP-grade role & privilege check for confidential payroll access
const checkPayrollAccess = async (req) => {
    const db = mongoose_1.default.connection.db;
    const currentUser = req.user;
    const rawRole = (currentUser?.role || '').trim().toLowerCase();
    let userDesignationName = '';
    if (currentUser?.designation && db) {
        try {
            const desigDoc = await db.collection('designations').findOne({ _id: new mongoose_1.default.Types.ObjectId(currentUser.designation) });
            if (desigDoc) {
                userDesignationName = (desigDoc.designationName || desigDoc.name || desigDoc.title || '').toLowerCase();
            }
        }
        catch (e) { }
    }
    else if (currentUser?._id && db) {
        try {
            const empDoc = await db.collection('employees').findOne({ _id: new mongoose_1.default.Types.ObjectId(currentUser._id) });
            if (empDoc?.designation) {
                const desigDoc = await db.collection('designations').findOne({ _id: new mongoose_1.default.Types.ObjectId(empDoc.designation) });
                if (desigDoc) {
                    userDesignationName = (desigDoc.designationName || desigDoc.name || desigDoc.title || '').toLowerCase();
                }
            }
        }
        catch (e) { }
    }
    // Authorized roles/keywords: Admin, HR Head, HR, Senior Accountant, Accountant, Finance, CFO
    const authorizedKeywords = [
        'admin',
        'superadmin',
        'owner',
        'hr',
        'hr head',
        'hr manager',
        'hr & admin head',
        'fr-hrm',
        'accountant',
        'senior accountant',
        'sr. accountant',
        'accounts manager',
        'finance',
        'finance manager',
        'chief financial officer',
        'cfo',
        'payroll manager',
        'payroll'
    ];
    // If in dev mode without token/user, default to Admin for local curl/testing, otherwise enforce
    if (!currentUser && process.env.NODE_ENV === 'development') {
        return { allowed: true, role: 'Admin (Dev Mode)' };
    }
    const matchesRole = authorizedKeywords.some(keyword => rawRole === keyword || rawRole.includes(keyword));
    const matchesDesignation = authorizedKeywords.some(keyword => userDesignationName === keyword || userDesignationName.includes(keyword));
    const allowed = matchesRole || matchesDesignation;
    return {
        allowed,
        role: currentUser?.role || 'Employee',
        designation: userDesignationName || undefined
    };
};
exports.checkPayrollAccess = checkPayrollAccess;
// Utility to process balances
const getAccountBalances = async (orgId) => {
    const entries = await LedgerEntry_1.default.find({ orgId, status: 'Posted' });
    const balances = {};
    entries.forEach(entry => {
        entry.lines.forEach(line => {
            const acc = String(line.accountId);
            if (!balances[acc])
                balances[acc] = { debit: 0, credit: 0, net: 0 };
            balances[acc].debit += line.debit || 0;
            balances[acc].credit += line.credit || 0;
            balances[acc].net += (line.debit || 0) - (line.credit || 0);
        });
    });
    return balances;
};
const getTrialBalance = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const startDate = req.query.startDate ? new Date(req.query.startDate) : undefined;
        const endDate = req.query.endDate ? new Date(req.query.endDate) : undefined;
        const data = await advancedReportsService_1.AdvancedReportsService.getTrialBalance(orgId, startDate, endDate);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getTrialBalance = getTrialBalance;
const getGeneralLedger = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const data = await advancedReportsService_1.AdvancedReportsService.getGeneralLedger(orgId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getGeneralLedger = getGeneralLedger;
const getJournalReport = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const data = await advancedReportsService_1.AdvancedReportsService.getJournalReport(orgId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getJournalReport = getJournalReport;
const getDayBook = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const data = await advancedReportsService_1.AdvancedReportsService.getDayBook(orgId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getDayBook = getDayBook;
const getAccountTransactions = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const data = await advancedReportsService_1.AdvancedReportsService.getAccountTransactions(orgId, req.query.accountId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getAccountTransactions = getAccountTransactions;
const getAccountTypeSummary = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const data = await advancedReportsService_1.AdvancedReportsService.getAccountTypeSummary(orgId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getAccountTypeSummary = getAccountTypeSummary;
const getDetailedGeneralLedger = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const startDate = req.query.startDate ? new Date(req.query.startDate) : undefined;
        const endDate = req.query.endDate ? new Date(req.query.endDate) : undefined;
        const data = await advancedReportsService_1.AdvancedReportsService.getDetailedGeneralLedger(orgId, startDate, endDate);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getDetailedGeneralLedger = getDetailedGeneralLedger;
const getProfitAndLoss = async (req, res, next) => {
    try {
        const db = mongoose_1.default.connection.db;
        const comp = await (0, exports.resolveTargetCompany)(req);
        const verifiedOrgId = (0, tenantFilter_1.resolveStrictOrgId)(req) || (comp?._id ? String(comp._id) : '');
        if (!verifiedOrgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const targetCompanyId = mongoose_1.default.Types.ObjectId.isValid(verifiedOrgId) ? new mongoose_1.default.Types.ObjectId(verifiedOrgId) : comp?._id || null;
        const orgId = verifiedOrgId;
        const orgFilter = (0, tenantFilter_1.buildTenantFilter)(orgId);
        // 1. Live Sales Revenue from posted Invoices
        const invoices = await Invoice_1.default.find({ ...orgFilter, status: { $nin: ['Draft', 'Void'] } }).lean();
        const liveSalesTotal = invoices.reduce((s, inv) => s + (inv.total || inv.amount || 0), 0);
        // 2. Live Purchases & Closing Inventory Valuation -> Periodic COGS
        const [bills, goodsItems] = await Promise.all([
            Bill_1.default.find({ ...orgFilter, status: { $nin: ['Draft', 'Void'] } }).lean(),
            Item_1.default.find({ ...orgFilter, type: 'goods' }).lean()
        ]);
        const liveBillsTotal = bills.reduce((s, b) => s + (b.totalAmount || b.total || b.amount || 0), 0);
        const endingInventoryValue = goodsItems.reduce((sum, i) => {
            const qty = Number(i.stockOnHand ?? i.stock ?? i.currentStock ?? 0);
            const rate = Number(i.costPrice ?? i.purchaseRate ?? i.purchasePrice ?? i.rate ?? 0);
            return sum + (Math.max(0, qty) * Math.max(0, rate));
        }, 0);
        const cogsTotal = Math.max(0, Math.round((liveBillsTotal - endingInventoryValue) * 100) / 100);
        // 3. Live Operating Expenses (Books Expenses + Books Employee Claims + HRMS Approved Expense Claims)
        const [expenses, booksClaims, hrmsClaims] = await Promise.all([
            Expense_1.default.find({ ...orgFilter, status: { $ne: 'Void' } }).lean(),
            EmployeeExpenseClaim_1.default.find({ ...orgFilter, status: { $in: ['Finance_Approved', 'Paid'] } }).lean(),
            HrmsSyncService_1.HrmsSyncService.getHrmsExpenseClaims(orgId, { approvedOnly: true })
        ]);
        const expCategoryMap = {};
        let liveExpensesTotal = 0;
        for (const e of expenses) {
            const amt = Number(e.totalAmount || e.amount || 0);
            liveExpensesTotal += amt;
            const cat = e.expenseAccount || e.category || 'General & Administrative';
            expCategoryMap[cat] = (expCategoryMap[cat] || 0) + amt;
        }
        for (const c of [...booksClaims, ...hrmsClaims]) {
            const amt = Number(c.netClaimAmount ?? c.totalAmount ?? c.amount ?? 0);
            liveExpensesTotal += amt;
            const cat = c.category ? `Employee Expense (${c.category})` : 'Employee Expense Claims';
            expCategoryMap[cat] = (expCategoryMap[cat] || 0) + amt;
        }
        // 4. Live Payroll from HRMS Payroll Records (all completed months unless month specified) + Native PayrollBatch
        let payrollTotal = 0;
        try {
            const requestedMonth = req.query.month ? String(req.query.month) : undefined;
            const requestedYear = req.query.year ? Number(req.query.year) : undefined;
            const [hrmsPayroll, nativeBatches] = await Promise.all([
                HrmsSyncService_1.HrmsSyncService.getHrmsPayrollRecords(orgId, { month: requestedMonth, year: requestedYear, onlyCompleted: true }),
                PayrollBatch_1.default.find({ ...orgFilter, status: { $in: ['Approved', 'Disbursed'] } }).lean()
            ]);
            if (hrmsPayroll.length > 0) {
                payrollTotal = hrmsPayroll.reduce((sum, r) => {
                    const employerCost = Number(r.employerPfContribution || 0) + Number(r.employerEsiContribution || 0) + Number(r.lwfEmployer || 0) + Number(r.employerPfAdminCharges || 0) + Number(r.gratuityProvision || 0);
                    return sum + Number(r.grossSalary || 0) + employerCost;
                }, 0);
            }
            else if (nativeBatches.length > 0) {
                payrollTotal = nativeBatches.reduce((sum, b) => sum + Number(b.totalCostToCompany || b.totalGrossPay || 0), 0);
            }
        }
        catch (err) {
            console.warn('Could not aggregate payroll records:', err);
        }
        const operatingIncomeTotal = liveSalesTotal;
        const grossProfit = Math.round((operatingIncomeTotal - cogsTotal) * 100) / 100;
        const otherExpensesTotal = liveExpensesTotal;
        const operatingExpensesTotal = Math.round((payrollTotal + otherExpensesTotal) * 100) / 100;
        const netProfit = Math.round((grossProfit - operatingExpensesTotal) * 100) / 100;
        const hrmsCurrency = comp?.currency ? comp.currency.toUpperCase() : 'INR';
        const hrmsSymbol = hrmsCurrency === 'USD' ? '$' : hrmsCurrency === 'INR' ? '₹' : hrmsCurrency === 'EUR' ? '€' : '£';
        const targetCurrency = hrmsCurrency === 'USD' ? 'INR' : 'USD';
        const targetSymbol = hrmsCurrency === 'USD' ? '₹' : '$';
        const forex = await (0, exports.getLiveForexRate)('USD', 'INR');
        const liveExchangeRate = forex.rate;
        const liveExchangeRateDate = forex.date;
        const authCheck = await (0, exports.checkPayrollAccess)(req);
        const accounts = [
            {
                accountId: 'income-sales',
                accountCode: 'INC-4001',
                accountName: 'Sales Revenue',
                category: 'Operating Income',
                amount: liveSalesTotal
            },
            {
                accountId: 'cogs-inventory',
                accountCode: 'COGS-5001',
                accountName: 'Direct Cost of Goods Sold (Purchases)',
                category: 'Cost of Goods Sold',
                amount: cogsTotal
            },
            {
                accountId: 'salaries-and-employee-expenses',
                accountCode: 'EXP-5001',
                accountName: 'Salaries and Employee Expenses',
                category: 'Operating Expenses',
                amount: payrollTotal
            }
        ];
        Object.entries(expCategoryMap).forEach(([catName, catAmt], idx) => {
            accounts.push({
                accountId: `expense-${catName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
                accountCode: `EXP-50${10 + idx}`,
                accountName: catName,
                category: 'Operating Expenses',
                amount: catAmt
            });
        });
        const data = {
            canAccessPayroll: authCheck.allowed,
            currentUserRole: authCheck.role,
            companyId: targetCompanyId ? targetCompanyId.toString() : orgId,
            companyName: comp?.companyName || comp?.name || 'Company',
            currency: hrmsCurrency,
            currencySymbol: hrmsSymbol,
            targetCurrency,
            targetCurrencySymbol: targetSymbol,
            exchangeRate: liveExchangeRate,
            exchangeRateDate: liveExchangeRateDate,
            operatingIncome: {
                total: operatingIncomeTotal,
                breakdown: {
                    'Sales Revenue': liveSalesTotal
                }
            },
            costOfGoodsSold: {
                total: cogsTotal,
                breakdown: {
                    'Direct Cost of Goods Sold': cogsTotal
                }
            },
            grossProfit,
            operatingExpenses: {
                total: operatingExpensesTotal,
                breakdown: {
                    'Salaries and Employee Expenses': payrollTotal,
                    ...expCategoryMap
                }
            },
            netProfit,
            accounts
        };
        res.status(200).json({ success: true, message: 'Request successful', data });
    }
    catch (error) {
        next(error);
    }
};
exports.getProfitAndLoss = getProfitAndLoss;
const getPayrollDrilldownReport = async (req, res, next) => {
    try {
        // ERP-GRADE PRIVILEGE & ROLE VERIFICATION
        const authCheck = await (0, exports.checkPayrollAccess)(req);
        if (!authCheck.allowed) {
            return res.status(403).json({
                success: false,
                message: 'Access Denied: You do not have permission to view confidential company payroll reports. Only Admin, HR, and Finance personnel are authorized to view compensation data.',
                data: {
                    code: 'PERMISSION_DENIED',
                    requiredRoles: ['Admin', 'HR Head', 'HR', 'Accountant', 'Senior Accountant', 'Finance Manager', 'CFO'],
                    currentRole: authCheck.role
                }
            });
        }
        const db = mongoose_1.default.connection.db;
        if (!db) {
            return res.status(500).json({ success: false, message: 'Database connection unavailable' });
        }
        // STRICT MULTI-TENANT ISOLATION: Resolve company dynamically
        const comp = await (0, exports.resolveTargetCompany)(req);
        const verifiedOrgId = (0, tenantFilter_1.resolveStrictOrgId)(req) || (comp?._id ? String(comp._id) : '');
        if (!verifiedOrgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const targetCompanyId = mongoose_1.default.Types.ObjectId.isValid(verifiedOrgId) ? new mongoose_1.default.Types.ObjectId(verifiedOrgId) : comp?._id || null;
        // 1. Available periods in the database scoped strictly to this target company
        const periodFilter = (0, tenantFilter_1.buildTenantFilter)(verifiedOrgId);
        const distinctMonths = await db.collection('payrollrecords').distinct('month', periodFilter);
        const MONTH_ORDER = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
        const normalizedPeriods = distinctMonths
            .map((m) => typeof m === 'number' ? MONTH_ORDER[m - 1] : String(m).toUpperCase())
            .filter((m) => MONTH_ORDER.includes(m));
        const currentMonthLabel = MONTH_ORDER[new Date().getMonth()];
        const requestedMonth = req.query.month
            ? String(req.query.month).toUpperCase()
            : (normalizedPeriods[normalizedPeriods.length - 1] || currentMonthLabel);
        const requestedYear = req.query.year ? Number(req.query.year) : new Date().getFullYear();
        const availablePeriods = (normalizedPeriods.length > 0 ? [...new Set(normalizedPeriods)] : [currentMonthLabel])
            .sort((a, b) => MONTH_ORDER.indexOf(b) - MONTH_ORDER.indexOf(a))
            .map(m => ({
            month: m,
            year: requestedYear,
            label: `${m} ${requestedYear}`
        }));
        // 2. Query payroll records strictly scoped to target company
        const andConditions = [periodFilter];
        if (requestedMonth && requestedMonth !== 'ALL') {
            andConditions.push({ month: requestedMonth });
        }
        if (requestedYear) {
            andConditions.push({ year: requestedYear });
        }
        const records = await db.collection('payrollrecords').find({ $and: andConditions }).toArray();
        // 3. Fetch Employees & Designations strictly for these records
        const empIds = records.map(r => r.employee).filter(Boolean);
        const employees = empIds.length > 0 ? await db.collection('employees').find({ _id: { $in: empIds } }).toArray() : [];
        const empMap = new Map();
        employees.forEach(e => empMap.set(e._id.toString(), e));
        const desigIds = employees.map(e => e.designation).filter(Boolean);
        const designations = desigIds.length > 0 ? await db.collection('designations').find({ _id: { $in: desigIds } }).toArray() : [];
        const desigMap = new Map();
        designations.forEach(d => desigMap.set(d._id.toString(), d.designationName || d.name || d.title));
        // 4. Calculate Aggregate Metrics
        const totalGross = records.reduce((s, r) => s + (r.grossSalary || 0), 0);
        const totalNet = records.reduce((s, r) => s + (r.netPayable || 0), 0);
        const totalLop = records.reduce((s, r) => s + (r.totalLop || 0), 0);
        const totalPf = records.reduce((s, r) => s + (r.pfDeduction || 0), 0);
        const totalEsi = records.reduce((s, r) => s + (r.esiDeduction || 0), 0);
        const totalPt = records.reduce((s, r) => s + (r.ptDeduction || 0), 0);
        const totalLwf = records.reduce((s, r) => s + (r.lwfEmployee || 0), 0);
        const totalTds = records.reduce((s, r) => s + (r.taxDeducted || 0), 0);
        const totalStatutory = totalPf + totalEsi + totalPt + totalLwf + totalTds;
        const totalDeductions = totalLop + totalStatutory;
        const totalEmployerContribPure = records.reduce((s, r) => s + (r.employerPfContribution || 0) + (r.employerEsiContribution || 0) + (r.lwfEmployer || 0) + (r.employerPfAdminCharges || 0), 0);
        const totalGratuity = records.reduce((s, r) => s + (r.gratuityProvision || 0), 0);
        const totalEmployerCost = totalEmployerContribPure + totalGratuity;
        const totalCostToCompany = totalGross + totalEmployerCost;
        const tdsCount = records.filter(r => (r.taxDeducted || 0) > 0).length;
        const pfCount = records.filter(r => (r.pfDeduction || 0) > 0 || (r.esiDeduction || 0) > 0 || (r.ptDeduction || 0) > 0).length;
        const lopCount = records.filter(r => (r.totalLop || 0) > 0).length;
        const hrmsCurrency = comp?.currency ? comp.currency.toUpperCase() : 'USD';
        const hrmsSymbol = hrmsCurrency === 'USD' ? '$' : hrmsCurrency === 'INR' ? '₹' : hrmsCurrency === 'EUR' ? '€' : '£';
        const targetCurrency = hrmsCurrency === 'USD' ? 'INR' : 'USD';
        const targetSymbol = hrmsCurrency === 'USD' ? '₹' : '$';
        const forex = await (0, exports.getLiveForexRate)('USD', 'INR');
        const liveExchangeRate = forex.rate;
        const liveExchangeRateDate = forex.date;
        // 5. Map employee items
        const employeeItems = records.map(r => {
            const emp = empMap.get(r.employee?.toString());
            const desigName = emp?.designation ? desigMap.get(emp.designation.toString()) || 'Staff' : (emp?.jobTitle || 'Staff');
            const gross = r.grossSalary || 0;
            const net = r.netPayable || 0;
            const lop = r.totalLop || 0;
            const pf = r.pfDeduction || 0;
            const pt = r.ptDeduction || 0;
            const lwf = r.lwfEmployee || 0;
            const tds = r.taxDeducted || 0;
            const esi = r.esiDeduction || 0;
            const deductions = lop + pf + pt + lwf + tds + esi;
            const statutoryDeductions = pf + pt + lwf + tds + esi;
            const employerPf = r.employerPfContribution || 0;
            const employerEsi = r.employerEsiContribution || 0;
            const employerLwf = r.lwfEmployer || 0;
            const employerPfAdmin = r.employerPfAdminCharges || 0;
            const employerContrib = employerPf + employerEsi + employerLwf + employerPfAdmin;
            const gratuity = r.gratuityProvision || 0;
            return {
                id: r._id.toString(),
                employeeId: r.employee?.toString(),
                name: emp ? `${emp.firstName} ${emp.lastName || ''}`.trim() : 'Staff Member',
                email: emp?.email || 'N/A',
                code: emp?.employeeId || emp?.employeeCode || emp?.empId || `EMP-${String(r.employee).slice(-4).toUpperCase()}`,
                designation: desigName,
                department: emp?.department || 'Operations',
                month: r.month,
                year: r.year,
                grossSalary: gross,
                netPayable: net,
                lopAmount: lop,
                taxDeducted: tds,
                pfDeduction: pf,
                esiDeduction: esi,
                ptDeduction: pt,
                lwfEmployee: lwf,
                totalDeductions: deductions,
                statutoryDeductions,
                employerContribution: {
                    pf: employerPf,
                    esi: employerEsi,
                    lwf: employerLwf,
                    pfAdmin: employerPfAdmin,
                    total: employerContrib
                },
                employerProvisions: {
                    gratuity
                },
                totalEmployerCost: employerContrib + gratuity,
                totalCostToCompany: gross + employerContrib + gratuity,
                status: r.status || 'Processed',
                fixedEarningsBreakdown: (r.fixedEarningsBreakdown || []).map((e) => ({
                    name: e.name,
                    amount: e.amount || 0,
                    isFixed: e.isFixed !== undefined ? e.isFixed : true
                })),
                attendance: {
                    totalWorkingDays: r.totalWorkingDays || 31,
                    presentDays: r.presentDays !== undefined ? r.presentDays : 0,
                    absentDays: r.absentDays !== undefined ? r.absentDays : 0,
                    absentDates: r.absentDates || [],
                    approvedLeaves: r.totalApprovedLeaves || 0,
                    paidLeaves: r.paidLeaves || 0,
                    unpaidLeaves: r.unpaidLeaves || 0,
                    lopDays: r.lopDays || 0,
                    lopAmount: lop
                }
            };
        });
        // 6. Balanced Journal Voucher
        const mIdx = MONTH_ORDER.indexOf(requestedMonth);
        const monthNum = mIdx >= 0 ? mIdx + 1 : (new Date().getMonth() + 1);
        const lastDay = new Date(requestedYear, monthNum, 0).getDate();
        const voucherDate = `${requestedYear}-${String(monthNum).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
        const journalVoucher = {
            voucherNumber: `JV-PAYROLL-${requestedMonth}-${requestedYear}`,
            date: voucherDate,
            narration: `Being aggregated salary and statutory expenses for ${requestedMonth} ${requestedYear} processed via HRMS for ${comp?.companyName || 'Company'}`,
            status: 'Posted',
            totalDebit: totalCostToCompany,
            totalCredit: totalCostToCompany,
            isBalanced: true,
            lines: [
                {
                    accountCode: 'EXP-5001',
                    accountName: 'Salaries & Wages Expense',
                    type: 'Debit',
                    debit: totalGross,
                    credit: 0
                },
                {
                    accountCode: 'EXP-5002',
                    accountName: 'Employer Statutory Contribution (PF/ESI/EDLI/Gratuity)',
                    type: 'Debit',
                    debit: totalEmployerCost,
                    credit: 0
                },
                {
                    accountCode: 'LIAB-2010',
                    accountName: 'Salaries Payable (Disbursement Clearing)',
                    type: 'Credit',
                    debit: 0,
                    credit: totalNet
                },
                {
                    accountCode: 'LIAB-2020',
                    accountName: 'TDS Payable u/s 192 (Withholding Tax)',
                    type: 'Credit',
                    debit: 0,
                    credit: totalTds
                },
                {
                    accountCode: 'LIAB-2030',
                    accountName: 'PF & Statutory Dues Payable',
                    type: 'Credit',
                    debit: 0,
                    credit: totalCostToCompany - (totalNet + totalTds)
                }
            ]
        };
        res.status(200).json({
            success: true,
            message: 'Payroll drilldown data retrieved successfully',
            data: {
                companyId: targetCompanyId ? targetCompanyId.toString() : null,
                companyName: comp?.companyName || comp?.name || 'Company',
                currency: hrmsCurrency,
                currencySymbol: hrmsSymbol,
                targetCurrency,
                targetCurrencySymbol: targetSymbol,
                exchangeRate: liveExchangeRate,
                exchangeRateDate: liveExchangeRateDate,
                selectedMonth: requestedMonth,
                selectedYear: requestedYear,
                availablePeriods,
                canAccessPayroll: authCheck.allowed,
                currentUserRole: authCheck.role,
                summary: {
                    totalGross,
                    totalNet,
                    totalLop,
                    totalTds,
                    totalPf,
                    totalEsi,
                    totalPt,
                    totalLwf,
                    totalStatutory,
                    totalDeductions,
                    totalEmployerContribution: totalEmployerContribPure,
                    totalGratuity,
                    totalEmployerCost,
                    totalCostToCompany,
                    employeeCount: records.length,
                    tdsCount,
                    pfCount,
                    lopCount
                },
                employees: employeeItems,
                journalVoucher
            }
        });
    }
    catch (error) {
        next(error);
    }
};
exports.getPayrollDrilldownReport = getPayrollDrilldownReport;
const getBalanceSheet = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const startDate = req.query.startDate ? new Date(req.query.startDate) : undefined;
        const endDate = req.query.endDate ? new Date(req.query.endDate) : undefined;
        const data = await advancedReportsService_1.AdvancedReportsService.getBalanceSheet(orgId, startDate, endDate);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getBalanceSheet = getBalanceSheet;
const getCashFlow = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const data = await advancedReportsService_1.AdvancedReportsService.getCashFlowStatement(orgId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getCashFlow = getCashFlow;
const getHorizontalPL = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const data = await advancedReportsService_1.AdvancedReportsService.getHorizontalPL(orgId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getHorizontalPL = getHorizontalPL;
const getHorizontalBS = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const data = await advancedReportsService_1.AdvancedReportsService.getHorizontalBS(orgId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getHorizontalBS = getHorizontalBS;
const getBusinessPerformanceRatios = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const data = await advancedReportsService_1.AdvancedReportsService.getBusinessPerformanceRatios(orgId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getBusinessPerformanceRatios = getBusinessPerformanceRatios;
const getMovementOfEquity = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        const data = await advancedReportsService_1.AdvancedReportsService.getMovementOfEquity(orgId);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getMovementOfEquity = getMovementOfEquity;
const getSalesBySalesPerson = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const startDate = req.query.startDate ? new Date(req.query.startDate) : undefined;
        const endDate = req.query.endDate ? new Date(req.query.endDate) : undefined;
        const data = await advancedReportsService_1.AdvancedReportsService.getSalesBySalesPerson(orgId, startDate, endDate);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getSalesBySalesPerson = getSalesBySalesPerson;
const getSalesSummaryByDate = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const startDate = req.query.startDate ? new Date(req.query.startDate) : undefined;
        const endDate = req.query.endDate ? new Date(req.query.endDate) : undefined;
        const data = await advancedReportsService_1.AdvancedReportsService.getSalesSummaryByDate(orgId, startDate, endDate);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getSalesSummaryByDate = getSalesSummaryByDate;
const getProfitByItem = async (req, res, next) => {
    try {
        const orgId = await (0, exports.extractOrgId)(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const startDate = req.query.startDate ? new Date(req.query.startDate) : undefined;
        const endDate = req.query.endDate ? new Date(req.query.endDate) : undefined;
        const data = await advancedReportsService_1.AdvancedReportsService.getProfitByItem(orgId, startDate, endDate);
        res.status(200).json({ success: true, data });
    }
    catch (error) {
        next(error);
    }
};
exports.getProfitByItem = getProfitByItem;
