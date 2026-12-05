import type { RegionRecord } from '../types/telemetry';

export interface BpsVariableSpec {
  metricId: 'pdrb_per_kapita' | 'ipm' | 'kemiskinan' | 'pengeluaran_kapita' | 'internet_listrik';
  varId: number;
  turvarId: number;
  turtahunId: number;
  divisor: number;
  decimals: number;
  level: 'province' | 'both';
  title: string;
  bpsUnit: string;
  appUnit: string;
}

export const BPS_VARIABLE_SPECS: readonly BpsVariableSpec[] = [
  {
    metricId: 'pdrb_per_kapita',
    varId: 288,
    turvarId: 530, // Harga Berlaku
    turtahunId: 0,
    divisor: 1000, // Ribu Rupiah -> Juta Rupiah
    decimals: 1,
    level: 'province',
    title: '[Seri 2010] PDRB Per Kapita Atas Dasar Harga Berlaku',
    bpsUnit: 'Ribu Rupiah',
    appUnit: 'Jt Rp',
  },
  {
    metricId: 'ipm',
    varId: 2205,
    turvarId: 0,
    turtahunId: 0,
    divisor: 1,
    decimals: 2,
    level: 'both',
    title: '[Metode Baru] Indeks Pembangunan Manusia (Long Form SP2020)',
    bpsUnit: 'Poin',
    appUnit: 'Poin',
  },
  {
    metricId: 'kemiskinan',
    varId: 621,
    turvarId: 0,
    turtahunId: 0,
    divisor: 1,
    decimals: 2,
    level: 'both',
    title: 'Persentase Penduduk Miskin (P0) Menurut Kabupaten/Kota',
    bpsUnit: 'Persen',
    appUnit: '%',
  },
  {
    metricId: 'pengeluaran_kapita',
    varId: 416,
    turvarId: 0,
    turtahunId: 0,
    divisor: 1000, // Ribu Rupiah/Orang/Tahun -> Juta Rupiah
    decimals: 2,
    level: 'both',
    title: '[Metode Baru] Pengeluaran per Kapita Disesuaikan',
    bpsUnit: 'Ribu Rupiah/Orang/Tahun',
    appUnit: 'Jt Rp',
  },
  {
    metricId: 'internet_listrik',
    varId: 398,
    turvarId: 191, // Perkotaan+Perdesaan
    turtahunId: 0,
    divisor: 1,
    decimals: 1,
    level: 'province',
    title: 'Persentase Rumah Tangga Mengakses Internet (Perkotaan+Perdesaan)',
    bpsUnit: 'Persen',
    appUnit: '%',
  },
] as const;

export interface BpsVariableSyncSummary {
  metricId: BpsVariableSpec['metricId'];
  varId: number;
  title: string;
  level: 'province' | 'both';
  years: number[];
  matchedProvinces: number;
  matchedRegencies: number;
}

export type MetricYearOverlay = Record<string, Record<number, Record<string, number>>>;

export interface BpsTelemetrySnapshot {
  source: 'live-bps' | 'official-snapshot';
  fetchedAt: string;
  domain: string;
  years: number[];
  variables: BpsVariableSyncSummary[];
  provinces: MetricYearOverlay;
  regencies: MetricYearOverlay;
}

export interface BpsRawVervar {
  val: number | string;
  label: string;
}

export interface BpsRawDataResponse {
  status?: string;
  'data-availability'?: string;
  var?: Array<{ val?: number; label?: string; unit?: string | null }>;
  vervar?: BpsRawVervar[];
  turvar?: Array<{ val: number | string; label: string }>;
  tahun?: Array<{ val: number | string; label: string }>;
  turtahun?: Array<{ val: number | string; label: string }>;
  datacontent?: Record<string, number | string | null>;
}

export interface KnownRegionRef {
  bpsCode: string;
  name: string;
  provinceCode: string;
}

/**
 * Crosswalk from BPS WebAPI province codes (which use 91/92/94/95/96/97 for Papua)
 * to the app's canonical Kemendagri/app 4-digit province codes (91..96).
 */
