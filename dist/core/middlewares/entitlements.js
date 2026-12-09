"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireProduct = exports.requireModule = exports.isLocalDevHost = exports.extractSubdomainFromHost = exports.resolveHost = exports.normalizeEntitlementProduct = exports.normalizeHostProductSegment = exports.isTenantWorkspaceHost = void 0;
exports.fetchEntitlements = fetchEntitlements;
exports.getEntitlements = getEntitlements;
exports.getEntitlementsByProduct = getEntitlementsByProduct;
exports.getMergedFinanceEntitlements = getMergedFinanceEntitlements;
exports.requireEntitlement = requireEntitlement;
const node_https_1 = __importDefault(require("node:https"));
const TTL_MS = 30_000;
const STALE_OK_MS = 15 * 60_000;
const cache = new Map();
const RESERVED_HOSTS = new Set([
    'localhost',
    '127.0.0.1',
    '::1',
    'api.orinite.com',
    'www.orinite.com',
    'orinite.com',
    'admin.orinite.com',
    'superadmin.orinite.com',
]);
const isTenantWorkspaceHost = (value) => {
    if (!value)
        return false;
    const clean = String(value).split(':')[0].trim().toLowerCase();
    if (!clean || RESERVED_HOSTS.has(clean))
        return false;
    const parts = clean.split('.');
    // Expected: <company>.<product>.orinite.com (4 parts)
    return clean.endsWith('.orinite.com') && parts.length >= 4;
};
exports.isTenantWorkspaceHost = isTenantWorkspaceHost;
const normalizeHostProductSegment = (raw) => {
    const val = String(raw || '').trim().toLowerCase();
    if (val === 'accounts' || val === 'books')
        return 'books';
    if (val === 'billing')
        return 'billing';
    if (val === 'inventory')
        return 'inventory';
    if (val === 'sales' || val === 'crm')
        return 'crm';
    if (val === 'hrms')
        return 'hrms';
    return 'books';
};
exports.normalizeHostProductSegment = normalizeHostProductSegment;
const normalizeEntitlementProduct = (raw) => {
    const val = String(raw || '').trim().toLowerCase();
    if (val === 'books' || val === 'accounts')
        return 'accounts';
    if (val === 'billing')
        return 'billing';
    if (val === 'inventory')
        return 'inventory';
    if (val === 'crm' || val === 'sales')
        return 'sales';
    if (val === 'hrms')
        return 'hrms';
    return 'accounts';
};
exports.normalizeEntitlementProduct = normalizeEntitlementProduct;
const resolveHost = (req) => {
    // 1. Check forwarded host header ONLY if it is an actual tenant workspace domain
    const forwardedHost = req.headers['x-forwarded-host'];
    if (typeof forwardedHost === 'string' && forwardedHost.trim()) {
        const candidate = forwardedHost.split(',')[0].trim().split(':')[0].toLowerCase();
        if ((0, exports.isTenantWorkspaceHost)(candidate)) {
            return candidate;
        }
    }
    // 2. Check host header ONLY if it is an actual tenant workspace domain
    const hostHeader = req.headers.host;
    if (typeof hostHeader === 'string' && hostHeader.trim()) {
        const raw = hostHeader.split(':')[0].toLowerCase();
        if ((0, exports.isTenantWorkspaceHost)(raw)) {
            return raw;
        }
    }
    // 3. Check Origin or Referer when frontend calls Render cross-origin (e.g. company.books.orinite.com -> *.onrender.com)
    const origin = req.headers.origin || req.headers.referer;
    if (origin && typeof origin === 'string') {
        try {
            const parsed = new URL(origin);
            const originHost = parsed.hostname.toLowerCase();
            if ((0, exports.isTenantWorkspaceHost)(originHost)) {
                return originHost;
            }
        }
        catch { }
    }
    // 4. Check explicit x-subdomain + x-product / x-app-target headers
    const subdomain = req.headers['x-subdomain'];
    const rawProduct = req.headers['x-product'] || req.headers['x-app-target'] || 'books';
    const productSegment = (0, exports.normalizeHostProductSegment)(rawProduct);
    if (typeof subdomain === 'string' && subdomain.trim()) {
        const cleanSub = subdomain.trim().toLowerCase();
        if (!['localhost', '127.0.0.1', 'api', 'admin', 'www', 'books', 'billing', 'inventory'].includes(cleanSub)) {
            return `${cleanSub}.${productSegment}.orinite.com`;
        }
    }
    return String(hostHeader || '').split(':')[0].toLowerCase();
};
exports.resolveHost = resolveHost;
const extractSubdomainFromHost = (host) => {
    const clean = String(host || '').split(':')[0].trim().toLowerCase();
    if (!(0, exports.isTenantWorkspaceHost)(clean)) {
        return { subdomain: null, product: 'accounts' };
    }
    const parts = clean.split('.');
    return {
        subdomain: parts[0] || null,
        product: (0, exports.normalizeEntitlementProduct)(parts[1]),
    };
};
exports.extractSubdomainFromHost = extractSubdomainFromHost;
const isLocalDevHost = (host) => {
    return ['localhost', '127.0.0.1', '::1'].includes(host) || host.startsWith('localhost:');
};
exports.isLocalDevHost = isLocalDevHost;
const requestJson = (url, headers) => {
    return new Promise((resolve, reject) => {
        const req = node_https_1.default.get(url, {
            headers,
            family: 4, // Guarantee IPv4 socket to avoid Windows dual-stack timeout
            timeout: 5000,
        }, (res) => {
            let raw = '';
            res.on('data', (chunk) => {
                raw += chunk;
            });
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode || 200, body: JSON.parse(raw) });
                }
                catch {
                    resolve({ status: res.statusCode || 200, body: null });
                }
            });
        });
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Orinite Entitlements API request timed out after 5000ms'));
        });
        req.on('error', (err) => {
            reject(err);
        });
    });
};
async function fetchEntitlementsUrl(cacheKey, url) {
    const hit = cache.get(cacheKey);
    if (hit && Date.now() - hit.at < TTL_MS) {
        return hit;
    }
    const platformKey = process.env.ORINITE_PLATFORM_KEY || '';
    if (!platformKey) {
        console.error('[Entitlements] Warning: ORINITE_PLATFORM_KEY is missing from environment.');
    }
    try {
        const { status, body } = await requestJson(url, {
            'X-Platform-Key': platformKey,
        });
        if (status >= 500 || status === 429) {
            throw new Error(`Orinite Entitlements API error: HTTP ${status}`);
        }
        const fresh = { status, data: body?.data ?? null, at: Date.now() };
        cache.set(cacheKey, fresh);
        return fresh;
    }
    catch (err) {
        // Orinite unreachable: reuse recent good answer under 15 minutes, never invent one
        if (hit && hit.status === 200 && Date.now() - hit.at < STALE_OK_MS) {
            return hit;
        }
        throw err;
    }
}
async function fetchEntitlements(host) {
    const apiBase = (process.env.ORINITE_API_BASE || 'https://api.orinite.com/api/v1').replace(/\/+$/, '');
    const url = `${apiBase}/platform/entitlements?host=${encodeURIComponent(host)}`;
    const res = await fetchEntitlementsUrl(host, url);
    return { status: res.status, data: res.data };
}
async function getEntitlements(host) {
    const apiBase = (process.env.ORINITE_API_BASE || 'https://api.orinite.com/api/v1').replace(/\/+$/, '');
    const url = `${apiBase}/platform/entitlements?host=${encodeURIComponent(host)}`;
    return fetchEntitlementsUrl(host, url);
}
async function getEntitlementsByProduct(subdomain, product) {
    const cleanSub = subdomain.trim().toLowerCase();
    const normProd = (0, exports.normalizeEntitlementProduct)(product);
    const apiBase = (process.env.ORINITE_API_BASE || 'https://api.orinite.com/api/v1').replace(/\/+$/, '');
    const url = `${apiBase}/platform/entitlements?subdomain=${encodeURIComponent(cleanSub)}&product=${encodeURIComponent(normProd)}`;
    return fetchEntitlementsUrl(`${cleanSub}::${normProd}`, url);
}
/**
 * Fetches normalized modules & features across all entitled Finance products
 * (accounts, billing, inventory) for a tenant so CreateRolePage matrices and
 * sidebar checks always have canonical, up-to-date feature keys.
 */
