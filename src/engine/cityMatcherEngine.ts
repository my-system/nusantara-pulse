import type { IslandGroup, RegionRecord } from '../types/telemetry';
import { getMetricValue } from './analyticsEngine';

export type CityTypeFilter = 'all' | 'kota' | 'kabupaten';

export interface CityMatcherPreferences {
  /** 0–100. Inverted cost-of-living polarity (pengeluaran_kapita): lower cost = higher score. */
  affordabilityWeight: number;
  /** 0–100. Higher internet access = higher score. */
  internetWeight: number;
  /** 0–100. Inverted disaster risk polarity (risiko_bencana / IRBI): lower risk = higher score. */
  safetyWeight: number;
  /** 0–100. Higher IPM = higher score. */
  humanDevWeight: number;
  /** 0–100. Higher PDRB per capita = higher score. */
  economyWeight: number;
  /** 'ALL' or one of the 6 Indonesian island groups. */
  islandFilter: 'ALL' | IslandGroup;
  /** Urban 'kota', calmer 'kabupaten', or 'all'. */
  cityTypeFilter: CityTypeFilter;
}

export interface CityDimensionScores {
  affordability: number;
  internet: number;
  safety: number;
  humanDev: number;
  economy: number;
}

export interface CityMatchResult {
  record: RegionRecord;
  rank: number;
  matchScore: number; // 0..100
  dimensions: CityDimensionScores;
  rawValues: {
    pengeluaranKapita: number;
    internetListrik: number;
    risikoBencana: number;
    ipm: number;
    pdrbPerKapita: number;
    kemiskinan: number;
  };
  reasons: string[];
}

export interface CityMatcherPreset {
  id: string;
  label: string;
  tagline: string;
  prefs: CityMatcherPreferences;
}

export const DEFAULT_MATCHER_PREFERENCES: CityMatcherPreferences = {
  affordabilityWeight: 70,
  internetWeight: 70,
  safetyWeight: 70,
  humanDevWeight: 70,
  economyWeight: 70,
  islandFilter: 'ALL',
  cityTypeFilter: 'all',
};

export const CITY_MATCHER_PRESETS: CityMatcherPreset[] = [
  {
    id: 'remote-worker',
    label: 'Remote Worker Hemat',
    tagline: 'Internet kencang, biaya hidup ramah, nyaman kerja jarak jauh',
    prefs: {
      affordabilityWeight: 90,
      internetWeight: 95,
      safetyWeight: 60,
      humanDevWeight: 70,
      economyWeight: 40,
      islandFilter: 'ALL',
      cityTypeFilter: 'all',
    },
  },
  {
    id: 'urban-career',
    label: 'Karier & Fasilitas Urban',
    tagline: 'Peluang ekonomi besar, IPM & infrastruktur kota matang',
    prefs: {
      affordabilityWeight: 30,
      internetWeight: 90,
      safetyWeight: 50,
      humanDevWeight: 95,
      economyWeight: 90,
      islandFilter: 'ALL',
      cityTypeFilter: 'kota',
    },
  },
  {
    id: 'calm-retirement',
    label: 'Pensiun Tenang & Aman',
    tagline: 'Risiko bencana rendah, biaya terjangkau, tempo kabupaten',
    prefs: {
      affordabilityWeight: 85,
      internetWeight: 50,
      safetyWeight: 95,
      humanDevWeight: 75,
      economyWeight: 30,
      islandFilter: 'ALL',
      cityTypeFilter: 'kabupaten',
    },
  },
  {
    id: 'balanced',
    label: 'Seimbang Nusantara',
    tagline: 'Kombinasi merata seluruh dimensi tanpa bias ekstrem',
    prefs: {
      affordabilityWeight: 70,
      internetWeight: 70,
      safetyWeight: 70,
      humanDevWeight: 70,
      economyWeight: 70,
      islandFilter: 'ALL',
      cityTypeFilter: 'all',
    },
  },
];

export const ISLAND_FILTER_OPTIONS: Array<{ value: 'ALL' | IslandGroup; label: string }> = [
  { value: 'ALL', label: 'Seluruh Indonesia' },
  { value: 'Jawa', label: 'Jawa' },
  { value: 'Sumatera', label: 'Sumatera' },
  { value: 'Kalimantan', label: 'Kalimantan' },
  { value: 'Sulawesi', label: 'Sulawesi' },
  { value: 'Bali-Nusra', label: 'Bali & Nusa Tenggara' },
  { value: 'Maluku-Papua', label: 'Maluku & Papua' },
];