export const BPS_TO_APP_PROVINCE_CODE: Record<string, string> = {
  '9100': '9200', // BPS 9100 = Papua Barat -> App 9200
  '9200': '9600', // BPS 9200 = Papua Barat Daya -> App 9600
  '9400': '9100', // BPS 9400 = Papua -> App 9100
  '9500': '9300', // BPS 9500 = Papua Selatan -> App 9300
  '9600': '9400', // BPS 9600 = Papua Tengah -> App 9400
  '9700': '9500', // BPS 9700 = Papua Pegunungan -> App 9500
};

const BPS_PROVINCE_PREFIX_TO_APP_PREFIX: Record<string, string> = {
  '91': '92',
  '92': '96',
  '94': '91',
  '95': '93',
  '96': '94',
  '97': '95',
};

const NAME_ALIAS_OVERRIDES: Record<string, string> = {
  'kep bangka belitung': 'kepulauan bangka belitung',
  'kep riau': 'kepulauan riau',
  'd i yogyakarta': 'di yogyakarta',
  'daerah istimewa yogyakarta': 'di yogyakarta',
  'jakarta pusat': 'kota jakarta pusat',
  'jakarta utara': 'kota jakarta utara',
  'jakarta barat': 'kota jakarta barat',
  'jakarta selatan': 'kota jakarta selatan',
  'jakarta timur': 'kota jakarta timur',
  'kep seribu': 'kepulauan seribu',
  'kota adm jakarta pusat': 'kota jakarta pusat',
  'kota adm jakarta utara': 'kota jakarta utara',
  'kota adm jakarta barat': 'kota jakarta barat',
  'kota adm jakarta selatan': 'kota jakarta selatan',
  'kota adm jakarta timur': 'kota jakarta timur',
  'kab adm kep seribu': 'kepulauan seribu',
  'kab adm kepulauan seribu': 'kepulauan seribu',
  'kepulauan siau tagulandang biaro': 'sitaro',
  'siau tagulandang biaro': 'sitaro',
  'kepulauan sitaro': 'sitaro',
  'pangkajene dan kepulauan': 'pangkajene kepulauan',
  'pangkajene kepulauan': 'pangkajene kepulauan',
  'lima puluh kota': 'lima puluh kota',
  'limapuluh kota': 'lima puluh kota',
  'tulang bawang': 'tulangbawang',
  'tulang bawang barat': 'tulang bawang barat',
  'banyu asin': 'banyuasin',
  'karimun': 'karimun',
  'lingga': 'lingga',
  'natuna': 'natuna',
  'anambas': 'kepulauan anambas',
  'tojo una una': 'tojo una una',
  'toli toli': 'tolitoli',
  'fak fak': 'fakfak',
  'bau bau': 'baubau',
  'kota bau bau': 'kota baubau',
  'lubuk linggau': 'kota lubuklinggau',
  'kota lubuk linggau': 'kota lubuklinggau',
  'kota pagar alam': 'kota pagaralam',
  'pagar alam': 'kota pagaralam',
  'kota palangkaraya': 'kota palangka raya',
  'palangkaraya': 'kota palangka raya',
  'kota pangkal pinang': 'kota pangkalpinang',
  'pangkal pinang': 'kota pangkalpinang',
  'kota tanjung pinang': 'kota tanjungpinang',
  'tanjung pinang': 'kota tanjungpinang',
  'kota tanjung balai': 'kota tanjungbalai',
  'tanjung balai': 'kota tanjungbalai',
  'kota padang sidempuan': 'kota padangsidimpuan',
  'padang sidempuan': 'kota padangsidimpuan',
  'kota pare pare': 'kota parepare',
  'pare pare': 'kota parepare',
  'kota sawah lunto': 'kota sawahlunto',
  'sawah lunto': 'kota sawahlunto',
  'mukomuko': 'mukomuko',
  'muko muko': 'mukomuko',
  'karo': 'karo',
  'pakpak barat': 'pakpak bharat',
  'bolaang mongondow': 'bolaang mongondow',
  'maluku tenggara barat': 'kepulauan tanimbar',
  'kepulauan tanimbar': 'kepulauan tanimbar',
  'bolaang mongondow utara': 'bolaang mongondow utara',
  'kotamobagu': 'kota kotamobagu',
  'gunungsitoli': 'kota gunungsitoli',
  'gunung sitoli': 'kota gunungsitoli',
  'kota gunung sitoli': 'kota gunungsitoli',
  'subulussalam': 'kota subulussalam',
  'sungai penuh': 'kota sungai penuh',
  'tangerang selatan': 'kota tangerang selatan',
  'serang': 'serang',
  'tidore kepulauan': 'kota tidore kepulauan',
  'tomohon': 'kota tomohon',
  'kotawaringin barat': 'kotawaringin barat',
  'kotawaringin timur': 'kotawaringin timur',
  'mempawah': 'mempawah',
  'pontianak': 'mempawah',
  'mahakam ulu': 'mahakam ulu',
  'pasangkayu': 'pasangkayu',
  'mamuju utara': 'pasangkayu',
  'penukal abab lematang ilir': 'penukal abab lematang ilir',
  'musi rawas utara': 'musi rawas utara',
  'pesisir barat': 'pesisir barat',
  'pangandaran': 'pangandaran',
  'kolaka timur': 'kolaka timur',
  'konawe kepulauan': 'konawe kepulauan',
  'muna barat': 'muna barat',
  'buton tengah': 'buton tengah',
  'buton selatan': 'buton selatan',
  'morowali utara': 'morowali utara',
  'pulau taliabu': 'pulau taliabu',
  'malaka': 'malaka',
  'banggai laut': 'banggai laut',
  'manokwari selatan': 'manokwari selatan',
  'pegunungan arfak': 'pegunungan arfak',
  'toba samosir': 'toba',
  'toba samosir toba': 'toba',
  'mamuju utara pasangkayu': 'pasangkayu',
  'maluku tenggara barat kepulauan tanimbar': 'kepulauan tanimbar',
};

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_BPS_RESPONSE_BYTES = 10 * 1024 * 1024;

