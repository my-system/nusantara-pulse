import type { IslandGroup, RegionRecord } from '../types/telemetry';
import { getMetricValue } from './analyticsEngine';

export type LisaClusterCode = 'HH' | 'HL' | 'LH' | 'LL';

export interface LisaRegionNode {
  bpsCode: string;
  name: string;
  provinceName: string;
  islandGroup: IslandGroup;
  lng: number;
  lat: number;
  value: number;
  zScore: number;
  spatialLagValue: number;
  spatialLagZ: number;
  localMoranI: number;
  cluster: LisaClusterCode;
  nearestNeighborCount: number;
}

export interface LorenzPoint {
  populationSharePct: number;
  valueSharePct: number;
  equalityPct: number;
}

export interface SpilloverRingPoint {
  ringLabel: string;
  minKm: number;
  maxKm: number;
  regionCount: number;
  meanValue: number;
  relativeToCorePct: number;
}

export interface GiniYearPoint {
  year: number;
  gini: number;
  moransI: number;
  palmaRatio: number;
}

export interface TheilDecomposition {
  totalTheil: number;
  betweenIslandTheil: number;
  withinIslandTheil: number;
  betweenSharePct: number;
  withinSharePct: number;
}

export interface SpatialSpilloverAnalysis {
  metricId: string;
  year: number;
  regionCount: number;
  mean: number;
  median: number;
  stdDev: number;
  globalMoransI: number;
  expectedMoransI: number;
  moransZScore: number;
  spatialVerdict: string;
  giniCoefficient: number;
  palmaRatio: number;
  p90ToP10Ratio: number;
  theil: TheilDecomposition;
  clusterCounts: Record<LisaClusterCode, number>;
  nodes: LisaRegionNode[];
  lorenzCurve: LorenzPoint[];
  spilloverRings: SpilloverRingPoint[];
  enclaveHighlights: LisaRegionNode[];
  laggingHotspots: LisaRegionNode[];
}

const EARTH_RADIUS_KM = 6371;

