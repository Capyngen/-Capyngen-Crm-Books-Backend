import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { requestContext } from '../../context';
import { getWorkspaceActor } from '../services/workspaceActor';

export const getJwtSecret = (): string => {
  const secret = process.env.ACCESS_TOKEN_SECRET;
  if (!secret) {
    throw new Error('Server configuration error: ACCESS_TOKEN_SECRET environment variable is required.');
  }
  return secret;
};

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

    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret) as any;

    const claimedCompany = String(decoded.companyId || decoded.orgId || '');
    if (decoded.companyId && decoded.orgId && String(decoded.companyId) !== String(decoded.orgId)) {
      return res.status(401).json({ success: false, message: 'Session workspace claims do not match' });
    }
    const scope = claimedCompany ? { $or: [
      { companyId: claimedCompany }, { orgId: claimedCompany },
      ...(mongoose.isValidObjectId(claimedCompany) ? [
        { companyId: new mongoose.Types.ObjectId(claimedCompany) }, { orgId: new mongoose.Types.ObjectId(claimedCompany) }
      ] : [])
    ] } : {};
    let employeeDoc: any = null;
    if (mongoose.isValidObjectId(decoded._id || decoded.id)) {
      employeeDoc = await mongoose.connection.collection('employees').findOne({
        _id: new mongoose.Types.ObjectId(decoded._id || decoded.id), ...scope
      });
    }
    // Legacy owner tokens may carry a company ID. Email fallback must identify
    // exactly one employee in that signed workspace, never an arbitrary employee.
    if (!employeeDoc && typeof decoded.email === 'string' && claimedCompany) {
      const matches = await mongoose.connection.collection('employees').find({
        email: decoded.email.toLowerCase().trim(), ...scope
      }).limit(2).toArray();
      if (matches.length === 1) employeeDoc = matches[0];
    }
    if (!employeeDoc || employeeDoc.isActive === false || employeeDoc.deletedAt ||
      ['inactive', 'revoked', 'deleted', 'terminated', 'resigned', 'suspended'].includes(String(employeeDoc.status || '').toLowerCase())) {
      return res.status(401).json({ success: false, message: 'Active user not found in this workspace' });
    }
    const resolvedCompanyId = String(employeeDoc.companyId || employeeDoc.orgId || '');
    if (!resolvedCompanyId || (claimedCompany && claimedCompany !== resolvedCompanyId)) {
      return res.status(401).json({ success: false, message: 'Employee workspace does not match the session' });
    }
    const company = mongoose.isValidObjectId(resolvedCompanyId) ? await mongoose.connection.collection('companyprofiles').findOne({
      _id: new mongoose.Types.ObjectId(resolvedCompanyId)
    }, { projection: { createdBy: 1, email: 1 } }) : null;
    const isOwner = employeeDoc.isWorkspaceOwner === true || Boolean(company && (
      String(company.createdBy || '') === String(employeeDoc._id) ||
      (typeof company.email === 'string' && company.email.trim() && company.email.trim().toLowerCase() === String(employeeDoc.email || '').trim().toLowerCase())
    ));
    (req as any).user = {
      _id: employeeDoc._id.toString(),
      role: employeeDoc.role || 'Employee',
      hrmsRole: employeeDoc.role,
      email: employeeDoc.email,
      designation: employeeDoc.designation ? employeeDoc.designation.toString() : undefined,
      isWorkspaceOwner: isOwner,
    };

    (req as any).org = {
      _id: resolvedCompanyId
    };
    const actor = await getWorkspaceActor(req, resolvedCompanyId);
    if (!actor) return res.status(403).json({ success: false, message: 'Workspace membership is not active' });
    (req as any).workspaceActor = actor;
    (req as any).user.role = actor.role;
    (req as any).user.isAdmin = actor.isAdmin;
    (req as any).user.workspaceRoleResolved = true;


    // Multi-tenant Subdomain Isolation Enforcement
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
        } catch {}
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
      const cleanSub = requestSubdomain.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const targetTenant = await mongoose.connection.collection('companyprofiles').findOne({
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
    const existingCtx = requestContext.getStore();
    if (existingCtx) {
      existingCtx.orgId = resolvedCompanyId;
      existingCtx.userId = (req as any).user._id;
      return next();
    }
    return requestContext.run({ orgId: resolvedCompanyId, userId: (req as any).user._id }, next);
  } catch (err) {
    console.error('HRMS Auth Error:', err);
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
    console.error('Subscription Check Error:', err);
    return res.status(500).json({ success: false, message: 'Subscription verification failed' });
  }
};

const FEATURE_KEY_EQUIVALENTS: Record<string, string[]> = {
  // Superadmin has no separate key for these two; they follow the feature they belong to.
  'accounts-purchases-mileage': ['accounts-purchases-expenses', 'billing-expenses-list', 'inventory-procurement-purchase-orders'],
  'accounts-inventory-landed-costs': ['accounts-inventory-adjustments', 'inventory-ops-adjustments'],
  'inventory-ops-landed-costs': ['inventory-ops-adjustments', 'accounts-inventory-adjustments'],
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
  'inventory-procurement-purchase-receives': ['inventory-procurement-purchase-receives', 'inventory-purchases-purchase-receives', 'inventory-purchase-receives', 'inventory-fulfillment-purchase-receives'],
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

export function hasEntitledFeature(features: unknown, feature: string) {
  const candidates = FEATURE_KEY_EQUIVALENTS[feature] || [feature];
  return Array.isArray(features) && (features.includes('*') || features.includes('all') ||
    candidates.some(key => features.includes(key)));
}

export const requireFeature = (requiredFeature: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const candidates = FEATURE_KEY_EQUIVALENTS[requiredFeature] || [requiredFeature];

      // Enforce subscription lock first
      const tenant = (req as any).tenant;
      if (tenant?.subscription?.locked) {
        return res.status(403).json({ success: false, message: 'Workspace subscription is locked' });
      }

      if (tenant && Array.isArray(tenant.features)) {
        if (hasEntitledFeature(tenant.features, requiredFeature)) return next();
        return res.status(403).json({
          success: false, code: 'FEATURE_NOT_ACTIVE', message: 'This feature is not included in your workspace plan.'
        });
      }

      const orgId = (req as any).org?._id;
      if (!orgId) return res.status(401).json({ success: false, message: 'Missing Organization context' });

      const user = (req as any).user;
      const role = (user?.role || '').toLowerCase();
      if (['admin', 'owner', 'superadmin', 'super_admin', 'hradmin', 'hr_admin'].includes(role)) {
        return next();
      }

      const orgObjectId = mongoose.Types.ObjectId.isValid(orgId) ? new mongoose.Types.ObjectId(orgId) : orgId;

      const company = await mongoose.connection.collection('companyprofiles').findOne({
        $or: [{ _id: orgObjectId as any }, { _id: orgId.toString() as any }]
      });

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

      if (!subscription || !subscription.planId) {
        return res.status(403).json({ success: false, message: 'No active subscription found. Please subscribe to a plan.' });
      }

      const planId = mongoose.Types.ObjectId.isValid(subscription.planId)
        ? new mongoose.Types.ObjectId(subscription.planId)
        : subscription.planId;

      const plan = await mongoose.connection.collection('plans').findOne({
        $or: [{ _id: planId as any }, { _id: subscription.planId.toString() as any }]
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
    } catch (err) {
      console.error('Feature Check Error:', err);
      return res.status(500).json({ success: false, message: 'Feature verification failed' });
    }
  };
};
