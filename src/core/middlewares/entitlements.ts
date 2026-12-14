import https from 'node:https';
import { Request, Response, NextFunction } from 'express';

export interface EntitlementCompany {
  id: string;
  name: string;
  subdomain: string;
  status: string;
}

export interface EntitlementSubscription {
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'none';
  planName: string;
  planType: string;
  expiresAt: string;
  locked: boolean;
}

export interface EntitlementData {
  company: EntitlementCompany;
  subscription: EntitlementSubscription;
  products: string[];
  product: string;
  entitled: boolean;
  modules: string[];
  features: string[];
}

interface CacheEntry {
  status: number;
  data: EntitlementData | null;
  at: number;
}

const TTL_MS = 30_000;
const STALE_OK_MS = 15 * 60_000;
const cache = new Map<string, CacheEntry>();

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

export const isTenantWorkspaceHost = (value?: string | null): boolean => {
  if (!value) return false;
  const clean = String(value).split(':')[0].trim().toLowerCase();
  if (!clean || RESERVED_HOSTS.has(clean)) return false;
  const parts = clean.split('.');
  // Expected: <company>.<product>.orinite.com (4 parts)
  return clean.endsWith('.orinite.com') && parts.length >= 4;
};

export const normalizeHostProductSegment = (raw?: string | null): string => {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'accounts' || val === 'books') return 'books';
  if (val === 'billing') return 'billing';
  if (val === 'inventory') return 'inventory';
  if (val === 'sales' || val === 'crm') return 'crm';
  if (val === 'hrms') return 'hrms';
  return 'books';
};

export function parseEntitlementProduct(raw: unknown): 'accounts' | 'billing' | 'inventory' | 'sales' | 'hrms' | undefined {
  if (typeof raw !== 'string') return undefined;
  switch (raw.trim().toLowerCase()) {
    case 'books':
    case 'accounts': return 'accounts';
    case 'crm':
    case 'sales': return 'sales';
    case 'billing': return 'billing';
    case 'inventory': return 'inventory';
    case 'hrms': return 'hrms';
  }
}

export const normalizeEntitlementProduct = (raw?: string | null) => parseEntitlementProduct(raw) || 'accounts';

export function getActiveWorkspaceProducts(products: unknown) {
  if (!Array.isArray(products)) return [];
  return [...new Set(products.flatMap(product => {
    const normalized = parseEntitlementProduct(product);
    return normalized ? [normalized] : [];
  }))];
}

export const resolveHost = (req: Request): string => {
  // 1. Check forwarded host header ONLY if it is an actual tenant workspace domain
  const forwardedHost = req.headers['x-forwarded-host'];
  if (typeof forwardedHost === 'string' && forwardedHost.trim()) {
    const candidate = forwardedHost.split(',')[0].trim().split(':')[0].toLowerCase();
    if (isTenantWorkspaceHost(candidate)) {
      return candidate;
    }
  }

  // 2. Check host header ONLY if it is an actual tenant workspace domain
  const hostHeader = req.headers.host;
  if (typeof hostHeader === 'string' && hostHeader.trim()) {
    const raw = hostHeader.split(':')[0].toLowerCase();
    if (isTenantWorkspaceHost(raw)) {
      return raw;
    }
  }

  // 3. Check Origin or Referer when frontend calls Render cross-origin (e.g. company.books.orinite.com -> *.onrender.com)
  const origin = (req.headers.origin as string) || (req.headers.referer as string);
  if (origin && typeof origin === 'string') {
    try {
      const parsed = new URL(origin);
      const originHost = parsed.hostname.toLowerCase();
      if (isTenantWorkspaceHost(originHost)) {
        return originHost;
      }
    } catch {}
  }

  // 4. Check explicit x-subdomain + x-product / x-app-target headers
  const subdomain = req.headers['x-subdomain'];
  const rawProduct = (req.headers['x-product'] as string) || (req.headers['x-app-target'] as string) || 'books';
  const productSegment = normalizeHostProductSegment(rawProduct);
  if (typeof subdomain === 'string' && subdomain.trim()) {
    const cleanSub = subdomain.trim().toLowerCase();
    if (!['localhost', '127.0.0.1', 'api', 'admin', 'www', 'books', 'billing', 'inventory'].includes(cleanSub)) {
      return `${cleanSub}.${productSegment}.orinite.com`;
    }
  }

  return String(hostHeader || '').split(':')[0].toLowerCase();
};

