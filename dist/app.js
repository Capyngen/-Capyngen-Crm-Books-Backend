"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractSubdomainFromReq = void 0;
const requestContext_1 = require("./core/middlewares/requestContext");
const express_1 = __importDefault(require("express"));
const http_proxy_middleware_1 = require("http-proxy-middleware");
const entitlements_1 = require("./core/middlewares/entitlements");
const dotenv_1 = __importDefault(require("dotenv"));
const hrmsAuth_1 = require("./core/middlewares/hrmsAuth");
const cors_1 = __importDefault(require("cors"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const db_1 = require("./core/db");
const mongoose_1 = __importDefault(require("mongoose"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const errorHandler_1 = require("./core/middlewares/errorHandler");
const apiContract_1 = require("./core/middlewares/apiContract");
const PlanQuotaService_1 = require("./core/services/PlanQuotaService");
const NotificationService_1 = require("./core/services/NotificationService");
const planQuotaMiddleware_1 = require("./core/middlewares/planQuotaMiddleware");
const orgRoutes_1 = __importDefault(require("./domains/core/routes/orgRoutes"));
const rbacRoutes_1 = __importDefault(require("./domains/core/routes/rbacRoutes"));
const approvalRoutes_1 = __importDefault(require("./domains/core/routes/approvalRoutes"));
const rbacMiddleware_1 = require("./domains/core/middlewares/rbacMiddleware");
const userManagementController_1 = require("./domains/core/controllers/userManagementController");
const adminDataController_1 = require("./domains/core/controllers/adminDataController");
const dashboardRoutes_1 = __importDefault(require("./domains/books/routes/dashboardRoutes"));
const chartOfAccountRoutes_1 = __importDefault(require("./domains/books/routes/chartOfAccountRoutes"));
const dimensionRoutes_1 = require("./domains/books/routes/dimensionRoutes");
const fiscalCalendarRoutes_1 = require("./domains/books/routes/fiscalCalendarRoutes");
const interCompanyRoutes_1 = require("./domains/books/routes/interCompanyRoutes");
const machineRoutes_1 = __importDefault(require("./domains/books/routes/machineRoutes"));
const routingRoutes_1 = __importDefault(require("./domains/books/routes/routingRoutes"));
const workOrderRoutes_1 = __importDefault(require("./domains/books/routes/workOrderRoutes"));
const mrpPlanningRoutes_1 = __importDefault(require("./domains/inventory/routes/mrpPlanningRoutes"));
const aiInventoryRoutes_1 = __importDefault(require("./domains/books/routes/aiInventoryRoutes"));
const warehouseRoutes_1 = __importDefault(require("./domains/books/routes/warehouseRoutes"));
const transferOrderRoutes_1 = __importDefault(require("./domains/books/routes/transferOrderRoutes"));
const moveOrderRoutes_1 = __importDefault(require("./domains/inventory/routes/moveOrderRoutes"));
const putawayRoutes_1 = __importDefault(require("./domains/inventory/routes/putawayRoutes"));
const salesReturnRoutes_1 = __importDefault(require("./domains/inventory/routes/salesReturnRoutes"));
const fulfillmentOrderRoutes_1 = __importDefault(require("./domains/inventory/routes/fulfillmentOrderRoutes"));
const purchaseReceiveRoutes_1 = __importDefault(require("./domains/inventory/routes/purchaseReceiveRoutes"));
const shipmentRoutes_1 = __importDefault(require("./domains/books/routes/shipmentRoutes"));
const packageRoutes_1 = __importDefault(require("./domains/books/routes/packageRoutes"));
const landedCostRoutes_1 = __importDefault(require("./domains/books/routes/landedCostRoutes"));
const cycleCountRoutes_1 = __importDefault(require("./domains/books/routes/cycleCountRoutes"));
const employeeRoutes_1 = __importDefault(require("./domains/books/routes/employeeRoutes"));
const attendanceRoutes_1 = __importDefault(require("./domains/books/routes/attendanceRoutes"));
const leaveRoutes_1 = __importDefault(require("./domains/books/routes/leaveRoutes"));
const salaryStructureRoutes_1 = __importDefault(require("./domains/books/routes/salaryStructureRoutes"));
const payrollRoutes_1 = __importDefault(require("./domains/books/routes/payrollRoutes"));
const employeeExpenseClaimRoutes_1 = __importDefault(require("./domains/books/routes/employeeExpenseClaimRoutes"));
const hrmsReportsRoutes_1 = __importDefault(require("./domains/books/routes/hrmsReportsRoutes"));
const aiRoutes_1 = require("./domains/books/routes/aiRoutes");
const journalRoutes_1 = __importDefault(require("./domains/books/routes/journalRoutes"));
const recurringJournalRoutes_1 = __importDefault(require("./domains/books/routes/recurringJournalRoutes"));
const reconciliationRoutes_1 = __importDefault(require("./domains/books/routes/reconciliationRoutes"));
const bankAccountRoutes_1 = __importDefault(require("./domains/books/routes/bankAccountRoutes"));
const treasuryForecastRoutes_1 = __importDefault(require("./domains/books/routes/treasuryForecastRoutes"));
const gstComplianceRoutes_1 = __importDefault(require("./domains/books/routes/gstComplianceRoutes"));
const yearEndClosingRoutes_1 = __importDefault(require("./domains/books/routes/yearEndClosingRoutes"));
const taxRoutes_1 = __importDefault(require("./domains/books/routes/taxRoutes"));
const fixedAssetRoutes_1 = __importDefault(require("./domains/books/routes/fixedAssetRoutes"));
const budgetRoutes_1 = __importDefault(require("./domains/books/routes/budgetRoutes"));
const currencyAdjustmentRoutes_1 = __importDefault(require("./domains/books/routes/currencyAdjustmentRoutes"));
const projectRoutes_1 = __importDefault(require("./domains/books/routes/projectRoutes"));
const timeEntryRoutes_1 = __importDefault(require("./domains/books/routes/timeEntryRoutes"));
const transactionLockRoutes_1 = __importDefault(require("./domains/books/routes/transactionLockRoutes"));
const auditLogRoutes_1 = __importDefault(require("./domains/books/routes/auditLogRoutes"));
const reportsRoutes_1 = __importDefault(require("./domains/books/routes/reportsRoutes"));
const customerRoutes_1 = __importDefault(require("./domains/billing/routes/customerRoutes"));
const itemRoutes_1 = __importDefault(require("./domains/billing/routes/itemRoutes"));
const planRoutes_1 = __importDefault(require("./domains/billing/routes/planRoutes"));
const customerPortalRoutes_1 = __importDefault(require("./domains/books/routes/customerPortalRoutes"));
const dashboardRoutes_2 = __importDefault(require("./domains/billing/routes/dashboardRoutes"));
const billingReportsRoutes_1 = __importDefault(require("./domains/billing/routes/billingReportsRoutes"));
const inventoryReportsRoutes_1 = __importDefault(require("./domains/inventory/routes/inventoryReportsRoutes"));
// Route Imports
const itemRoutes_2 = __importDefault(require("./domains/books/routes/itemRoutes"));
const inventoryAdjustmentRoutes_1 = __importDefault(require("./domains/books/routes/inventoryAdjustmentRoutes"));
const customerRoutes_2 = __importDefault(require("./domains/books/routes/customerRoutes"));
const vendorRoutes_1 = __importDefault(require("./domains/books/routes/vendorRoutes"));
const expenseRoutes_1 = __importDefault(require("./domains/books/routes/expenseRoutes"));
const recurringExpenseRoutes_1 = __importDefault(require("./domains/books/routes/recurringExpenseRoutes"));
const purchaseOrderRoutes_1 = __importDefault(require("./domains/books/routes/purchaseOrderRoutes"));
const billRoutes_1 = __importDefault(require("./domains/books/routes/billRoutes"));
const recurringBillRoutes_1 = __importDefault(require("./domains/books/routes/recurringBillRoutes"));
const paymentMadeRoutes_1 = __importDefault(require("./domains/books/routes/paymentMadeRoutes"));
const mileageExpenseRoutes_1 = __importDefault(require("./domains/books/routes/mileageExpenseRoutes"));
const quoteRoutes_1 = __importDefault(require("./domains/books/routes/quoteRoutes"));
const salesOrderRoutes_1 = __importDefault(require("./domains/books/routes/salesOrderRoutes"));
const invoiceRoutes_1 = __importDefault(require("./domains/books/routes/invoiceRoutes"));
const recurringInvoiceRoutes_1 = __importDefault(require("./domains/books/routes/recurringInvoiceRoutes"));
const deliveryChallanRoutes_1 = __importDefault(require("./domains/books/routes/deliveryChallanRoutes"));
const paymentReceivedRoutes_1 = __importDefault(require("./domains/books/routes/paymentReceivedRoutes"));
const creditNoteRoutes_1 = __importDefault(require("./domains/books/routes/creditNoteRoutes"));
const vendorCreditRoutes_1 = __importDefault(require("./domains/books/routes/vendorCreditRoutes"));
dotenv_1.default.config();
(0, db_1.connectDB)();
const app = (0, express_1.default)();
// Disable weak ETag to eliminate 304 Not Modified caching issues across ERP APIs
app.set('etag', false);
const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',')
    : ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175', 'http://localhost:3000', 'http://127.0.0.1:5173', 'http://127.0.0.1:5174', 'http://127.0.0.1:5175', 'http://127.0.0.1:3000', 'https://books.orinite.com'];
app.use((0, cors_1.default)({
    origin: function (origin, callback) {
        const isLocalhost = origin && (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || /^http:\/\/192\.168\.\d+\.\d+(:\d+)?$/.test(origin));
        if (!origin || isLocalhost || allowedOrigins.includes(origin) || origin.endsWith('.orinite.com') || process.env.NODE_ENV !== 'production') {
            callback(null, true);
        }
        else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
        'Content-Type',
        'Authorization',
        'x-company-id',
        'x-tenant-id',
        'x-org-id',
        'x-user-id',
        'x-subdomain',
        'x-app-target',
        'x-product',
        'X-Requested-With',
        'Accept',
        'Origin',
        'Cache-Control',
        'Pragma',
        'Expires',
        'X-CRM-Event',
        'X-CRM-Org',
        'X-CRM-Timestamp',
        'X-CRM-Signature',
        'Idempotency-Key'
    ],
    exposedHeaders: ['Set-Cookie'],
    optionsSuccessStatus: 200
}));
// Enterprise Anti-Caching & Freshness Middleware
// Guarantees zero stale 304 Not Modified responses across all ERP APIs
app.use('/api', (req, res, next) => {
    delete req.headers['if-none-match'];
    delete req.headers['if-modified-since'];
    res.set({
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
        'Surrogate-Control': 'no-store'
    });
    next();
});
const apiLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // limit each IP to 1000 requests per windowMs
    message: { success: false, message: 'Too many requests, please try again later.' }
});
if (process.env.NODE_ENV === 'production') {
    app.use('/api/', apiLimiter);
}
const hrmsBackendUrl = process.env.HRMS_BACKEND_URL || 'http://127.0.0.1:3000';
// API Gateway / Reverse Proxy to HRMS Backend
const hrmsProxy = (0, http_proxy_middleware_1.createProxyMiddleware)({
    target: hrmsBackendUrl,
    changeOrigin: true,
});
const extractSubdomainFromReq = (req) => {
    const explicit = req.body?.subdomain || req.headers['x-subdomain'];
    if (explicit && typeof explicit === 'string' && explicit.trim()) {
        const clean = explicit.trim().toLowerCase();
        if (!['www', 'api', 'admin', 'app', 'localhost', 'books', 'billing', 'inventory'].includes(clean)) {
            return clean;
        }
    }
    const origin = req.headers.origin || req.headers.referer;
    if (origin && typeof origin === 'string') {
        try {
            const parsed = new URL(origin);
            const host = parsed.hostname.toLowerCase();
            const parts = host.split('.');
            if (parts.length >= 3 && !['www', 'api', 'admin', 'app', 'localhost', 'books', 'billing', 'inventory'].includes(parts[0])) {
                return parts[0];
            }
        }
        catch (e) { }
    }
    const hostHeader = req.headers.host || '';
    if (hostHeader) {
        const cleanHost = hostHeader.split(':')[0].toLowerCase();
        const parts = cleanHost.split('.');
        if (parts.length >= 3 && !['www', 'api', 'admin', 'app', 'localhost', 'books', 'billing', 'inventory'].includes(parts[0])) {
            return parts[0];
        }
    }
    return null;
};
exports.extractSubdomainFromReq = extractSubdomainFromReq;
// Intercept login to extract token from cookie and send it in JSON body
app.post('/api/v1/employees/login', express_1.default.json(), async (req, res) => {
    const requestedSubdomain = (0, exports.extractSubdomainFromReq)(req);
    let targetSubdomainTenant = null;
    if (requestedSubdomain) {
        try {
            targetSubdomainTenant = await mongoose_1.default.connection.collection('companyprofiles').findOne({
                subdomain: { $regex: new RegExp(`^${requestedSubdomain}$`, 'i') }
            });
        }
        catch (e) { }
    }
    try {
        const response = await fetch(hrmsBackendUrl + '/api/v1/employees/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req.body)
        });
        if (response.status >= 500) {
            throw new Error('HRMS backend returned ' + response.status);
        }
        const data = await response.json();
        let token = null;
        const setCookie = response.headers.getSetCookie ? response.headers.getSetCookie() : [];
        if (setCookie) {
            for (const cookie of setCookie) {
                const matchHrms = cookie.match(/accessToken_hrms=([^;]+)/);
                const matchOld = cookie.match(/(?:^|;\s*)accessToken=([^;]+)/);
                if (matchHrms)
                    token = matchHrms[1];
                else if (matchOld)
                    token = matchOld[1];
            }
        }
        if (token) {
            data.token = token;
        }
        // Normalize response structure for proxy callers while keeping original payload intact
        const proxyEmployee = data?.user || (data?.data?.email ? data.data : data?.data?.user);
        if (proxyEmployee && !data.user) {
            const pCompId = (proxyEmployee.companyId || proxyEmployee.company?._id || proxyEmployee.company?.id || targetSubdomainTenant?._id || '').toString();
            let compObj = proxyEmployee.company;
            if (!compObj && pCompId && mongoose_1.default.isValidObjectId(pCompId)) {
                const cp = await mongoose_1.default.connection.collection('companyprofiles').findOne({ _id: new mongoose_1.default.Types.ObjectId(pCompId) }).catch(() => null);
                if (cp) {
                    compObj = { _id: pCompId, id: pCompId, name: cp.companyName, companyName: cp.companyName, subdomain: cp.subdomain, currency: cp.currency || 'INR' };
                }
            }
            data.user = {
                ...proxyEmployee,
                orgId: pCompId || proxyEmployee.orgId,
                companyId: pCompId || proxyEmployee.companyId,
                ...(compObj ? { company: compObj } : {}),
            };
        }
        // Multi-tenant Subdomain Isolation Enforcement (Proxy mode)
        if (targetSubdomainTenant && (data?.user || proxyEmployee)) {
            const actor = data.user || proxyEmployee;
            const userCompId = (actor.companyId || actor.company?._id || actor.company?.id || '').toString();
            if (userCompId && userCompId !== targetSubdomainTenant._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: `Access Denied: Your account is not authorized for workspace "${targetSubdomainTenant.companyName || requestedSubdomain}". Please log in at your assigned organization URL.`
                });
            }
        }
        res.status(response.status).json(data);
    }
    catch (err) {
        // Standalone DB fallback (requires password verification; never logs in passwordlessly)
        try {
            const rawEmail = (req.body.email || req.body.emailOrMobile || '').toLowerCase().trim();
            const rawPassword = typeof req.body.password === 'string' ? req.body.password : '';
            if (!rawEmail || !rawPassword) {
                return res.status(400).json({ success: false, message: 'Email and password are required' });
            }
            const escapedEmail = rawEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            // TIER 1: Check Company Owner in companyprofiles
            const company = await mongoose_1.default.connection.collection('companyprofiles').findOne({
                email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') }
            });
            let authenticatedUser = null;
            let targetCompany = null;
            let storedHash;
            if (company) {
                targetCompany = company;
                const companyIdStr = company._id.toString();
                const companyName = company.companyName || 'Workspace';
                const empRecord = await mongoose_1.default.connection.collection('employees').findOne({
                    email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') },
                    companyId: new mongoose_1.default.Types.ObjectId(companyIdStr),
                });
                storedHash = empRecord?.password || company.password;
                authenticatedUser = {
                    _id: (empRecord?._id || company.createdBy || company._id).toString(),
                    id: (empRecord?._id || company.createdBy || company._id).toString(),
                    email: company.email,
                    firstName: empRecord?.firstName || companyName,
                    lastName: empRecord?.lastName || 'Admin',
                    role: empRecord?.role || 'Admin',
                    isWorkspaceOwner: true,
                    isAdmin: true,
                    companyId: companyIdStr,
                    orgId: companyIdStr,
                    company: {
                        _id: companyIdStr,
                        id: companyIdStr,
                        name: companyName,
                        companyName: companyName,
                        subdomain: company.subdomain,
                        currency: company.currency || 'INR'
                    }
                };
            }
            else {
                // TIER 2: Check HRMS employees roster for staff login
                const employee = await mongoose_1.default.connection.collection('employees').findOne({
                    email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') }
                });
                if (employee) {
                    const compId = employee.companyId ? new mongoose_1.default.Types.ObjectId(employee.companyId) : null;
                    targetCompany = compId ? await mongoose_1.default.connection.collection('companyprofiles').findOne({ _id: compId }) : null;
                    const companyIdStr = (employee.companyId || '').toString();
                    const companyName = targetCompany?.companyName || 'Workspace';
                    storedHash = employee.password;
                    authenticatedUser = {
                        _id: employee._id.toString(),
                        id: employee._id.toString(),
                        email: employee.email,
                        firstName: employee.firstName || 'Employee',
                        lastName: employee.lastName || '',
                        role: employee.role || 'Employee',
                        isWorkspaceOwner: false,
                        isAdmin: (employee.role || '').toLowerCase().includes('admin'),
                        companyId: companyIdStr,
                        orgId: companyIdStr,
                        company: {
                            _id: companyIdStr,
                            id: companyIdStr,
                            name: companyName,
                            companyName: companyName,
                            subdomain: targetCompany?.subdomain,
                            currency: targetCompany?.currency || 'INR'
                        }
                    };
                }
            }
            if (!authenticatedUser || !targetCompany) {
                return res.status(401).json({ success: false, message: 'Invalid email or password' });
            }
            if (!storedHash || !(await bcryptjs_1.default.compare(rawPassword, storedHash))) {
                return res.status(401).json({ success: false, message: 'Invalid email or password' });
            }
            // Multi-tenant Subdomain Isolation Enforcement (Standalone DB mode)
            if (targetSubdomainTenant) {
                const userCompId = (targetCompany._id || targetCompany.id || authenticatedUser.companyId || '').toString();
                if (userCompId !== targetSubdomainTenant._id.toString()) {
                    return res.status(403).json({
                        success: false,
                        message: `Access Denied: Your account (${rawEmail}) is not authorized for workspace "${targetSubdomainTenant.companyName || requestedSubdomain}". Please log in at your assigned organization URL.`
                    });
                }
            }
            const secret = (0, hrmsAuth_1.getJwtSecret)();
            const token = jsonwebtoken_1.default.sign({
                _id: authenticatedUser._id,
                id: authenticatedUser.id,
                email: authenticatedUser.email,
                role: authenticatedUser.role,
                orgId: authenticatedUser.orgId,
                companyId: authenticatedUser.companyId,
                isWorkspaceOwner: authenticatedUser.isWorkspaceOwner,
                isAdmin: authenticatedUser.isAdmin
            }, secret, { expiresIn: '7d' });
            res.cookie('accessToken_hrms', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' });
            res.cookie('accessToken', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' });
            const userData = {
                _id: authenticatedUser._id,
                id: authenticatedUser.id,
                email: authenticatedUser.email,
                firstName: authenticatedUser.firstName,
                lastName: authenticatedUser.lastName,
                role: authenticatedUser.role,
                isWorkspaceOwner: authenticatedUser.isWorkspaceOwner,
                isAdmin: authenticatedUser.isAdmin,
                companyId: authenticatedUser.companyId,
                orgId: authenticatedUser.orgId,
                company: authenticatedUser.company
            };
            return res.json({
                success: true,
                token,
                user: userData,
                data: {
                    token,
                    user: userData
                }
            });
        }
        catch (dbErr) {
            console.error('[Auth Fallback Error]', dbErr);
            return res.status(500).json({ success: false, message: 'Authentication service unavailable' });
        }
    }
});
app.use('/api/v1/employees', (0, http_proxy_middleware_1.createProxyMiddleware)({ target: hrmsBackendUrl, changeOrigin: true, pathRewrite: (path, req) => req.originalUrl, cookieDomainRewrite: { '*': '' }, onProxyRes: (proxyRes) => { const cookies = proxyRes.headers['set-cookie']; if (cookies) {
        proxyRes.headers['set-cookie'] = cookies.map((c) => c.replace(/SameSite=[a-zA-Z]+/i, '') + '; SameSite=None; Secure');
    } } }));
