"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireFeature = exports.requireBooksSubscription = exports.verifyCapyngenToken = exports.getJwtSecret = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const mongoose_1 = __importDefault(require("mongoose"));
const context_1 = require("../../context");
const getJwtSecret = () => {
    const secret = process.env.ACCESS_TOKEN_SECRET;
    if (!secret) {
        throw new Error('Server configuration error: ACCESS_TOKEN_SECRET environment variable is required.');
    }
    return secret;
};
exports.getJwtSecret = getJwtSecret;
const verifyCapyngenToken = async (req, res, next) => {
    try {
        let token = '';
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        }
        else if (req.headers.cookie) {
            const matchHrms = req.headers.cookie.match(/accessToken_hrms=([^;]+)/);
            const matchOld = req.headers.cookie.match(/(?:^|;\s*)accessToken=([^;]+)/);
            if (matchHrms)
                token = matchHrms[1];
            else if (matchOld)
                token = matchOld[1];
        }
        if (!token) {
            return res.status(401).json({ success: false, message: 'Access Denied: Missing Capyngen Token' });
        }
        const secret = (0, exports.getJwtSecret)();
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        // Fetch Employee from HRMS collection (Cross-collection read)
        let employeeDoc = null;
        if (mongoose_1.default.isValidObjectId(decoded._id || decoded.id)) {
            employeeDoc = await mongoose_1.default.connection.collection('employees').findOne({
                _id: new mongoose_1.default.Types.ObjectId(decoded._id || decoded.id)
            });
        }
        // TIER 2 FALLBACK: Search by email if decoded._id is company ID or not directly the employee ObjectId
        if (!employeeDoc && decoded.email) {
            employeeDoc = await mongoose_1.default.connection.collection('employees').findOne({
                email: decoded.email.toLowerCase().trim()
            });
        }
        // TIER 3 FALLBACK: Search by companyId / orgId for company owner / admin
        if (!employeeDoc && (decoded.companyId || decoded.orgId)) {
            const compIdStr = (decoded.companyId || decoded.orgId).toString();
            if (mongoose_1.default.isValidObjectId(compIdStr)) {
                employeeDoc = await mongoose_1.default.connection.collection('employees').findOne({
                    companyId: new mongoose_1.default.Types.ObjectId(compIdStr)
                });
            }
        }
        if (!employeeDoc) {
            return res.status(401).json({ success: false, message: 'User not found in Capyngen Ecosystem' });
        }
        req.user = {
            _id: employeeDoc._id.toString(),
            role: employeeDoc.role || decoded.role || 'Employee',
            email: employeeDoc.email || decoded.email,
            designation: employeeDoc.designation ? employeeDoc.designation.toString() : undefined,
            isWorkspaceOwner: Boolean(employeeDoc.isWorkspaceOwner || decoded.isWorkspaceOwner),
        };
        const resolvedCompanyId = (employeeDoc.companyId ||
            employeeDoc.orgId ||
            decoded.companyId ||
            decoded.orgId ||
            '').toString();
        if (!resolvedCompanyId) {
            return res.status(401).json({ success: false, message: 'Missing Organization context for authenticated user' });
        }
        req.org = {
            _id: resolvedCompanyId
        };
        // Multi-tenant Subdomain Isolation Enforcement
        let requestSubdomain = req.headers['x-subdomain'] || '';
        if (!requestSubdomain) {
            const origin = req.headers.origin || req.headers.referer || '';
            if (origin) {
                try {
                    const host = new URL(origin).hostname.toLowerCase();
                    const parts = host.split('.');
                    if (parts.length >= 3 && !['www', 'api', 'admin', 'app', 'localhost', 'books', 'billing', 'inventory'].includes(parts[0])) {
                        requestSubdomain = parts[0];
                    }
                }
                catch { }
            }
        }
        if (!requestSubdomain && req.headers.host) {
            const cleanHost = (req.headers.host || '').split(':')[0].toLowerCase();
            const parts = cleanHost.split('.');
            if (parts.length >= 3 && !['www', 'api', 'admin', 'app', 'localhost', 'books', 'billing', 'inventory'].includes(parts[0])) {
                requestSubdomain = parts[0];
            }
        }
        if (requestSubdomain) {
            const cleanSub = requestSubdomain.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const targetTenant = await mongoose_1.default.connection.collection('companyprofiles').findOne({
                subdomain: { $regex: new RegExp(`^${cleanSub}$`, 'i') }
            });
            if (targetTenant && targetTenant._id.toString() !== resolvedCompanyId) {
                return res.status(403).json({
                    success: false,
                    message: `Tenant Isolation Violation: Active session belongs to a different workspace. Please switch to ${targetTenant.companyName || requestSubdomain} workspace.`
                });
            }
        }
        // Bind orgId & userId into AsyncLocalStorage even for routes without loadRbacContext
        const existingCtx = context_1.requestContext.getStore();
        if (existingCtx) {
            existingCtx.orgId = resolvedCompanyId;
            existingCtx.userId = req.user._id;
            return next();
        }
        return context_1.requestContext.run({ orgId: resolvedCompanyId, userId: req.user._id }, next);
    }
    catch (err) {
        console.error('HRMS Auth Error:', err);
        return res.status(401).json({ success: false, message: 'Invalid or Expired Capyngen Session' });
    }
};
exports.verifyCapyngenToken = verifyCapyngenToken;
const requireBooksSubscription = async (req, res, next) => {
    try {
        const orgId = req.org?._id;
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Missing Organization context' });
        const orgObjectId = mongoose_1.default.Types.ObjectId.isValid(orgId) ? new mongoose_1.default.Types.ObjectId(orgId) : orgId;
        const company = await mongoose_1.default.connection.collection('companyprofiles').findOne({
            $or: [{ _id: orgObjectId }, { _id: orgId.toString() }]
        });
        if (!company)
            return res.status(404).json({ success: false, message: 'Company Profile missing' });
        return next();
    }
    catch (err) {
        console.error('Subscription Check Error:', err);
        return res.status(500).json({ success: false, message: 'Subscription verification failed' });
    }
};
exports.requireBooksSubscription = requireBooksSubscription;
const FEATURE_KEY_EQUIVALENTS = {
    'accounts-items-directory': ['accounts-items-list', 'accounts-items-directory', 'inventory-items-list'],
    'accounts-items-list': ['accounts-items-list', 'accounts-items-directory', 'inventory-items-list'],
    'accounts-items-inventory-adjustments': ['accounts-inventory-adjustments', 'accounts-inventory-inventory-adjustments', 'accounts-items-inventory-adjustments', 'inventory-ops-adjustments'],
    'accounts-inventory-inventory-adjustments': ['accounts-inventory-adjustments', 'accounts-inventory-inventory-adjustments', 'accounts-items-inventory-adjustments', 'inventory-ops-adjustments'],
    'accounts-inventory-adjustments': ['accounts-inventory-adjustments', 'accounts-inventory-inventory-adjustments', 'accounts-items-inventory-adjustments', 'inventory-ops-adjustments'],
    'accounts-sales-customers': ['accounts-sales-customers', 'inventory-fulfillment-customers', 'billing-customers', 'billing-sales-customers'],
    'accounts-sales-quotes': ['accounts-sales-quotes', 'billing-sales-quotes', 'billing-quotes'],
    'accounts-sales-invoices': ['accounts-sales-invoices', 'billing-sales-invoices', 'billing-invoices'],
    'accounts-sales-credit-notes': ['accounts-sales-credit-notes', 'billing-sales-credit-notes', 'billing-credit-notes'],
    'accounts-sales-payments-received': ['accounts-sales-payments-received', 'billing-payments-received', 'billing-payments-payments-received'],
    'accounts-sales-sales-orders': ['accounts-sales-sales-orders', 'inventory-fulfillment-sales-orders', 'inventory-sales-orders'],
    'accounts-sales-delivery-challans': ['accounts-sales-delivery-challans', 'inventory-fulfillment-delivery-challans', 'inventory-delivery-challans'],
    'accounts-purchases-vendors': ['accounts-purchases-vendors', 'inventory-procurement-vendors', 'inventory-vendors'],
    'accounts-purchases-purchase-orders': ['accounts-purchases-purchase-orders', 'inventory-procurement-purchase-orders', 'inventory-purchase-orders'],
    'accounts-purchases-bills': ['accounts-purchases-bills', 'inventory-procurement-bills', 'billing-bills'],
    'accounts-purchases-expenses': ['accounts-purchases-expenses', 'billing-expenses-list', 'billing-expenses-expenses-list'],
    'accounts-purchases-vendor-credits': ['accounts-purchases-vendor-credits', 'inventory-procurement-vendor-credits'],
    'billing-sales-customers': ['billing-customers', 'billing-sales-customers'],
    'billing-customers': ['billing-customers', 'billing-sales-customers'],
    'billing-payments-payments-received': ['billing-payments-received', 'billing-payments-payments-received'],
    'billing-payments-received': ['billing-payments-received', 'billing-payments-payments-received'],
    'billing-expenses-expenses-list': ['billing-expenses-list', 'billing-expenses-expenses-list'],
    'billing-expenses-list': ['billing-expenses-list', 'billing-expenses-expenses-list'],
    'billing-expenses-recurring-expenses': ['billing-expenses-recurring', 'billing-expenses-recurring-expenses'],
    'billing-expenses-recurring': ['billing-expenses-recurring', 'billing-expenses-recurring-expenses'],
};
const requireFeature = (requiredFeature) => {
    return async (req, res, next) => {
        try {
            if (process.env.NODE_ENV === 'development')
                return next();
            const candidates = FEATURE_KEY_EQUIVALENTS[requiredFeature] || [requiredFeature];
            // Enforce subscription lock first
            const tenant = req.tenant;
            if (tenant?.subscription?.locked) {
                return res.status(403).json({ success: false, message: 'Workspace subscription is locked' });
            }
            // Check live Entitlements attached by requireEntitlement middleware first
            const tenantFeatures = tenant?.features || [];
            if (tenantFeatures.length > 0) {
                if (tenantFeatures.includes('*') ||
                    tenantFeatures.includes('all') ||
                    candidates.some((k) => tenantFeatures.includes(k))) {
                    return next();
                }
            }
            const orgId = req.org?._id;
            if (!orgId)
                return res.status(401).json({ success: false, message: 'Missing Organization context' });
            const user = req.user;
            const role = (user?.role || '').toLowerCase();
            if (['admin', 'owner', 'superadmin', 'super_admin', 'hradmin', 'hr_admin'].includes(role)) {
                return next();
            }
            const orgObjectId = mongoose_1.default.Types.ObjectId.isValid(orgId) ? new mongoose_1.default.Types.ObjectId(orgId) : orgId;
            const company = await mongoose_1.default.connection.collection('companyprofiles').findOne({
                $or: [{ _id: orgObjectId }, { _id: orgId.toString() }]
            });
            if (company && ((company.platformType && company.platformType.toLowerCase().includes('enterprise')) ||
                (company.tier && company.tier.toLowerCase().includes('enterprise')))) {
                return next();
            }
            let subscription = null;
            if (company && company.subscriptionId) {
                const subId = mongoose_1.default.Types.ObjectId.isValid(company.subscriptionId)
                    ? new mongoose_1.default.Types.ObjectId(company.subscriptionId)
                    : company.subscriptionId;
                subscription = await mongoose_1.default.connection.collection('subscriptions').findOne({
                    $or: [{ _id: subId }, { _id: company.subscriptionId.toString() }]
                });
            }
            if (!subscription) {
                subscription = await mongoose_1.default.connection.collection('subscriptions').findOne({
                    $or: [
                        { companyId: orgObjectId },
                        { companyId: orgId.toString() },
                        { orgId: orgObjectId },
                        { orgId: orgId.toString() }
                    ]
                });
            }
            if (!subscription || !subscription.planId) {
                return res.status(403).json({ success: false, message: 'No active subscription found. Please subscribe to a plan.' });
            }
            const planId = mongoose_1.default.Types.ObjectId.isValid(subscription.planId)
                ? new mongoose_1.default.Types.ObjectId(subscription.planId)
                : subscription.planId;
            const plan = await mongoose_1.default.connection.collection('plans').findOne({
                $or: [{ _id: planId }, { _id: subscription.planId.toString() }]
            });
            if (!plan) {
                return res.status(403).json({ success: false, message: 'Plan details not found.' });
            }
            if (plan.name && plan.name.toLowerCase().includes('enterprise')) {
                return next();
            }
            const featureKeys = plan.featureKeys || [];
            if (featureKeys.includes('*') || featureKeys.includes('all') || candidates.some((k) => featureKeys.includes(k))) {
                return next();
            }
            return res.status(403).json({
                success: false,
                message: 'Upgrade Required: Your active plan does not include access to this feature.'
            });
        }
        catch (err) {
            console.error('Feature Check Error:', err);
            return res.status(500).json({ success: false, message: 'Feature verification failed' });
        }
    };
};
exports.requireFeature = requireFeature;
