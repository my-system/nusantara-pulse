import type { IslandGroup, RegionRecord } from '../types/telemetry';
import { INDICATORS, getIndicator } from '../data/indicators';
import { getMetricValue } from './analyticsEngine';

export const DNA_METRIC_IDS = INDICATORS.map((i) => i.id);

export interface DnaGapFactor {
  metricId: string;
  label: string;
  unit: string;
  targetValue: number;
  twinValue: number;
  delta: number;
  zDiff: number;
  favorableToTwin: boolean;
}

export interface RegionalTwinMatch {
  bpsCode: string;
  name: string;
  provinceName: string;
  islandGroup: IslandGroup;
  similarityPct: number; // 0..100
  euclideanDistance: number;
  pdrb2025: number;
  ipm2025: number;
  poverty2025: number;
  pdrbCagrPct: number;
  ipmAnnualGain: number;
  topDifferentiators: DnaGapFactor[];
}

export interface FutureRoleModelMatch extends RegionalTwinMatch {
  historicalMatchPct: number; // How closely the role model's 2022 DNA matched target's 2025 DNA
  growthAdvantagePdrbPct: number; // Role model's CAGR minus target's CAGR
  growthAdvantageIpm: number; // Role model's annual IPM gain minus target's
  blueprintLesson: string;
}

export interface RegionalDnaProfile {
  target: RegionRecord;
  year: number;
  normalizedVector: Record<string, number>; // 0..100 percentile-scaled for radar
  zVector: Record<string, number>;
  structuralTwins: RegionalTwinMatch[];
  futureRoleModels: FutureRoleModelMatch[];
  dnaArchetype: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeStatsByMetric(
  records: RegionRecord[],
  year: number,
): Record<string, { mean: number; std: number; min: number; max: number }> {
  const out: Record<string, { mean: number; std: number; min: number; max: number }> = {};
  for (const id of DNA_METRIC_IDS) {
    const vals = records
      .map((r) => getMetricValue(r, id, year))
      .filter((v) => Number.isFinite(v));
    const n = Math.max(1, vals.length);
    const mean = vals.reduce((a, b) => a + b, 0) / n;
    const variance =
      vals.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / n;
    out[id] = {
      mean,
      std: Math.sqrt(variance) || 1,
      min: vals.length ? Math.min(...vals) : 0,
      max: vals.length ? Math.max(...vals) : 1,
    };
  }
  return out;
}

function getZVector(
  rec: RegionRecord,
  year: number,
  stats: Record<string, { mean: number; std: number }>,
): number[] {
  return DNA_METRIC_IDS.map((id) => {
    const v = getMetricValue(rec, id, year);
    const s = stats[id];
    if (!Number.isFinite(v) || !s) return 0;
    return clamp((v - s.mean) / s.std, -3.5, 3.5);
  });
}

function getNormalizedRadarVector(
  rec: RegionRecord,
  year: number,
  stats: Record<string, { min: number; max: number }>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of DNA_METRIC_IDS) {
    const ind = getIndicator(id);
    const v = getMetricValue(rec, id, year);
    const s = stats[id];
    if (!Number.isFinite(v) || !s || s.max <= s.min) {
      out[id] = 50;
      continue;
    }
    const rawPct = ((v - s.min) / (s.max - s.min)) * 100;
    out[id] = Number(
      clamp(ind.polarity === 'lower-is-better' ? 100 - rawPct : rawPct, 4, 98).toFixed(1),
    );
  }
  return out;
}

function computeDistanceAndSimilarity(a: number[], b: number[]): {
  dist: number;
  similarityPct: number;
} {
  let sqSum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sqSum += d * d;
  }
  const dist = Math.sqrt(sqSum / Math.max(1, a.length)); // RMS Z-score distance
  // Exponential kernel maps 0 -> 100%, 0.5σ -> ~78%, 1.0σ -> ~61%, 2.0σ -> ~37%
  const similarityPct = Number(clamp(Math.exp(-0.52 * dist) * 100, 12, 99.6).toFixed(1));
  return { dist: Number(dist.toFixed(3)), similarityPct };
}