async function getMergedFinanceEntitlements(subdomain, currentProduct) {
    const primaryProd = (0, exports.normalizeEntitlementProduct)(currentProduct);
    const primary = await getEntitlementsByProduct(subdomain, primaryProd);
    const primaryData = primary.data;
    if (!primaryData || primary.status !== 200) {
        return {
            status: primary.status,
            current: primaryData,
            modules: primaryData?.modules || [],
            features: primaryData?.features || [],
            products: primaryData?.products || [],
        };
    }
    const financeProducts = (primaryData.products || []).filter((p) => ['accounts', 'billing', 'inventory'].includes(p));
    const extraProducts = financeProducts.filter((p) => p !== primaryProd);
    const extraResults = await Promise.allSettled(extraProducts.map((prod) => getEntitlementsByProduct(subdomain, prod)));
    const moduleSet = new Set(primaryData.modules || []);
    const featureSet = new Set(primaryData.features || []);
    for (const res of extraResults) {
        if (res.status === 'fulfilled' && res.value.status === 200 && res.value.data?.entitled) {
            for (const m of res.value.data.modules || [])
                moduleSet.add(m);
            for (const f of res.value.data.features || [])
                featureSet.add(f);
        }
    }
    return {
        status: primary.status,
        current: primaryData,
        modules: Array.from(moduleSet),
        features: Array.from(featureSet),
        products: primaryData.products || [],
    };
}
/**
 * Express middleware to verify tenant entitlement server-to-server.
 * Attaches req.tenant and req.entitlements when entitled.
 */
