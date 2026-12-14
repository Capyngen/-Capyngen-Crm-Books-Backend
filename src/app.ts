import inventoryCostAccountingRoutes from './domains/inventory/routes/inventoryCostAccountingRoutes';
import { requireWorkspaceProductAccess } from './core/middlewares/workspaceProductAccess';
import { workspaceProductContract } from './core/services/workspaceProductContract';
import { getWorkspaceActor } from './core/services/workspaceActor';
import bankTransferRoutes from './domains/books/routes/bankTransferRoutes';
import { getBankTransactions } from './domains/books/controllers/bankAccountController';
import bankingRuleRoutes from './domains/books/routes/bankingRuleRoutes';
import { getReconciliationFeeds } from './domains/books/controllers/reconciliationController';
import { requirePermission as requireSettingsPermission } from './domains/core/middlewares/permissionMiddleware';
import { requestContextMiddleware } from './core/middlewares/requestContext';
import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import {
  requireEntitlement,
  requireModule,
  requireProduct,
  resolveHost,
  extractSubdomainFromHost,
  normalizeEntitlementProduct,
  getMergedFinanceEntitlements,
  getActiveWorkspaceProducts,
} from './core/middlewares/entitlements';



import dotenv from 'dotenv';
import { verifyCapyngenToken, requireBooksSubscription, requireFeature, getJwtSecret } from './core/middlewares/hrmsAuth';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { connectDB } from './core/db';
import { startWebhookOutboxWorker } from './domains/billing/services/WebhookOutboxService';
import { startSubscriptionRenewalWorker } from './domains/billing/services/SubscriptionRenewalWorker';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { errorHandler } from './core/middlewares/errorHandler';
import { apiContract } from './core/middlewares/apiContract';
import { PlanQuotaService } from './core/services/PlanQuotaService';
import { NotificationService } from './core/services/NotificationService';
import { dynamicPlanQuotaInterceptor } from './core/middlewares/planQuotaMiddleware';
import orgRoutes from './domains/core/routes/orgRoutes';
import rbacRoutes from './domains/core/routes/rbacRoutes';
import approvalRoutes from './domains/core/routes/approvalRoutes';
import { loadRbacContext } from './domains/core/middlewares/rbacMiddleware';
import { inviteUser, assignEmployeeRole, getOrganizationUsers } from './domains/core/controllers/userManagementController';
import { purgeCompanyTestData } from './domains/core/controllers/adminDataController';
import booksDashboardRoutes from './domains/books/routes/dashboardRoutes';
import chartOfAccountRoutes from './domains/books/routes/chartOfAccountRoutes';
import openingBalanceRoutes from './domains/books/routes/openingBalanceRoutes';
import { dimensionRoutes, branchRoutes } from './domains/books/routes/dimensionRoutes';
import { fiscalCalendarRoutes } from './domains/books/routes/fiscalCalendarRoutes';
import { interCompanyRoutes } from './domains/books/routes/interCompanyRoutes';
import machineRoutes from './domains/books/routes/machineRoutes';
import routingRoutes from './domains/books/routes/routingRoutes';
import workOrderRoutes from './domains/books/routes/workOrderRoutes';
import mrpPlanningRoutes from './domains/inventory/routes/mrpPlanningRoutes';
import aiInventoryRoutes from './domains/books/routes/aiInventoryRoutes';
import warehouseRoutes from './domains/books/routes/warehouseRoutes';
import transferOrderRoutes from './domains/books/routes/transferOrderRoutes';
import moveOrderRoutes from './domains/inventory/routes/moveOrderRoutes';
import putawayRoutes from './domains/inventory/routes/putawayRoutes';
import salesReturnRoutes from './domains/inventory/routes/salesReturnRoutes';
import fulfillmentOrderRoutes from './domains/inventory/routes/fulfillmentOrderRoutes';
import purchaseReceiveRoutes from './domains/inventory/routes/purchaseReceiveRoutes';
import shipmentRoutes from './domains/books/routes/shipmentRoutes';
import packageRoutes from './domains/books/routes/packageRoutes';
import landedCostRoutes from './domains/books/routes/landedCostRoutes';
import cycleCountRoutes from './domains/books/routes/cycleCountRoutes';
import testRoutes from './domains/books/routes/testRoutes';
import employeeRoutes from './domains/books/routes/employeeRoutes';
import attendanceRoutes from './domains/books/routes/attendanceRoutes';
import leaveRoutes from './domains/books/routes/leaveRoutes';
import salaryStructureRoutes from './domains/books/routes/salaryStructureRoutes';
import payrollRoutes from './domains/books/routes/payrollRoutes';
import employeeExpenseClaimRoutes from './domains/books/routes/employeeExpenseClaimRoutes';
import hrmsReportsRoutes from './domains/books/routes/hrmsReportsRoutes';
import { aiRoutes } from './domains/books/routes/aiRoutes';
import journalRoutes from './domains/books/routes/journalRoutes';
import recurringJournalRoutes from './domains/books/routes/recurringJournalRoutes';
import reconciliationRoutes from './domains/books/routes/reconciliationRoutes';
import bankAccountRoutes from './domains/books/routes/bankAccountRoutes';
import treasuryForecastRoutes from './domains/books/routes/treasuryForecastRoutes';
import gstComplianceRoutes from './domains/books/routes/gstComplianceRoutes';
import sourceTaxRoutes from './domains/books/routes/sourceTaxRoutes';
import yearEndClosingRoutes from './domains/books/routes/yearEndClosingRoutes';
import taxRoutes from './domains/books/routes/taxRoutes';
import fixedAssetRoutes from './domains/books/routes/fixedAssetRoutes';
import budgetRoutes from './domains/books/routes/budgetRoutes';
import currencyAdjustmentRoutes from './domains/books/routes/currencyAdjustmentRoutes';
import projectRoutes from './domains/books/routes/projectRoutes';
import timeEntryRoutes from './domains/books/routes/timeEntryRoutes';
import transactionLockRoutes from './domains/books/routes/transactionLockRoutes';
import auditLogRoutes from './domains/books/routes/auditLogRoutes';
import reportsRoutes from './domains/books/routes/reportsRoutes';
import billingCustomerRoutes from './domains/billing/routes/customerRoutes';
import billingItemRoutes from './domains/billing/routes/itemRoutes';
import billingPlanRoutes from './domains/billing/routes/planRoutes';
import customerPortalRoutes from './domains/books/routes/customerPortalRoutes';
import billingDashboardRoutes from './domains/billing/routes/dashboardRoutes';
import billingReportsRoutes from './domains/billing/routes/billingReportsRoutes';
import inventoryReportsRoutes from './domains/inventory/routes/inventoryReportsRoutes';

