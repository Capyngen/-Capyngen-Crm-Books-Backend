import mongoose, { type ClientSession } from 'mongoose';

export type QuotaPeriod = 'total' | 'monthly' | 'yearly';

export interface ResourceQuotaRule {
  key: string;
  limit: number;
  period: QuotaPeriod;
  label: string;
  unit?: 'count' | 'GB';
  source: 'plan' | 'company';
}

export interface ResourceQuotaStatus extends ResourceQuotaRule {
  used: number;
  remaining: number;
  exceeded: boolean;
}

export interface QuotaCheckResult {
  allowed: boolean;
  code?: 'PLAN_LIMIT_REACHED';
  resource: string;
  label: string;
  limit: number | null;
  used: number;
  remaining: number | null;
  period: QuotaPeriod;
  planName: string;
  message?: string;
}

interface ResourceRegistryEntry {
  collection: string;
  label: string;
  defaultPeriod: QuotaPeriod;
  dateField?: string;
  extraFilter?: Record<string, any>;
  measure?: 'count' | 'bytes';
  bytesField?: string;
  /** Records of this collection that count towards the limit. Must match extraFilter. */
  appliesTo?: (doc: Record<string, any>) => boolean;
}

/**
 * Unified registry of all ERP resources eligible for dynamic plan capping.
 * Superadmin can activate or modify any limit via plan.limits or plan.resourceLimits
 * without requiring an ERP backend redeploy.
 */