app.use('/api/v1/superadmin/public', (0, http_proxy_middleware_1.createProxyMiddleware)({ target: hrmsBackendUrl, changeOrigin: true, pathRewrite: (path, req) => req.originalUrl, cookieDomainRewrite: { '*': '' }, onProxyRes: (proxyRes) => { const cookies = proxyRes.headers['set-cookie']; if (cookies) {
        proxyRes.headers['set-cookie'] = cookies.map((c) => c.replace(/SameSite=[a-zA-Z]+/i, '') + '; SameSite=None; Secure');
    } } }));
app.use('/api/v1/subscribe', (0, http_proxy_middleware_1.createProxyMiddleware)({ target: hrmsBackendUrl, changeOrigin: true, pathRewrite: (path, req) => req.originalUrl, cookieDomainRewrite: { '*': '' }, onProxyRes: (proxyRes) => { const cookies = proxyRes.headers['set-cookie']; if (cookies) {
        proxyRes.headers['set-cookie'] = cookies.map((c) => c.replace(/SameSite=[a-zA-Z]+/i, '') + '; SameSite=None; Secure');
    } } }));
app.post(['/api/v1/auth/spinny-login', '/api/v1/auth/dev-login'], express_1.default.json(), async (req, res) => {
    if (process.env.NODE_ENV !== 'development' || process.env.ENABLE_DEV_LOGIN !== 'true') {
        return res.status(403).json({ success: false, message: 'Dev login endpoint is disabled.' });
    }
    try {
        const email = String(req.body?.email || '').toLowerCase().trim();
        if (!email) {
            return res.status(400).json({ success: false, message: 'Email is required for development login' });
        }
        const employee = await mongoose_1.default.connection.collection('employees').findOne({ email });
        if (!employee)
            return res.status(404).json({ success: false, message: 'Employee not found' });
        const companyObjId = new mongoose_1.default.Types.ObjectId(employee.companyId);
        const company = await mongoose_1.default.connection.collection('companyprofiles').findOne({ _id: companyObjId });
        const companyName = company?.companyName || 'Workspace';
        const secret = (0, hrmsAuth_1.getJwtSecret)();
        const token = jsonwebtoken_1.default.sign({ _id: employee._id.toString(), id: employee._id.toString(), email: employee.email, role: employee.role, orgId: employee.companyId.toString(), companyId: employee.companyId.toString() }, secret, { expiresIn: '7d' });
        res.cookie('accessToken_hrms', token, { httpOnly: true, secure: false, sameSite: 'lax' });
        res.cookie('accessToken', token, { httpOnly: true, secure: false, sameSite: 'lax' });
        const userData = {
            _id: employee._id.toString(),
            id: employee._id.toString(),
            email: employee.email,
            firstName: employee.firstName || '',
            lastName: employee.lastName || '',
            role: employee.role || 'Employee',
            companyId: employee.companyId.toString(),
            orgId: employee.companyId.toString(),
            company: {
                _id: employee.companyId.toString(),
                id: employee.companyId.toString(),
                name: companyName,
                companyName: companyName,
                subdomain: company?.subdomain,
                currency: company?.currency || 'INR'
            }
        };
        return res.json({
            success: true,
            token,
            user: userData,
            data: { token, user: userData }
        });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});
// Workspace Entitlement endpoint for Finance frontends (Books, Billing, Inventory)
app.get(['/api/me/workspace', '/api/v1/workspace/entitlements'], entitlements_1.requireEntitlement, (req, res) => {
    return res.json({
        success: true,
        data: req.tenant || null
    });
});
app.get([
    '/api/v1/books/me',
    '/v1/books/me',
    '/api/v1/billing/me',
    '/v1/billing/me',
    '/api/v1/inventory/me',
    '/v1/inventory/me',
], hrmsAuth_1.verifyCapyngenToken, async (req, res) => {
    try {
        const orgId = req.org?._id;
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Company context missing' });
        }
        let orgIdObj = null;
        try {
            orgIdObj = new mongoose_1.default.Types.ObjectId(orgId);
        }
        catch (e) { }
        const company = await mongoose_1.default.connection.collection('companyprofiles').findOne({
            $or: [
                ...(orgIdObj ? [{ _id: orgIdObj }] : []),
                { _id: orgId }
            ]
        });
        let subscription = (orgIdObj ? await mongoose_1.default.connection.collection('subscriptions').findOne({ companyId: orgIdObj }) : null) ||
            (orgIdObj ? await mongoose_1.default.connection.collection('subscriptions').findOne({ orgId: orgIdObj }) : null) ||
            await mongoose_1.default.connection.collection('subscriptions').findOne({ companyId: orgId }) ||
            await mongoose_1.default.connection.collection('subscriptions').findOne({ orgId: orgId });
        let plan = null;
        if (subscription && subscription.planId) {
            let planIdObj = null;
            try {
                planIdObj = new mongoose_1.default.Types.ObjectId(subscription.planId);
            }
            catch (e) { }
            plan = (planIdObj ? await mongoose_1.default.connection.collection('plans').findOne({ _id: planIdObj }) : null) ||
                await mongoose_1.default.connection.collection('plans').findOne({ _id: subscription.planId });
        }
        // Sync normalized modules, features, and activeProducts from Orinite Entitlements API
        let entitlements = req.tenant || null;
        try {
            const resolvedHost = (0, entitlements_1.resolveHost)(req);
            const extracted = (0, entitlements_1.extractSubdomainFromHost)(resolvedHost);
            const headerSub = typeof req.headers['x-subdomain'] === 'string' ? req.headers['x-subdomain'].trim().toLowerCase() : null;
            const subdomain = extracted.subdomain ||
                (headerSub && !['localhost', '127.0.0.1', 'api', 'admin', 'www', 'books', 'billing', 'inventory'].includes(headerSub) ? headerSub : null) ||
                company?.subdomain ||
                null;
            const rawProduct = req.headers['x-app-target'] || req.headers['x-product'] || extracted.product || 'accounts';
            const currentProduct = (0, entitlements_1.normalizeEntitlementProduct)(rawProduct);
            if (subdomain && !['dev', 'localhost'].includes(subdomain)) {
                const merged = await (0, entitlements_1.getMergedFinanceEntitlements)(subdomain, currentProduct);
                if (merged.current) {
                    entitlements = merged.current;
                    const normalizedProds = (merged.products || []).map((p) => (0, entitlements_1.normalizeEntitlementProduct)(p));
                    const hasInventoryProduct = normalizedProds.includes('inventory');
                    const filterCrossProductKeys = (keys) => hasInventoryProduct
                        ? keys
                        : keys.filter((k) => !k.startsWith('accounts-inventory') && !k.startsWith('accounts-reports-inventory'));
                    if (merged.status === 200 && merged.current.entitled) {
                        const rawModules = merged.modules.length > 0 ? merged.modules : (plan?.modules || []);
                        const rawFeatures = merged.features.length > 0 ? merged.features : (plan?.featureKeys || []);
                        plan = {
                            ...(plan || { name: merged.current.subscription?.planName || 'Active Plan' }),
                            modules: rawModules,
                            featureKeys: filterCrossProductKeys(rawFeatures),
                        };
                        subscription = {
                            ...(subscription || {}),
                            status: merged.current.subscription?.status || subscription?.status,
                            accessLocked: Boolean(merged.current.subscription?.locked),
                            activeProducts: merged.products.length > 0 ? merged.products : (subscription?.activeProducts || company?.activeProducts || []),
                        };
                    }
                    else if (merged.status === 403) {
                        subscription = {
                            ...(subscription || {}),
                            status: merged.current.subscription?.status || subscription?.status,
                            accessLocked: true,
                            activeProducts: merged.products.length > 0 ? merged.products : (subscription?.activeProducts || company?.activeProducts || []),
                        };
                        plan = {
                            ...(plan || {}),
                            modules: [],
                            featureKeys: [],
                        };
                    }
                }
            }
        }
        catch (entErr) {
            console.warn('[Entitlements] /books/me fallback to DB plan:', entErr?.message || entErr);
        }
        let planQuota = { planName: plan?.name || 'Current Plan', quotas: [] };
        try {
            planQuota = await PlanQuotaService_1.PlanQuotaService.getQuotaSummary(String(orgId));
        }
        catch { }
        const dataObj = {
            subscription: subscription || null,
            plan: plan || null,
            planQuota,
            role: req.user?.role || 'Employee',
            company: company ? {
                _id: company._id.toString(),
                companyName: company.companyName,
                subdomain: company.subdomain,
                currency: company.currency || 'INR',
                country: company.country || 'IN',
            } : null,
            entitlements
        };
        return res.json({
            success: true,
            data: dataObj,
            ...dataObj
        });
    }
    catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});
