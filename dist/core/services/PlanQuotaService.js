"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PlanQuotaService = exports.QUOTA_RESOURCE_REGISTRY = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
/**
 * Unified registry of all ERP resources eligible for dynamic plan capping.
 * Superadmin can activate or modify any limit via plan.limits or plan.resourceLimits
 * without requiring an ERP backend redeploy.
 */
exports.QUOTA_RESOURCE_REGISTRY = {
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
        extraFilter: { status: { $ne: 'Void' } },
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
        extraFilter: { status: { $ne: 'Cancelled' } },
    },
    bills: {
        collection: 'bills',
        label: 'Bills',
        defaultPeriod: 'monthly',
        dateField: 'createdAt',
        extraFilter: { status: { $ne: 'Void' } },
    },
    purchase_orders: {
        collection: 'purchaseorders',
        label: 'Purchase Orders',
        defaultPeriod: 'monthly',
        dateField: 'createdAt',
        extraFilter: { status: { $ne: 'Cancelled' } },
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
        collection: 'journals',
        label: 'Manual Journals',
        defaultPeriod: 'monthly',
        dateField: 'createdAt',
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
const STANDARD_LIMIT_FIELD_MAP = [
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
const normalizeKey = (raw) => String(raw || '').trim().toLowerCase().replace(/-/g, '_');
const buildTenantMatch = (orgId) => {
    const orgObjId = mongoose_1.default.Types.ObjectId.isValid(orgId) ? new mongoose_1.default.Types.ObjectId(orgId) : null;
    const orClauses = [{ orgId: String(orgId) }, { companyId: String(orgId) }];
    if (orgObjId) {
        orClauses.push({ orgId: orgObjId }, { companyId: orgObjId });
    }
    return { $or: orClauses };
};
const getPeriodStart = (period) => {
    const now = new Date();
    if (period === 'monthly') {
        return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
    }
    if (period === 'yearly') {
        return new Date(Date.UTC(now.getUTCFullYear(), 0, 1, 0, 0, 0, 0));
    }
    return null;
};
class PlanQuotaService {
    /**
     * Reads the live Subscription + Plan directly from shared MongoDB so any limit change
     * saved in Superadmin takes effect immediately with zero stale cache.
     */
    static async resolveTenantQuotaRules(orgId) {
        const empty = { planName: 'Default Plan', rulesMap: new Map() };
        if (!orgId)
            return empty;
        const orgObjId = mongoose_1.default.Types.ObjectId.isValid(orgId) ? new mongoose_1.default.Types.ObjectId(orgId) : null;
        const subscription = (orgObjId ? await mongoose_1.default.connection.collection('subscriptions').findOne({ companyId: orgObjId }) : null) ||
            (orgObjId ? await mongoose_1.default.connection.collection('subscriptions').findOne({ orgId: orgObjId }) : null) ||
            (await mongoose_1.default.connection.collection('subscriptions').findOne({ companyId: String(orgId) })) ||
            (await mongoose_1.default.connection.collection('subscriptions').findOne({ orgId: String(orgId) }));
        let plan = null;
        if (subscription?.planId) {
            const planObjId = mongoose_1.default.Types.ObjectId.isValid(String(subscription.planId))
                ? new mongoose_1.default.Types.ObjectId(String(subscription.planId))
                : null;
            plan =
                (planObjId ? await mongoose_1.default.connection.collection('plans').findOne({ _id: planObjId }) : null) ||
                    (await mongoose_1.default.connection.collection('plans').findOne({ _id: subscription.planId }));
        }
        const planName = String(plan?.name || subscription?.planName || 'Current Plan');
        const rulesMap = new Map();
        const limits = (plan?.limits && typeof plan.limits === 'object') ? plan.limits : {};
        // 1. Apply structured limits from plan.limits
        for (const def of STANDARD_LIMIT_FIELD_MAP) {
            const val = Number(limits[def.limitField] ?? 0);
            if (Number.isFinite(val) && val > 0) {
                rulesMap.set(def.resourceKey, {
                    key: def.resourceKey,
                    limit: Math.floor(val),
                    period: def.period,
                    label: def.label,
                    unit: def.unit || 'count',
                    source: 'plan.limits',
                });
            }
        }
        // 2. Dynamic extensible resourceLimits from Superadmin (overrides or adds any resource)
        if (Array.isArray(plan?.resourceLimits)) {
            for (const rawRule of plan.resourceLimits) {
                if (!rawRule || typeof rawRule !== 'object')
                    continue;
                const key = normalizeKey(rawRule.key);
                if (!key)
                    continue;
                const limitNum = Math.floor(Number(rawRule.limit ?? 0));
                const reg = exports.QUOTA_RESOURCE_REGISTRY[key];
                const rawPeriod = String(rawRule.period || reg?.defaultPeriod || 'total').toLowerCase();
                const period = rawPeriod === 'monthly' || rawPeriod === 'yearly' ? rawPeriod : 'total';
                const label = String(rawRule.label || reg?.label || key);
                if (limitNum <= 0) {
                    // Explicit 0 in resourceLimits overrides structured limit to Unlimited
                    rulesMap.delete(key);
                }
                else {
                    rulesMap.set(key, {
                        key,
                        limit: limitNum,
                        period,
                        label,
                        unit: reg?.measure === 'bytes' ? 'GB' : 'count',
                        source: 'plan.resourceLimits',
                    });
                }
            }
        }
        // 3. Company-specific Superadmin userLimit override (0 = unlimited, >0 = custom cap)
        if (subscription && subscription.userLimit !== undefined && subscription.userLimit !== null) {
            const overrideUsers = Math.floor(Number(subscription.userLimit));
            if (Number.isFinite(overrideUsers)) {
                if (overrideUsers <= 0) {
                    rulesMap.delete('users');
                }
                else {
                    rulesMap.set('users', {
                        key: 'users',
                        limit: overrideUsers,
                        period: 'total',
                        label: 'Users / Seats',
                        unit: 'count',
                        source: 'subscription.userLimit',
                    });
                }
            }
        }
        return { planName, rulesMap };
    }
    /** Counts current usage (count or GB rounded) for a given resource rule inside an organization. */
    static async countResourceUsage(orgId, resourceKey, period) {
        const key = normalizeKey(resourceKey);
        const entry = exports.QUOTA_RESOURCE_REGISTRY[key];
        const collectionName = entry?.collection || key.replace(/_/g, '');
        const filter = buildTenantMatch(orgId);
        if (entry?.extraFilter) {
            Object.assign(filter, entry.extraFilter);
        }
        const startDate = getPeriodStart(period);
        if (startDate) {
            const dateField = entry?.dateField || 'createdAt';
            filter[dateField] = { $gte: startDate };
        }
        const col = mongoose_1.default.connection.collection(collectionName);
        if (entry?.measure === 'bytes') {
            const field = entry.bytesField || 'fileSizeInBytes';
            const agg = await col
                .aggregate([
                { $match: filter },
                { $group: { _id: null, totalBytes: { $sum: { $ifNull: [`$${field}`, 0] } } } },
            ])
                .toArray();
            const totalBytes = Number(agg?.[0]?.totalBytes || 0);
            return Number((totalBytes / (1024 * 1024 * 1024)).toFixed(4));
        }
        return col.countDocuments(filter);
    }
    /** Checks whether creating `incomingDelta` units of `resourceKey` is permitted by the tenant's plan. */
    static async assertWithinQuota(orgId, resourceKey, incomingDelta = 1) {
        const key = normalizeKey(resourceKey);
        const reg = exports.QUOTA_RESOURCE_REGISTRY[key];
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
        const used = await this.countResourceUsage(orgId, key, rule.period);
        const projected = used + incomingDelta;
        const remaining = Math.max(0, rule.limit - used);
        if (projected > rule.limit) {
            const periodText = rule.period === 'monthly' ? ' per month' : rule.period === 'yearly' ? ' per year' : '';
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
                message: `Plan limit reached: Your "${planName}" plan allows up to ${rule.limit}${unitSuffix} ${rule.label.toLowerCase()}${periodText} (${used}${unitSuffix}/${rule.limit}${unitSuffix} used). Please upgrade your plan in Superadmin.`,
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
    static async getQuotaSummary(orgId) {
        const { planName, rulesMap } = await this.resolveTenantQuotaRules(orgId);
        const rules = Array.from(rulesMap.values());
        const quotas = await Promise.all(rules.map(async (rule) => {
            const used = await this.countResourceUsage(orgId, rule.key, rule.period);
            const remaining = Math.max(0, rule.limit - used);
            return {
                ...rule,
                used,
                remaining,
                exceeded: used >= rule.limit,
            };
        }));
        return { planName, quotas };
    }
}
exports.PlanQuotaService = PlanQuotaService;
