"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dynamicPlanQuotaInterceptor = exports.resolveQuotaResourceFromRequest = exports.enforcePlanQuota = void 0;
const PlanQuotaService_1 = require("../services/PlanQuotaService");
const tenantFilter_1 = require("../utils/tenantFilter");
/**
 * Route-level guard middleware for explicit single-resource enforcement.
 */
const enforcePlanQuota = (resourceKey, deltaResolver) => {
    return async (req, res, next) => {
        try {
            const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
            if (!orgId)
                return next();
            const delta = deltaResolver ? deltaResolver(req) : 1;
            const result = await PlanQuotaService_1.PlanQuotaService.assertWithinQuota(orgId, resourceKey, delta);
            if (!result.allowed) {
                const quotaPayload = {
                    code: 'PLAN_LIMIT_REACHED',
                    resource: result.resource,
                    label: result.label,
                    limit: result.limit,
                    used: result.used,
                    remaining: result.remaining,
                    period: result.period,
                    planName: result.planName,
                };
                return res.status(403).json({
                    success: false,
                    ...quotaPayload,
                    data: quotaPayload,
                    message: result.message,
                });
            }
            return next();
        }
        catch (err) {
            // Fail open only if lookup itself errors unexpectedly so core availability isn't broken
            console.error('[PlanQuota] Middleware check error:', err);
            return next();
        }
    };
};
exports.enforcePlanQuota = enforcePlanQuota;
const EXACT_CREATE_PATTERNS = [
    // Users & Roles
    { pattern: /^\/api\/v1\/settings\/users\/books-only-user\/?$/i, resource: 'users' },
    { pattern: /^\/api\/v1\/rbac\/users\/invite\/?$/i, resource: 'users' },
    { pattern: /^\/api\/v1\/rbac\/roles\/?$/i, resource: 'roles' },
    // HRMS
    { pattern: /^\/api\/v1\/books\/hrms\/employees\/?$/i, resource: 'employees' },
    // Items / Warehouses / Contacts
    { pattern: /^\/api\/v1\/(books|inventory|billing)\/items\/?$/i, resource: 'items' },
    { pattern: /^\/api\/v1\/(books\/inventory|inventory)\/warehouses\/?$/i, resource: 'warehouses' },
    { pattern: /^\/api\/v1\/(books(\/sales)?|billing(\/sales)?|inventory(\/sales)?)\/customers\/?$/i, resource: 'customers' },
    { pattern: /^\/api\/v1\/(books(\/purchases)?|billing(\/purchases)?|inventory(\/purchases)?)\/vendors\/?$/i, resource: 'vendors' },
    // Sales & Billing transactions (including direct create AND quote/SO conversions)
    { pattern: /^\/api\/v1\/(books\/sales|billing(\/sales)?|inventory(\/sales)?)\/invoices\/?$/i, resource: 'invoices' },
    { pattern: /^\/api\/v1\/(books\/sales|billing(\/sales)?|inventory(\/sales)?)\/(quotes|sales-orders)\/[^/]+\/convert-to-invoice\/?$/i, resource: 'invoices' },
    { pattern: /^\/api\/v1\/(books\/sales|billing(\/sales)?|inventory(\/sales)?)\/quotes\/?$/i, resource: 'quotes' },
    { pattern: /^\/api\/v1\/(books\/sales|billing(\/sales)?|inventory(\/sales)?)\/sales-orders\/?$/i, resource: 'sales_orders' },
    { pattern: /^\/api\/v1\/(books\/sales|billing(\/sales)?|inventory(\/sales)?)\/quotes\/[^/]+\/convert-to-sales-order\/?$/i, resource: 'sales_orders' },
    { pattern: /^\/api\/v1\/(books\/sales|billing(\/sales)?|inventory(\/sales)?)\/delivery-challans\/?$/i, resource: 'delivery_challans' },
    { pattern: /^\/api\/v1\/(books\/sales|billing(\/sales)?|inventory(\/sales)?)\/sales-orders\/[^/]+\/convert-to-delivery-challan\/?$/i, resource: 'delivery_challans' },
    { pattern: /^\/api\/v1\/(books\/inventory|inventory)\/shipments\/?$/i, resource: 'shipments' },
    { pattern: /^\/api\/v1\/(books\/sales|billing(\/sales)?|inventory(\/sales)?)\/credit-notes\/?$/i, resource: 'credit_notes' },
    { pattern: /^\/api\/v1\/(books\/sales\/recurring-invoices|billing(\/sales)?\/subscriptions)\/?$/i, resource: 'recurring_invoices' },
    // Purchases & Payables
    { pattern: /^\/api\/v1\/(books\/purchases|inventory(\/purchases)?)\/purchase-orders\/?$/i, resource: 'purchase_orders' },
    { pattern: /^\/api\/v1\/(books\/purchases|billing(\/purchases)?|inventory(\/purchases)?)\/bills\/?$/i, resource: 'bills' },
    { pattern: /^\/api\/v1\/(books\/purchases|inventory(\/purchases)?)\/purchase-orders\/[^/]+\/convert-to-bill\/?$/i, resource: 'bills' },
    { pattern: /^\/api\/v1\/(books\/purchases|billing(\/purchases)?|inventory(\/purchases)?)\/expenses\/?$/i, resource: 'expenses' },
    { pattern: /^\/api\/v1\/(books\/purchases|billing(\/purchases)?|inventory(\/purchases)?)\/vendor-credits\/?$/i, resource: 'vendor_credits' },
    // Accounting / Inventory Operations / Projects
    { pattern: /^\/api\/v1\/(books|books\/time-tracking|billing\/time-tracking)\/projects\/?$/i, resource: 'projects' },
    { pattern: /^\/api\/v1\/(books\/inventory|inventory)\/work-orders\/?$/i, resource: 'work_orders' },
    { pattern: /^\/api\/v1\/books\/banking\/accounts\/?$/i, resource: 'bank_accounts' },
    { pattern: /^\/api\/v1\/books(\/accountant)?\/journals\/?$/i, resource: 'journals' },
    { pattern: /^\/api\/v1\/books\/branches\/?$/i, resource: 'branches' },
    { pattern: /^\/api\/v1\/(books\/inventory-adjustments|inventory\/inventory\/adjustments)\/?$/i, resource: 'inventory_adjustments' },
    // Documents / Storage
    { pattern: /^\/api\/v1\/(books|billing|inventory)\/documents\/?$/i, resource: 'storage' },
];
const resolveQuotaResourceFromRequest = (req) => {
    if (req.method.toUpperCase() !== 'POST')
        return null;
    const cleanPath = String(req.originalUrl || req.url || '').split('?')[0];
    for (const rule of EXACT_CREATE_PATTERNS) {
        if (rule.pattern.test(cleanPath)) {
            return rule.resource;
        }
    }
    return null;
};
exports.resolveQuotaResourceFromRequest = resolveQuotaResourceFromRequest;
/**
 * Global dynamic quota interceptor mounted after authentication in app.ts.
 * Enforces plan limits across Books, Billing, Inventory, and RBAC/Users uniformly.
 */
const dynamicPlanQuotaInterceptor = async (req, res, next) => {
    const resource = (0, exports.resolveQuotaResourceFromRequest)(req);
    if (!resource)
        return next();
    const deltaResolver = resource === 'storage'
        ? (r) => {
            const bytes = Number(r.file?.size || r.body?.fileSizeInBytes || 0);
            return bytes > 0 ? bytes / (1024 * 1024 * 1024) : 0;
        }
        : undefined;
    return (0, exports.enforcePlanQuota)(resource, deltaResolver)(req, res, next);
};
exports.dynamicPlanQuotaInterceptor = dynamicPlanQuotaInterceptor;