async function requireEntitlement(req, res, next) {
    const host = (0, exports.resolveHost)(req);
    // In local development when not hitting a real *.orinite.com host, bypass gracefully
    if ((0, exports.isLocalDevHost)(host) && process.env.NODE_ENV !== 'production') {
        req.tenant = {
            company: { id: 'dev-local', name: 'Local Development', subdomain: 'dev', status: 'Active' },
            subscription: { status: 'active', planName: 'Enterprise', planType: 'All', expiresAt: '2099-01-01', locked: false },
            products: ['accounts', 'billing', 'inventory'],
            product: 'accounts',
            entitled: true,
            modules: ['all'],
            features: ['all'],
        };
        req.entitlements = req.tenant;
        return next();
    }
    try {
        const { status, data } = await getEntitlements(host);
        if (status === 200 && data?.entitled) {
            req.tenant = data;
            req.entitlements = data;
            return next();
        }
        if (status === 404) {
            return res.status(404).json({ success: false, message: 'Workspace not found' });
        }
        if (status === 403) {
            return res.status(403).json({
                success: false,
                message: 'Not available on your plan',
                subscription: data?.subscription,
            });
        }
        console.error(`[Entitlements] Config/Auth issue: HTTP ${status} for host ${host}`);
        return res.status(503).json({ success: false, message: 'Service unavailable' });
    }
    catch (err) {
        console.error(`[Entitlements] Unreachable for host ${host}:`, err?.message || err);
        return res.status(503).json({ success: false, message: 'Service unavailable, try again shortly' });
    }
}
/**
 * Route-level guard for specific module permissions
 */
const requireModule = (key) => (req, res, next) => {
    const tenant = req.tenant;
    if (!tenant)
        return next();
    if (tenant.modules?.includes('all') || tenant.modules?.includes(key)) {
        return next();
    }
    return res.status(403).json({ success: false, message: `Module '${key}' not in plan` });
};
exports.requireModule = requireModule;
/**
 * Enforces that the requested product (e.g., 'inventory', 'accounts', 'billing')
 * is actively included in the tenant's Orinite subscribed products list.
 */
const requireProduct = (requiredProduct) => (req, res, next) => {
    const tenant = req.tenant;
    if (!tenant) {
        return res.status(403).json({ success: false, message: 'Workspace entitlement context missing' });
    }
    const normalizedRequired = (0, exports.normalizeEntitlementProduct)(requiredProduct);
    const products = Array.isArray(tenant.products)
        ? tenant.products.map((p) => (0, exports.normalizeEntitlementProduct)(p))
        : [];
    if (tenant.subscription?.locked) {
        return res.status(403).json({ success: false, message: 'Workspace subscription is locked' });
    }
    if (products.includes(normalizedRequired)) {
        return next();
    }
    return res.status(403).json({
        success: false,
        message: `Product '${requiredProduct}' is not included in your active subscription plan.`,
    });
};
exports.requireProduct = requireProduct;
