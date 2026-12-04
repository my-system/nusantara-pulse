import type {
  ConnectivityArc,
  IndicatorDefinition,
  QuadrantCode,
  RegionRanking,
  RegionRecord,
  RegionStats,
} from '../types/telemetry';
import {
  AVAILABLE_YEARS,
  INDICATORS,
  getIndicator,
} from '../data/indicators';
import { findRecordByCode, getRecordsByLevel } from '../data/indonesiaGeo';
import { CONNECTIVITY_ARCS } from '../data/connectivityArcs';
import {
  classifyQuadrants,
  computeRegionStats,
  generateAutoInsight,
  getMetricValue,
  getRegionRanking,
} from './analyticsEngine';

export const DEFAULT_PEER_METRIC_IDS = [
  'pdrb_per_kapita',
  'ipm',
  'konektivitas',
  'kemiskinan',
  'internet_listrik',
  'pdrb_non_migas',
] as const;

export interface StatisticalPeer {
  record: RegionRecord;
  euclideanDistance: number;
  similarityScore: number; // 0..100
  metricValues: Record<string, number>;
}

export interface DossierMetricCard {
  indicator: IndicatorDefinition;
  value: number;
  stats: RegionStats;
  ranking: RegionRanking;
  provinceAvg: number;
  isFavorableVsMedian: boolean;
}

export interface RegionalDossier {
  record: RegionRecord;
  year: number;
  quadrant: QuadrantCode;
  quadrantLabel: string;
  metrics: DossierMetricCard[];
  primaryInsight: string;
  peers: StatisticalPeer[];
  connectedArcs: ConnectivityArc[];
  historicalSeries: Record<
    string,
    { years: number[]; region: number[]; nationalMedian: number[]; provinceAvg: number[] }
  >;
}

const QUADRANT_LABELS: Record<QuadrantCode, string> = {
  HH: 'High-High (Maju & Terkoneksi)',
  HL: 'High-Low (Paradoks Kemakmuran)',
  LH: 'Low-High (Terkoneksi · Ekspansi Nilai Tambah)',
  LL: 'Low-Low (Prioritas Intervensi Dasar)',
};

/**
 * Finds the top-K structurally most similar regions using standardized Z-score Euclidean distance
 * across the given metric dimensions.
 */
export function findStatisticalPeers(
  records: RegionRecord[],
  targetCode: string,
  metricIds: readonly string[] = DEFAULT_PEER_METRIC_IDS,
  year = 2025,
  topK = 5,
): StatisticalPeer[] {
  const target = records.find((r) => r.bpsCode === targetCode);
  if (!target) return [];

  const statsMap = new Map<string, RegionStats>();
  for (const mId of metricIds) {
    statsMap.set(mId, computeRegionStats(records, mId, year));
  }

  const getZ = (rec: RegionRecord, mId: string): number => {
    const st = statsMap.get(mId);
    const val = getMetricValue(rec, mId, year);
    if (!st || !Number.isFinite(val)) return 0;
    return st.stdDev > 1e-9 ? (val - st.mean) / st.stdDev : 0;
  };

  const targetVec = metricIds.map((mId) => getZ(target, mId));

  const scored: StatisticalPeer[] = [];
  for (const rec of records) {
    if (rec.bpsCode === target.bpsCode) continue;
    let sumSq = 0;
    const metricValues: Record<string, number> = {};
    for (let i = 0; i < metricIds.length; i++) {
      const mId = metricIds[i];
      const z = getZ(rec, mId);
      const diff = z - targetVec[i];
      sumSq += diff * diff;
      metricValues[mId] = getMetricValue(rec, mId, year);
    }
    const rmsDistance = Math.sqrt(sumSq / Math.max(1, metricIds.length));
    // Exponential similarity mapping: d=0 -> 100%, d=0.5 -> ~78%, d=1.0 -> ~61%, d=2.0 -> ~37%
    const similarityScore = Number((Math.exp(-rmsDistance * 0.52) * 100).toFixed(1));
    scored.push({
      record: rec,
      euclideanDistance: Number(rmsDistance.toFixed(3)),
      similarityScore,
      metricValues,
    });
  }

  scored.sort((a, b) => a.euclideanDistance - b.euclideanDistance);
  return scored.slice(0, topK);
}