app.use(requestContext_1.requestContextMiddleware);
app.use(express_1.default.json({
    verify: (req, _res, buf) => {
        req.rawBody = buf.toString('utf8');
    }
}));
app.use(apiContract_1.apiContract);
// Auto-detect Domain Source (Books, Billing, Inventory) for Cross-Product Data Integrity
// Sets req.body.source safely without altering business logic or overriding explicit source
app.use((req, res, next) => {
    try {
        if (req.body && typeof req.body === 'object' && !Array.isArray(req.body) && !req.body.source) {
            const url = req.originalUrl || req.url || '';
            const headerProduct = ((req.headers['x-app-target'] || req.headers['x-product']) || '').toLowerCase();
            if (headerProduct === 'billing' || url.includes('/api/v1/billing')) {
                req.body.source = 'billing';
            }
            else if (headerProduct === 'inventory' || url.includes('/api/v1/inventory')) {
                req.body.source = 'inventory';
            }
            else if (headerProduct === 'books' || url.includes('/api/v1/books')) {
                req.body.source = 'books';
            }
        }
    }
    catch (err) {
        // Fail-safe: Zero blocking on any API call
    }
    next();
});
// Core public/authentication and context-backed organization/RBAC routes.
app.use('/api/v1/organizations', hrmsAuth_1.verifyCapyngenToken, rbacMiddleware_1.loadRbacContext, orgRoutes_1.default);
app.use('/api/v1/rbac', hrmsAuth_1.verifyCapyngenToken, rbacMiddleware_1.loadRbacContext, planQuotaMiddleware_1.dynamicPlanQuotaInterceptor, rbacRoutes_1.default);
app.use('/api/v1/approvals', hrmsAuth_1.verifyCapyngenToken, rbacMiddleware_1.loadRbacContext, approvalRoutes_1.default);
app.use('/api/v1/books/approvals', hrmsAuth_1.verifyCapyngenToken, rbacMiddleware_1.loadRbacContext, approvalRoutes_1.default);
// User & Settings Compatibility Routes
app.post('/api/v1/settings/users/books-only-user', hrmsAuth_1.verifyCapyngenToken, rbacMiddleware_1.loadRbacContext, planQuotaMiddleware_1.dynamicPlanQuotaInterceptor, userManagementController_1.inviteUser);
app.patch('/api/v1/settings/users/:id/books-role', hrmsAuth_1.verifyCapyngenToken, rbacMiddleware_1.loadRbacContext, userManagementController_1.assignEmployeeRole);
app.get('/api/v1/settings/users', hrmsAuth_1.verifyCapyngenToken, rbacMiddleware_1.loadRbacContext, userManagementController_1.getOrganizationUsers);
app.post('/api/v1/books/admin/purge-test-data', hrmsAuth_1.verifyCapyngenToken, rbacMiddleware_1.loadRbacContext, adminDataController_1.purgeCompanyTestData);
// Routes
const uploadRoutes_1 = __importDefault(require("./routes/uploadRoutes"));
const integrationRoutes_1 = __importDefault(require("./routes/integrationRoutes"));
const erpV3Routes_1 = __importDefault(require("./routes/erpV3Routes"));
require("./domains/books/listeners/journalListeners");
require("./domains/inventory/listeners/stockListeners");
require("./domains/billing/listeners/quoteListeners");
app.use('/api/v1/upload', uploadRoutes_1.default);
app.use('/api/v1/integration', integrationRoutes_1.default);
app.use('/api/v1/integrations', integrationRoutes_1.default);
app.use('/api/v1/portal', customerPortalRoutes_1.default);
app.use('/api/v1/erp', entitlements_1.requireEntitlement, hrmsAuth_1.verifyCapyngenToken, erpV3Routes_1.default);
// Fetch user subscription data without blocking it
app.get('/api/v1/books/debug-me', hrmsAuth_1.verifyCapyngenToken, async (req, res) => {
    try {
        const orgId = req.org?._id;
        const company = await mongoose_1.default.connection.collection('companyprofiles').findOne({ _id: new mongoose_1.default.Types.ObjectId(orgId) });
        const allSubsByCompanyId = await mongoose_1.default.connection.collection('subscriptions').find({ companyId: new mongoose_1.default.Types.ObjectId(orgId) }).toArray();
        const allSubsByOrgId = await mongoose_1.default.connection.collection('subscriptions').find({ orgId: new mongoose_1.default.Types.ObjectId(orgId) }).toArray();
        const allSubsByStringCompanyId = await mongoose_1.default.connection.collection('subscriptions').find({ companyId: orgId }).toArray();
        res.json({
            orgIdFromToken: orgId,
            companyProfileFound: !!company,
            companySubscriptionId: company?.subscriptionId,
            subsFoundByCompanyIdObj: allSubsByCompanyId.length,
            subsFoundByOrgIdObj: allSubsByOrgId.length,
            subsFoundByCompanyIdStr: allSubsByStringCompanyId.length
        });
    }
    catch (err) {
        res.json({ error: err.message });
    }
});
app.use('/api/v1/books', entitlements_1.requireEntitlement, hrmsAuth_1.verifyCapyngenToken, hrmsAuth_1.requireBooksSubscription, planQuotaMiddleware_1.dynamicPlanQuotaInterceptor);
app.use('/api/v1/billing', entitlements_1.requireEntitlement, (0, entitlements_1.requireProduct)('billing'), hrmsAuth_1.verifyCapyngenToken, planQuotaMiddleware_1.dynamicPlanQuotaInterceptor);
app.use('/api/v1/inventory', entitlements_1.requireEntitlement, (0, entitlements_1.requireProduct)('inventory'), hrmsAuth_1.verifyCapyngenToken, planQuotaMiddleware_1.dynamicPlanQuotaInterceptor);
app.get(['/api/v1/books/plan-quotas', '/api/v1/billing/plan-quotas', '/api/v1/inventory/plan-quotas'], hrmsAuth_1.verifyCapyngenToken, async (req, res) => {
    try {
        const orgId = req.org?._id || req.org?.id || '';
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Company context missing' });
        const summary = await PlanQuotaService_1.PlanQuotaService.getQuotaSummary(String(orgId));
        return res.json({ success: true, data: summary });
    }
    catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});
