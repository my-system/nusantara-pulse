import type { IslandGroup, RegionRecord } from '../types/telemetry';
import { applyBpsSnapshotInPlace, type BpsTelemetrySnapshot } from '../engine/bpsAdapter';
import { PROVINCES_DATA } from './provincesSeed';
import regenciesMetaRaw from './regenciesMeta.json';
import bpsOfficialSnapshotRaw from './bpsOfficialSnapshot.json';

interface RegencyMeta {
  bpsCode: string;
  name: string;
  provinceCode: string;
  provinceName: string;
  islandGroup: IslandGroup;
  centroid: [number, number];
}

const REGENCIES_META = regenciesMetaRaw as RegencyMeta[];

type Archetype = 'metro' | 'hub' | 'extractive' | 'rural' | 'frontier';

// Major industrial/metropolitan hubs
const METRO_CODES = new Set([
  '1271', '1471', '1671', '1871', '2171',
  '3171', '3172', '3173', '3174', '3175',
  '3215', '3216', '3273', '3275', '3276',
  '3319', '3374', '3471',
  '3515', '3525', '3571', '3578',
  '3671', '3672', '3674',
  '5103', '5171', '6171', '6371', '6471', '6472', '7171', '7371',
]);

// High-PDRB extractive, smelter, LNG, and mining enclaves (key to prosperity-connectivity paradox)
const EXTRACTIVE_CODES = new Set([
  '1403', '1408', '1472', '1506', '1603', '1606', '2103',
  '3301', '3522', '5207', '6106', '6202', '6309',
  '6402', '6404', '6408', '6474', '6502', '6503', '6504',
  '7201', '7206', '7212', '7324', '7402', '7404',
  '8202', '8204', '9206', '9409',
]);

// Frontier / 3T island & highland regencies
const FRONTIER_KEYWORDS = [
  'nias', 'mentawai', 'simeulue', 'talaud', 'sangihe', 'sitaro', 'selayar',
  'sumba', 'rote', 'sabu', 'alor', 'lembata', 'malaka', 'malinau', 'mahakam ulu',
  'aru', 'tanimbar', 'maluku barat daya', 'buru', 'morotai', 'taliabu', 'sula',
  'nduga', 'yahukimo', 'tolikara', 'lanny', 'yalimo', 'mamberamo', 'intan jaya',
  'puncak', 'dogiyai', 'deiyai', 'paniai', 'asmat', 'mappi', 'boven digoel',
  'arfak', 'tambrauw', 'maybrat', 'supiori', 'waropen', 'pegunungan bintang',
];

function seededRandom(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function roundTo(val: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

function detectArchetype(meta: RegencyMeta, rng: () => number): Archetype {
  if (METRO_CODES.has(meta.bpsCode)) return 'metro';
  if (EXTRACTIVE_CODES.has(meta.bpsCode)) return 'extractive';
  const lower = meta.name.toLowerCase();
  if (FRONTIER_KEYWORDS.some((kw) => lower.includes(kw))) return 'frontier';
  if (meta.name.startsWith('Kota ')) return 'hub';
  if (meta.islandGroup === 'Maluku-Papua' || meta.provinceCode === '5300') {
    return rng() < 0.55 ? 'frontier' : 'rural';
  }
  return 'rural';
}

function applyArchetypeModifiers(
  baseMetrics: Record<number, Record<string, number>>,
  archetype: Archetype,
  rng: () => number,
): Record<number, Record<string, number>> {
  const jitter = (amp: number) => (rng() * 2 - 1) * amp;

  const mult = {
    metro: { pdrb: 1.72, ipm: 4.8, kemiskinan: 0.56, conn: 14.2, inet: 8.4, nonMigas: 7.2, exp: 1.32, risk: -6 },
    hub: { pdrb: 1.24, ipm: 2.9, kemiskinan: 0.78, conn: 8.5, inet: 5.2, nonMigas: 3.4, exp: 1.14, risk: 0 },
    extractive: { pdrb: 2.38, ipm: -1.6, kemiskinan: 1.08, conn: -7.5, inet: -5.4, nonMigas: -24.5, exp: 0.96, risk: 8 },
    rural: { pdrb: 0.78, ipm: -1.3, kemiskinan: 1.15, conn: -4.5, inet: -3.0, nonMigas: 2.1, exp: 0.89, risk: 4 },
    frontier: { pdrb: 0.54, ipm: -5.0, kemiskinan: 1.42, conn: -14.5, inet: -15.0, nonMigas: 1.5, exp: 0.74, risk: 12 },
  }[archetype];

  const out: Record<number, Record<string, number>> = {};
  const pdrbJit = 1 + jitter(0.16);
  const ipmJit = jitter(1.6);
  const povJit = 1 + jitter(0.14);
  const connJit = jitter(4.2);
  const inetJit = jitter(3.4);
  const nmJit = jitter(4.5);
  const expJit = 1 + jitter(0.09);
  const riskJit = jitter(14);

  for (const yearStr of Object.keys(baseMetrics)) {
    const year = Number(yearStr);
    const b = baseMetrics[year];
    out[year] = {
      pdrb_per_kapita: roundTo(Math.max(10.5, b.pdrb_per_kapita * mult.pdrb * pdrbJit), 1),
      ipm: roundTo(Math.min(92.5, Math.max(41.2, b.ipm + mult.ipm + ipmJit)), 2),
      kemiskinan: roundTo(Math.min(46.8, Math.max(1.2, b.kemiskinan * mult.kemiskinan * povJit)), 2),
      konektivitas: roundTo(Math.min(98.8, Math.max(12.4, b.konektivitas + mult.conn + connJit)), 1),
      internet_listrik: roundTo(Math.min(99.9, Math.max(18.5, b.internet_listrik + mult.inet + inetJit)), 1),
      pdrb_non_migas: roundTo(Math.min(99.8, Math.max(18.0, b.pdrb_non_migas + mult.nonMigas + nmJit)), 1),
      pengeluaran_kapita: roundTo(Math.max(4.1, b.pengeluaran_kapita * mult.exp * expJit), 2),
      risiko_bencana: roundTo(Math.min(238, Math.max(58, b.risiko_bencana + mult.risk + riskJit)), 1),
    };
  }
  return out;
}

const provinceMap = new Map(PROVINCES_DATA.map((p) => [p.bpsCode, p]));

export const REGENCIES_DATA: RegionRecord[] = REGENCIES_META.map((meta) => {
  const prov = provinceMap.get(meta.provinceCode) ?? PROVINCES_DATA[0];
  const rng = seededRandom(Number(meta.bpsCode) * 2654435761);
  const archetype = detectArchetype(meta, rng);
  return {
    bpsCode: meta.bpsCode,
    name: meta.name,
    provinceCode: meta.provinceCode,
    provinceName: meta.provinceName,
    islandGroup: meta.islandGroup,
    level: 'regency',
    centroid: meta.centroid,
    metricsByYear: applyArchetypeModifiers(prov.metricsByYear, archetype, rng),
  };
});

const BPS_SNAPSHOT = bpsOfficialSnapshotRaw as unknown as BpsTelemetrySnapshot;
applyBpsSnapshotInPlace([], REGENCIES_DATA, BPS_SNAPSHOT);

export const REGENCY_BY_CODE: Record<string, RegionRecord> = Object.fromEntries(
  REGENCIES_DATA.map((r) => [r.bpsCode, r]),
);
