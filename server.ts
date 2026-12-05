import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fetchLiveBpsSnapshot,
  type BpsTelemetrySnapshot,
  type KnownRegionRef,
} from './src/engine/bpsAdapter.ts';
import {
  buildSecurityHeaders,
  createSlidingWindowRateLimiter,
  isValidBpsApiKey,
} from './src/utils/securityHeaders.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const REFRESH_COOLDOWN_MS = 60 * 1000; // 60s anti-abuse cooldown on ?refresh=1

interface RawRegencyMeta {
  bpsCode: string;
  name: string;
  provinceCode: string;
  provinceName: string;
}

function loadJsonFile<T>(relativePath: string): T {
  const fullPath = path.resolve(__dirname, relativePath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as T;
}

const REGENCIES_META = loadJsonFile<RawRegencyMeta[]>('src/data/regenciesMeta.json');
const OFFICIAL_SNAPSHOT = loadJsonFile<BpsTelemetrySnapshot>('src/data/bpsOfficialSnapshot.json');

const KNOWN_REGENCIES: KnownRegionRef[] = REGENCIES_META.map((r) => ({
  bpsCode: r.bpsCode,
  name: r.name,
  provinceCode: r.provinceCode,
}));

const provinceDedup = new Map<string, KnownRegionRef>();
for (const r of REGENCIES_META) {
  if (!provinceDedup.has(r.provinceCode)) {
    provinceDedup.set(r.provinceCode, {
      bpsCode: r.provinceCode,
      name: r.provinceName,
      provinceCode: r.provinceCode,
    });
  }
}
const KNOWN_PROVINCES: KnownRegionRef[] = [...provinceDedup.values()];

interface CacheState {
  snapshot: BpsTelemetrySnapshot;
  expiresAt: number;
  lastRefreshAttemptAt: number;
}

let liveCache: CacheState | null = null;
let inflightSync: Promise<BpsTelemetrySnapshot> | null = null;

function getBpsApiKey(): string | null {
  const raw = process.env.BPS_API_KEY?.trim();
  return isValidBpsApiKey(raw) ? raw! : null;
}

const apiRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

const refreshRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 5,
});