export function haversineKm(
  a: [number, number],
  b: [number, number],
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Computes Gini coefficient (0 = perfect equality, 1 = maximal concentration)
 * on non-negative regional metric values.
 */
export function computeGiniCoefficient(values: number[]): number {
  const clean = values
    .filter((v) => Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);
  const n = clean.length;
  if (n <= 1) return 0;
  const sum = clean.reduce((acc, v) => acc + v, 0);
  if (sum <= 0) return 0;

  let weightedSum = 0;
  for (let i = 0; i < n; i++) {
    weightedSum += (2 * (i + 1) - n - 1) * clean[i];
  }
  const gini = weightedSum / (n * sum);
  return Math.max(0, Math.min(1, gini));
}

export function buildLorenzCurve(
  values: number[],
  buckets = 20,
): LorenzPoint[] {
  const clean = values
    .filter((v) => Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);
  const n = clean.length;
  const total = clean.reduce((acc, v) => acc + v, 0);

  if (n === 0 || total <= 0) {
    return [
      { populationSharePct: 0, valueSharePct: 0, equalityPct: 0 },
      { populationSharePct: 100, valueSharePct: 100, equalityPct: 100 },
    ];
  }

  const points: LorenzPoint[] = [
    { populationSharePct: 0, valueSharePct: 0, equalityPct: 0 },
  ];

  const prefix: number[] = new Array(n + 1).fill(0);
  for (let i = 0; i < n; i++) {
    prefix[i + 1] = prefix[i] + clean[i];
  }

  for (let step = 1; step <= buckets; step++) {
    const share = step / buckets;
    const exactPos = share * n;
    const floorIdx = Math.min(n, Math.floor(exactPos));
    const frac = exactPos - floorIdx;
    const interpolatedSum =
      floorIdx < n ? prefix[floorIdx] + frac * clean[floorIdx] : prefix[n];
    const cumSharePct = (interpolatedSum / total) * 100;
    const popPct = share * 100;
    points.push({
      populationSharePct: Number(popPct.toFixed(1)),
      valueSharePct: Number(cumSharePct.toFixed(2)),
      equalityPct: Number(popPct.toFixed(1)),
    });
  }

  return points;
}

export function computeTheilDecomposition(
  entries: Array<{ islandGroup: IslandGroup; value: number }>,
): TheilDecomposition {
  const valid = entries.filter((e) => Number.isFinite(e.value) && e.value > 0);
  const n = valid.length;
  if (n <= 1) {
    return {
      totalTheil: 0,
      betweenIslandTheil: 0,
      withinIslandTheil: 0,
      betweenSharePct: 0,
      withinSharePct: 0,
    };
  }

  const grandMean = valid.reduce((acc, e) => acc + e.value, 0) / n;
  const totalTheil =
    valid.reduce((acc, e) => {
      const ratio = e.value / grandMean;
      return acc + ratio * Math.log(ratio);
    }, 0) / n;

  const groups = new Map<IslandGroup, number[]>();
  for (const e of valid) {
    const list = groups.get(e.islandGroup);
    if (list) list.push(e.value);
    else groups.set(e.islandGroup, [e.value]);
  }

  let between = 0;
  let within = 0;
  for (const vals of groups.values()) {
    const ng = vals.length;
    const groupMean = vals.reduce((a, b) => a + b, 0) / ng;
    const incomeShare = (ng * groupMean) / (n * grandMean);
    between += incomeShare * Math.log(groupMean / grandMean);

    const groupTheil =
      vals.reduce((acc, v) => {
        const r = v / groupMean;
        return acc + r * Math.log(r);
      }, 0) / ng;
    within += incomeShare * groupTheil;
  }

  const safeTotal = Math.max(1e-9, totalTheil);
  const betweenSharePct = Math.max(0, Math.min(100, (between / safeTotal) * 100));
  const withinSharePct = Math.max(0, Math.min(100, 100 - betweenSharePct));

  return {
    totalTheil: Math.max(0, totalTheil),
    betweenIslandTheil: Math.max(0, between),
    withinIslandTheil: Math.max(0, within),
    betweenSharePct,
    withinSharePct,
  };
}

/**
 * Full Spatial Spillover & Inequality analysis (Global Moran's I, LISA 4 clusters,
 * Lorenz/Gini, Theil island decomposition, and radial spillover decay).
 */
export function computeSpatialSpilloverAnalysis(
  records: RegionRecord[],
  metricId: string,
  year: number,
  options?: { kNeighbors?: number },
): SpatialSpilloverAnalysis {
  const kNeighbors = Math.max(3, Math.min(12, options?.kNeighbors ?? 6));

  const validItems = records
    .map((record) => ({
      record,
      value: getMetricValue(record, metricId, year),
    }))
    .filter((item) => Number.isFinite(item.value));

  const n = validItems.length;
  if (n < 3) {
    return {
      metricId,
      year,
      regionCount: n,
      mean: 0,
      median: 0,
      stdDev: 0,
      globalMoransI: 0,
      expectedMoransI: 0,
      moransZScore: 0,
      spatialVerdict: 'Data Tidak Memadai',
      giniCoefficient: 0,
      palmaRatio: 1,
      p90ToP10Ratio: 1,
      theil: {
        totalTheil: 0,
        betweenIslandTheil: 0,
        withinIslandTheil: 0,
        betweenSharePct: 0,
        withinSharePct: 0,
      },
      clusterCounts: { HH: 0, HL: 0, LH: 0, LL: 0 },
      nodes: [],
      lorenzCurve: buildLorenzCurve([]),
      spilloverRings: [],
      enclaveHighlights: [],
      laggingHotspots: [],
    };
  }

  const values = validItems.map((i) => i.value);
  const sortedVals = [...values].sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const median = sortedVals[Math.floor(n / 2)];
  const variance =
    values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / n;
  const stdDev = Math.sqrt(variance) || 1e-6;

  // Precompute pairwise distances (514x514 is ~264k floats — takes <6ms!)
  const distMatrix = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    const ci = validItems[i].record.centroid;
    for (let j = i + 1; j < n; j++) {
      const d = haversineKm(ci, validItems[j].record.centroid);
      distMatrix[i * n + j] = d;
      distMatrix[j * n + i] = d;
    }
  }

  // Row-standardized k-nearest inverse-distance spatial weights (W)
  const zScores = values.map((v) => (v - mean) / stdDev);
  const nodes: LisaRegionNode[] = [];
  const clusterCounts: Record<LisaClusterCode, number> = {
    HH: 0,
    HL: 0,
    LH: 0,
    LL: 0,
  };

  let moranNumerator = 0;
  let moranDenominator = 0;
  let totalWeightSum = 0;

  const neighborScratch = new Array<{ idx: number; dist: number }>(n - 1);

  for (let i = 0; i < n; i++) {
    let ptr = 0;
    const rowOffset = i * n;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      neighborScratch[ptr++] = { idx: j, dist: distMatrix[rowOffset + j] };
    }
    neighborScratch.sort((a, b) => a.dist - b.dist);

    const kCount = Math.min(kNeighbors, n - 1);
    let rawWeightSum = 0;
    const weights: Array<{ idx: number; w: number }> = [];
    for (let m = 0; m < kCount; m++) {
      const nb = neighborScratch[m];
      // Smooth inverse-distance weight with 25km floor to avoid division spikes for adjacent cities
      const w = 1 / Math.max(25, nb.dist);
      weights.push({ idx: nb.idx, w });
      rawWeightSum += w;
    }

    let lagValue = 0;
    let lagZ = 0;
    for (const entry of weights) {
      const normW = entry.w / rawWeightSum;
      lagValue += normW * values[entry.idx];
      lagZ += normW * zScores[entry.idx];
      moranNumerator += normW * (values[i] - mean) * (values[entry.idx] - mean);
      totalWeightSum += normW;
    }

    moranDenominator += (values[i] - mean) * (values[i] - mean);
    const zi = zScores[i];
    const localI = zi * lagZ;

    let cluster: LisaClusterCode;
    if (zi >= 0 && lagZ >= 0) cluster = 'HH';
    else if (zi >= 0 && lagZ < 0) cluster = 'HL';
    else if (zi < 0 && lagZ >= 0) cluster = 'LH';
    else cluster = 'LL';
    clusterCounts[cluster] += 1;

    const rec = validItems[i].record;
    nodes.push({
      bpsCode: rec.bpsCode,
      name: rec.name,
      provinceName: rec.provinceName,
      islandGroup: rec.islandGroup,
      lng: rec.centroid[0],
      lat: rec.centroid[1],
      value: values[i],
      zScore: zi,
      spatialLagValue: lagValue,
      spatialLagZ: lagZ,
      localMoranI: localI,
      cluster,
      nearestNeighborCount: kCount,
    });
  }

  const globalMoransI =
    moranDenominator > 0 && totalWeightSum > 0
      ? (n / totalWeightSum) * (moranNumerator / moranDenominator)
      : 0;
  const expectedMoransI = -1 / (n - 1);
  // Randomization standard error approximation for kNN row-standardized weights
  const approxSE = Math.sqrt(2 / (n * kNeighbors));
  const moransZScore = (globalMoransI - expectedMoransI) / Math.max(1e-6, approxSE);

  let spatialVerdict = 'Pola Acak / Netral';
  if (globalMoransI >= 0.35) {
    spatialVerdict = 'Klaster Spasial Sangat Kuat';
  } else if (globalMoransI >= 0.15) {
    spatialVerdict = 'Pengelompokan Wilayah Signifikan';
  } else if (globalMoransI <= -0.1) {
    spatialVerdict = 'Kontras Tajam Antar-Tetangga';
  }

  // Inequality metrics
  const giniCoefficient = computeGiniCoefficient(values);
  const p10 = sortedVals[Math.floor(0.1 * (n - 1))];
  const p90 = sortedVals[Math.floor(0.9 * (n - 1))];
  const p90ToP10Ratio = p10 > 0 ? p90 / p10 : 1;

  // Palma ratio: sum of top 10% / sum of bottom 40%
  const bottom40Count = Math.max(1, Math.floor(0.4 * n));
  const top10Start = Math.min(n - 1, Math.floor(0.9 * n));
  const bottom40Sum = sortedVals
    .slice(0, bottom40Count)
    .reduce((a, b) => a + Math.max(0, b), 0);
  const top10Sum = sortedVals
    .slice(top10Start)
    .reduce((a, b) => a + Math.max(0, b), 0);
  const palmaRatio = bottom40Sum > 0 ? top10Sum / bottom40Sum : 1;

  const theil = computeTheilDecomposition(
    validItems.map((item) => ({
      islandGroup: item.record.islandGroup,
      value: item.value,
    })),
  );

  // Spillover decay profile from Top 10 core hubs
  const rankedIndices = validItems
    .map((item, idx) => ({ idx, val: item.value }))
    .sort((a, b) => b.val - a.val);
  const coreCount = Math.min(10, Math.max(3, Math.floor(n * 0.03)));
  const coreIndices = new Set(rankedIndices.slice(0, coreCount).map((r) => r.idx));
  const coreMean =
    rankedIndices
      .slice(0, coreCount)
      .reduce((acc, r) => acc + r.val, 0) / coreCount;

  const ringDefs = [
    { label: 'Inti (Top Hubs)', minKm: 0, maxKm: 0.1, isCore: true },
    { label: '0–100 km', minKm: 0.1, maxKm: 100, isCore: false },
    { label: '100–250 km', minKm: 100, maxKm: 250, isCore: false },
    { label: '250–500 km', minKm: 250, maxKm: 500, isCore: false },
    { label: '>500 km', minKm: 500, maxKm: Infinity, isCore: false },
  ];

  const ringAccum = ringDefs.map((r) => ({ ...r, sum: 0, count: 0 }));
  for (let i = 0; i < n; i++) {
    if (coreIndices.has(i)) {
      ringAccum[0].sum += values[i];
      ringAccum[0].count += 1;
      continue;
    }
    let minDistToCore = Infinity;
    for (const cIdx of coreIndices) {
      const d = distMatrix[i * n + cIdx];
      if (d < minDistToCore) minDistToCore = d;
    }
    for (let r = 1; r < ringAccum.length; r++) {
      if (minDistToCore >= ringAccum[r].minKm && minDistToCore < ringAccum[r].maxKm) {
        ringAccum[r].sum += values[i];
        ringAccum[r].count += 1;
        break;
      }
    }
  }

  const spilloverRings: SpilloverRingPoint[] = ringAccum.map((r) => {
    const ringMean = r.count > 0 ? r.sum / r.count : 0;
    return {
      ringLabel: r.label,
      minKm: r.minKm,
      maxKm: Number.isFinite(r.maxKm) ? r.maxKm : 1500,
      regionCount: r.count,
      meanValue: ringMean,
      relativeToCorePct: coreMean > 0 ? (ringMean / coreMean) * 100 : 0,
    };
  });

  // Top Enclave Highlights (HL: high own zScore, negative neighbor spatial lag)
  const enclaveHighlights = [...nodes]
    .filter((node) => node.cluster === 'HL')
    .sort((a, b) => b.zScore - b.spatialLagZ - (a.zScore - a.spatialLagZ))
    .slice(0, 12);

  // Deepest Lagging Structural Clusters (LL: both own & neighbors deeply negative)
  const laggingHotspots = [...nodes]
    .filter((node) => node.cluster === 'LL')
    .sort((a, b) => a.zScore + a.spatialLagZ - (b.zScore + b.spatialLagZ))
    .slice(0, 12);

  return {
    metricId,
    year,
    regionCount: n,
    mean,
    median,
    stdDev,
    globalMoransI,
    expectedMoransI,
    moransZScore,
    spatialVerdict,
    giniCoefficient,
    palmaRatio,
    p90ToP10Ratio,
    theil,
    clusterCounts,
    nodes,
    lorenzCurve: buildLorenzCurve(values, 20),
    spilloverRings,
    enclaveHighlights,
    laggingHotspots,
  };
}

