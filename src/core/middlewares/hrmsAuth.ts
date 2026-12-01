import { setContextValue } from './requestContext';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

export const verifyCapyngenToken = async (req: Request, res: Response, next: NextFunction) => {
    try {
        let token = '';
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        } else if (req.headers.cookie) {
            const matchHrms = req.headers.cookie.match(/accessToken_hrms=([^;]+)/);
            const matchOld = req.headers.cookie.match(/(?:^|;\s*)accessToken=([^;]+)/);
            if (matchHrms) token = matchHrms[1];
            else if (matchOld) token = matchOld[1];
        }

        if (!token) {
            return res.status(401).json({ success: false, message: 'Access Denied: Missing Capyngen Token' });
        }

        const secret = process.env.ACCESS_TOKEN_SECRET || 'esdjAF8ZphD/gj14SlF35Ej97NL/C5PIQphWvzKYLzsX8l2QEMs1PQAXPTsugLIO';
        
        const decoded = jwt.verify(token, secret) as any;

        // Fetch Employee from HRMS collection (Cross-collection read)
        // Since we are connected to hrms_crm DB, 'employees' collection exists.
        let employeeDoc = null;
        if (mongoose.isValidObjectId(decoded._id || decoded.id)) {
            employeeDoc = await mongoose.connection.collection('employees').findOne({ 
                _id: new mongoose.Types.ObjectId(decoded._id || decoded.id) 
            });
        }

        // TIER 2 FALLBACK: Search by email if decoded._id is company ID or not directly the employee ObjectId
        if (!employeeDoc && decoded.email) {
            employeeDoc = await mongoose.connection.collection('employees').findOne({ 
                email: decoded.email.toLowerCase().trim() 
            });
        }

        // TIER 3 FALLBACK: Search by companyId / orgId for company owner / admin
        if (!employeeDoc && (decoded.companyId || decoded.orgId)) {
            const compIdStr = (decoded.companyId || decoded.orgId).toString();
            if (mongoose.isValidObjectId(compIdStr)) {
                employeeDoc = await mongoose.connection.collection('employees').findOne({ 
                    companyId: new mongoose.Types.ObjectId(compIdStr) 
                });
            }
        }

        if (!employeeDoc) {
            return res.status(401).json({ success: false, message: 'User not found in Capyngen Ecosystem' });
        }

        // ADAPTER PATTERN: Inject HRMS identity into Books legacy variables
        // Books logic relies on (req as any).user._id and (req as any).org._id
        (req as any).user = {
            _id: employeeDoc._id.toString(),
            role: employeeDoc.role || decoded.role || 'Admin',
            email: employeeDoc.email || decoded.email,
            designation: employeeDoc.designation ? employeeDoc.designation.toString() : undefined
        };

        const resolvedCompanyId = (employeeDoc.companyId || employeeDoc.orgId || decoded.companyId || decoded.orgId || '').toString();
        (req as any).org = {
            _id: resolvedCompanyId
        };

        // Multi-tenant Subdomain Isolation Enforcement:
        // If request originates from a tenant subdomain (e.g. honda.books.orinite.com),
        // ensure the authenticated token strictly belongs to that tenant!
        let requestSubdomain = (req.headers['x-subdomain'] as string) || '';
        if (!requestSubdomain) {
            const origin = (req.headers.origin as string) || (req.headers.referer as string) || '';
            if (origin) {
                try {
                    const host = new URL(origin).hostname.toLowerCase();
                    const parts = host.split('.');
                    if (parts.length >= 3 && !['www', 'api', 'admin', 'app', 'localhost', 'books', 'billing', 'inventory'].includes(parts[0])) {
                        requestSubdomain = parts[0];
                    }
                } catch (e) {}
            }
        }
        if (!requestSubdomain && req.headers.host) {
            const cleanHost = ((req.headers.host as string) || '').split(':')[0].toLowerCase();
            const parts = cleanHost.split('.');
            if (parts.length >= 3 && !['www', 'api', 'admin', 'app', 'localhost', 'books', 'billing', 'inventory'].includes(parts[0])) {
                requestSubdomain = parts[0];
            }
        }

        if (requestSubdomain) {
            const targetTenant = await mongoose.connection.collection('companyprofiles').findOne({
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
    } catch (err) {
        console.error("HRMS Auth Error:", err);
        return res.status(401).json({ success: false, message: 'Invalid or Expired Capyngen Session' });
    }
};

export const requireBooksSubscription = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const orgId = (req as any).org?._id;
        if (!orgId) return res.status(401).json({ success: false, message: 'Missing Organization context' });

        const orgObjectId = mongoose.Types.ObjectId.isValid(orgId) ? new mongoose.Types.ObjectId(orgId) : orgId;
        const company = await mongoose.connection.collection('companyprofiles').findOne({ 
            $or: [{ _id: orgObjectId as any }, { _id: orgId.toString() as any }]
        });

        if (!company) return res.status(404).json({ success: false, message: 'Company Profile missing' });

        return next();
    } catch (err) {
        console.error("Subscription Check Error:", err);
        return res.status(500).json({ success: false, message: 'Subscription verification failed' });
    }
};