const VALID_ISLANDS = new Set<string>(ISLAND_FILTER_OPTIONS.map((o) => o.value));

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function fmtId(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return '—';
  return val.toFixed(decimals).replace('.', ',');
}

export function isKotaRecord(record: RegionRecord): boolean {
  return /^Kota\b/i.test(record.name.trim());
}

/**
 * Fast O(log N) percentile rank (0..100) using binary search on a pre-sorted array.
 */
function percentileInSorted(sorted: number[], value: number): number {
  const n = sorted.length;
  if (n === 0 || !Number.isFinite(value)) return 50;
  if (n === 1) return 50;

  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  const lowerCount = lo;

  let lo2 = lo;
  let hi2 = n;
  while (lo2 < hi2) {
    const mid = (lo2 + hi2) >>> 1;
    if (sorted[mid] <= value) lo2 = mid + 1;
    else hi2 = mid;
  }
  const equalCount = Math.max(1, lo2 - lowerCount);

  const pct = ((lowerCount + 0.5 * (equalCount - 1)) / (n - 1)) * 100;
  return clamp(pct, 0, 100);
}

function sortedMetricValues(records: RegionRecord[], metricId: string, year: number): number[] {
  const arr: number[] = [];
  for (let i = 0; i < records.length; i++) {
    const v = getMetricValue(records[i], metricId, year);
    if (Number.isFinite(v)) arr.push(v);
  }
  arr.sort((a, b) => a - b);
  return arr;
}

function buildReasons(
  dimensions: CityDimensionScores,
  raw: CityMatchResult['rawValues'],
  prefs: CityMatcherPreferences,
  medians: {
    pengeluaran: number;
    internet: number;
    risiko: number;
    ipm: number;
    pdrb: number;
  },
): string[] {
  interface CandidateReason {
    priority: number;
    text: string;
  }

  const candidates: CandidateReason[] = [];

  if (dimensions.affordability >= 60) {
    const topPct = Math.max(1, Math.round(100 - dimensions.affordability));
    candidates.push({
      priority: prefs.affordabilityWeight * (dimensions.affordability / 100),
      text:
        topPct <= 30
          ? `Biaya hidup di ${topPct}% paling terjangkau nasional (Rp ${fmtId(raw.pengeluaranKapita, 2)} Jt/thn)`
          : `Pengeluaran per kapita relatif ramah (Rp ${fmtId(raw.pengeluaranKapita, 2)} Jt vs median ${fmtId(medians.pengeluaran, 2)} Jt)`,
    });
  }

  if (dimensions.internet >= 58) {
    candidates.push({
      priority: prefs.internetWeight * (dimensions.internet / 100),
      text:
        raw.internetListrik >= medians.internet + 8
          ? `Akses internet kuat (${fmtId(raw.internetListrik, 1)}%, jauh di atas median ${fmtId(medians.internet, 1)}%)`
          : `Akses internet di atas rata-rata nasional (${fmtId(raw.internetListrik, 1)}%)`,
    });
  }

  if (dimensions.safety >= 58) {
    const topSafePct = Math.max(1, Math.round(100 - dimensions.safety));
    candidates.push({
      priority: prefs.safetyWeight * (dimensions.safety / 100),
      text:
        topSafePct <= 25
          ? `Risiko bencana di ${topSafePct}% paling aman nasional (IRBI ${fmtId(raw.risikoBencana, 1)})`
          : `Ketangguhan bencana di atas median nasional (IRBI ${fmtId(raw.risikoBencana, 1)})`,
    });
  }

  if (dimensions.humanDev >= 60) {
    candidates.push({
      priority: prefs.humanDevWeight * (dimensions.humanDev / 100),
      text:
        raw.ipm >= 78
          ? `Kualitas hidup & fasilitas urban sangat tinggi (IPM ${fmtId(raw.ipm, 2)})`
          : `IPM melampaui median nasional (${fmtId(raw.ipm, 2)} vs ${fmtId(medians.ipm, 2)})`,
    });
  }

  if (dimensions.economy >= 60) {
    candidates.push({
      priority: prefs.economyWeight * (dimensions.economy / 100),
      text:
        raw.pdrbPerKapita >= medians.pdrb * 1.5
          ? `Basis ekonomi daerah kuat (PDRB Rp ${fmtId(raw.pdrbPerKapita, 1)} Jt/kapita)`
          : `Peluang ekonomi di atas median nasional (PDRB Rp ${fmtId(raw.pdrbPerKapita, 1)} Jt)`,
    });
  }

  candidates.sort((a, b) => b.priority - a.priority);
  const selected = candidates.slice(0, 3).map((c) => c.text);

  if (selected.length < 2) {
    selected.push(
      `Profil berimbang dengan IPM ${fmtId(raw.ipm, 2)} dan akses internet ${fmtId(raw.internetListrik, 1)}%`,
    );
  }
  if (selected.length < 2) {
    selected.push(
      `Pengeluaran Rp ${fmtId(raw.pengeluaranKapita, 2)} Jt/thn dengan skor risiko IRBI ${fmtId(raw.risikoBencana, 1)}`,
    );
  }

  return selected.slice(0, 3);
}

