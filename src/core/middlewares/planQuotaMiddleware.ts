import { Request, Response, NextFunction } from 'express';
import { PlanQuotaService } from '../services/PlanQuotaService';
import { resolveStrictOrgId } from '../utils/tenantFilter';

/**
 * Route-level guard middleware for explicit single-resource enforcement.
 */
export const enforcePlanQuota = (resourceKey: string, deltaResolver?: (req: Request) => number) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = resolveStrictOrgId(req);
      if (!orgId) return next();

      const delta = deltaResolver ? deltaResolver(req) : 1;
      const result = await PlanQuotaService.assertWithinQuota(orgId, resourceKey, delta);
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
    } catch (err) {
      console.error('[PlanQuota] Middleware check error:', err);
      return res.status(503).json({ success: false, message: 'Unable to verify your plan limit. Try again shortly.' });
    }
  };
};

const EXACT_CREATE_PATTERNS: Array<{ pattern: RegExp; resource: string }> = [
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

export const resolveQuotaResourceFromRequest = (req: Request): string | null => {
  if (req.method.toUpperCase() !== 'POST') return null;
  const cleanPath = String(req.originalUrl || req.url || '').split('?')[0];
  for (const rule of EXACT_CREATE_PATTERNS) {
    if (rule.pattern.test(cleanPath)) {
      return rule.resource;
    }
  }
  return null;
};

/**
 * Global dynamic quota interceptor mounted after authentication in app.ts.
 * Enforces plan limits across Books, Billing, Inventory, and RBAC/Users uniformly.
 */
export const dynamicPlanQuotaInterceptor = async (req: Request, res: Response, next: NextFunction) => {
  const resource = resolveQuotaResourceFromRequest(req);
  if (!resource) return next();

  const deltaResolver =
    resource === 'storage'
      ? (r: Request) => {
          const bytes = Number((r as any).file?.size || r.body?.fileSizeInBytes || 0);
          return bytes > 0 ? bytes / (1024 * 1024 * 1024) : 0;
        }
      : undefined;

  return enforcePlanQuota(resource, deltaResolver)(req, res, next);
};