function buildDnaGapFactors(
  target: RegionRecord,
  twin: RegionRecord,
  year: number,
  stats: Record<string, { mean: number; std: number }>,
): DnaGapFactor[] {
  return DNA_METRIC_IDS.map((metricId) => {
    const ind = getIndicator(metricId);
    const tv = getMetricValue(target, metricId, year);
    const wv = getMetricValue(twin, metricId, year);
    const s = stats[metricId];
    const delta = wv - tv;
    const zDiff = s ? delta / s.std : 0;
    const favorableToTwin =
      ind.polarity === 'lower-is-better' ? delta < 0 : delta > 0;
    return {
      metricId,
      label: ind.shortLabel,
      unit: ind.unit,
      targetValue: Number(tv.toFixed(ind.decimals)),
      twinValue: Number(wv.toFixed(ind.decimals)),
      delta: Number(delta.toFixed(ind.decimals)),
      zDiff: Number(zDiff.toFixed(2)),
      favorableToTwin,
    };
  }).sort((a, b) => Math.abs(b.zDiff) - Math.abs(a.zDiff));
}

function getGrowthRates(rec: RegionRecord): { pdrbCagrPct: number; ipmAnnualGain: number } {
  const p22 = getMetricValue(rec, 'pdrb_per_kapita', 2022);
  const p30 = getMetricValue(rec, 'pdrb_per_kapita', 2030);
  const i22 = getMetricValue(rec, 'ipm', 2022);
  const i30 = getMetricValue(rec, 'ipm', 2030);
  const cagr =
    Number.isFinite(p22) && Number.isFinite(p30) && p22 > 0
      ? (Math.pow(p30 / p22, 1 / 8) - 1) * 100
      : 4.5;
  const ipmGain =
    Number.isFinite(i22) && Number.isFinite(i30) ? (i30 - i22) / 8 : 0.55;
  return {
    pdrbCagrPct: Number(cagr.toFixed(2)),
    ipmAnnualGain: Number(ipmGain.toFixed(3)),
  };
}