/**
 * Ranks all matching regions across 5 weighted dimensions in < 5ms for 514 regencies.
 * Affordability (pengeluaran_kapita) and Safety (risiko_bencana) use inverted percentiles (100 - percentile).
 */
export function rankIdealCities(
  records: RegionRecord[],
  prefs: CityMatcherPreferences,
  year = 2025,
  topN = 10,
): CityMatchResult[] {
  if (records.length === 0) return [];

  // Reference percentiles are always anchored to the full population so scores stay comparable across filters
  const sortedPengeluaran = sortedMetricValues(records, 'pengeluaran_kapita', year);
  const sortedInternet = sortedMetricValues(records, 'internet_listrik', year);
  const sortedRisiko = sortedMetricValues(records, 'risiko_bencana', year);
  const sortedIpm = sortedMetricValues(records, 'ipm', year);
  const sortedPdrb = sortedMetricValues(records, 'pdrb_per_kapita', year);

  const medianOf = (arr: number[]): number =>
    arr.length === 0 ? 0 : arr[Math.floor(arr.length / 2)];

  const medians = {
    pengeluaran: medianOf(sortedPengeluaran),
    internet: medianOf(sortedInternet),
    risiko: medianOf(sortedRisiko),
    ipm: medianOf(sortedIpm),
    pdrb: medianOf(sortedPdrb),
  };

  const wAff = clamp(Number.isFinite(prefs.affordabilityWeight) ? prefs.affordabilityWeight : 0, 0, 100);
  const wNet = clamp(Number.isFinite(prefs.internetWeight) ? prefs.internetWeight : 0, 0, 100);
  const wSafe = clamp(Number.isFinite(prefs.safetyWeight) ? prefs.safetyWeight : 0, 0, 100);
  const wHdi = clamp(Number.isFinite(prefs.humanDevWeight) ? prefs.humanDevWeight : 0, 0, 100);
  const wEco = clamp(Number.isFinite(prefs.economyWeight) ? prefs.economyWeight : 0, 0, 100);

  const rawWeightSum = wAff + wNet + wSafe + wHdi + wEco;
  const effAff = rawWeightSum > 0 ? wAff : 1;
  const effNet = rawWeightSum > 0 ? wNet : 1;
  const effSafe = rawWeightSum > 0 ? wSafe : 1;
  const effHdi = rawWeightSum > 0 ? wHdi : 1;
  const effEco = rawWeightSum > 0 ? wEco : 1;
  const weightSum = effAff + effNet + effSafe + effHdi + effEco;

  const scored: Array<{
    record: RegionRecord;
    matchScore: number;
    dimensions: CityDimensionScores;
    rawValues: CityMatchResult['rawValues'];
  }> = [];

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];

    if (prefs.islandFilter !== 'ALL' && rec.islandGroup !== prefs.islandFilter) {
      continue;
    }

    if (prefs.cityTypeFilter === 'kota' && !isKotaRecord(rec)) {
      continue;
    }
    if (prefs.cityTypeFilter === 'kabupaten' && isKotaRecord(rec)) {
      continue;
    }

    const pengeluaran = getMetricValue(rec, 'pengeluaran_kapita', year);
    const internet = getMetricValue(rec, 'internet_listrik', year);
    const risiko = getMetricValue(rec, 'risiko_bencana', year);
    const ipm = getMetricValue(rec, 'ipm', year);
    const pdrb = getMetricValue(rec, 'pdrb_per_kapita', year);
    const kemiskinan = getMetricValue(rec, 'kemiskinan', year);

    // Inverted polarities: lower cost = higher affordability; lower IRBI = higher safety
    const affordability = Number.isFinite(pengeluaran)
      ? 100 - percentileInSorted(sortedPengeluaran, pengeluaran)
      : 50;
    const internetScore = Number.isFinite(internet)
      ? percentileInSorted(sortedInternet, internet)
      : 50;
    const safety = Number.isFinite(risiko)
      ? 100 - percentileInSorted(sortedRisiko, risiko)
      : 50;
    const humanDev = Number.isFinite(ipm)
      ? percentileInSorted(sortedIpm, ipm)
      : 50;
    const economy = Number.isFinite(pdrb)
      ? percentileInSorted(sortedPdrb, pdrb)
      : 50;

    const weighted =
      (affordability * effAff +
        internetScore * effNet +
        safety * effSafe +
        humanDev * effHdi +
        economy * effEco) /
      weightSum;

    const matchScore = Number(clamp(weighted, 0, 100).toFixed(1));

    scored.push({
      record: rec,
      matchScore,
      dimensions: {
        affordability: Math.round(affordability),
        internet: Math.round(internetScore),
        safety: Math.round(safety),
        humanDev: Math.round(humanDev),
        economy: Math.round(economy),
      },
      rawValues: {
        pengeluaranKapita: Number.isFinite(pengeluaran) ? pengeluaran : medians.pengeluaran,
        internetListrik: Number.isFinite(internet) ? internet : medians.internet,
        risikoBencana: Number.isFinite(risiko) ? risiko : medians.risiko,
        ipm: Number.isFinite(ipm) ? ipm : medians.ipm,
        pdrbPerKapita: Number.isFinite(pdrb) ? pdrb : medians.pdrb,
        kemiskinan: Number.isFinite(kemiskinan) ? kemiskinan : 0,
      },
    });
  }

  scored.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    return b.dimensions.humanDev - a.dimensions.humanDev;
  });

  const limit = Math.max(1, Math.min(topN, scored.length));
  return scored.slice(0, limit).map((item, index) => ({
    record: item.record,
    rank: index + 1,
    matchScore: item.matchScore,
    dimensions: item.dimensions,
    rawValues: item.rawValues,
    reasons: buildReasons(item.dimensions, item.rawValues, prefs, medians),
  }));
}