// Route Imports
import booksItemRoutes from './domains/books/routes/itemRoutes';
import booksInventoryAdjustmentRoutes from './domains/books/routes/inventoryAdjustmentRoutes';
import customerRoutes from './domains/books/routes/customerRoutes';
import vendorRoutes from './domains/books/routes/vendorRoutes';
import expenseRoutes from './domains/books/routes/expenseRoutes';
import recurringExpenseRoutes from './domains/books/routes/recurringExpenseRoutes';
import purchaseOrderRoutes from './domains/books/routes/purchaseOrderRoutes';
import billRoutes from './domains/books/routes/billRoutes';
import { reverseSupplierRefund, allocateVendorCredit, getCreditBillOptions, reverseVendorCredit, postSupplierReturnCredit, supplierReturnRefund } from './domains/inventory/controllers/vendorCreditController';
import { reversePaymentMade } from './domains/books/controllers/paymentMadeController';
import { reverseBill } from './domains/inventory/controllers/billController';
import recurringBillRoutes from './domains/books/routes/recurringBillRoutes';
import paymentMadeRoutes from './domains/books/routes/paymentMadeRoutes';
import mileageExpenseRoutes from './domains/books/routes/mileageExpenseRoutes';
import itemRoutes from './domains/books/routes/itemRoutes';
import quoteRoutes from './domains/books/routes/quoteRoutes';
import salesOrderRoutes from './domains/books/routes/salesOrderRoutes';
import invoiceRoutes from './domains/books/routes/invoiceRoutes';
import recurringInvoiceRoutes from './domains/books/routes/recurringInvoiceRoutes';
import deliveryChallanRoutes from './domains/books/routes/deliveryChallanRoutes';
import paymentReceivedRoutes from './domains/books/routes/paymentReceivedRoutes';
import creditNoteRoutes from './domains/books/routes/creditNoteRoutes';
import vendorCreditRoutes from './domains/books/routes/vendorCreditRoutes';

dotenv.config();

connectDB();

const app = express();

// Disable weak ETag to eliminate 304 Not Modified caching issues across ERP APIs
app.set('etag', false);

const allowedOrigins = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',') 
  : ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175', 'http://localhost:3000', 'http://127.0.0.1:5173', 'http://127.0.0.1:5174', 'http://127.0.0.1:5175', 'http://127.0.0.1:3000', 'https://books.orinite.com'];