app.get(['/api/v1/books/notifications', '/api/v1/billing/notifications', '/api/v1/inventory/notifications'], hrmsAuth_1.verifyCapyngenToken, async (req, res) => {
    try {
        const orgId = req.org?._id || req.org?.id || '';
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Company context missing' });
        const userId = String(req.user?._id || req.user?.id || req.user?.email || '');
        const roleName = String(req.user?.role || req.user?.roleName || '');
        const data = await NotificationService_1.NotificationService.getForUser(String(orgId), userId, roleName);
        return res.json({ success: true, data });
    }
    catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});
app.patch(['/api/v1/books/notifications/:id/read', '/api/v1/billing/notifications/:id/read', '/api/v1/inventory/notifications/:id/read'], hrmsAuth_1.verifyCapyngenToken, async (req, res) => {
    try {
        const orgId = req.org?._id || req.org?.id || '';
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Company context missing' });
        const userId = String(req.user?._id || req.user?.id || req.user?.email || '');
        const updated = await NotificationService_1.NotificationService.markAsRead(String(orgId), String(req.params.id), userId);
        if (!updated)
            return res.status(404).json({ success: false, message: 'Notification not found' });
        return res.json({ success: true, data: updated });
    }
    catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});
app.post(['/api/v1/books/notifications/read-all', '/api/v1/billing/notifications/read-all', '/api/v1/inventory/notifications/read-all'], hrmsAuth_1.verifyCapyngenToken, async (req, res) => {
    try {
        const orgId = req.org?._id || req.org?.id || '';
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Company context missing' });
        const userId = String(req.user?._id || req.user?.id || req.user?.email || '');
        await NotificationService_1.NotificationService.markAllAsRead(String(orgId), userId);
        return res.json({ success: true, message: 'All notifications marked as read' });
    }
    catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});
