export interface SecurityHeaderOptions {
  isProd: boolean;
  isHttps: boolean;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxTrackedKeys?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export interface SlidingWindowRateLimiter {
  check: (key: string, now?: number) => RateLimitResult;
}

export const PERMISSIONS_POLICY_VALUE =
  'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), interest-cohort=()';

const BPS_API_KEY_RE = /^[A-Za-z0-9_-]{8,128}$/;
const SAFE_LOCAL_GEO_URL_RE = /^\/data\/[a-zA-Z0-9._-]+\.geojson$/;

/**
 * Builds the strict Content-Security-Policy header string calibrated for Vite + MapLibre/Deck.gl
 * WebGL2 workers, Google Fonts, and Carto vector/basemap tiles without allowing unsafe eval.
 */
export function buildContentSecurityPolicy({ isProd, isHttps }: SecurityHeaderOptions): string {
  if (!isProd) {
    return '';
  }

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://*.cartocdn.com https://s3.amazonaws.com",
    "connect-src 'self' https://*.cartocdn.com https://s3.amazonaws.com",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "child-src 'self' blob:",
  ];

  if (isHttps) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

/**
 * Returns HTTP security headers appropriate for the current runtime environment and transport protocol.
 */
export function buildSecurityHeaders({ isProd, isHttps }: SecurityHeaderOptions): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': PERMISSIONS_POLICY_VALUE,
    'Cross-Origin-Opener-Policy': 'same-origin',
  };

  if (isProd) {
    headers['X-Frame-Options'] = 'SAMEORIGIN';
    const csp = buildContentSecurityPolicy({ isProd, isHttps });
    if (csp) {
      headers['Content-Security-Policy'] = csp;
    }
  }

  if (isProd && isHttps) {
    headers['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';
  }

  return headers;
}

/**
 * Memory-bounded sliding-window rate limiter keyed by client identifier (IP or route bucket).
 */
export function createSlidingWindowRateLimiter({
  windowMs,
  maxRequests,
  maxTrackedKeys = 5000,
}: RateLimiterOptions): SlidingWindowRateLimiter {
  const hitsByKey = new Map<string, number[]>();

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      const safeKey = key || 'unknown';
      const cutoff = now - windowMs;
      const existing = hitsByKey.get(safeKey);
      const recent = existing ? existing.filter((ts) => ts > cutoff) : [];

      if (recent.length >= maxRequests) {
        hitsByKey.set(safeKey, recent);
        const oldest = recent[0] ?? now;
        const retryAfterMs = Math.max(1000, oldest + windowMs - now);
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec: Math.ceil(retryAfterMs / 1000),
        };
      }

      if (!existing && hitsByKey.size >= maxTrackedKeys) {
        const oldestKey = hitsByKey.keys().next().value;
        if (oldestKey !== undefined) {
          hitsByKey.delete(oldestKey);
        }
      }

      recent.push(now);
      hitsByKey.delete(safeKey);
      hitsByKey.set(safeKey, recent);

      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - recent.length),
        retryAfterSec: 0,
      };
    },
  };
}

/**
 * Validates that a configured server-side BPS API key is non-placeholder and syntactically safe.
 */
export function isValidBpsApiKey(raw: string | undefined): boolean {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed || trimmed === 'MY_BPS_API_KEY') {
    return false;
  }
  return BPS_API_KEY_RE.test(trimmed);
}

/**
 * Restricts client-side GeoJSON fetches strictly to validated local `/data/*.geojson` assets.
 */
export function isSafeLocalGeoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.includes('..')) return false;
  return SAFE_LOCAL_GEO_URL_RE.test(url);
}