export function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function normalizeRegionName(raw: string, stripPrefix = true): string {
  let clean = stripHtmlTags(raw)
    .toLowerCase()
    .replace(/&amp;/g, 'dan')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (stripPrefix) {
    clean = clean
      .replace(/^(kabupaten|kab|provinsi|prov)\s+/i, '')
      .replace(/^adm\s+/i, '')
      .trim();
  }

  clean = clean
    .replace(/\bkep\b/g, 'kepulauan')
    .replace(/\s+/g, ' ')
    .trim();

  return NAME_ALIAS_OVERRIDES[clean] ?? clean;
}

export function normalizeStrictKey(raw: string): string {
  return normalizeRegionName(raw, true).replace(/\s+/g, '');
}

function roundTo(val: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

interface RegionMatcher {
  matchProvince(bpsVal: string, label: string): string | null;
  matchRegency(bpsVal: string, label: string): string | null;
}

export function createRegionMatcher(
  knownProvinces: readonly KnownRegionRef[],
  knownRegencies: readonly KnownRegionRef[],
): RegionMatcher {
  const provByCode = new Map<string, KnownRegionRef>();
  const provByName = new Map<string, string>();
  for (const p of knownProvinces) {
    provByCode.set(p.bpsCode, p);
    provByName.set(normalizeRegionName(p.name, true), p.bpsCode);
    provByName.set(normalizeStrictKey(p.name), p.bpsCode);
  }

  const regByCode = new Map<string, KnownRegionRef>();
  const regByProvAndName = new Map<string, string>();
  const regByNameGlobal = new Map<string, string[]>();

  for (const r of knownRegencies) {
    regByCode.set(r.bpsCode, r);
    const isKota = /^kota\s+/i.test(r.name);
    const normFull = normalizeRegionName(r.name, true);
    const normCore = normFull.replace(/^kota\s+/i, '').trim();
    const provPrefix = r.provinceCode.slice(0, 2);

    const keys = [
      `${provPrefix}:${isKota ? 'kota:' : 'kab:'}${normCore}`,
      `${provPrefix}:${normFull}`,
      `${provPrefix}:${normCore.replace(/\s+/g, '')}`,
    ];
    for (const k of keys) {
      if (!regByProvAndName.has(k)) regByProvAndName.set(k, r.bpsCode);
    }

    const gKeys = [
      `${isKota ? 'kota:' : 'kab:'}${normCore}`,
      normFull,
      normCore.replace(/\s+/g, ''),
    ];
    for (const gk of gKeys) {
      const arr = regByNameGlobal.get(gk) ?? [];
      if (!arr.includes(r.bpsCode)) arr.push(r.bpsCode);
      regByNameGlobal.set(gk, arr);
    }
  }

  return {
    matchProvince(bpsVal: string, label: string): string | null {
      const code = String(bpsVal).padStart(4, '0');
      if (code === '9999' || code === '0000') return null;

      // Check explicit Papua crosswalk first
      if (BPS_TO_APP_PROVINCE_CODE[code]) {
        return BPS_TO_APP_PROVINCE_CODE[code];
      }

      // Check exact name match
      const norm = normalizeRegionName(label, true);
      if (provByName.has(norm)) return provByName.get(norm)!;
      const strict = normalizeStrictKey(label);
      if (provByName.has(strict)) return provByName.get(strict)!;

      // Direct non-Papua province code match (1100..8200)
      if (code.endsWith('00') && provByCode.has(code)) {
        return code;
      }

      return null;
    },

    matchRegency(bpsVal: string, label: string): string | null {
      const code = String(bpsVal).padStart(4, '0');
      if (code === '9999' || code.endsWith('00')) return null;

      const cleanLabel = stripHtmlTags(label);
      const isKota = /^kota\b/i.test(cleanLabel) || Number(code.slice(2)) >= 71;
      const normFull = normalizeRegionName(cleanLabel, true);
      const normCore = normFull.replace(/^kota\s+/i, '').trim();

      const rawPrefix = code.slice(0, 2);
      const mappedPrefix = BPS_PROVINCE_PREFIX_TO_APP_PREFIX[rawPrefix] ?? rawPrefix;

      // 1. Province-scoped name match (handles Papua code remapping accurately)
      const provCandidates = [
        `${mappedPrefix}:${isKota ? 'kota:' : 'kab:'}${normCore}`,
        `${mappedPrefix}:${normFull}`,
        `${mappedPrefix}:${normCore.replace(/\s+/g, '')}`,
      ];
      for (const cand of provCandidates) {
        if (regByProvAndName.has(cand)) return regByProvAndName.get(cand)!;
      }

      // 2. Non-Papua exact BPS code match when names loosely agree
      if (!BPS_PROVINCE_PREFIX_TO_APP_PREFIX[rawPrefix] && regByCode.has(code)) {
        return code;
      }

      // 3. Global unique name match fallback (handles DOB splits & renamed regencies)
      const globalCandidates = [
        `${isKota ? 'kota:' : 'kab:'}${normCore}`,
        normFull,
        normCore.replace(/\s+/g, ''),
      ];
      for (const gk of globalCandidates) {
        const list = regByNameGlobal.get(gk);
        if (list && list.length === 1) return list[0];
      }

      return null;
    },
  };
}

export interface ParsedBpsBatch {
  provinces: MetricYearOverlay;
  regencies: MetricYearOverlay;
  yearsFound: Set<number>;
  matchedProvinces: Set<string>;
  matchedRegencies: Set<string>;
}

/**
 * Parses a raw BPS WebAPI `list/model/data` JSON response into canonical province & regency overlays.
 */
export function parseBpsDataResponse(
  raw: BpsRawDataResponse,
  spec: BpsVariableSpec,
  matcher: RegionMatcher,
): ParsedBpsBatch {
  const provinces: MetricYearOverlay = {};
  const regencies: MetricYearOverlay = {};
  const yearsFound = new Set<number>();
  const matchedProvinces = new Set<string>();
  const matchedRegencies = new Set<string>();

  if (raw.status !== 'OK' || !raw.datacontent || !Array.isArray(raw.vervar) || !Array.isArray(raw.tahun)) {
    return { provinces, regencies, yearsFound, matchedProvinces, matchedRegencies };
  }

  const turvarStr = String(spec.turvarId);
  const turtahunStr = String(spec.turtahunId);
  const varStr = String(spec.varId);

  for (const v of raw.vervar) {
    const valStr = String(v.val);
    const padded = valStr.padStart(4, '0');
    if (padded === '9999' || padded === '0000') continue;

    const isProvRow = padded.endsWith('00');
    const targetCode = isProvRow
      ? matcher.matchProvince(valStr, v.label)
      : spec.level === 'both'
        ? matcher.matchRegency(valStr, v.label)
        : null;

    if (!targetCode || FORBIDDEN_KEYS.has(targetCode) || FORBIDDEN_KEYS.has(spec.metricId)) {
      continue;
    }
    const targetMap = isProvRow ? provinces : regencies;

    for (const th of raw.tahun) {
      const thVal = String(th.val);
      const yearNum = Number(th.label);
      if (!Number.isFinite(yearNum) || yearNum < 2000 || yearNum > 2100) continue;

      const contentKey = `${valStr}${varStr}${turvarStr}${thVal}${turtahunStr}`;
      const rawVal = raw.datacontent[contentKey];
      if (rawVal === undefined || rawVal === null || rawVal === '') continue;

      const numeric = typeof rawVal === 'number' ? rawVal : Number(String(rawVal).replace(/,/g, '.'));
      if (!Number.isFinite(numeric) || numeric <= 0) continue;

      const scaled = roundTo(numeric / spec.divisor, spec.decimals);
      if (!targetMap[targetCode]) targetMap[targetCode] = {};
      if (!targetMap[targetCode][yearNum]) targetMap[targetCode][yearNum] = {};
      targetMap[targetCode][yearNum][spec.metricId] = scaled;

      yearsFound.add(yearNum);
      if (isProvRow) matchedProvinces.add(targetCode);
      else matchedRegencies.add(targetCode);
    }
  }

  return { provinces, regencies, yearsFound, matchedProvinces, matchedRegencies };
}

function mergeOverlay(target: MetricYearOverlay, incoming: MetricYearOverlay): void {
  for (const [code, yearsMap] of Object.entries(incoming)) {
    if (FORBIDDEN_KEYS.has(code) || !yearsMap || typeof yearsMap !== 'object') continue;
    if (!target[code]) target[code] = {};
    for (const [yearKey, metrics] of Object.entries(yearsMap)) {
      if (FORBIDDEN_KEYS.has(yearKey) || !metrics || typeof metrics !== 'object') continue;
      const year = Number(yearKey);
      if (!Number.isFinite(year)) continue;
      if (!target[code][year]) target[code][year] = {};
      for (const [metricKey, metricVal] of Object.entries(metrics)) {
        if (FORBIDDEN_KEYS.has(metricKey) || typeof metricVal !== 'number' || !Number.isFinite(metricVal)) {
          continue;
        }
        target[code][year][metricKey] = metricVal;
      }
    }
  }
}

/**
 * Fetches live 2022–2025 official BPS data across all 5 verified BPS variables.
 * Uses two year-window batches per variable (`th=122` for 2022 and `th=123:125` for 2023–2025)
 * to comply with BPS WebAPI's 3-year-per-request limit.
 */
export async function fetchLiveBpsSnapshot(
  apiKey: string,
  knownProvinces: readonly KnownRegionRef[],
  knownRegencies: readonly KnownRegionRef[],
  fetchImpl: typeof fetch = fetch,
): Promise<BpsTelemetrySnapshot> {
  const matcher = createRegionMatcher(knownProvinces, knownRegencies);
  const provinces: MetricYearOverlay = {};
  const regencies: MetricYearOverlay = {};
  const allYears = new Set<number>();
  const variables: BpsVariableSyncSummary[] = [];

  const yearWindows = ['122', '123:125'];

  await Promise.all(
    BPS_VARIABLE_SPECS.map(async (spec) => {
      const varYears = new Set<number>();
      const varProvs = new Set<string>();
      const varRegs = new Set<string>();

      for (const thRange of yearWindows) {
        const url = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/${spec.varId}/th/${thRange}/key/${encodeURIComponent(apiKey)}/`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
          const res = await fetchImpl(url, {
            signal: controller.signal,
            redirect: 'error',
            headers: { Accept: 'application/json' },
          });
          if (!res.ok) continue;
          const contentLen = Number(res.headers?.get?.('content-length') ?? 0);
          if (Number.isFinite(contentLen) && contentLen > MAX_BPS_RESPONSE_BYTES) {
            continue;
          }
          const json = (await res.json()) as BpsRawDataResponse;
          const parsed = parseBpsDataResponse(json, spec, matcher);
          mergeOverlay(provinces, parsed.provinces);
          mergeOverlay(regencies, parsed.regencies);
          for (const y of parsed.yearsFound) {
            varYears.add(y);
            allYears.add(y);
          }
          for (const p of parsed.matchedProvinces) varProvs.add(p);
          for (const r of parsed.matchedRegencies) varRegs.add(r);
        } catch {
          // Swallow individual window network errors so partial data still succeeds cleanly
        } finally {
          clearTimeout(timer);
        }
      }

      variables.push({
        metricId: spec.metricId,
        varId: spec.varId,
        title: spec.title,
        level: spec.level,
        years: [...varYears].sort((a, b) => a - b),
        matchedProvinces: varProvs.size,
        matchedRegencies: varRegs.size,
      });
    }),
  );

  // Preserve canonical indicator ordering
  const order = new Map(BPS_VARIABLE_SPECS.map((s, idx) => [s.metricId, idx]));
  variables.sort((a, b) => (order.get(a.metricId) ?? 99) - (order.get(b.metricId) ?? 99));

  return {
    source: 'live-bps',
    fetchedAt: new Date().toISOString(),
    domain: '0000',
    years: [...allYears].sort((a, b) => a - b),
    variables,
    provinces,
    regencies,
  };
}

function projectFromHistoricalSeries(
  metricsByYear: Record<number, Record<string, number>>,
  metricId: string,
  decimals: number,
  minBound: number,
  maxBound: number,
  maxAnnualDelta: number,
): void {
  const y2025 = metricsByYear[2025]?.[metricId];
  if (!Number.isFinite(y2025)) return;

  const y2022 = metricsByYear[2022]?.[metricId];
  const y2023 = metricsByYear[2023]?.[metricId];
  const y2024 = metricsByYear[2024]?.[metricId];

  let annualDelta = 0;
  if (Number.isFinite(y2022)) {
    annualDelta = (y2025 - y2022) / 3;
  } else if (Number.isFinite(y2023)) {
    annualDelta = (y2025 - y2023) / 2;
  } else if (Number.isFinite(y2024)) {
    annualDelta = y2025 - y2024;
  }

  // Dampen linear trend conservatively for 2026-2030 projections
  const clampedDelta = Math.max(-maxAnnualDelta, Math.min(maxAnnualDelta, annualDelta * 0.72));

  for (const year of [2026, 2027, 2028, 2029, 2030]) {
    if (!metricsByYear[year]) metricsByYear[year] = {};
    const step = year - 2025;
    const projected = Math.min(maxBound, Math.max(minBound, y2025 + clampedDelta * step));
    metricsByYear[year][metricId] = roundTo(projected, decimals);
  }
}

/**
 * Applies a normalized BPS telemetry snapshot in-place onto province and regency RegionRecord arrays.
 * - Replaces 2022-2025 historical values with exact official BPS values where matched.
 * - Anchors regency PDRB/kapita & internet to the real provincial BPS ratio so sub-provincial
 *   figures stay consistent with official BPS provincial aggregates.
 * - Recomputes 2026-2030 projections smoothly from each region's real 2022-2025 BPS trend.
 */
export function applyBpsSnapshotInPlace(
  provinces: RegionRecord[],
  regencies: RegionRecord[],
  snapshot: BpsTelemetrySnapshot,
): { updatedProvinces: number; updatedRegencies: number } {
  const provRatioPdrb = new Map<string, Record<number, number>>();
  const provDeltaInet = new Map<string, Record<number, number>>();
  let updatedProvinces = 0;
  let updatedRegencies = 0;

  for (const prov of provinces) {
    const overlay = snapshot.provinces[prov.bpsCode];
    if (!overlay) continue;
    let touched = false;

    for (const year of [2022, 2023, 2024, 2025]) {
      const incoming = overlay[year];
      if (!incoming || !prov.metricsByYear[year]) continue;

      const prevPdrb = prov.metricsByYear[year].pdrb_per_kapita;
      const prevInet = prov.metricsByYear[year].internet_listrik;

      for (const [metricId, value] of Object.entries(incoming)) {
        if (Number.isFinite(value)) {
          prov.metricsByYear[year][metricId] = value;
          touched = true;
        }
      }

      if (Number.isFinite(incoming.pdrb_per_kapita) && Number.isFinite(prevPdrb) && prevPdrb > 0) {
        if (!provRatioPdrb.has(prov.bpsCode)) provRatioPdrb.set(prov.bpsCode, {});
        provRatioPdrb.get(prov.bpsCode)![year] = incoming.pdrb_per_kapita / prevPdrb;
      }
      if (Number.isFinite(incoming.internet_listrik) && Number.isFinite(prevInet)) {
        if (!provDeltaInet.has(prov.bpsCode)) provDeltaInet.set(prov.bpsCode, {});
        provDeltaInet.get(prov.bpsCode)![year] = incoming.internet_listrik - prevInet;
      }
    }

    if (touched) {
      updatedProvinces += 1;
      projectFromHistoricalSeries(prov.metricsByYear, 'pdrb_per_kapita', 1, 10, 950, 35);
      projectFromHistoricalSeries(prov.metricsByYear, 'ipm', 2, 40, 96, 1.1);
      projectFromHistoricalSeries(prov.metricsByYear, 'kemiskinan', 2, 0.8, 48, 1.4);
      projectFromHistoricalSeries(prov.metricsByYear, 'pengeluaran_kapita', 2, 3.5, 45, 1.4);
      projectFromHistoricalSeries(prov.metricsByYear, 'internet_listrik', 1, 20, 99.9, 2.5);
    }
  }

  for (const reg of regencies) {
    const overlay = snapshot.regencies[reg.bpsCode];
    const pdrbRatios = provRatioPdrb.get(reg.provinceCode);
    const inetDeltas = provDeltaInet.get(reg.provinceCode);
    let touched = false;

    for (const year of [2022, 2023, 2024, 2025]) {
      const targetYear = reg.metricsByYear[year];
      if (!targetYear) continue;

      if (overlay?.[year]) {
        for (const [metricId, value] of Object.entries(overlay[year])) {
          if (Number.isFinite(value)) {
            targetYear[metricId] = value;
            touched = true;
          }
        }
      }

      if (pdrbRatios?.[year] && Number.isFinite(targetYear.pdrb_per_kapita)) {
        const ratio = Math.min(1.8, Math.max(0.55, pdrbRatios[year]));
        targetYear.pdrb_per_kapita = roundTo(Math.max(10.5, targetYear.pdrb_per_kapita * ratio), 1);
      }
      if (inetDeltas?.[year] !== undefined && Number.isFinite(targetYear.internet_listrik)) {
        const delta = Math.min(15, Math.max(-15, inetDeltas[year]));
        targetYear.internet_listrik = roundTo(
          Math.min(99.9, Math.max(18.5, targetYear.internet_listrik + delta)),
          1,
        );
      }
    }

    if (touched) {
      updatedRegencies += 1;
      projectFromHistoricalSeries(reg.metricsByYear, 'pdrb_per_kapita', 1, 10, 950, 42);
      projectFromHistoricalSeries(reg.metricsByYear, 'ipm', 2, 40, 96, 1.2);
      projectFromHistoricalSeries(reg.metricsByYear, 'kemiskinan', 2, 0.8, 48, 1.6);
      projectFromHistoricalSeries(reg.metricsByYear, 'pengeluaran_kapita', 2, 3.5, 45, 1.5);
      projectFromHistoricalSeries(reg.metricsByYear, 'internet_listrik', 1, 18, 99.9, 2.5);
    }
  }

  return { updatedProvinces, updatedRegencies };
}