/**
 * Aggregates complete multi-dimensional regional telemetry for `/region/:code`.
 */
export function buildRegionalDossier(
  code: string,
  year = 2025,
): RegionalDossier | null {
  const record = findRecordByCode(code);
  if (!record) return null;

  const levelRecords = getRecordsByLevel(record.level);
  const sameProvinceRecords = levelRecords.filter((r) =>
    record.level === 'regency'
      ? r.provinceCode === record.provinceCode
      : r.islandGroup === record.islandGroup,
  );

  const metrics: DossierMetricCard[] = INDICATORS.map((indicator) => {
    const stats = computeRegionStats(levelRecords, indicator.id, year);
    const ranking = getRegionRanking(
      levelRecords,
      record.bpsCode,
      indicator.id,
      year,
      indicator.polarity,
    )!;
    const val = ranking.value;
    const provVals = sameProvinceRecords
      .map((r) => getMetricValue(r, indicator.id, year))
      .filter((v) => Number.isFinite(v));
    const provinceAvg =
      provVals.length > 0
        ? Number((provVals.reduce((a, b) => a + b, 0) / provVals.length).toFixed(2))
        : stats.median;
    const isFavorableVsMedian =
      indicator.polarity === 'higher-is-better'
        ? val >= stats.median
        : val <= stats.median;
    return {
      indicator,
      value: val,
      stats,
      ranking,
      provinceAvg,
      isFavorableVsMedian,
    };
  });

  const quadClassification = classifyQuadrants(
    levelRecords,
    'pdrb_per_kapita',
    'konektivitas',
    year,
    'higher-is-better',
    'higher-is-better',
  );
  const quadrant: QuadrantCode =
    quadClassification.points.find((p) => p.record.bpsCode === record.bpsCode)
      ?.quadrant ?? 'LL';

  const pdrbCard = metrics.find((m) => m.indicator.id === 'pdrb_per_kapita') ?? metrics[0];
  const primaryInsight = generateAutoInsight(
    record,
    pdrbCard.stats,
    pdrbCard.ranking,
    pdrbCard.indicator,
    levelRecords,
    year,
  );

  const peers = findStatisticalPeers(
    levelRecords,
    record.bpsCode,
    DEFAULT_PEER_METRIC_IDS,
    year,
    5,
  );

  const connectedArcs = CONNECTIVITY_ARCS.filter(
    (arc) =>
      arc.originCode === record.bpsCode ||
      arc.destCode === record.bpsCode ||
      arc.originCode === record.provinceCode ||
      arc.destCode === record.provinceCode,
  );

  // Build 2022-2030 trajectories for core 4 indicators
  const trackedIds = ['pdrb_per_kapita', 'ipm', 'konektivitas', 'kemiskinan'];
  const historicalSeries: RegionalDossier['historicalSeries'] = {};
  for (const mId of trackedIds) {
    const years = [...AVAILABLE_YEARS];
    const region = years.map((yr) => getMetricValue(record, mId, yr));
    const nationalMedian = years.map(
      (yr) => computeRegionStats(levelRecords, mId, yr).median,
    );
    const provinceAvg = years.map((yr) => {
      const vals = sameProvinceRecords
        .map((r) => getMetricValue(r, mId, yr))
        .filter((v) => Number.isFinite(v));
      return vals.length > 0
        ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2))
        : nationalMedian[0];
    });
    historicalSeries[mId] = { years, region, nationalMedian, provinceAvg };
  }

  return {
    record,
    year,
    quadrant,
    quadrantLabel: QUADRANT_LABELS[quadrant],
    metrics,
    primaryInsight,
    peers,
    connectedArcs,
    historicalSeries,
  };
}