export function computeRegionalDnaTwins(
  records: RegionRecord[],
  targetCode: string,
  options?: { year?: number; crossIslandOnly?: boolean },
): RegionalDnaProfile | null {
  const year = options?.year ?? 2025;
  const crossIslandOnly = options?.crossIslandOnly ?? false;
  const target = records.find((r) => r.bpsCode === targetCode);
  if (!target) return null;

  const statsYear = computeStatsByMetric(records, year);
  const stats2022 = computeStatsByMetric(records, 2022);

  const targetZ = getZVector(target, year, statsYear);
  const targetGrowth = getGrowthRates(target);

  const structuralTwins: RegionalTwinMatch[] = [];
  const roleModelCandidates: FutureRoleModelMatch[] = [];

  for (const candidate of records) {
    if (candidate.bpsCode === target.bpsCode) continue;
    if (crossIslandOnly && candidate.islandGroup === target.islandGroup) continue;

    const candZ = getZVector(candidate, year, statsYear);
    const { dist, similarityPct } = computeDistanceAndSimilarity(targetZ, candZ);
    const candGrowth = getGrowthRates(candidate);
    const gaps = buildDnaGapFactors(target, candidate, year, statsYear);

    const baseMatch: RegionalTwinMatch = {
      bpsCode: candidate.bpsCode,
      name: candidate.name,
      provinceName: candidate.provinceName,
      islandGroup: candidate.islandGroup,
      similarityPct,
      euclideanDistance: dist,
      pdrb2025: Number((getMetricValue(candidate, 'pdrb_per_kapita', year) || 0).toFixed(1)),
      ipm2025: Number((getMetricValue(candidate, 'ipm', year) || 0).toFixed(2)),
      poverty2025: Number((getMetricValue(candidate, 'kemiskinan', year) || 0).toFixed(2)),
      pdrbCagrPct: candGrowth.pdrbCagrPct,
      ipmAnnualGain: candGrowth.ipmAnnualGain,
      topDifferentiators: gaps.slice(0, 3),
    };
    structuralTwins.push(baseMatch);

    // Future Role Model: Candidate's 2022 DNA was similar to Target's 2025 DNA,
    // yet candidate outperforms target on growth trajectory (2022-2030) or 2025 IPM/connectivity
    const candZ2022 = getZVector(candidate, 2022, stats2022);
    const histMatch = computeDistanceAndSimilarity(targetZ, candZ2022);
    const growthAdvPdrb = Number((candGrowth.pdrbCagrPct - targetGrowth.pdrbCagrPct).toFixed(2));
    const growthAdvIpm = Number((candGrowth.ipmAnnualGain - targetGrowth.ipmAnnualGain).toFixed(3));

    const favorableDrivers = gaps.filter((g) => g.favorableToTwin).slice(0, 2);
    const driverText =
      favorableDrivers.length > 0
        ? favorableDrivers.map((d) => d.label).join(' & ')
        : 'Diversifikasi sektor lokal';

    if (histMatch.similarityPct >= 52 && (growthAdvPdrb > 0.1 || growthAdvIpm > 0.02)) {
      roleModelCandidates.push({
        ...baseMatch,
        historicalMatchPct: histMatch.similarityPct,
        growthAdvantagePdrbPct: growthAdvPdrb,
        growthAdvantageIpm: growthAdvIpm,
        blueprintLesson: `Berangkat dari profil DNA serupa, unggul lewat penguatan ${driverText}.`,
      });
    }
  }

  structuralTwins.sort((a, b) => b.similarityPct - a.similarityPct);
  roleModelCandidates.sort(
    (a, b) =>
      b.historicalMatchPct * 0.55 +
      b.growthAdvantagePdrbPct * 4.5 +
      b.growthAdvantageIpm * 32 -
      (a.historicalMatchPct * 0.55 +
        a.growthAdvantagePdrbPct * 4.5 +
        a.growthAdvantageIpm * 32),
  );

  // Archetype label based on target's Z-scores
  const pdrbZ = targetZ[0] ?? 0;
  const ipmZ = targetZ[1] ?? 0;
  const nonMigasZ = targetZ[5] ?? 0;
  let dnaArchetype = 'Ekonomi Regional Transisi Berimbang';
  if (pdrbZ > 1.0 && nonMigasZ < -0.7) {
    dnaArchetype = 'Enklave Ekstraktif & Hilirisasi Primer';
  } else if (pdrbZ > 0.7 && ipmZ > 0.7) {
    dnaArchetype = 'Metropolitan & Pusat Jasa Maju';
  } else if (ipmZ > 0.4 && pdrbZ <= 0.3) {
    dnaArchetype = 'Daerah SDM Unggul Berbiaya Efisien';
  } else if (ipmZ < -0.7 && pdrbZ < -0.4) {
    dnaArchetype = 'Wilayah Perintis Prioritas Konektivitas';
  }

  const zVectorObj: Record<string, number> = {};
  DNA_METRIC_IDS.forEach((id, idx) => {
    zVectorObj[id] = Number(targetZ[idx].toFixed(2));
  });

  return {
    target,
    year,
    normalizedVector: getNormalizedRadarVector(target, year, statsYear),
    zVector: zVectorObj,
    structuralTwins: structuralTwins.slice(0, 6),
    futureRoleModels:
      roleModelCandidates.length > 0
        ? roleModelCandidates.slice(0, 5)
        : structuralTwins.slice(0, 4).map((tw) => ({
            ...tw,
            historicalMatchPct: tw.similarityPct,
            growthAdvantagePdrbPct: Number((tw.pdrbCagrPct - targetGrowth.pdrbCagrPct).toFixed(2)),
            growthAdvantageIpm: Number((tw.ipmAnnualGain - targetGrowth.ipmAnnualGain).toFixed(3)),
            blueprintLesson: 'Pembanding sejajar terdekat secara struktural di tingkat nasional.',
          })),
    dnaArchetype,
  };
}

export function getRadarComparisonSeries(
  records: RegionRecord[],
  targetCode: string,
  twinCode: string,
  year = 2025,
): { targetScores: number[]; twinScores: number[]; labels: string[] } {
  const stats = computeStatsByMetric(records, year);
  const target = records.find((r) => r.bpsCode === targetCode);
  const twin = records.find((r) => r.bpsCode === twinCode);
  const targetMap = target ? getNormalizedRadarVector(target, year, stats) : {};
  const twinMap = twin ? getNormalizedRadarVector(twin, year, stats) : {};

  return {
    labels: DNA_METRIC_IDS.map((id) => getIndicator(id).shortLabel),
    targetScores: DNA_METRIC_IDS.map((id) => targetMap[id] ?? 50),
    twinScores: DNA_METRIC_IDS.map((id) => twinMap[id] ?? 50),
  };
}