export const extractSubdomainFromHost = (host?: string | null): { subdomain: string | null; product: string } => {
  const clean = String(host || '').split(':')[0].trim().toLowerCase();
  if (!isTenantWorkspaceHost(clean)) {
    return { subdomain: null, product: 'accounts' };
  }
  const parts = clean.split('.');
  return {
    subdomain: parts[0] || null,
    product: normalizeEntitlementProduct(parts[1]),
  };
};

export const isLocalDevHost = (host: string): boolean => {
  return ['localhost', '127.0.0.1', '::1'].includes(host) || host.startsWith('localhost:');
};

const requestJson = (url: string, headers: Record<string, string>): Promise<{ status: number; body: any }> => {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers,
        family: 4, // Guarantee IPv4 socket to avoid Windows dual-stack timeout
        timeout: 5000,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode || 200, body: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode || 200, body: null });
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Orinite Entitlements API request timed out after 5000ms'));
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
};

async function fetchEntitlementsUrl(cacheKey: string, url: string, allowStale = true): Promise<CacheEntry> {
  const hit = cache.get(cacheKey);
  if (allowStale && hit && Date.now() - hit.at < TTL_MS) {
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

    const fresh: CacheEntry = { status, data: body?.data ?? null, at: Date.now() };
    cache.set(cacheKey, fresh);
    return fresh;
  } catch (err) {
    // Orinite unreachable: reuse recent good answer under 15 minutes, never invent one
    if (allowStale && hit && hit.status === 200 && Date.now() - hit.at < STALE_OK_MS) {
      return hit;
    }
    throw err;
  }
}

export async function fetchEntitlements(host: string): Promise<{ status: number; data: EntitlementData | null }> {
  const apiBase = (process.env.ORINITE_API_BASE || 'https://api.orinite.com/api/v1').replace(/\/+$/, '');
  const url = `${apiBase}/platform/entitlements?host=${encodeURIComponent(host)}`;
  const res = await fetchEntitlementsUrl(host, url);
  return { status: res.status, data: res.data };
}

export async function getEntitlements(host: string, allowStale = true): Promise<CacheEntry> {
  const apiBase = (process.env.ORINITE_API_BASE || 'https://api.orinite.com/api/v1').replace(/\/+$/, '');
  const url = `${apiBase}/platform/entitlements?host=${encodeURIComponent(host)}`;
  return fetchEntitlementsUrl(host, url, allowStale);
}

export async function getEntitlementsByProduct(subdomain: string, product: string, allowStale = true): Promise<CacheEntry> {
  const cleanSub = subdomain.trim().toLowerCase();
  const normProd = normalizeEntitlementProduct(product);
  const apiBase = (process.env.ORINITE_API_BASE || 'https://api.orinite.com/api/v1').replace(/\/+$/, '');
  const url = `${apiBase}/platform/entitlements?subdomain=${encodeURIComponent(cleanSub)}&product=${encodeURIComponent(normProd)}`;
  return fetchEntitlementsUrl(`${cleanSub}::${normProd}`, url, allowStale);
}

/**
 * Fetches normalized modules & features across all entitled Finance products
 * (accounts, billing, inventory) for a tenant so CreateRolePage matrices and
 * sidebar checks always have canonical, up-to-date feature keys.
 */
