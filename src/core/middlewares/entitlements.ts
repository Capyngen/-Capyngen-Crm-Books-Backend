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

export const normalizeEntitlementProduct = (raw?: string | null): string => {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'books' || val === 'accounts') return 'accounts';
  if (val === 'billing') return 'billing';
  if (val === 'inventory') return 'inventory';
  if (val === 'crm' || val === 'sales') return 'sales';
  if (val === 'hrms') return 'hrms';
  return 'accounts';
};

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

async function fetchEntitlementsUrl(cacheKey: string, url: string): Promise<CacheEntry> {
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

    const fresh: CacheEntry = { status, data: body?.data ?? null, at: Date.now() };
    cache.set(cacheKey, fresh);
    return fresh;
  } catch (err) {
    // Orinite unreachable: reuse recent good answer under 15 minutes, never invent one
    if (hit && hit.status === 200 && Date.now() - hit.at < STALE_OK_MS) {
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

export async function getEntitlements(host: string): Promise<CacheEntry> {
  const apiBase = (process.env.ORINITE_API_BASE || 'https://api.orinite.com/api/v1').replace(/\/+$/, '');
  const url = `${apiBase}/platform/entitlements?host=${encodeURIComponent(host)}`;
  return fetchEntitlementsUrl(host, url);
}

export async function getEntitlementsByProduct(subdomain: string, product: string): Promise<CacheEntry> {
  const cleanSub = subdomain.trim().toLowerCase();
  const normProd = normalizeEntitlementProduct(product);
  const apiBase = (process.env.ORINITE_API_BASE || 'https://api.orinite.com/api/v1').replace(/\/+$/, '');
  const url = `${apiBase}/platform/entitlements?subdomain=${encodeURIComponent(cleanSub)}&product=${encodeURIComponent(normProd)}`;
  return fetchEntitlementsUrl(`${cleanSub}::${normProd}`, url);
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

  if (!primaryData || primary.status !== 200) {
    return {
      status: primary.status,
      current: primaryData,
      modules: primaryData?.modules || [],
      features: primaryData?.features || [],
      products: primaryData?.products || [],
    };
  }

  const financeProducts = (primaryData.products || []).filter((p) =>
    ['accounts', 'billing', 'inventory'].includes(p)
  );
  const extraProducts = financeProducts.filter((p) => p !== primaryProd);

  const extraResults = await Promise.allSettled(
    extraProducts.map((prod) => getEntitlementsByProduct(subdomain, prod))
  );

  const moduleSet = new Set<string>(primaryData.modules || []);
  const featureSet = new Set<string>(primaryData.features || []);

  for (const res of extraResults) {
    if (res.status === 'fulfilled' && res.value.status === 200 && res.value.data?.entitled) {
      for (const m of res.value.data.modules || []) moduleSet.add(m);
      for (const f of res.value.data.features || []) featureSet.add(f);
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
export async function requireEntitlement(req: Request, res: Response, next: NextFunction) {
  const host = resolveHost(req);

  // In local development when not hitting a real *.orinite.com host, bypass gracefully
  if (isLocalDevHost(host) && process.env.NODE_ENV !== 'production') {
    (req as any).tenant = {
      company: { id: 'dev-local', name: 'Local Development', subdomain: 'dev', status: 'Active' },
      subscription: { status: 'active', planName: 'Enterprise', planType: 'All', expiresAt: '2099-01-01', locked: false },
      products: ['accounts', 'billing', 'inventory'],
      product: 'accounts',
      entitled: true,
      modules: ['all'],
      features: ['all'],
    };
    (req as any).entitlements = (req as any).tenant;
    return next();
  }

  try {
    const { status, data } = await getEntitlements(host);

    if (status === 200 && data?.entitled) {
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
  if (!tenant) return next();
  if (tenant.modules?.includes('all') || tenant.modules?.includes(key)) {
    return next();
  }
  return res.status(403).json({ success: false, message: `Module '${key}' not in plan` });
};

/**
 * Enforces that the requested product (e.g., 'inventory', 'accounts', 'billing')
 * is actively included in the tenant's Orinite subscribed products list.
 */
export const requireProduct = (requiredProduct: string) => (req: Request, res: Response, next: NextFunction) => {
  const tenant = (req as any).tenant;
  if (!tenant) {
    return res.status(403).json({ success: false, message: 'Workspace entitlement context missing' });
  }
  const normalizedRequired = normalizeEntitlementProduct(requiredProduct);
  const products: string[] = Array.isArray(tenant.products)
    ? tenant.products.map((p: string) => normalizeEntitlementProduct(p))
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
