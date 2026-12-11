import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
  createSlidingWindowRateLimiter,
  isSafeLocalGeoUrl,
  isValidBpsApiKey,
} from './securityHeaders.ts';
import { parseExplorerSearchParams } from './urlState.ts';
import { escapeCsvCell } from './bpsCsvExport.ts';
import { createRegionMatcher, parseBpsDataResponse } from '../engine/bpsAdapter.ts';

test('buildSecurityHeaders enforces strict headers in production HTTPS vs local HTTP & dev', () => {
  const prodHttps = buildSecurityHeaders({ isProd: true, isHttps: true });
  assert.equal(prodHttps['X-Content-Type-Options'], 'nosniff');
  assert.equal(prodHttps['X-Frame-Options'], 'SAMEORIGIN');
  assert.equal(prodHttps['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.equal(prodHttps['Cross-Origin-Opener-Policy'], 'same-origin');
  assert.ok(prodHttps['Permissions-Policy']?.includes('camera=()'));
  assert.ok(prodHttps['Strict-Transport-Security']?.includes('max-age=63072000'));
  assert.ok(prodHttps['Content-Security-Policy']?.includes("script-src 'self'"));
  assert.ok(prodHttps['Content-Security-Policy']?.includes('https://s3.amazonaws.com'));
  assert.ok(prodHttps['Content-Security-Policy']?.includes('upgrade-insecure-requests'));
  assert.ok(!prodHttps['Content-Security-Policy']?.includes('unsafe-eval'));

  const prodHttp = buildSecurityHeaders({ isProd: true, isHttps: false });
  assert.equal(prodHttp['Strict-Transport-Security'], undefined);
  assert.ok(prodHttp['Content-Security-Policy']?.includes("default-src 'self'"));
  assert.ok(!prodHttp['Content-Security-Policy']?.includes('upgrade-insecure-requests'));

  const dev = buildSecurityHeaders({ isProd: false, isHttps: false });
  assert.equal(dev['Content-Security-Policy'], undefined);
  assert.equal(buildContentSecurityPolicy({ isProd: false, isHttps: false }), '');
});

test('createSlidingWindowRateLimiter enforces limits, calculates retryAfter, resets, and bounds memory', () => {
  const limiter = createSlidingWindowRateLimiter({
    windowMs: 1000,
    maxRequests: 2,
    maxTrackedKeys: 3,
  });

  const t0 = 10_000;
  assert.deepEqual(limiter.check('10.0.0.1', t0), {
    allowed: true,
    remaining: 1,
    retryAfterSec: 0,
  });
  assert.deepEqual(limiter.check('10.0.0.1', t0 + 100), {
    allowed: true,
    remaining: 0,
    retryAfterSec: 0,
  });

  const blocked = limiter.check('10.0.0.1', t0 + 200);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSec >= 1);

  const afterWindow = limiter.check('10.0.0.1', t0 + 1001);
  assert.equal(afterWindow.allowed, true);

  // Exceed maxTrackedKeys=3 -> oldest key ('10.0.0.1') evicted safely
  limiter.check('ip-a', t0 + 1100);
  limiter.check('ip-b', t0 + 1100);
  limiter.check('ip-c', t0 + 1100);
  const reEvaluated = limiter.check('10.0.0.1', t0 + 1150);
  assert.equal(reEvaluated.allowed, true);
  assert.equal(reEvaluated.remaining, 1);
});

test('isValidBpsApiKey and isSafeLocalGeoUrl reject unsafe inputs and placeholders', () => {
  assert.equal(isValidBpsApiKey(undefined), false);
  assert.equal(isValidBpsApiKey(''), false);
  assert.equal(isValidBpsApiKey('MY_BPS_API_KEY'), false);
  assert.equal(isValidBpsApiKey('short'), false);
  assert.equal(isValidBpsApiKey('bad key with spaces'), false);
  assert.equal(isValidBpsApiKey('valid_bps_key_2025_abc123'), true);

  assert.equal(isSafeLocalGeoUrl('/data/indonesia-38-provinces.geojson'), true);
  assert.equal(isSafeLocalGeoUrl('/data/indonesia-514-regencies.geojson'), true);
  assert.equal(isSafeLocalGeoUrl('https://evil.example/data.geojson'), false);
  assert.equal(isSafeLocalGeoUrl('/data/../secrets.geojson'), false);
  assert.equal(isSafeLocalGeoUrl('/data/index.html'), false);
});

test('parseExplorerSearchParams allows only valid indicator IDs', () => {
  const parsed = parseExplorerSearchParams(
    '?focus=7206&level=regency&mode=bivariate&year=2025&metric=pdrb_per_kapita&secondary=ipm',
  );
  assert.equal(parsed.focus, '7206');
  assert.equal(parsed.metric, 'pdrb_per_kapita');
  assert.equal(parsed.secondary, 'ipm');

  const injected = parseExplorerSearchParams('?metric=__proto__&secondary=<script>alert(1)</script>');
  assert.equal(injected.metric, undefined);
  assert.equal(injected.secondary, undefined);
});

test('escapeCsvCell neutralizes spreadsheet formula injection triggers', () => {
  assert.equal(escapeCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeCsvCell('+cmd|calc'), "'+cmd|calc");
  assert.equal(escapeCsvCell('-2+3'), "'-2+3");
  assert.equal(escapeCsvCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
  assert.equal(escapeCsvCell(-4.2), '-4.2');
});

test('parseBpsDataResponse rejects prototype pollution keys cleanly', () => {
  const matcher = createRegionMatcher(
    [{ bpsCode: '3100', name: 'DKI Jakarta', provinceCode: '3100' }],
    [],
  );
  const spec = {
    metricId: 'pdrb_per_kapita' as const,
    varId: 288,
    turvarId: 530,
    turtahunId: 0,
    divisor: 1000,
    decimals: 1,
    level: 'province' as const,
    title: 'Test',
    bpsUnit: 'Ribu',
    appUnit: 'Jt Rp',
  };

  parseBpsDataResponse(
    {
      status: 'OK',
      vervar: [{ val: '__proto__', label: '__proto__' }],
      tahun: [{ val: 125, label: '2025' }],
      datacontent: { '__proto__2885301250': 10000 },
    },
    spec,
    matcher,
  );

  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});
