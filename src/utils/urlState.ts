import type { SpatialLevel, VizMode } from '../types/telemetry';
import { INDICATORS } from '../data/indicators';
import { clampTimelineYear } from './timelineHelpers';

export interface ExplorerQueryState {
  focus?: string;
  level?: SpatialLevel;
  mode?: VizMode;
  year?: number;
  metric?: string;
  secondary?: string;
  showcase?: boolean;
}

const VALID_MODES = new Set<VizMode>(['choropleth', 'extrusion', 'bivariate', 'flow']);
const VALID_LEVELS = new Set<SpatialLevel>(['province', 'regency']);
const VALID_METRICS = new Set<string>(INDICATORS.map((i) => i.id));

/**
 * Iframe-safe localStorage reader (returns fallback cleanly inside sandboxed iframes).
 */
export function safeGetStorage(key: string, fallback: string): string {
  try {
    const val = window.localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Iframe-safe localStorage writer (no-ops cleanly inside restricted sandboxes).
 */
export function safeSetStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore sandbox SecurityError
  }
}

/**
 * Iframe-safe history replaceState helper.
 */
export function safeReplaceUrl(url: string): void {
  try {
    window.history.replaceState(null, '', url);
  } catch {
    // ignore sandbox SecurityError
  }
}

/**
 * Parses `/explorer` URL query parameters into validated telemetry state.
 */
export function parseExplorerSearchParams(search: string): ExplorerQueryState {
  const params = new URLSearchParams(search);
  const out: ExplorerQueryState = {};

  const focus = params.get('focus')?.trim();
  if (focus && /^\d{4}$/.test(focus)) {
    out.focus = focus;
  }

  const level = params.get('level')?.trim() as SpatialLevel | undefined;
  if (level && VALID_LEVELS.has(level)) {
    out.level = level;
  }

  const mode = params.get('mode')?.trim() as VizMode | undefined;
  if (mode && VALID_MODES.has(mode)) {
    out.mode = mode;
  }

  const yearRaw = params.get('year');
  if (yearRaw && /^\d{4}$/.test(yearRaw)) {
    out.year = clampTimelineYear(Number(yearRaw));
  }

  const metric = params.get('metric')?.trim();
  if (metric && VALID_METRICS.has(metric)) {
    out.metric = metric;
  }

  const secondary = params.get('secondary')?.trim();
  if (secondary && VALID_METRICS.has(secondary)) {
    out.secondary = secondary;
  }

  if (params.get('showcase') === '1' || params.get('showcase') === 'true') {
    out.showcase = true;
  }

  return out;
}

/**
 * Builds a clean deep-link URL for `/explorer`.
 */
export function buildExplorerUrl(state: ExplorerQueryState): string {
  const params = new URLSearchParams();
  if (state.focus) params.set('focus', state.focus);
  if (state.level) params.set('level', state.level);
  if (state.mode) params.set('mode', state.mode);
  if (state.year) params.set('year', String(clampTimelineYear(state.year)));
  if (state.metric) params.set('metric', state.metric);
  if (state.secondary) params.set('secondary', state.secondary);
  if (state.showcase) params.set('showcase', '1');
  const qs = params.toString();
  return qs ? `/explorer?${qs}` : '/explorer';
}

/**
 * Parses `/compare?codes=3171,7206,9501` into deduplicated 4-digit codes (max 6).
 */
export function parseCompareCodes(search: string, maxCount = 6): string[] {
  const params = new URLSearchParams(search);
  const raw = params.get('codes') ?? '';
  if (!raw.trim()) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const token of raw.split(',')) {
    const clean = token.trim();
    if (/^\d{4}$/.test(clean) && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
      if (out.length >= maxCount) break;
    }
  }
  return out;
}

/**
 * Builds a clean deep-link URL for `/compare`.
 */
export function buildCompareUrl(codes: string[]): string {
  const clean = Array.from(new Set(codes.filter((c) => /^\d{4}$/.test(c)))).slice(0, 6);
  return clean.length > 0 ? `/compare?codes=${clean.join(',')}` : '/compare';
}