export const QUOTA_RESOURCE_REGISTRY: Record<string, ResourceRegistryEntry> = {
  users: {
    collection: 'userorganizations',
    label: 'Users / Seats',
    defaultPeriod: 'total',
    extraFilter: { status: { $nin: ['Inactive', 'Deleted', 'Removed'] } },
  },
  employees: {
    collection: 'employees',
    label: 'Employees',
    defaultPeriod: 'total',
    extraFilter: { status: { $nin: ['Terminated', 'Inactive', 'Deleted'] } },
  },
  storage: {
    collection: 'booksdocuments',
    label: 'Storage (GB)',
    defaultPeriod: 'total',
    measure: 'bytes',
    bytesField: 'fileSizeInBytes',
  },
  items: {
    collection: 'products',
    label: 'Items / Products',
    defaultPeriod: 'total',
    extraFilter: { status: { $ne: 'Inactive' } },
  },
  warehouses: {
    collection: 'warehouses',
    label: 'Warehouses',
    defaultPeriod: 'total',
    extraFilter: { status: { $ne: 'Inactive' } },
  },
  customers: {
    collection: 'customers',
    label: 'Customers',
    defaultPeriod: 'total',
    extraFilter: { status: { $ne: 'Inactive' } },
  },
  vendors: {
    collection: 'vendors',
    label: 'Vendors',
    defaultPeriod: 'total',
    extraFilter: { status: { $ne: 'Inactive' } },
  },
  invoices: {
    collection: 'invoices',
    label: 'Invoices',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  quotes: {
    collection: 'quotes',
    label: 'Quotes',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  sales_orders: {
    collection: 'salesorders',
    label: 'Sales Orders',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  bills: {
    collection: 'bills',
    label: 'Bills',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  purchase_orders: {
    collection: 'purchaseorders',
    label: 'Purchase Orders',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  delivery_challans: {
    collection: 'deliverychallans',
    label: 'Delivery Challans',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  shipments: {
    collection: 'shipments',
    label: 'Shipments',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  credit_notes: {
    collection: 'creditnotes',
    label: 'Credit Notes',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  vendor_credits: {
    collection: 'vendorcredits',
    label: 'Vendor Credits',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  expenses: {
    collection: 'expenses',
    label: 'Expenses',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  recurring_invoices: {
    collection: 'recurringinvoices',
    label: 'Recurring Invoices / Subscriptions',
    defaultPeriod: 'total',
    extraFilter: { status: { $ne: 'Stopped' } },
  },
  projects: {
    collection: 'projects',
    label: 'Projects',
    defaultPeriod: 'total',
  },
  work_orders: {
    collection: 'workorders',
    label: 'Work Orders',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
  bank_accounts: {
    collection: 'bankaccounts',
    label: 'Bank Accounts',
    defaultPeriod: 'total',
  },
  journals: {
    // Journals the system posts for other documents share this collection and are never limited.
    collection: 'booksjournals',
    label: 'Manual Journals',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
    extraFilter: { isManual: true },
    appliesTo: doc => doc.isManual === true,
  },
  branches: {
    collection: 'booksbranches',
    label: 'Branches',
    defaultPeriod: 'total',
  },
  roles: {
    collection: 'roles',
    label: 'Custom Roles',
    defaultPeriod: 'total',
    extraFilter: { isSystem: { $ne: true } },
  },
  inventory_adjustments: {
    collection: 'booksinventoryadjustments',
    label: 'Inventory Adjustments',
    defaultPeriod: 'monthly',
    dateField: 'createdAt',
  },
};

const STANDARD_LIMIT_FIELD_MAP: Array<{
  limitField: string;
  resourceKey: string;
  period: QuotaPeriod;
  label: string;
  unit?: 'count' | 'GB';
}> = [
  { limitField: 'maxUsers', resourceKey: 'users', period: 'total', label: 'Users / Seats' },
  { limitField: 'maxEmployees', resourceKey: 'employees', period: 'total', label: 'Employees' },
  { limitField: 'storageLimit', resourceKey: 'storage', period: 'total', label: 'Storage (GB)', unit: 'GB' },
  { limitField: 'maxItems', resourceKey: 'items', period: 'total', label: 'Items' },
  { limitField: 'maxWarehouses', resourceKey: 'warehouses', period: 'total', label: 'Warehouses' },
  { limitField: 'maxCustomers', resourceKey: 'customers', period: 'total', label: 'Customers' },
  { limitField: 'maxVendors', resourceKey: 'vendors', period: 'total', label: 'Vendors' },
  { limitField: 'maxInvoicesPerMonth', resourceKey: 'invoices', period: 'monthly', label: 'Invoices' },
  { limitField: 'maxQuotesPerMonth', resourceKey: 'quotes', period: 'monthly', label: 'Quotes' },
  { limitField: 'maxSalesOrdersPerMonth', resourceKey: 'sales_orders', period: 'monthly', label: 'Sales Orders' },
  { limitField: 'maxBillsPerMonth', resourceKey: 'bills', period: 'monthly', label: 'Bills' },
  { limitField: 'maxPurchaseOrdersPerMonth', resourceKey: 'purchase_orders', period: 'monthly', label: 'Purchase Orders' },
];

const normalizeKey = (raw: string): string =>
  String(raw || '').trim().toLowerCase().replace(/-/g, '_');

const buildTenantMatch = (orgId: string): Record<string, any> => {
  const orgObjId = mongoose.Types.ObjectId.isValid(orgId) ? new mongoose.Types.ObjectId(orgId) : null;
  const orClauses: any[] = [{ orgId: String(orgId) }, { companyId: String(orgId) }];
  if (orgObjId) {
    orClauses.push({ orgId: orgObjId }, { companyId: orgObjId });
  }
  return { $or: orClauses };
};

const getPeriodStart = (period: QuotaPeriod): Date | null => {
  const now = new Date();
  if (period === 'monthly') {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
  }
  if (period === 'yearly') {
    return new Date(Date.UTC(now.getUTCFullYear(), 0, 1, 0, 0, 0, 0));
  }
  return null;
};

/** Reads one Superadmin record. A field that is absent leaves the earlier value; an explicit 0 means unlimited. */
export function applyLimits(rules: Map<string, ResourceQuotaRule>, record: any, source: ResourceQuotaRule['source']) {
  const set = (key: string, value: unknown, period: QuotaPeriod, label: string) => {
    const limit = Math.floor(Number(value));
    if (value === undefined || value === null || !Number.isFinite(limit)) return;
    if (limit <= 0) rules.delete(key);
    else rules.set(key, { key, limit, period, label, unit: QUOTA_RESOURCE_REGISTRY[key]?.measure === 'bytes' ? 'GB' : 'count', source });
  };
  const limits = record?.limits && typeof record.limits === 'object' ? record.limits : {};
  for (const def of STANDARD_LIMIT_FIELD_MAP) set(def.resourceKey, limits[def.limitField], def.period, def.label);
  for (const entry of Array.isArray(record?.resourceLimits) ? record.resourceLimits : []) {
    const key = normalizeKey(entry?.key);
    const known = QUOTA_RESOURCE_REGISTRY[key];
    if (!known) continue;
    const requested = String(entry.period || known.defaultPeriod).toLowerCase();
    const period: QuotaPeriod = requested === 'monthly' || requested === 'yearly' ? requested : 'total';
    set(key, entry.limit, period, String(entry.label || known.label));
  }
}

export class PlanLimitError extends Error {
  statusCode = 403;
  code = 'PLAN_LIMIT_REACHED';
  constructor(public readonly quota: QuotaCheckResult) { super(quota.message || 'Plan limit reached'); }
}

const LOCKS = 'planquotalocks';

export class PlanQuotaService {
  static async isLimited(orgId: string, resourceKey: string): Promise<boolean> {
    return (await this.resolveTenantQuotaRules(orgId)).rulesMap.has(normalizeKey(resourceKey));
  }

  /**
   * Claims room for new records inside the transaction that creates them. Every creation writes the
   * same lock record, so two simultaneous requests for the last place cannot both commit.
   */
  static async reserve(orgId: string, resourceKey: string, units: number, session: ClientSession): Promise<void> {
    const key = normalizeKey(resourceKey);
    if (!await this.isLimited(orgId, key)) return;
    const locks = mongoose.connection.collection<{ _id: string; revision: number }>(LOCKS);
    const _id = `${orgId}:${key}`;
    if (!await locks.findOne({ _id })) {
      await locks.insertOne({ _id, revision: 0 }).catch(error => { if (error?.code !== 11000) throw error; });
    }
    const locked = await locks.updateOne({ _id }, { $inc: { revision: 1 } }, { session });
    if (!locked.matchedCount) {
      // The lock record is newer than this transaction's snapshot; a retry sees it.
      const retry = new mongoose.mongo.MongoServerError({ message: 'Plan limit lock was just created' });
      retry.addErrorLabel('TransientTransactionError');
      throw retry;
    }
    const result = await this.assertWithinQuota(orgId, key, units, session);
    if (!result.allowed) throw new PlanLimitError(result);
  }

  /**
   * Reads the live Subscription + Plan directly from shared MongoDB so any limit change
   * saved in Superadmin takes effect immediately with zero stale cache.
   */
  static async resolveTenantQuotaRules(orgId: string): Promise<{
    planName: string;
    rulesMap: Map<string, ResourceQuotaRule>;
  }> {
    const empty = { planName: 'Default Plan', rulesMap: new Map<string, ResourceQuotaRule>() };
    if (!orgId) return empty;

    const orgObjId = mongoose.Types.ObjectId.isValid(orgId) ? new mongoose.Types.ObjectId(orgId) : null;
    const subscription: any =
      (orgObjId ? await mongoose.connection.collection('subscriptions').findOne({ companyId: orgObjId }) : null) ||
      (orgObjId ? await mongoose.connection.collection('subscriptions').findOne({ orgId: orgObjId }) : null) ||
      (await mongoose.connection.collection('subscriptions').findOne({ companyId: String(orgId) })) ||
      (await mongoose.connection.collection('subscriptions').findOne({ orgId: String(orgId) }));

    let plan: any = null;
    if (subscription?.planId) {
      const planObjId = mongoose.Types.ObjectId.isValid(String(subscription.planId))
        ? new mongoose.Types.ObjectId(String(subscription.planId))
        : null;
      plan =
        (planObjId ? await mongoose.connection.collection('plans').findOne({ _id: planObjId }) : null) ||
        (await mongoose.connection.collection('plans').findOne({ _id: subscription.planId }));
    }

    const planName = String(plan?.name || subscription?.planName || 'Current Plan');
    const rulesMap = new Map<string, ResourceQuotaRule>();
    applyLimits(rulesMap, plan, 'plan');
    // The same fields on the company's subscription replace the plan's value for that resource.
    applyLimits(rulesMap, subscription, 'company');

    // Company-specific Superadmin userLimit override (0 = unlimited, >0 = custom cap)
    if (subscription && subscription.userLimit !== undefined && subscription.userLimit !== null) {
      const overrideUsers = Math.floor(Number(subscription.userLimit));
      if (Number.isFinite(overrideUsers)) {
        if (overrideUsers <= 0) {
          rulesMap.delete('users');
        } else {
          rulesMap.set('users', {
            key: 'users',
            limit: overrideUsers,
            period: 'total',
            label: 'Users / Seats',
            unit: 'count',
            source: 'company',
          });
        }
      }
    }

    return { planName, rulesMap };
  }

  /** Counts current usage (count or GB rounded) for a given resource rule inside an organization. */
  static async countResourceUsage(orgId: string, resourceKey: string, period: QuotaPeriod, session?: ClientSession): Promise<number> {
    const key = normalizeKey(resourceKey);
    const entry = QUOTA_RESOURCE_REGISTRY[key];
    const collectionName = entry?.collection || key.replace(/_/g, '');

    const filter: Record<string, any> = buildTenantMatch(orgId);
    if (entry?.extraFilter) {
      Object.assign(filter, entry.extraFilter);
    }

    const startDate = getPeriodStart(period);
    if (startDate) {
      const dateField = entry?.dateField || 'createdAt';
      filter[dateField] = { $gte: startDate };
    }

    const col = mongoose.connection.collection(collectionName);
    if (entry?.measure === 'bytes') {
      const field = entry.bytesField || 'fileSizeInBytes';
      const agg = await col
        .aggregate([
          { $match: filter },
          { $group: { _id: null, totalBytes: { $sum: { $ifNull: [`$${field}`, 0] } } } },
        ], { session })
        .toArray();
      const totalBytes = Number(agg?.[0]?.totalBytes || 0);
      return Number((totalBytes / (1024 * 1024 * 1024)).toFixed(4));
    }

    return col.countDocuments(filter, { session });
  }

  /** Checks whether creating `incomingDelta` units of `resourceKey` is permitted by the tenant's plan. */
  static async assertWithinQuota(
    orgId: string,
    resourceKey: string,
    incomingDelta = 1,
    session?: ClientSession
  ): Promise<QuotaCheckResult> {
    const key = normalizeKey(resourceKey);
    const reg = QUOTA_RESOURCE_REGISTRY[key];
    const { planName, rulesMap } = await this.resolveTenantQuotaRules(orgId);
    const rule = rulesMap.get(key);

    if (!rule || rule.limit <= 0) {
      return {
        allowed: true,
        resource: key,
        label: reg?.label || key,
        limit: null,
        used: 0,
        remaining: null,
        period: reg?.defaultPeriod || 'total',
        planName,
      };
    }

    const used = await this.countResourceUsage(orgId, key, rule.period, session);
    const projected = used + incomingDelta;
    const remaining = Math.max(0, rule.limit - used);

    if (projected > rule.limit) {
      const periodText =
        rule.period === 'monthly' ? ' per month' : rule.period === 'yearly' ? ' per year' : '';
      const unitSuffix = rule.unit === 'GB' ? ' GB' : '';
      return {
        allowed: false,
        code: 'PLAN_LIMIT_REACHED',
        resource: key,
        label: rule.label,
        limit: rule.limit,
        used,
        remaining,
        period: rule.period,
        planName,
        message: `Plan limit reached: Your "${planName}" plan allows up to ${rule.limit}${unitSuffix} ${rule.label.toLowerCase()}${periodText} (${used}${unitSuffix}/${rule.limit}${unitSuffix} used). Please ask your workspace administrator to upgrade the plan.`,
      };
    }

    return {
      allowed: true,
      resource: key,
      label: rule.label,
      limit: rule.limit,
      used,
      remaining,
      period: rule.period,
      planName,
    };
  }

  /** Returns live limits and current usage across all configured quotas for a company. */
  static async getQuotaSummary(orgId: string): Promise<{
    planName: string;
    quotas: ResourceQuotaStatus[];
  }> {
    const { planName, rulesMap } = await this.resolveTenantQuotaRules(orgId);
    const rules = Array.from(rulesMap.values());
    const quotas: ResourceQuotaStatus[] = await Promise.all(
      rules.map(async (rule) => {
        const used = await this.countResourceUsage(orgId, rule.key, rule.period);
        const remaining = Math.max(0, rule.limit - used);
        return {
          ...rule,
          used,
          remaining,
          exceeded: used >= rule.limit,
        };
      })
    );
    return { planName, quotas };
  }
}
