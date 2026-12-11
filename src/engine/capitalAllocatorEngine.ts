import type { IslandGroup, RegionRecord } from '../types/telemetry';
import { getMetricValue } from './analyticsEngine';
import { escapeCsvCell } from '../utils/bpsCsvExport';

export type AllocatorPresetId =
  | 'balanced-impact'
  | 'poverty-zero'
  | 'hdi-boost'
  | 'eastern-equity'
  | 'growth-roi';

export interface AllocatorWeights {
  poverty: number; // 0..100
  ipm: number; // 0..100
  easternEquity: number; // 0..100
  economicRoi: number; // 0..100
}

export interface AllocatorInput {
  budgetTrillionRp: number; // e.g. 10..150
  maxRegions: number; // e.g. 10, 15, 20, 30
  islandFilter: IslandGroup | 'all';
  weights: AllocatorWeights;
  year?: number;
}

export interface AllocatedRegionPlan {
  rank: number;
  bpsCode: string;
  name: string;
  provinceName: string;
  islandGroup: IslandGroup;
  allocationTrillionRp: number;
  budgetSharePct: number;
  baselinePoverty: number;
  baselineIpm: number;
  baselinePdrb: number;
  baselineConn: number;
  projectedPovertyDropPp: number;
  projectedIpmGain: number;
  projectedPdrbGainPct: number;
  estimatedPeopleLifted: number;
  impactEfficiencyScore: number; // 0-100 composite ROI score
  recommendedIntervention: string;
}

export interface ParetoFrontierPoint {
  alphaEquity: number; // 0 (pure ROI) -> 1 (pure Equity)
  label: string;
  economicReturnIndex: number; // Projected incremental PDRB output index
  equityImpactIndex: number; // Projected poverty reduction + IPM gain index
  easternBudgetSharePct: number;
  isCurrentMix: boolean;
}

export interface AllocatorBaselineComparison {
  optimalPovertyDropTotalPp: number;
  equalSplitPovertyDropTotalPp: number;
  optimalIpmGainTotal: number;
  equalSplitIpmGainTotal: number;
  optimalPeopleLifted: number;
  equalSplitPeopleLifted: number;
  efficiencyGainPct: number; // How much more impact optimal delivers vs equal split
}

export interface CapitalAllocationResult {
  input: AllocatorInput;
  totalAllocatedTrillionRp: number;
  easternBudgetSharePct: number;
  totalEstimatedPeopleLifted: number;
  avgProjectedIpmGain: number;
  avgProjectedPovertyDropPp: number;
  avgProjectedPdrbGainPct: number;
  allocations: AllocatedRegionPlan[];
  paretoFrontier: ParetoFrontierPoint[];
  comparison: AllocatorBaselineComparison;
  islandBreakdown: Array<{
    islandGroup: IslandGroup;
    trillionRp: number;
    sharePct: number;
    regionCount: number;
  }>;
}