const FEATURE_KEY_EQUIVALENTS: Record<string, string[]> = {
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

export const requireFeature = (requiredFeature: string) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (process.env.NODE_ENV === 'development') return next();
            const candidates = FEATURE_KEY_EQUIVALENTS[requiredFeature] || [requiredFeature];

            // Check live Entitlements attached by requireEntitlement middleware first
            const tenantFeatures: string[] = (req as any).tenant?.features || [];
            if (tenantFeatures.length > 0) {
                if (
                    tenantFeatures.includes('*') ||
                    tenantFeatures.includes('all') ||
                    candidates.some((k) => tenantFeatures.includes(k))
                ) {
                    return next();
                }
            }

            const orgId = (req as any).org?._id;
            if (!orgId) return res.status(401).json({ success: false, message: 'Missing Organization context' });

            const user = (req as any).user;
            const role = (user?.role || '').toLowerCase();
            // Bypass feature-key restrictions for Admin, Owner, SuperAdmin, HR Admin
            if (['admin', 'owner', 'superadmin', 'super_admin', 'hradmin', 'hr_admin'].includes(role)) {
                return next();
            }

            const orgObjectId = mongoose.Types.ObjectId.isValid(orgId) ? new mongoose.Types.ObjectId(orgId) : orgId;

            const company = await mongoose.connection.collection('companyprofiles').findOne({ 
                $or: [{ _id: orgObjectId as any }, { _id: orgId.toString() as any }]
            });

            // If company is Enterprise tier or platform, automatically grant full feature access
            if (company && (
                (company.platformType && company.platformType.toLowerCase().includes('enterprise')) ||
                (company.tier && company.tier.toLowerCase().includes('enterprise'))
            )) {
                return next();
            }

            let subscription = null;
            if (company && company.subscriptionId) {
                const subId = mongoose.Types.ObjectId.isValid(company.subscriptionId)
                    ? new mongoose.Types.ObjectId(company.subscriptionId)
                    : company.subscriptionId;
                subscription = await mongoose.connection.collection('subscriptions').findOne({
                    $or: [{ _id: subId as any }, { _id: company.subscriptionId.toString() as any }]
                });
            }
            if (!subscription) {
                subscription = await mongoose.connection.collection('subscriptions').findOne({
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

            const planId = mongoose.Types.ObjectId.isValid(subscription.planId)
                ? new mongoose.Types.ObjectId(subscription.planId)
                : subscription.planId;

            const plan = await mongoose.connection.collection('plans').findOne({
                $or: [{ _id: planId as any }, { _id: subscription.planId.toString() as any }]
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
        } catch (err) {
            console.error("Feature Check Error:", err);
            return res.status(500).json({ success: false, message: 'Feature verification failed' });
        }
    };
};