/**
 * Multi-year inequality & spatial clustering trajectory (2022–2030).
 */
export function computeInequalityTrajectory(
  records: RegionRecord[],
  metricId: string,
  years: readonly number[],
): GiniYearPoint[] {
  return years.map((yr) => {
    const res = computeSpatialSpilloverAnalysis(records, metricId, yr, {
      kNeighbors: 6,
    });
    return {
      year: yr,
      gini: Number(res.giniCoefficient.toFixed(4)),
      moransI: Number(res.globalMoransI.toFixed(4)),
      palmaRatio: Number(res.palmaRatio.toFixed(2)),
    };
  });
}

export const LISA_CLUSTER_META: Record<
  LisaClusterCode,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  HH: {
    label: 'Hotspot Kemakmuran (High-High)',
    shortLabel: 'Hotspot (HH)',
    color: '#0D9488',
    description: 'Daerah berkinerja tinggi dikelilingi tetangga yang juga maju — efek limpahan positif bekerja.',
  },
  HL: {
    label: 'Enklave / Oase (High-Low)',
    shortLabel: 'Enklave (HL)',
    color: '#D97706',
    description: 'Daerah kaya/maju namun dikelilingi tetangga tertinggal — limpahan kemakmuran belum merata.',
  },
  LH: {
    label: 'Zona Bayangan (Low-High)',
    shortLabel: 'Bayangan (LH)',
    color: '#6366F1',
    description: 'Daerah tertinggal yang berbatasan langsung dengan pusat ekonomi maju — kandidat utama konektivitas.',
  },
  LL: {
    label: 'Kantong Tertinggal (Low-Low)',
    shortLabel: 'Tertinggal (LL)',
    color: '#DC2626',
    description: 'Klaster ketertinggalan struktural lintas kabupaten — butuh intervensi koridor & layanan dasar.',
  },
};
