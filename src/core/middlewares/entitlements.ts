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

export const resolveHost = (req: Request): string => {
  // 1. Check forwarded host header (behind Cloudflare / reverse proxy)
  const forwardedHost = req.headers['x-forwarded-host'];
  if (typeof forwardedHost === 'string' && forwardedHost.trim()) {
    const candidate = forwardedHost.split(',')[0].trim().split(':')[0].toLowerCase();
    if (!['localhost', '127.0.0.1', '::1', 'api.orinite.com'].includes(candidate)) {
      return candidate;
    }
  }

  // 2. Check host header
  const hostHeader = req.headers.host;
  if (typeof hostHeader === 'string' && hostHeader.trim()) {
    const raw = hostHeader.split(':')[0].toLowerCase();
    if (!['localhost', '127.0.0.1', '::1', 'api.orinite.com'].includes(raw)) {
      return raw;
    }
  }

  // 3. Check Origin or Referer if request comes from client browser
  const origin = (req.headers.origin as string) || (req.headers.referer as string);
  if (origin && typeof origin === 'string') {
    try {
      const parsed = new URL(origin);
      const originHost = parsed.hostname.toLowerCase();
      if (originHost && !['localhost', '127.0.0.1', '::1'].includes(originHost)) {
        return originHost;
      }
    } catch {}
  }

  // 4. Check explicit x-subdomain / x-product headers
  const subdomain = req.headers['x-subdomain'];
  const product = (req.headers['x-product'] as string) || (req.headers['x-app-target'] as string) || 'books';
  if (typeof subdomain === 'string' && subdomain.trim()) {
    const cleanSub = subdomain.trim().toLowerCase();
    if (!['localhost', '127.0.0.1', 'api', 'admin', 'www'].includes(cleanSub)) {
      return `${cleanSub}.${product}.orinite.com`;
    }
  }

  return String(hostHeader || '').split(':')[0].toLowerCase();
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

export async function fetchEntitlements(host: string): Promise<{ status: number; data: EntitlementData | null }> {
  const apiBase = (process.env.ORINITE_API_BASE || 'https://api.orinite.com/api/v1').replace(/\/+$/, '');
  const platformKey = process.env.ORINITE_PLATFORM_KEY || '';

  if (!platformKey) {
    console.error('[Entitlements] Warning: ORINITE_PLATFORM_KEY is missing from environment.');
  }

  const url = `${apiBase}/platform/entitlements?host=${encodeURIComponent(host)}`;
  const { status, body } = await requestJson(url, {
    'X-Platform-Key': platformKey,
  });

  if (status >= 500 || status === 429) {
    throw new Error(`Orinite Entitlements API error: HTTP ${status}`);
  }

  const data = body?.data ?? null;
  return { status, data };
}

export async function getEntitlements(host: string): Promise<CacheEntry> {
  const hit = cache.get(host);
  if (hit && Date.now() - hit.at < TTL_MS) {
    return hit;
  }

  try {
    const fresh = { ...(await fetchEntitlements(host)), at: Date.now() };
    cache.set(host, fresh);
    return fresh;
  } catch (err) {
    // Orinite unreachable: reuse recent good answer under 15 minutes, never invent one
    if (hit && hit.status === 200 && Date.now() - hit.at < STALE_OK_MS) {
      return hit;
    }
    throw err;
  }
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
