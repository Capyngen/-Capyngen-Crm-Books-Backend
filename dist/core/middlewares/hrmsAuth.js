"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireFeature = exports.requireBooksSubscription = exports.verifyCapyngenToken = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const mongoose_1 = __importDefault(require("mongoose"));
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
        const secret = process.env.ACCESS_TOKEN_SECRET || 'esdjAF8ZphD/gj14SlF35Ej97NL/C5PIQphWvzKYLzsX8l2QEMs1PQAXPTsugLIO';
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        // Fetch Employee from HRMS collection (Cross-collection read)
        // Since we are connected to hrms_crm DB, 'employees' collection exists.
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
        // ADAPTER PATTERN: Inject HRMS identity into Books legacy variables
        // Books logic relies on (req as any).user._id and (req as any).org._id
        req.user = {
            _id: employeeDoc._id.toString(),
            role: employeeDoc.role || decoded.role || 'Admin',
            email: employeeDoc.email || decoded.email,
            designation: employeeDoc.designation ? employeeDoc.designation.toString() : undefined
        };
        const resolvedCompanyId = (employeeDoc.companyId || employeeDoc.orgId || decoded.companyId || decoded.orgId || '').toString();
        req.org = {
            _id: resolvedCompanyId
        };
        // Multi-tenant Subdomain Isolation Enforcement:
        // If request originates from a tenant subdomain (e.g. honda.books.orinite.com),
        // ensure the authenticated token strictly belongs to that tenant!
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
                catch (e) { }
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
            const targetTenant = await mongoose_1.default.connection.collection('companyprofiles').findOne({
                subdomain: { $regex: new RegExp(`^${requestSubdomain}$`, 'i') }
            });
            if (targetTenant && targetTenant._id.toString() !== resolvedCompanyId) {
                return res.status(403).json({
                    success: false,
                    message: `Tenant Isolation Violation: Active session belongs to a different workspace. Please switch to ${targetTenant.companyName || requestSubdomain} workspace.`
                });
            }
        }
        next();
    }
    catch (err) {
        console.error("HRMS Auth Error:", err);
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
        console.error("Subscription Check Error:", err);
        return res.status(500).json({ success: false, message: 'Subscription verification failed' });
    }
};
exports.requireBooksSubscription = requireBooksSubscription;
const FEATURE_KEY_EQUIVALENTS = {
    'accounts-items-directory': ['accounts-items-list', 'accounts-items-directory'],
    'accounts-items-list': ['accounts-items-list', 'accounts-items-directory'],
    'accounts-items-inventory-adjustments': ['accounts-inventory-adjustments', 'accounts-inventory-inventory-adjustments', 'accounts-items-inventory-adjustments'],
    'accounts-inventory-inventory-adjustments': ['accounts-inventory-adjustments', 'accounts-inventory-inventory-adjustments', 'accounts-items-inventory-adjustments'],
    'accounts-inventory-adjustments': ['accounts-inventory-adjustments', 'accounts-inventory-inventory-adjustments', 'accounts-items-inventory-adjustments'],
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
            // Check live Entitlements attached by requireEntitlement middleware first
            const tenantFeatures = req.tenant?.features || [];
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
            // Bypass feature-key restrictions for Admin, Owner, SuperAdmin, HR Admin
            if (['admin', 'owner', 'superadmin', 'super_admin', 'hradmin', 'hr_admin'].includes(role)) {
                return next();
            }
            const orgObjectId = mongoose_1.default.Types.ObjectId.isValid(orgId) ? new mongoose_1.default.Types.ObjectId(orgId) : orgId;
            const company = await mongoose_1.default.connection.collection('companyprofiles').findOne({
                $or: [{ _id: orgObjectId }, { _id: orgId.toString() }]
            });
            // If company is Enterprise tier or platform, automatically grant full feature access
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
            if (!subscription) {
                // If company is active, gracefully fallback instead of crashing business
                if (company && (company.accountStatus === 'Active' || company.status === 'Active')) {
                    return next();
                }
                return res.status(403).json({ success: false, message: 'No active subscription found. Please subscribe to a plan.' });
            }
            if (!subscription || !subscription.planId) {
                if (company && (company.accountStatus === 'Active' || company.status === 'Active')) {
                    return next();
                }
                return res.status(403).json({ success: false, message: 'Invalid subscription plan.' });
            }
            const planId = mongoose_1.default.Types.ObjectId.isValid(subscription.planId)
                ? new mongoose_1.default.Types.ObjectId(subscription.planId)
                : subscription.planId;
            const plan = await mongoose_1.default.connection.collection('plans').findOne({
                $or: [{ _id: planId }, { _id: subscription.planId.toString() }]
            });
            if (!plan) {
                if (company && (company.accountStatus === 'Active' || company.status === 'Active')) {
                    return next();
                }
                return res.status(403).json({ success: false, message: 'Plan details not found.' });
            }
            // Enterprise plan includes all features
            if (plan.name && plan.name.toLowerCase().includes('enterprise')) {
                return next();
            }
            const featureKeys = plan.featureKeys || [];
            if (featureKeys.includes('*') || featureKeys.includes('all') || candidates.some((k) => featureKeys.includes(k))) {
                return next();
            }
            return res.status(403).json({
                success: false,
                message: `Upgrade Required: Your active plan does not include access to this feature.`
            });
        }
        catch (err) {
            console.error("Feature Check Error:", err);
            return res.status(500).json({ success: false, message: 'Feature verification failed' });
        }
    };
};
exports.requireFeature = requireFeature;