app.use('/api/v1/books/items', (0, hrmsAuth_1.requireFeature)('accounts-items-directory'), itemRoutes_2.default);
app.use('/api/v1/books/inventory-adjustments', (0, entitlements_1.requireProduct)('inventory'), (0, hrmsAuth_1.requireFeature)('accounts-items-inventory-adjustments'), inventoryAdjustmentRoutes_1.default);
app.use(['/api/v1/books/sales/customers', '/api/v1/books/customers'], (0, hrmsAuth_1.requireFeature)('accounts-sales-customers'), customerRoutes_2.default);
app.use(['/api/v1/books/purchases/vendors', '/api/v1/books/vendors'], (0, hrmsAuth_1.requireFeature)('accounts-purchases-vendors'), vendorRoutes_1.default);
app.use('/api/v1/books/purchases/expenses', (0, hrmsAuth_1.requireFeature)('accounts-purchases-expenses'), expenseRoutes_1.default);
app.use('/api/v1/books/purchases/recurring-expenses', (0, hrmsAuth_1.requireFeature)('accounts-purchases-recurring-expenses'), recurringExpenseRoutes_1.default);
app.use('/api/v1/books/purchases/purchase-orders', (0, hrmsAuth_1.requireFeature)('accounts-purchases-purchase-orders'), purchaseOrderRoutes_1.default);
app.use('/api/v1/books/purchases/bills', (0, hrmsAuth_1.requireFeature)('accounts-purchases-bills'), billRoutes_1.default);
app.use('/api/v1/books/purchases/recurring-bills', (0, hrmsAuth_1.requireFeature)('accounts-purchases-recurring-bills'), recurringBillRoutes_1.default);
app.use('/api/v1/books/purchases/payments-made', (0, hrmsAuth_1.requireFeature)('accounts-purchases-payments-made'), paymentMadeRoutes_1.default);
app.use('/api/v1/books/purchases/mileage', (0, hrmsAuth_1.requireFeature)('accounts-purchases-mileage'), mileageExpenseRoutes_1.default);
app.use('/api/v1/books/purchases/vendor-credits', vendorCreditRoutes_1.default);
app.use('/api/v1/books/sales/quotes', (0, hrmsAuth_1.requireFeature)('accounts-sales-quotes'), quoteRoutes_1.default);
app.use('/api/v1/books/sales/sales-orders', (0, hrmsAuth_1.requireFeature)('accounts-sales-sales-orders'), salesOrderRoutes_1.default);
app.use('/api/v1/books/sales/invoices', (0, hrmsAuth_1.requireFeature)('accounts-sales-invoices'), invoiceRoutes_1.default);
app.use('/api/v1/books/sales/recurring-invoices', (0, hrmsAuth_1.requireFeature)('accounts-sales-recurring-invoices'), recurringInvoiceRoutes_1.default);
app.use('/api/v1/books/sales/delivery-challans', (0, hrmsAuth_1.requireFeature)('accounts-sales-delivery-challans'), deliveryChallanRoutes_1.default);
app.use('/api/v1/books/sales/payments-received', (0, hrmsAuth_1.requireFeature)('accounts-sales-payments-received'), paymentReceivedRoutes_1.default);
app.use('/api/v1/books/sales/credit-notes', (0, hrmsAuth_1.requireFeature)('accounts-sales-credit-notes'), creditNoteRoutes_1.default);
// Books routers declared in the source
app.use('/api/v1/books/dashboard', dashboardRoutes_1.default);
app.use('/api/v1/books/inventory/machines', (0, entitlements_1.requireProduct)('inventory'), machineRoutes_1.default);
app.use('/api/v1/books/inventory/routings', (0, entitlements_1.requireProduct)('inventory'), routingRoutes_1.default);
app.use('/api/v1/books/inventory/work-orders', (0, entitlements_1.requireProduct)('inventory'), workOrderRoutes_1.default);
app.use('/api/v1/books/inventory/mrp', (0, entitlements_1.requireProduct)('inventory'), mrpPlanningRoutes_1.default);
app.use('/api/v1/books/inventory/ai', (0, entitlements_1.requireProduct)('inventory'), aiInventoryRoutes_1.default);
app.use('/api/v1/books/inventory/warehouses', (0, entitlements_1.requireProduct)('inventory'), warehouseRoutes_1.default);
app.use('/api/v1/books/inventory/transfer-orders', (0, entitlements_1.requireProduct)('inventory'), transferOrderRoutes_1.default);
app.use('/api/v1/books/inventory/shipments', (0, entitlements_1.requireProduct)('inventory'), shipmentRoutes_1.default);
app.use('/api/v1/books/inventory/packages', (0, entitlements_1.requireProduct)('inventory'), packageRoutes_1.default);
app.use('/api/v1/inventory/packages', packageRoutes_1.default);
app.use('/api/v1/inventory/items', itemRoutes_2.default);
app.use('/api/v1/books/inventory/landed-costs', (0, entitlements_1.requireProduct)('inventory'), landedCostRoutes_1.default);
app.use('/api/v1/books/inventory/cycle-counts', (0, entitlements_1.requireProduct)('inventory'), cycleCountRoutes_1.default);
app.use('/api/v1/inventory/delivery-challans', deliveryChallanRoutes_1.default);
app.use(['/api/v1/books/chart-of-accounts', '/api/v1/books/accountant/chart-of-accounts', '/api/v1/books/accounts'], chartOfAccountRoutes_1.default);
app.use('/api/v1/books/dimensions', dimensionRoutes_1.dimensionRoutes);
app.use('/api/v1/books/branches', dimensionRoutes_1.branchRoutes);
app.use('/api/v1/books/fiscal-calendars', fiscalCalendarRoutes_1.fiscalCalendarRoutes);
app.use('/api/v1/books/inter-company', interCompanyRoutes_1.interCompanyRoutes);
app.use('/api/v1/books/ai', aiRoutes_1.aiRoutes);
app.use(['/api/v1/books/journals', '/api/v1/books/accountant/journals'], journalRoutes_1.default);
app.use(['/api/v1/books/recurring-journals', '/api/v1/books/accountant/recurring-journals'], recurringJournalRoutes_1.default);
app.use(['/api/v1/books/reconciliation', '/api/v1/books/banking/reconciliation'], reconciliationRoutes_1.default);
app.use('/api/v1/books/banking/accounts', bankAccountRoutes_1.default);
app.use('/api/v1/books/banking/feeds', (req, res) => res.json({ success: true, count: 0, data: [] }));
app.use('/api/v1/books/banking/transactions', (req, res) => res.json({ success: true, count: 0, data: [] }));
app.use(['/api/v1/books/banking/rules', '/api/v1/books/banking-rules'], (req, res) => res.json({ success: true, count: 1, data: [{ _id: '1', ruleName: 'Default Banking Rule', status: 'Active' }] }));
app.use('/api/v1/books/banking/transfers', (req, res) => res.json({ success: true, count: 0, data: [] }));
app.use('/api/v1/books/accountant/opening-balances', (req, res) => res.json({ success: true, count: 0, data: [] }));
app.use('/api/v1/books/treasury', treasuryForecastRoutes_1.default);
app.use('/api/v1/books/tax-compliance', gstComplianceRoutes_1.default);
app.use('/api/v1/books/closing', yearEndClosingRoutes_1.default);
app.use('/api/v1/books/taxes', taxRoutes_1.default);
app.use('/api/v1/books/fixed-assets', fixedAssetRoutes_1.default);
app.use(['/api/v1/books/budgets', '/api/v1/books/accountant/budgets'], budgetRoutes_1.default);
app.use('/api/v1/books/currency-adjustments', currencyAdjustmentRoutes_1.default);
app.use(['/api/v1/books/projects', '/api/v1/books/time-tracking/projects'], projectRoutes_1.default);
app.use(['/api/v1/books/time-entries', '/api/v1/books/time-tracking/timesheet', '/api/v1/books/time-tracking/time-entries'], timeEntryRoutes_1.default);
app.use(['/api/v1/books/transaction-locks', '/api/v1/books/accountant/transaction-locking', '/api/v1/books/accountant/transaction-locks'], transactionLockRoutes_1.default);
app.use(['/api/v1/books/audit-trail', '/api/v1/books/accountant/audit-trail'], auditLogRoutes_1.default);
app.use('/api/v1/books/reports', reportsRoutes_1.default);
app.use('/api/v1/books/hrms/employees', employeeRoutes_1.default);
app.use('/api/v1/books/hrms/attendance', attendanceRoutes_1.default);
app.use('/api/v1/books/hrms/leaves', leaveRoutes_1.default);
app.use('/api/v1/books/hrms/salary-structures', salaryStructureRoutes_1.default);
app.use('/api/v1/books/hrms/payroll', payrollRoutes_1.default);
app.use('/api/v1/books/hrms/expense-claims', employeeExpenseClaimRoutes_1.default);
app.use('/api/v1/books/hrms/reports', hrmsReportsRoutes_1.default);
app.use('/api/v1/books/documents', require('./domains/books/routes/documentRoutes').default);
app.use('/api/v1/billing/documents', hrmsAuth_1.verifyCapyngenToken, (0, hrmsAuth_1.requireFeature)('billing-documents'), require('./domains/books/routes/documentRoutes').default);
app.use('/api/v1/inventory/documents', hrmsAuth_1.verifyCapyngenToken, (0, hrmsAuth_1.requireFeature)('inventory-documents'), require('./domains/books/routes/documentRoutes').default);
// Capped Billing Routes
app.use('/api/v1/billing/dashboard', hrmsAuth_1.verifyCapyngenToken, (0, hrmsAuth_1.requireFeature)('billing-dashboard-home'), dashboardRoutes_2.default);
app.use(['/api/v1/billing/customers', '/api/v1/billing/sales/customers'], hrmsAuth_1.verifyCapyngenToken, (0, hrmsAuth_1.requireFeature)('billing-sales-customers'), customerRoutes_1.default);
app.use('/api/v1/billing/items', hrmsAuth_1.verifyCapyngenToken, itemRoutes_1.default);
app.use('/api/v1/billing/plans', hrmsAuth_1.verifyCapyngenToken, planRoutes_1.default);
app.use('/api/v1/billing/addons', hrmsAuth_1.verifyCapyngenToken, require('./domains/billing/routes/addonRoutes').default);
app.use('/api/v1/billing/coupons', hrmsAuth_1.verifyCapyngenToken, require('./domains/billing/routes/couponRoutes').default);
app.use('/api/v1/billing/pricing-widgets', hrmsAuth_1.verifyCapyngenToken, require('./domains/billing/routes/pricingWidgetRoutes').default);
app.use(['/api/v1/billing/sales/subscriptions', '/api/v1/billing/subscriptions', '/api/v1/billing/sales/recurring-invoices', '/api/v1/billing/recurring-invoices'], hrmsAuth_1.verifyCapyngenToken, recurringInvoiceRoutes_1.default);
app.use(['/api/v1/billing/sales/quotes', '/api/v1/billing/quotes'], hrmsAuth_1.verifyCapyngenToken, quoteRoutes_1.default);
app.use(['/api/v1/billing/sales/invoices', '/api/v1/billing/invoices'], hrmsAuth_1.verifyCapyngenToken, invoiceRoutes_1.default);
app.use('/api/v1/billing/payments', hrmsAuth_1.verifyCapyngenToken, paymentReceivedRoutes_1.default);
app.use('/api/v1/billing/sales/payments-received', hrmsAuth_1.verifyCapyngenToken, paymentReceivedRoutes_1.default);
app.use('/api/v1/billing/sales/delivery-challans', hrmsAuth_1.verifyCapyngenToken, deliveryChallanRoutes_1.default);
app.use('/api/v1/billing/delivery-challans', hrmsAuth_1.verifyCapyngenToken, deliveryChallanRoutes_1.default);
app.use('/api/v1/billing/purchases/vendors', hrmsAuth_1.verifyCapyngenToken, vendorRoutes_1.default);
app.use('/api/v1/billing/vendors', hrmsAuth_1.verifyCapyngenToken, vendorRoutes_1.default);
app.use('/api/v1/billing/purchases/bills', hrmsAuth_1.verifyCapyngenToken, billRoutes_1.default);
app.use('/api/v1/billing/bills', hrmsAuth_1.verifyCapyngenToken, billRoutes_1.default);
app.use('/api/v1/billing/purchases/recurring-bills', hrmsAuth_1.verifyCapyngenToken, recurringBillRoutes_1.default);
app.use('/api/v1/billing/purchases/purchase-orders', hrmsAuth_1.verifyCapyngenToken, purchaseOrderRoutes_1.default);
app.use('/api/v1/billing/purchases/payments-made', hrmsAuth_1.verifyCapyngenToken, paymentMadeRoutes_1.default);
app.use('/api/v1/billing/purchases/vendor-credits', hrmsAuth_1.verifyCapyngenToken, vendorCreditRoutes_1.default);
app.use('/api/v1/billing/purchases/expenses', hrmsAuth_1.verifyCapyngenToken, expenseRoutes_1.default);
app.use('/api/v1/billing/purchases/recurring-expenses', hrmsAuth_1.verifyCapyngenToken, recurringExpenseRoutes_1.default);
app.use('/api/v1/billing/purchases/mileage', hrmsAuth_1.verifyCapyngenToken, mileageExpenseRoutes_1.default);
app.use('/api/v1/billing/branches', hrmsAuth_1.verifyCapyngenToken, dimensionRoutes_1.branchRoutes);
app.use('/api/v1/billing/dimensions', hrmsAuth_1.verifyCapyngenToken, dimensionRoutes_1.dimensionRoutes);
app.use('/api/v1/billing/chart-of-accounts', hrmsAuth_1.verifyCapyngenToken, chartOfAccountRoutes_1.default);
app.use(['/api/v1/billing/journals', '/api/v1/billing/accountant/journals'], hrmsAuth_1.verifyCapyngenToken, journalRoutes_1.default);
app.use('/api/v1/billing/currency-adjustments', hrmsAuth_1.verifyCapyngenToken, currencyAdjustmentRoutes_1.default);
app.use('/api/v1/billing/time-entries', hrmsAuth_1.verifyCapyngenToken, timeEntryRoutes_1.default);
app.use('/api/v1/billing/time-tracking/time-entries', hrmsAuth_1.verifyCapyngenToken, timeEntryRoutes_1.default);
app.use('/api/v1/billing/expenses/recurring', hrmsAuth_1.verifyCapyngenToken, recurringExpenseRoutes_1.default);
app.use('/api/v1/billing/expenses', hrmsAuth_1.verifyCapyngenToken, expenseRoutes_1.default);
app.use('/api/v1/billing/time-tracking/projects', hrmsAuth_1.verifyCapyngenToken, projectRoutes_1.default);
app.use('/api/v1/billing/time-tracking/timesheet', hrmsAuth_1.verifyCapyngenToken, timeEntryRoutes_1.default);
app.use('/api/v1/billing/sales/credit-notes', hrmsAuth_1.verifyCapyngenToken, creditNoteRoutes_1.default);
app.use('/api/v1/billing/events', hrmsAuth_1.verifyCapyngenToken, require('./domains/billing/routes/webhookLifecycleRoutes').default);
app.use('/api/v1/billing/reports', hrmsAuth_1.verifyCapyngenToken, billingReportsRoutes_1.default, reportsRoutes_1.default);
app.use('/api/v1/billing/apps/zoho-payments', hrmsAuth_1.verifyCapyngenToken, (req, res) => res.json({ success: true, data: { status: 'Configured' } }));
app.get('/api/v1/billing/quick-guide', (req, res) => res.json({ success: true, message: 'Billing Quick Guide Active', completedSteps: 4, totalSteps: 6 }));
// Inventory Domain Direct Mounts (matching the Inventory Sidebar Navigation)
app.use('/api/v1/inventory/warehouses', warehouseRoutes_1.default);
app.use('/api/v1/inventory/transfer-orders', transferOrderRoutes_1.default);
app.use('/api/v1/inventory/shipments', shipmentRoutes_1.default);
app.use(['/api/v1/inventory/sales/sales-orders', '/api/v1/billing/sales-orders', '/api/v1/billing/sales/sales-orders'], salesOrderRoutes_1.default);
app.use('/api/v1/inventory/sales/delivery-challans', deliveryChallanRoutes_1.default);
app.use(['/api/v1/inventory/sales/customers', '/api/v1/inventory/customers'], customerRoutes_2.default);
app.use(['/api/v1/inventory/sales/returns', '/api/v1/inventory/returns'], salesReturnRoutes_1.default);
app.use(['/api/v1/books/inventory/sales/returns', '/api/v1/books/sales/returns'], (0, entitlements_1.requireProduct)('inventory'), salesReturnRoutes_1.default);
app.use(['/api/v1/inventory/fulfillment', '/api/v1/inventory/fulfillment-orders'], fulfillmentOrderRoutes_1.default);
app.use('/api/v1/inventory/purchases/purchase-orders', purchaseOrderRoutes_1.default);
app.use(['/api/v1/inventory/purchases/receives', '/api/v1/inventory/purchase-receives'], purchaseReceiveRoutes_1.default);
app.use(['/api/v1/inventory/purchases/vendors', '/api/v1/inventory/vendors'], vendorRoutes_1.default);
app.use(['/api/v1/inventory/purchases/bills', '/api/v1/inventory/bills'], billRoutes_1.default);
app.use(['/api/v1/inventory/purchases/vendor-credits', '/api/v1/inventory/vendor-credits'], vendorCreditRoutes_1.default);
app.use(['/api/v1/inventory/purchases/expenses', '/api/v1/inventory/expenses'], expenseRoutes_1.default);
app.use(['/api/v1/inventory/purchases/payments-made', '/api/v1/inventory/payments-made'], paymentMadeRoutes_1.default);
app.use('/api/v1/inventory/purchases/recurring-bills', recurringBillRoutes_1.default);
app.use('/api/v1/inventory/purchases/recurring-expenses', recurringExpenseRoutes_1.default);
app.use('/api/v1/inventory/purchases/mileage', mileageExpenseRoutes_1.default);
app.use(['/api/v1/inventory/sales/invoices', '/api/v1/inventory/invoices'], invoiceRoutes_1.default);
app.use(['/api/v1/inventory/sales/quotes', '/api/v1/inventory/quotes'], quoteRoutes_1.default);
app.use(['/api/v1/inventory/sales/credit-notes', '/api/v1/inventory/credit-notes'], creditNoteRoutes_1.default);
app.use(['/api/v1/inventory/sales/payments-received', '/api/v1/inventory/payments-received'], paymentReceivedRoutes_1.default);
app.use(['/api/v1/inventory/sales/recurring-invoices', '/api/v1/inventory/sales/subscriptions', '/api/v1/inventory/subscriptions'], recurringInvoiceRoutes_1.default);
app.use('/api/v1/inventory/ai', aiInventoryRoutes_1.default);
app.use('/api/v1/inventory/branches', dimensionRoutes_1.branchRoutes);
app.use('/api/v1/inventory/dimensions', dimensionRoutes_1.dimensionRoutes);
app.use('/api/v1/inventory/chart-of-accounts', chartOfAccountRoutes_1.default);
app.use(['/api/v1/inventory/journals', '/api/v1/inventory/accountant/journals'], journalRoutes_1.default);
app.use('/api/v1/inventory/currency-adjustments', currencyAdjustmentRoutes_1.default);
app.use(['/api/v1/inventory/time-entries', '/api/v1/inventory/time-tracking/time-entries', '/api/v1/inventory/time-tracking/timesheet'], timeEntryRoutes_1.default);
app.use('/api/v1/inventory/time-tracking/projects', projectRoutes_1.default);
app.use('/api/v1/inventory/work-orders', workOrderRoutes_1.default);
app.use('/api/v1/inventory/mrp', mrpPlanningRoutes_1.default);
app.use('/api/v1/inventory/routings', routingRoutes_1.default);
app.use('/api/v1/inventory/machines', machineRoutes_1.default);
app.use('/api/v1/inventory/ai-insights', aiInventoryRoutes_1.default);
app.use('/api/v1/inventory/reports', inventoryReportsRoutes_1.default, reportsRoutes_1.default);
app.use('/api/v1/inventory/dashboard', dashboardRoutes_1.default);
app.use('/api/v1/inventory/inventory/adjustments', inventoryAdjustmentRoutes_1.default);
app.use(['/api/v1/inventory/inventory/move-orders', '/api/v1/inventory/move-orders'], moveOrderRoutes_1.default);
app.use(['/api/v1/inventory/inventory/putaways', '/api/v1/inventory/putaways'], putawayRoutes_1.default);
app.get('/api/v1/inventory/quick-guide', (req, res) => res.json({ success: true, message: 'Inventory Quick Guide Active', completedSteps: 5, totalSteps: 8 }));
app.get('/api/v1/books/quick-guide', (req, res) => res.json({ success: true, message: 'Books Quick Guide Active', completedSteps: 4, totalSteps: 7 }));
// Health Check
app.get('/health', (req, res) => {
    res.status(200).json({ success: true, message: 'Backend is healthy' });
});
// Error Handling
app.use(errorHandler_1.errorHandler);
const PORT = process.env.PORT || 5000;
app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});
exports.default = app;