app.use(cors({
  origin: function (origin, callback) {
    const isLocalhost = origin && (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || /^http:\/\/192\.168\.\d+\.\d+(:\d+)?$/.test(origin));
    if (!origin || isLocalhost || allowedOrigins.includes(origin) || origin.endsWith('.orinite.com') || process.env.NODE_ENV !== 'production') {
      callback(null, true);
    } else {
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

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: { success: false, message: 'Too many requests, please try again later.' }
});
if (process.env.NODE_ENV === 'production') {
  app.use('/api/', apiLimiter);
}





const hrmsBackendUrl = process.env.HRMS_BACKEND_URL || 'http://127.0.0.1:3000';

// API Gateway / Reverse Proxy to HRMS Backend
const hrmsProxy = createProxyMiddleware({
  target: hrmsBackendUrl,
  changeOrigin: true,
});

export const extractSubdomainFromReq = (req: any): string | null => {
  const explicit = req.body?.subdomain || req.headers['x-subdomain'];
  if (explicit && typeof explicit === 'string' && explicit.trim()) {
    const clean = explicit.trim().toLowerCase();
    if (!['www', 'api', 'admin', 'app', 'localhost', 'books', 'billing', 'inventory'].includes(clean)) {
      return clean;
    }
  }
  const origin = (req.headers.origin as string) || (req.headers.referer as string);
  if (origin && typeof origin === 'string') {
    try {
      const parsed = new URL(origin);
      const host = parsed.hostname.toLowerCase();
      const parts = host.split('.');
      if (parts.length >= 3 && !['www', 'api', 'admin', 'app', 'localhost', 'books', 'billing', 'inventory'].includes(parts[0])) {
        return parts[0];
      }
    } catch (e) {}
  }
  const hostHeader = (req.headers.host as string) || '';
  if (hostHeader) {
    const cleanHost = hostHeader.split(':')[0].toLowerCase();
    const parts = cleanHost.split('.');
    if (parts.length >= 3 && !['www', 'api', 'admin', 'app', 'localhost', 'books', 'billing', 'inventory'].includes(parts[0])) {
      return parts[0];
    }
  }
  return null;
};

// Intercept login to extract token from cookie and send it in JSON body
app.post('/api/v1/employees/login', express.json(), async (req, res) => {
    const requestedSubdomain = extractSubdomainFromReq(req);
    let targetSubdomainTenant: any = null;
    if (requestedSubdomain) {
        try {
            targetSubdomainTenant = await mongoose.connection.collection('companyprofiles').findOne({
                subdomain: { $regex: new RegExp(`^${requestedSubdomain}$`, 'i') }
            });
        } catch (e) {}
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
                if (matchHrms) token = matchHrms[1];
                else if (matchOld) token = matchOld[1];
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
            if (!compObj && pCompId && mongoose.isValidObjectId(pCompId)) {
                const cp = await mongoose.connection.collection('companyprofiles').findOne({ _id: new mongoose.Types.ObjectId(pCompId) }).catch(() => null);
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
    } catch (err) {
        // Standalone DB fallback (requires password verification; never logs in passwordlessly)
        try {
            const rawEmail = (req.body.email || req.body.emailOrMobile || '').toLowerCase().trim();
            const rawPassword = typeof req.body.password === 'string' ? req.body.password : '';
            if (!rawEmail || !rawPassword) {
                return res.status(400).json({ success: false, message: 'Email and password are required' });
            }

            const escapedEmail = rawEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

            // TIER 1: Check Company Owner in companyprofiles
            const company = await mongoose.connection.collection('companyprofiles').findOne({ 
                email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') } 
            });

            let authenticatedUser: any = null;
            let targetCompany: any = null;
            let storedHash: string | undefined;

            if (company) {
                targetCompany = company;
                const companyIdStr = company._id.toString();
                const companyName = company.companyName || 'Workspace';
                const empRecord = await mongoose.connection.collection('employees').findOne({
                    email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') },
                    companyId: new mongoose.Types.ObjectId(companyIdStr),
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
            } else {
                // TIER 2: Check HRMS employees roster for staff login
                const employee = await mongoose.connection.collection('employees').findOne({ 
                    email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') } 
                });

                if (employee) {
                    const compId = employee.companyId ? new mongoose.Types.ObjectId(employee.companyId) : null;
                    targetCompany = compId ? await mongoose.connection.collection('companyprofiles').findOne({ _id: compId }) : null;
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

            if (!storedHash || !(await bcrypt.compare(rawPassword, storedHash))) {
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

            const secret = getJwtSecret();
            const token = jwt.sign(
                { 
                    _id: authenticatedUser._id, 
                    id: authenticatedUser.id, 
                    email: authenticatedUser.email, 
                    role: authenticatedUser.role, 
                    orgId: authenticatedUser.orgId,
                    companyId: authenticatedUser.companyId,
                    isWorkspaceOwner: authenticatedUser.isWorkspaceOwner,
                    isAdmin: authenticatedUser.isAdmin
                },
                secret,
                { expiresIn: '7d' }
            );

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
        } catch (dbErr: any) {
            console.error('[Auth Fallback Error]', dbErr);
            return res.status(500).json({ success: false, message: 'Authentication service unavailable' });
        }
    }
});

app.use('/api/v1/employees', createProxyMiddleware({ target: hrmsBackendUrl, changeOrigin: true, pathRewrite: (path: any, req: any) => (req as any).originalUrl, cookieDomainRewrite: { '*': '' }, onProxyRes: (proxyRes: any) => { const cookies = proxyRes.headers['set-cookie']; if (cookies) { proxyRes.headers['set-cookie'] = cookies.map((c: any) => c.replace(/SameSite=[a-zA-Z]+/i, '') + '; SameSite=None; Secure'); } } } as any));
app.use('/api/v1/superadmin/public', createProxyMiddleware({ target: hrmsBackendUrl, changeOrigin: true, pathRewrite: (path: any, req: any) => (req as any).originalUrl, cookieDomainRewrite: { '*': '' }, onProxyRes: (proxyRes: any) => { const cookies = proxyRes.headers['set-cookie']; if (cookies) { proxyRes.headers['set-cookie'] = cookies.map((c: any) => c.replace(/SameSite=[a-zA-Z]+/i, '') + '; SameSite=None; Secure'); } } } as any));
app.use('/api/v1/subscribe', createProxyMiddleware({ target: hrmsBackendUrl, changeOrigin: true, pathRewrite: (path: any, req: any) => (req as any).originalUrl, cookieDomainRewrite: { '*': '' }, onProxyRes: (proxyRes: any) => { const cookies = proxyRes.headers['set-cookie']; if (cookies) { proxyRes.headers['set-cookie'] = cookies.map((c: any) => c.replace(/SameSite=[a-zA-Z]+/i, '') + '; SameSite=None; Secure'); } } } as any));

app.post(['/api/v1/auth/spinny-login', '/api/v1/auth/dev-login'], express.json(), async (req, res) => {
    if (process.env.NODE_ENV !== 'development' || process.env.ENABLE_DEV_LOGIN !== 'true') {
        return res.status(403).json({ success: false, message: 'Dev login endpoint is disabled.' });
    }
    try {
        const email = String(req.body?.email || '').toLowerCase().trim();
        if (!email) {
            return res.status(400).json({ success: false, message: 'Email is required for development login' });
        }
        const employee = await mongoose.connection.collection('employees').findOne({ email });
        if (!employee) return res.status(404).json({ success: false, message: 'Employee not found' });

        const companyObjId = new mongoose.Types.ObjectId(employee.companyId);
        const company = await mongoose.connection.collection('companyprofiles').findOne({ _id: companyObjId });
        const companyName = company?.companyName || 'Workspace';

        const secret = getJwtSecret();
        const token = jwt.sign(
            { _id: employee._id.toString(), id: employee._id.toString(), email: employee.email, role: employee.role, orgId: employee.companyId.toString(), companyId: employee.companyId.toString() },
            secret,
            { expiresIn: '7d' }
        );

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
    } catch (err: any) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Read-only lifecycle contract is available to verified workspace members.
// It does not change platform subscriptions or replay financial history.
app.get('/api/v1/workspace/product-contract', verifyCapyngenToken, requireEntitlement, async (req: any, res: any, next: any) => {
    try {
        const orgId = String(req.org?._id || '');
        const actor = orgId ? await getWorkspaceActor(req, orgId) : null;
        if (!actor) return res.status(403).json({ success: false, message: 'Active workspace membership is required' });
        if (orgId !== String(req.tenant?.company?.id || '')) return res.status(403).json({ success: false, message: 'Workspace entitlement does not match the session' });
        res.setHeader('Cache-Control', 'private, no-store');
        return res.json({ success: true, data: workspaceProductContract(req.tenant) });
    } catch (error) { next(error); }
});

// Workspace Entitlement endpoint for Finance frontends (Books, Billing, Inventory)
app.get(['/api/me/workspace', '/api/v1/workspace/entitlements'], requireEntitlement, (req: any, res: any) => {
    return res.json({
        success: true,
        data: req.tenant || null
    });
});

app.get(
  [
    '/api/v1/books/me',
    '/v1/books/me',
    '/api/v1/billing/me',
    '/v1/billing/me',
    '/api/v1/inventory/me',
    '/v1/inventory/me',
  ],
  verifyCapyngenToken,
  async (req: any, res: any) => {
    try {
        const orgId = req.org?._id;
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Company context missing' });
        }
        let orgIdObj = null;
        try { orgIdObj = new mongoose.Types.ObjectId(orgId); } catch(e) {}

        const company = await mongoose.connection.collection('companyprofiles').findOne({
            $or: [
                ...(orgIdObj ? [{ _id: orgIdObj }] : []),
                { _id: orgId }
            ]
        });

        let subscription: any = (orgIdObj ? await mongoose.connection.collection('subscriptions').findOne({ companyId: orgIdObj }) : null) || 
                           (orgIdObj ? await mongoose.connection.collection('subscriptions').findOne({ orgId: orgIdObj }) : null) ||
                           await mongoose.connection.collection('subscriptions').findOne({ companyId: orgId }) || 
                           await mongoose.connection.collection('subscriptions').findOne({ orgId: orgId });

        let plan: any = null;
        if (subscription && subscription.planId) {
            let planIdObj = null;
            try { planIdObj = new mongoose.Types.ObjectId(subscription.planId); } catch(e) {}
            plan = (planIdObj ? await mongoose.connection.collection('plans').findOne({ _id: planIdObj }) : null) ||
                   await mongoose.connection.collection('plans').findOne({ _id: subscription.planId });
        }

        let entitlements = req.tenant || null;
        const extracted = extractSubdomainFromHost(resolveHost(req));
        const registeredSubdomain = typeof company?.subdomain === 'string' ? company.subdomain.trim().toLowerCase() : null;
        const subdomain = registeredSubdomain || extracted.subdomain;
        const currentProduct = normalizeEntitlementProduct(req.path.split('/').at(-2));
        if (subdomain && !['dev', 'localhost'].includes(subdomain)) {
            let merged;
            try {
                merged = await getMergedFinanceEntitlements(subdomain, currentProduct);
            } catch {
                return res.status(503).json({ success: false, message: 'Unable to refresh workspace products' });
            }
            if (![200, 403].includes(merged.status)) {
                return res.status(503).json({ success: false, message: 'Unable to resolve the workspace plan' });
            }
            entitlements = { ...merged.current, products: merged.products, entitled: merged.currentAllowed };
            const currentSubscription = merged.current?.subscription;
            const hasInventory = merged.products.includes('inventory');
            plan = {
                ...plan,
                name: currentSubscription?.planName || plan?.name,
                modules: merged.modules,
                featureKeys: merged.features.filter(key => hasInventory ||
                    (!key.startsWith('accounts-inventory') && !key.startsWith('accounts-reports-inventory'))),
            };
            subscription = {
                ...subscription,
                status: currentSubscription?.status || subscription?.status,
                accessLocked: merged.workspaceLocked,
                activeProducts: merged.products,
            };
        } else if (subscription) {
            subscription = {
                ...subscription,
                activeProducts: getActiveWorkspaceProducts(subscription.activeProducts ?? company?.activeProducts),
            };
        }

        let planQuota = { planName: plan?.name || 'Current Plan', quotas: [] as any[] };
        try {
            planQuota = await PlanQuotaService.getQuotaSummary(String(orgId));
        } catch {}

        const actor = await getWorkspaceActor(req, String(orgId));
        if (!actor) return res.status(403).json({ success: false, message: 'Workspace membership is not active' });
        const dataObj = {
            rolePermissions: actor.permissions, isAdmin: actor.isAdmin,
            subscription: subscription || null,
            plan: plan || null,
            planQuota,
            role: actor.role,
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
    } catch (err: any) {
        return res.status(500).json({ success: false, message: err.message });
    }
});

app.use(requestContextMiddleware);
// Original GST statement evidence can exceed the default 100 KB JSON limit.
// Keep the larger parser scoped to this workflow; service validation also caps original evidence at 1 MB.
app.use('/api/v1/books/tax-compliance/statements', express.json({
  limit: '4mb',
  verify: (req: any, _res, buf) => { req.rawBody = buf.toString('utf8'); }
}));
app.use(express.json({
  verify: (req: any, _res, buf) => {
    req.rawBody = buf.toString('utf8');
  }
}));
app.use(apiContract);

// Auto-detect Domain Source (Books, Billing, Inventory) for Cross-Product Data Integrity
// Sets req.body.source safely without altering business logic or overriding explicit source
app.use((req, res, next) => {
  try {
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body) && !req.body.source) {
      const url = req.originalUrl || req.url || '';
      const headerProduct = ((req.headers['x-app-target'] || req.headers['x-product']) as string || '').toLowerCase();

      if (headerProduct === 'billing' || url.includes('/api/v1/billing')) {
        req.body.source = 'billing';
      } else if (headerProduct === 'inventory' || url.includes('/api/v1/inventory')) {
        req.body.source = 'inventory';
      } else if (headerProduct === 'books' || url.includes('/api/v1/books')) {
        req.body.source = 'books';
      }
    }
  } catch (err) {
    // Fail-safe: Zero blocking on any API call
  }
  next();
});

// Core public/authentication and context-backed organization/RBAC routes.
app.use('/api/v1/organizations', verifyCapyngenToken, loadRbacContext, orgRoutes);
app.use('/api/v1/rbac', verifyCapyngenToken, requireEntitlement, loadRbacContext, dynamicPlanQuotaInterceptor, rbacRoutes);
app.use('/api/v1/approvals', verifyCapyngenToken, loadRbacContext, approvalRoutes);
app.use('/api/v1/books/approvals', verifyCapyngenToken, requireEntitlement, requireProduct('accounts'), requireWorkspaceProductAccess('accounts'), loadRbacContext, approvalRoutes);

// User & Settings Compatibility Routes
app.post('/api/v1/settings/users/books-only-user', verifyCapyngenToken, loadRbacContext, requireSettingsPermission('settings', 'users', 'create'), dynamicPlanQuotaInterceptor, inviteUser);
app.patch('/api/v1/settings/users/:id/books-role', verifyCapyngenToken, loadRbacContext, requireSettingsPermission('settings', 'users', 'edit'), assignEmployeeRole);
app.get('/api/v1/settings/users', verifyCapyngenToken, loadRbacContext, requireSettingsPermission('settings', 'users', 'view'), getOrganizationUsers);
app.post('/api/v1/books/admin/purge-test-data', verifyCapyngenToken, loadRbacContext, purgeCompanyTestData);

// Routes
import uploadRoutes from './routes/uploadRoutes';
import integrationRoutes from './routes/integrationRoutes';
import erpV3Routes from './routes/erpV3Routes';
import './domains/books/listeners/journalListeners';
import './domains/inventory/listeners/stockListeners';
import './domains/billing/listeners/quoteListeners';
app.use('/api/v1/upload', uploadRoutes);
app.use('/api/v1/integration', integrationRoutes);
app.use('/api/v1/integrations', integrationRoutes);
app.use('/api/v1/portal', customerPortalRoutes);
app.use('/api/v1/erp', verifyCapyngenToken, requireEntitlement, loadRbacContext, erpV3Routes);
// Fetch user subscription data without blocking it
app.get('/api/v1/books/debug-me', verifyCapyngenToken, async (req: any, res: any) => { 
    try {
        const orgId = req.org?._id; 
        const company = await mongoose.connection.collection('companyprofiles').findOne({ _id: new mongoose.Types.ObjectId(orgId) }); 
        
        const allSubsByCompanyId = await mongoose.connection.collection('subscriptions').find({ companyId: new mongoose.Types.ObjectId(orgId) }).toArray();
        const allSubsByOrgId = await mongoose.connection.collection('subscriptions').find({ orgId: new mongoose.Types.ObjectId(orgId) }).toArray();
        const allSubsByStringCompanyId = await mongoose.connection.collection('subscriptions').find({ companyId: orgId }).toArray();

        res.json({ 
            orgIdFromToken: orgId,
            companyProfileFound: !!company,
            companySubscriptionId: company?.subscriptionId,
            subsFoundByCompanyIdObj: allSubsByCompanyId.length,
            subsFoundByOrgIdObj: allSubsByOrgId.length,
            subsFoundByCompanyIdStr: allSubsByStringCompanyId.length
        }); 
    } catch(err: any) {
        res.json({ error: err.message });
    }
  });
app.use('/api/v1/books', verifyCapyngenToken, requireEntitlement, requireProduct('accounts'), requireWorkspaceProductAccess('accounts'), requireBooksSubscription, dynamicPlanQuotaInterceptor);
app.use('/api/v1/billing', verifyCapyngenToken, requireEntitlement, requireProduct('billing'), requireWorkspaceProductAccess('billing'), dynamicPlanQuotaInterceptor);
app.use('/api/v1/inventory', verifyCapyngenToken, requireEntitlement, requireProduct('inventory'), requireWorkspaceProductAccess('inventory'), dynamicPlanQuotaInterceptor);

app.get(['/api/v1/books/plan-quotas', '/api/v1/billing/plan-quotas', '/api/v1/inventory/plan-quotas'], verifyCapyngenToken, async (req: any, res: any) => {
  try {
    const orgId = req.org?._id || req.org?.id || '';
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Company context missing' });
    const summary = await PlanQuotaService.getQuotaSummary(String(orgId));
    return res.json({ success: true, data: summary });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.get(['/api/v1/books/notifications', '/api/v1/billing/notifications', '/api/v1/inventory/notifications'], verifyCapyngenToken, async (req: any, res: any) => {
  try {
    const orgId = req.org?._id || req.org?.id || '';
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Company context missing' });
    const userId = String(req.user?._id || req.user?.id || req.user?.email || '');
    const roleName = String(req.user?.role || req.user?.roleName || '');
    const data = await NotificationService.getForUser(String(orgId), userId, roleName);
    return res.json({ success: true, data });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.patch(['/api/v1/books/notifications/:id/read', '/api/v1/billing/notifications/:id/read', '/api/v1/inventory/notifications/:id/read'], verifyCapyngenToken, async (req: any, res: any) => {
  try {
    const orgId = req.org?._id || req.org?.id || '';
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Company context missing' });
    const userId = String(req.user?._id || req.user?.id || req.user?.email || '');
    const updated = await NotificationService.markAsRead(String(orgId), String(req.params.id), userId);
    if (!updated) return res.status(404).json({ success: false, message: 'Notification not found' });
    return res.json({ success: true, data: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post(['/api/v1/books/notifications/read-all', '/api/v1/billing/notifications/read-all', '/api/v1/inventory/notifications/read-all'], verifyCapyngenToken, async (req: any, res: any) => {
  try {
    const orgId = req.org?._id || req.org?.id || '';
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Company context missing' });
    const userId = String(req.user?._id || req.user?.id || req.user?.email || '');
    await NotificationService.markAllAsRead(String(orgId), userId);
    return res.json({ success: true, message: 'All notifications marked as read' });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
});
app.use('/api/v1/books/items', requireFeature('accounts-items-directory'), booksItemRoutes);
app.use('/api/v1/books/inventory-adjustments', requireProduct('inventory'), requireFeature('accounts-items-inventory-adjustments'), booksInventoryAdjustmentRoutes);
app.use(['/api/v1/books/sales/customers', '/api/v1/books/customers'], requireFeature('accounts-sales-customers'), customerRoutes);
app.use(['/api/v1/books/purchases/vendors', '/api/v1/books/vendors'], requireFeature('accounts-purchases-vendors'), vendorRoutes);
app.use('/api/v1/books/purchases/expenses', requireFeature('accounts-purchases-expenses'), expenseRoutes);
app.use('/api/v1/books/purchases/recurring-expenses', requireFeature('accounts-purchases-recurring-expenses'), recurringExpenseRoutes);
app.use('/api/v1/books/purchases/purchase-orders', requireFeature('accounts-purchases-purchase-orders'), purchaseOrderRoutes);
app.post('/api/v1/books/purchases/bills/:id/reverse', requireFeature('accounts-purchases-bills'), reverseBill);
app.use('/api/v1/books/purchases/bills', requireFeature('accounts-purchases-bills'), billRoutes);
app.use('/api/v1/books/purchases/recurring-bills', requireFeature('accounts-purchases-recurring-bills'), recurringBillRoutes);
app.post('/api/v1/books/purchases/payments-made/:id/reverse', requireFeature('accounts-purchases-payments-made'), reversePaymentMade);
app.use('/api/v1/books/purchases/payments-made', requireFeature('accounts-purchases-payments-made'), paymentMadeRoutes);
app.use('/api/v1/books/purchases/mileage', requireFeature('accounts-purchases-mileage'), mileageExpenseRoutes);
app.get('/api/v1/books/purchases/vendor-credits/:id/allocations', requireFeature('accounts-purchases-vendor-credits'), getCreditBillOptions);
app.post('/api/v1/books/purchases/vendor-credits/:id/allocations', requireFeature('accounts-purchases-vendor-credits'), allocateVendorCredit);
app.post('/api/v1/books/purchases/vendor-credits/:id/reverse', requireFeature('accounts-purchases-vendor-credits'), reverseVendorCredit);
app.post('/api/v1/books/purchases/vendor-credits/:id/post-supplier-return', requireFeature('accounts-purchases-vendor-credits'), postSupplierReturnCredit);
app.get('/api/v1/books/purchases/vendor-credits/:id/return-refund', requireFeature('accounts-purchases-vendor-credits'), supplierReturnRefund);
app.post('/api/v1/books/purchases/vendor-credits/:id/return-refund', requireFeature('accounts-purchases-vendor-credits'), supplierReturnRefund);
app.post('/api/v1/books/purchases/vendor-credits/:id/return-refund/reverse', requireFeature('accounts-purchases-vendor-credits'), reverseSupplierRefund);
app.use('/api/v1/books/purchases/vendor-credits', requireFeature('accounts-purchases-vendor-credits'), vendorCreditRoutes);
app.use('/api/v1/books/sales/quotes', requireFeature('accounts-sales-quotes'), quoteRoutes);
app.use('/api/v1/books/sales/sales-orders', requireFeature('accounts-sales-sales-orders'), salesOrderRoutes);
app.use('/api/v1/books/sales/invoices', requireFeature('accounts-sales-invoices'), invoiceRoutes);
app.use('/api/v1/books/sales/recurring-invoices', requireFeature('accounts-sales-recurring-invoices'), recurringInvoiceRoutes);
app.use('/api/v1/books/sales/delivery-challans', requireFeature('accounts-sales-delivery-challans'), deliveryChallanRoutes);
app.use('/api/v1/books/sales/payments-received', requireFeature('accounts-sales-payments-received'), paymentReceivedRoutes);
app.use('/api/v1/books/sales/credit-notes', requireFeature('accounts-sales-credit-notes'), creditNoteRoutes);

// Books routers declared in the source
app.use('/api/v1/books/dashboard', booksDashboardRoutes);
app.use('/api/v1/books/inventory/machines', requireProduct('inventory'), machineRoutes);
app.use('/api/v1/books/inventory/routings', requireProduct('inventory'), routingRoutes);
app.use('/api/v1/books/inventory/work-orders', requireProduct('inventory'), workOrderRoutes);
app.use('/api/v1/books/inventory/mrp', requireProduct('inventory'), mrpPlanningRoutes);
app.use('/api/v1/books/inventory/ai', requireProduct('inventory'), aiInventoryRoutes);
app.use('/api/v1/books/inventory/warehouses', requireProduct('inventory'), warehouseRoutes);
app.use('/api/v1/books/inventory/transfer-orders', requireProduct('inventory'), transferOrderRoutes);
app.use('/api/v1/books/inventory/shipments', requireProduct('inventory'), shipmentRoutes);
app.use('/api/v1/books/inventory/packages', requireProduct('inventory'), packageRoutes);
app.use('/api/v1/inventory/packages', packageRoutes);
app.use('/api/v1/inventory/items', booksItemRoutes);
app.use('/api/v1/inventory/cost-accounting', inventoryCostAccountingRoutes);
app.use('/api/v1/books/inventory/landed-costs', requireProduct('inventory'), requireFeature('accounts-inventory-landed-costs'), landedCostRoutes);
app.use('/api/v1/inventory/inventory/landed-costs', requireProduct('inventory'), requireFeature('inventory-ops-landed-costs'), landedCostRoutes);
app.use('/api/v1/books/inventory/cycle-counts', requireProduct('inventory'), cycleCountRoutes);
app.use('/api/v1/inventory/delivery-challans', deliveryChallanRoutes);
app.use(['/api/v1/books/chart-of-accounts', '/api/v1/books/accountant/chart-of-accounts', '/api/v1/books/accounts'], chartOfAccountRoutes);
app.use('/api/v1/books/dimensions', dimensionRoutes);
app.use('/api/v1/books/branches', branchRoutes);
app.use('/api/v1/books/fiscal-calendars', fiscalCalendarRoutes);
app.use('/api/v1/books/inter-company', interCompanyRoutes);

app.use('/api/v1/books/ai', aiRoutes);
app.use(['/api/v1/books/journals', '/api/v1/books/accountant/journals'], journalRoutes);
app.use(['/api/v1/books/recurring-journals', '/api/v1/books/accountant/recurring-journals'], recurringJournalRoutes);
app.use(['/api/v1/books/reconciliation', '/api/v1/books/banking/reconciliation'], requireFeature('accounts-banking-reconciliation'), reconciliationRoutes);
app.use('/api/v1/books/banking/accounts', requireFeature('accounts-banking-accounts'), bankAccountRoutes);
app.get('/api/v1/books/banking/feeds', requireFeature('accounts-banking-reconciliation'), getReconciliationFeeds);
app.get('/api/v1/books/banking/transactions', requireFeature('accounts-banking-accounts'), getBankTransactions);
app.use(['/api/v1/books/banking/rules', '/api/v1/books/banking-rules'], requireFeature('accounts-banking-rules'), bankingRuleRoutes);
app.use('/api/v1/books/banking/transfers', requireFeature('accounts-banking-accounts'), bankTransferRoutes);
app.use('/api/v1/books/accountant/opening-balances', requireFeature('accounts-accountant-chart-of-accounts'), openingBalanceRoutes);
app.use('/api/v1/books/treasury', treasuryForecastRoutes);
app.use('/api/v1/books/tax-compliance', gstComplianceRoutes);
app.use(['/api/v1/books/source-tax', '/api/v1/billing/source-tax', '/api/v1/inventory/source-tax'], sourceTaxRoutes);
app.use('/api/v1/books/closing', yearEndClosingRoutes);
app.use('/api/v1/books/taxes', taxRoutes);
app.use('/api/v1/books/fixed-assets', fixedAssetRoutes);
app.use(['/api/v1/books/budgets', '/api/v1/books/accountant/budgets'], budgetRoutes);
app.use('/api/v1/books/currency-adjustments', currencyAdjustmentRoutes);
app.use(['/api/v1/books/projects', '/api/v1/books/time-tracking/projects'], projectRoutes);
app.use(['/api/v1/books/time-entries', '/api/v1/books/time-tracking/timesheet', '/api/v1/books/time-tracking/time-entries'], timeEntryRoutes);
app.use(['/api/v1/books/transaction-locks', '/api/v1/books/accountant/transaction-locking', '/api/v1/books/accountant/transaction-locks'], transactionLockRoutes);
app.use(['/api/v1/books/audit-trail', '/api/v1/books/accountant/audit-trail'], auditLogRoutes);
app.use('/api/v1/books/reports', reportsRoutes);
app.use('/api/v1/books/hrms/employees', employeeRoutes);
app.use('/api/v1/books/hrms/attendance', attendanceRoutes);
app.use('/api/v1/books/hrms/leaves', leaveRoutes);
app.use('/api/v1/books/hrms/salary-structures', salaryStructureRoutes);
app.use('/api/v1/books/hrms/payroll', payrollRoutes);
app.use('/api/v1/books/hrms/expense-claims', employeeExpenseClaimRoutes);
app.use('/api/v1/books/hrms/reports', hrmsReportsRoutes);
app.use('/api/v1/books/documents', require('./domains/books/routes/documentRoutes').default);
app.use('/api/v1/billing/documents', verifyCapyngenToken, requireFeature('billing-documents'), require('./domains/books/routes/documentRoutes').default);
app.use('/api/v1/inventory/documents', verifyCapyngenToken, requireFeature('inventory-documents'), require('./domains/books/routes/documentRoutes').default);

// Capped Billing Routes
app.use('/api/v1/billing/dashboard', verifyCapyngenToken, requireFeature('billing-dashboard-home'), billingDashboardRoutes);
app.use(['/api/v1/billing/customers', '/api/v1/billing/sales/customers'], verifyCapyngenToken, requireFeature('billing-sales-customers'), billingCustomerRoutes);
app.use('/api/v1/billing/items', verifyCapyngenToken, billingItemRoutes);
app.use('/api/v1/billing/plans', verifyCapyngenToken, billingPlanRoutes);
app.use('/api/v1/billing/addons', verifyCapyngenToken, require('./domains/billing/routes/addonRoutes').default);
app.use('/api/v1/billing/coupons', verifyCapyngenToken, require('./domains/billing/routes/couponRoutes').default);
app.use('/api/v1/billing/pricing-widgets', verifyCapyngenToken, require('./domains/billing/routes/pricingWidgetRoutes').default);
app.use(['/api/v1/billing/sales/subscriptions', '/api/v1/billing/subscriptions', '/api/v1/billing/sales/recurring-invoices', '/api/v1/billing/recurring-invoices'], verifyCapyngenToken, recurringInvoiceRoutes);
app.use(['/api/v1/billing/sales/quotes', '/api/v1/billing/quotes'], verifyCapyngenToken, quoteRoutes);
app.use(['/api/v1/billing/sales/invoices', '/api/v1/billing/invoices'], verifyCapyngenToken, invoiceRoutes);
app.use('/api/v1/billing/payments', verifyCapyngenToken, paymentReceivedRoutes);
app.use('/api/v1/billing/sales/payments-received', verifyCapyngenToken, paymentReceivedRoutes);
app.use('/api/v1/billing/sales/delivery-challans', verifyCapyngenToken, deliveryChallanRoutes);
app.use('/api/v1/billing/delivery-challans', verifyCapyngenToken, deliveryChallanRoutes);
app.use('/api/v1/billing/purchases/vendors', verifyCapyngenToken, vendorRoutes);
app.use('/api/v1/billing/vendors', verifyCapyngenToken, vendorRoutes);
app.use('/api/v1/billing/purchases/bills', verifyCapyngenToken, billRoutes);
app.use('/api/v1/billing/bills', verifyCapyngenToken, billRoutes);
app.use('/api/v1/billing/purchases/recurring-bills', verifyCapyngenToken, recurringBillRoutes);
app.use('/api/v1/billing/purchases/purchase-orders', verifyCapyngenToken, purchaseOrderRoutes);
app.use('/api/v1/billing/purchases/payments-made', verifyCapyngenToken, paymentMadeRoutes);
app.use('/api/v1/billing/purchases/vendor-credits', verifyCapyngenToken, vendorCreditRoutes);
app.use('/api/v1/billing/purchases/expenses', verifyCapyngenToken, expenseRoutes);
app.use('/api/v1/billing/purchases/recurring-expenses', verifyCapyngenToken, recurringExpenseRoutes);
app.use('/api/v1/billing/purchases/mileage', verifyCapyngenToken, mileageExpenseRoutes);
app.use('/api/v1/billing/branches', verifyCapyngenToken, branchRoutes);
app.use('/api/v1/billing/dimensions', verifyCapyngenToken, dimensionRoutes);
app.use('/api/v1/billing/chart-of-accounts', verifyCapyngenToken, chartOfAccountRoutes);
app.use(['/api/v1/billing/journals', '/api/v1/billing/accountant/journals'], verifyCapyngenToken, journalRoutes);
app.use('/api/v1/billing/currency-adjustments', verifyCapyngenToken, currencyAdjustmentRoutes);
app.use('/api/v1/billing/time-entries', verifyCapyngenToken, timeEntryRoutes);
app.use('/api/v1/billing/time-tracking/time-entries', verifyCapyngenToken, timeEntryRoutes);
app.use('/api/v1/billing/expenses/recurring', verifyCapyngenToken, recurringExpenseRoutes);
app.use('/api/v1/billing/expenses', verifyCapyngenToken, expenseRoutes);
app.use('/api/v1/billing/time-tracking/projects', verifyCapyngenToken, projectRoutes);
app.use('/api/v1/billing/time-tracking/timesheet', verifyCapyngenToken, timeEntryRoutes);
app.use('/api/v1/billing/sales/credit-notes', verifyCapyngenToken, creditNoteRoutes);
app.use('/api/v1/billing/events', verifyCapyngenToken, require('./domains/billing/routes/webhookLifecycleRoutes').default);
app.use('/api/v1/billing/reports', verifyCapyngenToken, billingReportsRoutes, reportsRoutes);
app.use('/api/v1/billing/apps/zoho-payments', verifyCapyngenToken, (_req, res) => res.status(410).json({ success: false, message: 'Online payment gateways are not supported. Record actual receipts through the manual payment workflow.' }));
app.get('/api/v1/billing/quick-guide', (req, res) => res.json({ success: true, message: 'Billing Quick Guide Active', completedSteps: 4, totalSteps: 6 }));

// Inventory Domain Direct Mounts (matching the Inventory Sidebar Navigation)
app.use('/api/v1/inventory/warehouses', warehouseRoutes);
app.use('/api/v1/inventory/transfer-orders', transferOrderRoutes);
app.use('/api/v1/inventory/shipments', shipmentRoutes);
app.use(['/api/v1/inventory/sales/sales-orders', '/api/v1/billing/sales-orders', '/api/v1/billing/sales/sales-orders'], salesOrderRoutes);
app.use('/api/v1/inventory/sales/delivery-challans', deliveryChallanRoutes);
app.use(['/api/v1/inventory/sales/customers', '/api/v1/inventory/customers'], customerRoutes);
app.use(['/api/v1/inventory/sales/returns', '/api/v1/inventory/returns'], salesReturnRoutes);
app.use(['/api/v1/books/inventory/sales/returns', '/api/v1/books/sales/returns'], requireProduct('inventory'), salesReturnRoutes);
app.use(['/api/v1/inventory/fulfillment', '/api/v1/inventory/fulfillment-orders'], fulfillmentOrderRoutes);
app.use('/api/v1/inventory/purchases/purchase-orders', purchaseOrderRoutes);
app.use(['/api/v1/inventory/purchases/receives', '/api/v1/inventory/purchase-receives'], purchaseReceiveRoutes);
app.use(['/api/v1/inventory/purchases/vendors', '/api/v1/inventory/vendors'], vendorRoutes);
app.use(['/api/v1/inventory/purchases/bills', '/api/v1/inventory/bills'], billRoutes);
app.use(['/api/v1/inventory/purchases/vendor-credits', '/api/v1/inventory/vendor-credits'], vendorCreditRoutes);
app.use(['/api/v1/inventory/purchases/expenses', '/api/v1/inventory/expenses'], expenseRoutes);
app.use(['/api/v1/inventory/purchases/payments-made', '/api/v1/inventory/payments-made'], paymentMadeRoutes);
app.use('/api/v1/inventory/purchases/recurring-bills', recurringBillRoutes);
app.use('/api/v1/inventory/purchases/recurring-expenses', recurringExpenseRoutes);
app.use('/api/v1/inventory/purchases/mileage', mileageExpenseRoutes);
app.use(['/api/v1/inventory/sales/invoices', '/api/v1/inventory/invoices'], invoiceRoutes);
app.use(['/api/v1/inventory/sales/quotes', '/api/v1/inventory/quotes'], quoteRoutes);
app.use(['/api/v1/inventory/sales/credit-notes', '/api/v1/inventory/credit-notes'], creditNoteRoutes);
app.use(['/api/v1/inventory/sales/payments-received', '/api/v1/inventory/payments-received'], paymentReceivedRoutes);
app.use(['/api/v1/inventory/sales/recurring-invoices', '/api/v1/inventory/sales/subscriptions', '/api/v1/inventory/subscriptions'], recurringInvoiceRoutes);
app.use('/api/v1/inventory/ai', aiInventoryRoutes);
app.use('/api/v1/inventory/branches', branchRoutes);
app.use('/api/v1/inventory/dimensions', dimensionRoutes);
app.use('/api/v1/inventory/chart-of-accounts', chartOfAccountRoutes);
app.use(['/api/v1/inventory/journals', '/api/v1/inventory/accountant/journals'], journalRoutes);
app.use('/api/v1/inventory/currency-adjustments', currencyAdjustmentRoutes);
app.use(['/api/v1/inventory/time-entries', '/api/v1/inventory/time-tracking/time-entries', '/api/v1/inventory/time-tracking/timesheet'], timeEntryRoutes);
app.use('/api/v1/inventory/time-tracking/projects', projectRoutes);
app.use('/api/v1/inventory/work-orders', workOrderRoutes);
app.use('/api/v1/inventory/mrp', mrpPlanningRoutes);
app.use('/api/v1/inventory/routings', routingRoutes);
app.use('/api/v1/inventory/machines', machineRoutes);
app.use('/api/v1/inventory/ai-insights', aiInventoryRoutes);
app.use('/api/v1/inventory/reports', inventoryReportsRoutes, reportsRoutes);
app.use('/api/v1/inventory/dashboard', booksDashboardRoutes);
app.use('/api/v1/inventory/inventory/adjustments', requireFeature('inventory-ops-adjustments'), booksInventoryAdjustmentRoutes);
app.use('/api/v1/inventory/inventory/cycle-counts', requireFeature('inventory-ops-adjustments'), cycleCountRoutes);
app.use(['/api/v1/inventory/inventory/move-orders', '/api/v1/inventory/move-orders'], moveOrderRoutes);
app.use(['/api/v1/inventory/inventory/putaways', '/api/v1/inventory/putaways'], putawayRoutes);
app.get('/api/v1/inventory/quick-guide', (req, res) => res.json({ success: true, message: 'Inventory Quick Guide Active', completedSteps: 5, totalSteps: 8 }));
app.get('/api/v1/books/quick-guide', (req, res) => res.json({ success: true, message: 'Books Quick Guide Active', completedSteps: 4, totalSteps: 7 }));

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ success: true, message: 'Backend is healthy' });
});


// Error Handling
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  startSubscriptionRenewalWorker();
  startWebhookOutboxWorker();
});

export default app;