async function resolveBpsTelemetry(forceRefresh: boolean): Promise<{
  snapshot: BpsTelemetrySnapshot;
  hasServerKey: boolean;
  cached: boolean;
  note?: string;
}> {
  const apiKey = getBpsApiKey();
  if (!apiKey) {
    return {
      snapshot: OFFICIAL_SNAPSHOT,
      hasServerKey: false,
      cached: true,
      note: 'Tambahkan BPS_API_KEY di Settings -> Secrets untuk mengaktifkan sinkronisasi live WebAPI BPS.',
    };
  }

  const now = Date.now();
  if (
    liveCache &&
    now < liveCache.expiresAt &&
    (!forceRefresh || now - liveCache.lastRefreshAttemptAt < REFRESH_COOLDOWN_MS)
  ) {
    return {
      snapshot: liveCache.snapshot,
      hasServerKey: true,
      cached: true,
      note:
        forceRefresh && now - liveCache.lastRefreshAttemptAt < REFRESH_COOLDOWN_MS
          ? 'Data BPS baru saja disinkronkan; menggunakan cache server.'
          : undefined,
    };
  }

  if (!inflightSync) {
    inflightSync = fetchLiveBpsSnapshot(apiKey, KNOWN_PROVINCES, KNOWN_REGENCIES)
      .then((fresh) => {
        const matchedAny = fresh.variables.some((v) => v.matchedProvinces >= 30);
        if (!matchedAny) {
          return OFFICIAL_SNAPSHOT;
        }
        liveCache = {
          snapshot: fresh,
          expiresAt: Date.now() + CACHE_TTL_MS,
          lastRefreshAttemptAt: Date.now(),
        };
        return fresh;
      })
      .catch(() => liveCache?.snapshot ?? OFFICIAL_SNAPSHOT)
      .finally(() => {
        inflightSync = null;
      });
  }

  const snapshot = await inflightSync;
  return {
    snapshot,
    hasServerKey: true,
    cached: false,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Global security headers (CSP & X-Frame-Options active in production, HSTS on HTTPS)
  app.use((req, res, next) => {
    const forwardedProto = String(req.headers['x-forwarded-proto'] ?? '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const isHttps = req.secure || forwardedProto === 'https';
    const headers = buildSecurityHeaders({ isProd: IS_PROD, isHttps });
    for (const [key, value] of Object.entries(headers)) {
      res.setHeader(key, value);
    }
    next();
  });

  // Harden read-only /api routes: GET/HEAD only, no-store, same-origin CORP & sliding-window rate limits
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      res.status(405).json({ ok: false, error: 'Method not allowed' });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const generalCheck = apiRateLimiter.check(clientIp);
    if (!generalCheck.allowed) {
      res.setHeader('Retry-After', String(generalCheck.retryAfterSec));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({ ok: false, error: 'Too many requests' });
      return;
    }

    let remaining = generalCheck.remaining;
    const isRefreshReq = req.query.refresh === '1' || req.query.refresh === 'true';
    if (isRefreshReq) {
      const refreshCheck = refreshRateLimiter.check(`refresh:${clientIp}`);
      if (!refreshCheck.allowed) {
        res.setHeader('Retry-After', String(refreshCheck.retryAfterSec));
        res.setHeader('X-RateLimit-Remaining', '0');
        res.status(429).json({ ok: false, error: 'Too many requests' });
        return;
      }
      remaining = Math.min(remaining, refreshCheck.remaining);
    }

    res.setHeader('X-RateLimit-Remaining', String(remaining));
    next();
  });

  // Read-only BPS WebAPI status endpoint (never exposes BPS_API_KEY)
  app.get('/api/bps/status', (_req, res) => {
    const hasServerKey = Boolean(getBpsApiKey());
    const active = liveCache?.snapshot ?? OFFICIAL_SNAPSHOT;
    res.json({
      ok: true,
      hasServerKey,
      source: active.source,
      fetchedAt: active.fetchedAt,
      years: active.years,
      variables: active.variables,
      cached: Boolean(liveCache),
      cacheExpiresAt: liveCache ? new Date(liveCache.expiresAt).toISOString() : null,
    });
  });

  // Read-only BPS WebAPI telemetry proxy with server-side caching & safe fallback
  app.get('/api/bps/telemetry', async (req, res) => {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    try {
      const result = await resolveBpsTelemetry(forceRefresh);
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        hasServerKey: result.hasServerKey,
        cached: result.cached,
        note: result.note,
        snapshot: result.snapshot,
      });
    } catch {
      res.status(200).json({
        ok: true,
        hasServerKey: Boolean(getBpsApiKey()),
        cached: true,
        note: 'Menggunakan snapshot resmi BPS 2022–2025 karena koneksi upstream BPS sedang sibuk.',
        snapshot: OFFICIAL_SNAPSHOT,
      });
    }
  });

  // Serve RFC 9116 security.txt explicitly while keeping dotfiles ignored in static middleware
  app.get('/.well-known/security.txt', (_req, res) => {
    const secPath = path.resolve(
      __dirname,
      IS_PROD ? 'dist/.well-known/security.txt' : 'public/.well-known/security.txt',
    );
    if (!fs.existsSync(secPath)) {
      res.status(404).type('text/plain; charset=utf-8').send('Not found');
      return;
    }
    res
      .type('text/plain; charset=utf-8')
      .sendFile(secPath, { dotfiles: 'allow' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false, dotfiles: 'ignore' }));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Safe final error handler that never leaks stack traces or internal paths
  app.use(
    (
      _err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (res.headersSent) return;
      res.status(500).json({ ok: false, error: 'Internal server error' });
    },
  );

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nusantara Pulse 3D server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