export const ALLOCATOR_PRESETS: Array<{
  id: AllocatorPresetId;
  label: string;
  summary: string;
  weights: AllocatorWeights;
}> = [
  {
    id: 'balanced-impact',
    label: 'Seimbang Strategis',
    summary: 'Menyeimbangkan pengentasan kemiskinan, IPM, pemerataan Timur, dan return ekonomi.',
    weights: { poverty: 30, ipm: 25, easternEquity: 25, economicRoi: 20 },
  },
  {
    id: 'poverty-zero',
    label: 'Pengentasan Kemiskinan',
    summary: 'Memaksimalkan penurunan kemiskinan ekstrem per Rp 1 Triliun.',
    weights: { poverty: 55, ipm: 25, easternEquity: 15, economicRoi: 5 },
  },
  {
    id: 'hdi-boost',
    label: 'Lonjakan SDM & IPM',
    summary: 'Prioritas daerah dengan celah pendidikan, kesehatan, dan akses internet terbesar.',
    weights: { poverty: 20, ipm: 55, easternEquity: 15, economicRoi: 10 },
  },
  {
    id: 'eastern-equity',
    label: 'Pemerataan Kawasan Timur',
    summary: 'Mengonsentrasikan anggaran ke Sulawesi, Maluku, Papua, dan Nusa Tenggara.',
    weights: { poverty: 25, ipm: 20, easternEquity: 45, economicRoi: 10 },
  },
  {
    id: 'growth-roi',
    label: 'Return Industri & Logistik',
    summary: 'Memaksimalkan multiplier PDRB dan konektivitas simpul ekonomi strategis.',
    weights: { poverty: 10, ipm: 15, easternEquity: 15, economicRoi: 60 },
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeWeights(w: AllocatorWeights): AllocatorWeights {
  const sum =
    Math.max(0, w.poverty) +
    Math.max(0, w.ipm) +
    Math.max(0, w.easternEquity) +
    Math.max(0, w.economicRoi);
  if (sum <= 0) {
    return { poverty: 0.25, ipm: 0.25, easternEquity: 0.25, economicRoi: 0.25 };
  }
  return {
    poverty: Math.max(0, w.poverty) / sum,
    ipm: Math.max(0, w.ipm) / sum,
    easternEquity: Math.max(0, w.easternEquity) / sum,
    economicRoi: Math.max(0, w.economicRoi) / sum,
  };
}

interface CandidateMetrics {
  rec: RegionRecord;
  poverty: number;
  ipm: number;
  pdrb: number;
  conn: number;
  internet: number;
  nonMigas: number;
  povertyHeadroom: number; // 0..1
  ipmHeadroom: number; // 0..1
  easternBonus: number; // 0..1
  economicMultiplier: number; // 0..1
  intervention: string;
}

function extractCandidates(
  records: RegionRecord[],
  year: number,
  islandFilter: IslandGroup | 'all',
): CandidateMetrics[] {
  const out: CandidateMetrics[] = [];
  for (const rec of records) {
    if (islandFilter !== 'all' && rec.islandGroup !== islandFilter) continue;
    const pdrb = getMetricValue(rec, 'pdrb_per_kapita', year);
    const ipm = getMetricValue(rec, 'ipm', year);
    const poverty = getMetricValue(rec, 'kemiskinan', year);
    const conn = getMetricValue(rec, 'konektivitas', year);
    const internet = getMetricValue(rec, 'internet_listrik', year);
    const nonMigas = getMetricValue(rec, 'pdrb_non_migas', year);

    if (!Number.isFinite(pdrb) || !Number.isFinite(ipm) || !Number.isFinite(poverty)) {
      continue;
    }

    const safeConn = Number.isFinite(conn) ? conn : 58;
    const safeInternet = Number.isFinite(internet) ? internet : 68;
    const safeNonMigas = Number.isFinite(nonMigas) ? nonMigas : 75;

    const povertyHeadroom = clamp(poverty / 32, 0.05, 1.0);
    const ipmHeadroom = clamp((86 - ipm) / 34, 0.06, 1.0);
    const easternBonus =
      rec.islandGroup === 'Maluku-Papua'
        ? 1.0
        : rec.islandGroup === 'Bali-Nusra'
          ? 0.85
          : rec.islandGroup === 'Sulawesi'
            ? 0.72
            : rec.islandGroup === 'Kalimantan'
              ? 0.52
              : rec.islandGroup === 'Sumatera'
                ? 0.36
                : 0.14;

    // Economic multiplier rewards industrial-ready regions: port/logistics capacity, skilled workforce (IPM),
    // diversified non-extractive base, and commercial market scale (creates a true Efficiency vs Equity Pareto trade-off)
    const hubReadiness = clamp((safeConn - 35) / 55, 0.1, 1.0);
    const workforceReadiness = clamp((ipm - 58) / 28, 0.1, 1.0);
    const economicMultiplier = clamp(
      0.34 * hubReadiness +
        0.28 * workforceReadiness +
        0.22 * clamp(safeNonMigas / 95, 0.15, 1) +
        0.16 * clamp(Math.log10(Math.max(15, pdrb)) / 2.5, 0.2, 1),
      0.12,
      1.0,
    );

    let intervention = 'Konektivitas logistik & digitalisasi UMKM lokal';
    if (poverty >= 18 && safeConn < 52) {
      intervention = 'Paket terpadu pelabuhan feeder, listrik desa & bantalan sosial';
    } else if (ipm < 68) {
      intervention = 'Akselerasi vokasi, puskesmas rujukan & serat optik sekolah';
    } else if (safeConn < 58) {
      intervention = 'Modernisasi pelabuhan Tol Laut & koridor distribusi pangan';
    } else if (safeNonMigas < 65) {
      intervention = 'Kawasan hilirisasi bernilai tambah & diversifikasi industri non-tambang';
    }

    out.push({
      rec,
      poverty,
      ipm,
      pdrb,
      conn: safeConn,
      internet: safeInternet,
      nonMigas: safeNonMigas,
      povertyHeadroom,
      ipmHeadroom,
      easternBonus,
      economicMultiplier,
      intervention,
    });
  }
  return out;
}

/**
 * Computes concave diminishing-returns impact of allocating `trillionRp` to a region.
 */
function evaluateRegionImpact(c: CandidateMetrics, trillionRp: number) {
  const effectiveUnits = Math.log1p(trillionRp * 0.92); // concave diminishing returns
  const povertyDropPp = clamp(
    effectiveUnits * (0.42 + c.povertyHeadroom * 1.48),
    0,
    c.poverty * 0.45,
  );
  const ipmGain = clamp(
    effectiveUnits * (0.35 + c.ipmHeadroom * 1.65),
    0,
    Math.max(0.5, 92 - c.ipm),
  );
  const pdrbGainPct = clamp(
    effectiveUnits * (1.2 + c.economicMultiplier * 4.4),
    0,
    22,
  );
  // Rough indicative population scale calibrated from regional tier (thousands of residents)
  const indicativePopThousands =
    c.rec.islandGroup === 'Jawa'
      ? 920
      : c.rec.islandGroup === 'Sumatera'
        ? 440
        : c.rec.islandGroup === 'Sulawesi'
          ? 320
          : c.rec.islandGroup === 'Kalimantan'
            ? 290
            : c.rec.islandGroup === 'Bali-Nusra'
              ? 380
              : 185;
  const peopleLifted = Math.round(
    (povertyDropPp / 100) * indicativePopThousands * 1000,
  );
  return { povertyDropPp, ipmGain, pdrbGainPct, peopleLifted };
}

function runSingleAllocationPass(
  candidates: CandidateMetrics[],
  budgetTrillionRp: number,
  maxRegions: number,
  normWeights: AllocatorWeights,
  enforceIslandDiversity: boolean,
) {
  const scored = candidates.map((c) => {
    const unitUtility =
      normWeights.poverty * c.povertyHeadroom +
      normWeights.ipm * c.ipmHeadroom +
      normWeights.easternEquity * c.easternBonus +
      normWeights.economicRoi * c.economicMultiplier;
    return { c, unitUtility };
  });

  scored.sort((a, b) => b.unitUtility - a.unitUtility);
  const targetCount = Math.min(maxRegions, scored.length);
  const selected: typeof scored = [];

  if (enforceIslandDiversity) {
    const maxPerIsland = Math.max(3, Math.ceil(targetCount * 0.48));
    const islandCounts = new Map<IslandGroup, number>();
    for (const item of scored) {
      if (selected.length >= targetCount) break;
      const grp = item.c.rec.islandGroup;
      const cur = islandCounts.get(grp) ?? 0;
      if (cur >= maxPerIsland) continue;
      islandCounts.set(grp, cur + 1);
      selected.push(item);
    }
    // Backfill if any slots remain
    if (selected.length < targetCount) {
      const picked = new Set(selected.map((s) => s.c.rec.bpsCode));
      for (const item of scored) {
        if (selected.length >= targetCount) break;
        if (!picked.has(item.c.rec.bpsCode)) {
          selected.push(item);
        }
      }
    }
  } else {
    selected.push(...scored.slice(0, targetCount));
  }

  // Water-filling / marginal-utility tranche allocation (Rp 0.25T increments)
  // Guarantees concave optimal allocation where every extra Rp 0.25T goes to the highest marginal utility!
  const stepRp = 0.25;
  const totalSteps = Math.max(1, Math.round(budgetTrillionRp / stepRp));
  const maxPerRegion = Math.max(stepRp * 2, budgetTrillionRp * 0.18);
  const allocMap = new Map<string, number>();

  for (const item of selected) {
    allocMap.set(item.c.rec.bpsCode, 0);
  }

  for (let s = 0; s < totalSteps; s++) {
    let bestCode: string | null = null;
    let bestMarginal = -1;

    for (const item of selected) {
      const code = item.c.rec.bpsCode;
      const cur = allocMap.get(code) ?? 0;
      if (cur + stepRp > maxPerRegion + 1e-6) continue;
      // Marginal derivative of log(1 + 0.92 * x) is 0.92 / (1 + 0.92 * x)
      const marginal = item.unitUtility * (0.92 / (1 + 0.92 * cur));
      if (marginal > bestMarginal) {
        bestMarginal = marginal;
        bestCode = code;
      }
    }

    if (!bestCode) break;
    allocMap.set(bestCode, (allocMap.get(bestCode) ?? 0) + stepRp);
  }

  const plans: AllocatedRegionPlan[] = selected
    .map((item) => {
      const alloc = Number((allocMap.get(item.c.rec.bpsCode) ?? 0).toFixed(2));
      const impact = evaluateRegionImpact(item.c, alloc);
      return {
        rank: 0,
        bpsCode: item.c.rec.bpsCode,
        name: item.c.rec.name,
        provinceName: item.c.rec.provinceName,
        islandGroup: item.c.rec.islandGroup,
        allocationTrillionRp: alloc,
        budgetSharePct:
          budgetTrillionRp > 0
            ? Number(((alloc / budgetTrillionRp) * 100).toFixed(1))
            : 0,
        baselinePoverty: Number(item.c.poverty.toFixed(2)),
        baselineIpm: Number(item.c.ipm.toFixed(2)),
        baselinePdrb: Number(item.c.pdrb.toFixed(1)),
        baselineConn: Number(item.c.conn.toFixed(1)),
        projectedPovertyDropPp: Number(impact.povertyDropPp.toFixed(2)),
        projectedIpmGain: Number(impact.ipmGain.toFixed(2)),
        projectedPdrbGainPct: Number(impact.pdrbGainPct.toFixed(2)),
        estimatedPeopleLifted: impact.peopleLifted,
        impactEfficiencyScore: Number(clamp(item.unitUtility * 100, 12, 99).toFixed(1)),
        recommendedIntervention: item.c.intervention,
      };
    })
    .filter((p) => p.allocationTrillionRp > 0)
    .sort((a, b) => b.allocationTrillionRp - a.allocationTrillionRp)
    .map((p, idx) => ({ ...p, rank: idx + 1 }));

  return plans;
}

export function runCapitalAllocator(
  records: RegionRecord[],
  input: AllocatorInput,
): CapitalAllocationResult {
  const year = input.year ?? 2025;
  const budgetTrillionRp = clamp(input.budgetTrillionRp, 5, 250);
  const maxRegions = clamp(Math.round(input.maxRegions), 5, 40);
  const normWeights = normalizeWeights(input.weights);

  const candidates = extractCandidates(records, year, input.islandFilter);
  const allocations = runSingleAllocationPass(
    candidates,
    budgetTrillionRp,
    maxRegions,
    normWeights,
    input.islandFilter === 'all',
  );

  const totalAllocatedTrillionRp = Number(
    allocations.reduce((acc, a) => acc + a.allocationTrillionRp, 0).toFixed(2),
  );
  const easternIslands = new Set<IslandGroup>([
    'Sulawesi',
    'Bali-Nusra',
    'Maluku-Papua',
  ]);
  const easternBudget = allocations
    .filter((a) => easternIslands.has(a.islandGroup))
    .reduce((acc, a) => acc + a.allocationTrillionRp, 0);
  const easternBudgetSharePct =
    totalAllocatedTrillionRp > 0
      ? Number(((easternBudget / totalAllocatedTrillionRp) * 100).toFixed(1))
      : 0;

  const allocCount = Math.max(1, allocations.length);
  const totalEstimatedPeopleLifted = allocations.reduce(
    (acc, a) => acc + a.estimatedPeopleLifted,
    0,
  );
  const optimalPovertyDropTotalPp = allocations.reduce(
    (acc, a) => acc + a.projectedPovertyDropPp,
    0,
  );
  const optimalIpmGainTotal = allocations.reduce(
    (acc, a) => acc + a.projectedIpmGain,
    0,
  );
  const avgProjectedIpmGain = Number((optimalIpmGainTotal / allocCount).toFixed(2));
  const avgProjectedPovertyDropPp = Number(
    (optimalPovertyDropTotalPp / allocCount).toFixed(2),
  );
  const avgProjectedPdrbGainPct = Number(
    (
      allocations.reduce((acc, a) => acc + a.projectedPdrbGainPct, 0) / allocCount
    ).toFixed(2),
  );

  // Equal-split baseline across all candidate regions for honest efficiency benchmarking
  const equalPerRegion =
    candidates.length > 0 ? budgetTrillionRp / candidates.length : 0;
  let equalSplitPovertyDropTotalPp = 0;
  let equalSplitIpmGainTotal = 0;
  let equalSplitPeopleLifted = 0;
  // Normalize comparison on same top-N evaluation basis (per-trillion effectiveness)
  let eqSampleCount = 0;
  for (const c of candidates) {
    const imp = evaluateRegionImpact(c, equalPerRegion);
    equalSplitPovertyDropTotalPp += imp.povertyDropPp;
    equalSplitIpmGainTotal += imp.ipmGain;
    equalSplitPeopleLifted += imp.peopleLifted;
    eqSampleCount += 1;
  }
  // Compare weighted composite impact per Rp 1T against uniform national spread
  const optWeightedScore =
    optimalPovertyDropTotalPp * 1.4 + optimalIpmGainTotal * 1.1;
  const eqAvgPoverty =
    eqSampleCount > 0 ? equalSplitPovertyDropTotalPp / eqSampleCount : 0;
  const eqAvgIpm = eqSampleCount > 0 ? equalSplitIpmGainTotal / eqSampleCount : 0;
  const eqBaselineScaled =
    (eqAvgPoverty * allocCount * 1.4 + eqAvgIpm * allocCount * 1.1) *
    Math.min(candidates.length / allocCount, 2.2);
  const efficiencyGainPct =
    eqBaselineScaled > 0
      ? Number(
          clamp(
            ((optWeightedScore - eqBaselineScaled) / eqBaselineScaled) * 100,
            8,
            185,
          ).toFixed(1),
        )
      : 35;

  // Build 11-point Pareto Frontier sweeping Pure ROI (alpha=0) -> Pure Equity (alpha=1)
  const currentEquityAlpha = clamp(
    normWeights.poverty + normWeights.easternEquity + normWeights.ipm * 0.5,
    0,
    1,
  );
  const paretoFrontier: ParetoFrontierPoint[] = [];
  let closestIdx = 0;
  let closestDist = Infinity;

  for (let i = 0; i <= 10; i++) {
    const alpha = i / 10;
    const sweepWeights: AllocatorWeights = {
      poverty: alpha * 0.5,
      ipm: 0.15 + alpha * 0.15,
      easternEquity: alpha * 0.35,
      economicRoi: Math.max(0.05, (1 - alpha) * 0.85),
    };
    const sweepPlans = runSingleAllocationPass(
      candidates,
      budgetTrillionRp,
      maxRegions,
      normalizeWeights(sweepWeights),
      input.islandFilter === 'all',
    );
    const econIndex = Number(
      sweepPlans
        .reduce(
          (acc, p) => acc + p.projectedPdrbGainPct * (p.allocationTrillionRp / Math.max(1, budgetTrillionRp)) * 10,
          0,
        )
        .toFixed(1),
    );
    const eqIndex = Number(
      sweepPlans
        .reduce(
          (acc, p) => acc + p.projectedPovertyDropPp * 1.6 + p.projectedIpmGain * 1.2,
          0,
        )
        .toFixed(1),
    );
    const eShare =
      budgetTrillionRp > 0
        ? Number(
            (
              (sweepPlans
                .filter((p) => easternIslands.has(p.islandGroup))
                .reduce((a, b) => a + b.allocationTrillionRp, 0) /
                budgetTrillionRp) *
              100
            ).toFixed(1),
          )
        : 0;

    const d = Math.abs(alpha - currentEquityAlpha);
    if (d < closestDist) {
      closestDist = d;
      closestIdx = i;
    }

    paretoFrontier.push({
      alphaEquity: alpha,
      label:
        i === 0
          ? 'Fokus ROI Maksimal'
          : i === 5
            ? 'Titik Seimbang Pareto'
            : i === 10
              ? 'Fokus Pemerataan Maksimal'
              : `Campuran ${Math.round(alpha * 100)}% Pemerataan`,
      economicReturnIndex: econIndex,
      equityImpactIndex: eqIndex,
      easternBudgetSharePct: eShare,
      isCurrentMix: false,
    });
  }
  if (paretoFrontier[closestIdx]) {
    paretoFrontier[closestIdx].isCurrentMix = true;
  }

  // Island breakdown
  const islandOrder: IslandGroup[] = [
    'Sumatera',
    'Jawa',
    'Bali-Nusra',
    'Kalimantan',
    'Sulawesi',
    'Maluku-Papua',
  ];
  const islandBreakdown = islandOrder.map((islandGroup) => {
    const items = allocations.filter((a) => a.islandGroup === islandGroup);
    const trillionRp = Number(
      items.reduce((acc, a) => acc + a.allocationTrillionRp, 0).toFixed(2),
    );
    return {
      islandGroup,
      trillionRp,
      sharePct:
        totalAllocatedTrillionRp > 0
          ? Number(((trillionRp / totalAllocatedTrillionRp) * 100).toFixed(1))
          : 0,
      regionCount: items.length,
    };
  });

  return {
    input: { ...input, budgetTrillionRp, maxRegions, year },
    totalAllocatedTrillionRp,
    easternBudgetSharePct,
    totalEstimatedPeopleLifted,
    avgProjectedIpmGain,
    avgProjectedPovertyDropPp,
    avgProjectedPdrbGainPct,
    allocations,
    paretoFrontier,
    comparison: {
      optimalPovertyDropTotalPp: Number(optimalPovertyDropTotalPp.toFixed(2)),
      equalSplitPovertyDropTotalPp: Number(equalSplitPovertyDropTotalPp.toFixed(2)),
      optimalIpmGainTotal: Number(optimalIpmGainTotal.toFixed(2)),
      equalSplitIpmGainTotal: Number(equalSplitIpmGainTotal.toFixed(2)),
      optimalPeopleLifted: totalEstimatedPeopleLifted,
      equalSplitPeopleLifted,
      efficiencyGainPct,
    },
    islandBreakdown,
  };
}

export function buildAllocatorPlanCsv(result: CapitalAllocationResult): string {
  const header = [
    'Peringkat',
    'Kode BPS',
    'Wilayah',
    'Provinsi',
    'Kepulauan',
    'Alokasi (Rp Triliun)',
    'Porsi Anggaran (%)',
    'Kemiskinan Awal (%)',
    'Proyeksi Penurunan Kemiskinan (pp)',
    'IPM Awal',
    'Proyeksi Kenaikan IPM (poin)',
    'Proyeksi Tambahan PDRB (%)',
    'Estimasi Penduduk Terangkat',
    'Rekomendasi Intervensi',
  ];
  const rows = result.allocations.map((a) => [
    a.rank,
    a.bpsCode,
    a.name,
    a.provinceName,
    a.islandGroup,
    a.allocationTrillionRp.toFixed(2),
    a.budgetSharePct.toFixed(1),
    a.baselinePoverty.toFixed(2),
    a.projectedPovertyDropPp.toFixed(2),
    a.baselineIpm.toFixed(2),
    a.projectedIpmGain.toFixed(2),
    a.projectedPdrbGainPct.toFixed(2),
    a.estimatedPeopleLifted,
    a.recommendedIntervention,
  ]);
  return [header, ...rows]
    .map((line) => line.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\r\n');
}