export async function getMergedFinanceEntitlements(subdomain: string, currentProduct: string) {
  const primaryProd = normalizeEntitlementProduct(currentProduct);
  const primary = await getEntitlementsByProduct(subdomain, primaryProd);
  const primaryData = primary.data;
  let products = getActiveWorkspaceProducts(primaryData?.products);
  const financeProducts = ['accounts', 'billing', 'inventory'] as const;
  const candidates = primary.status === 403 && !products.length
    ? financeProducts.filter(product => product !== primaryProd)
    : financeProducts.filter(product => products.includes(product) && product !== primaryProd);
  const results = await Promise.allSettled(candidates.map(product => getEntitlementsByProduct(subdomain, product)));
  const entitled = results.flatMap(result => result.status === 'fulfilled' && result.value.status === 200 &&
    result.value.data?.entitled && !result.value.data.subscription?.locked ? [result.value.data] : []);
  if (!products.length && primary.status === 403) {
    products = getActiveWorkspaceProducts(entitled.flatMap(data => data.products || []));
    if (!products.length && results.some(result => result.status === 'rejected')) {
      throw new Error('Unable to resolve remaining workspace products');
    }
  }

  const currentAllowed = primary.status === 200 && primaryData?.entitled &&
    !primaryData.subscription?.locked && products.includes(primaryProd);
  const sources = currentAllowed ? [primaryData!, ...entitled] : entitled;
  return {
    status: primary.status,
    current: primaryData,
    currentAllowed: Boolean(currentAllowed),
    workspaceLocked: Boolean(primaryData?.subscription?.locked && !entitled.length),
    modules: [...new Set(sources.flatMap(data => data.modules || []))],
    features: [...new Set(sources.flatMap(data => data.features || []))],
    products
  };
}

/**
 * Express middleware to verify tenant entitlement server-to-server.
 * Attaches req.tenant and req.entitlements when entitled.
 */
export async function requireEntitlement(req: Request, res: Response, next: NextFunction) {
  const host = resolveHost(req);

  // Local development uses verified platform entitlements too. No synthetic plan.

  try {
    const { status, data } = await getEntitlements(host, ['GET', 'HEAD', 'OPTIONS'].includes(req.method));

    if (status === 200 && data?.entitled) {
      const authenticatedOrg = String((req as any).org?._id || '');
      const entitledOrg = String(data.company?.id || '');
      if (authenticatedOrg && entitledOrg && authenticatedOrg !== entitledOrg) {
        return res.status(403).json({ success: false, message: 'Workspace entitlement does not match the session' });
      }
      (req as any).tenant = data;
      (req as any).entitlements = data;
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
  } catch (err: any) {
    console.error(`[Entitlements] Unreachable for host ${host}:`, err?.message || err);
    return res.status(503).json({ success: false, message: 'Service unavailable, try again shortly' });
  }
}

/**
 * Route-level guard for specific module permissions
 */
export const requireModule = (key: string) => (req: Request, res: Response, next: NextFunction) => {
  const tenant = (req as any).tenant;
  if (!tenant || tenant.entitled !== true || tenant.subscription?.locked) return res.status(403).json({ success: false, message: 'Verified active workspace entitlement is required' });
  if (tenant.modules?.includes('all') || tenant.modules?.includes(key)) {
    return next();
  }
  return res.status(403).json({ success: false, message: `Module '${key}' not in plan` });
};

/**
 * Enforces that the requested product (e.g., 'inventory', 'accounts', 'billing')
 * is actively included in the tenant's Orinite subscribed products list.
 */
export function workspaceHasProduct(req: Request, product: string) {
  const tenant = (req as any).tenant;
  const required = parseEntitlementProduct(product);
  return Boolean(required && tenant?.entitled === true && !tenant?.subscription?.locked &&
    getActiveWorkspaceProducts(tenant?.products).includes(required));
}

export const requireProduct = (requiredProduct: string) => (req: Request, res: Response, next: NextFunction) => {
  const tenant = (req as any).tenant;
  if (!tenant) {
    return res.status(403).json({ success: false, message: 'Workspace entitlement context missing' });
  }
  if (tenant.subscription?.locked) {
    return res.status(403).json({ success: false, message: 'Workspace subscription is locked' });
  }
  if (workspaceHasProduct(req, requiredProduct)) return next();
  return res.status(403).json({
    success: false,
    code: 'PRODUCT_NOT_ACTIVE',
    message: 'Product ' + requiredProduct + ' is not included in your active subscription plan.'
  });
};