/**
 * Serializes matcher preferences into compact URL query params for sharing.
 */
export function serializeMatcherParams(prefs: CityMatcherPreferences): Record<string, string> {
  return {
    tab: 'matcher',
    aff: String(Math.round(clamp(prefs.affordabilityWeight, 0, 100))),
    net: String(Math.round(clamp(prefs.internetWeight, 0, 100))),
    safe: String(Math.round(clamp(prefs.safetyWeight, 0, 100))),
    hdi: String(Math.round(clamp(prefs.humanDevWeight, 0, 100))),
    eco: String(Math.round(clamp(prefs.economyWeight, 0, 100))),
    isl: prefs.islandFilter,
    type: prefs.cityTypeFilter,
  };
}

/**
 * Parses URLSearchParams into validated CityMatcherPreferences with safe defaults.
 */
export function parseMatcherParams(search: string): CityMatcherPreferences {
  const params = new URLSearchParams(search);
  const parseWeight = (key: string, fallback: number): number => {
    const raw = params.get(key);
    if (raw === null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.round(clamp(n, 0, 100)) : fallback;
  };

  const islRaw = params.get('isl') ?? 'ALL';
  const islandFilter = VALID_ISLANDS.has(islRaw)
    ? (islRaw as CityMatcherPreferences['islandFilter'])
    : 'ALL';

  const typeRaw = params.get('type');
  const cityTypeFilter: CityTypeFilter =
    typeRaw === 'kota' || typeRaw === 'kabupaten' || typeRaw === 'all' ? typeRaw : 'all';

  return {
    affordabilityWeight: parseWeight('aff', DEFAULT_MATCHER_PREFERENCES.affordabilityWeight),
    internetWeight: parseWeight('net', DEFAULT_MATCHER_PREFERENCES.internetWeight),
    safetyWeight: parseWeight('safe', DEFAULT_MATCHER_PREFERENCES.safetyWeight),
    humanDevWeight: parseWeight('hdi', DEFAULT_MATCHER_PREFERENCES.humanDevWeight),
    economyWeight: parseWeight('eco', DEFAULT_MATCHER_PREFERENCES.economyWeight),
    islandFilter,
    cityTypeFilter,
  };
}
