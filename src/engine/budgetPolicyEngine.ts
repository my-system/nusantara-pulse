import type { RegionRecord } from '../types/telemetry';
import { getMetricValue } from './analyticsEngine';

export interface BudgetAllocationInput {
  /** 5-year cumulative budget allocated to logistics, roads, ports & connectivity (Rp Trillion) */
  logisticsBudgetTrillion: number;
  /** 5-year cumulative budget allocated to education, health & human capital (Rp Trillion) */
  humanDevBudgetTrillion: number;
}

export interface BudgetStrategyPreset {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  logisticsSharePct: number;
  humanDevSharePct: number;
  recommendedTotalTrillion?: number;
}

export const BUDGET_STRATEGY_PRESETS: BudgetStrategyPreset[] = [
  {
    id: 'logistics-first',
    label: 'Fokus Logistik (75 / 25)',
    shortLabel: 'Logistik 75/25',
    description: 'Memprioritaskan jalan, pelabuhan, dan koridor logistik untuk akselerasi PDRB Tahun 1–3.',
    logisticsSharePct: 75,
    humanDevSharePct: 25,
  },
  {
    id: 'balanced',
    label: 'Sinergi Seimbang (50 / 50)',
    shortLabel: 'Seimbang 50/50',
    description: 'Memaksimalkan komplementaritas lintas sektor antara konektivitas dan kualitas SDM.',
    logisticsSharePct: 50,
    humanDevSharePct: 50,
  },
  {
    id: 'human-capital',
    label: 'Fokus SDM & IPM (25 / 75)',
    shortLabel: 'SDM/IPM 25/75',
    description: 'Memprioritaskan pendidikan, kesehatan, dan vokasi untuk produktivitas majemuk Tahun 3–5.',
    logisticsSharePct: 25,
    humanDevSharePct: 75,
  },
  {
    id: 'big-push',
    label: 'Ekspansi Skala Besar (Rp 12T)',
    shortLabel: 'Ekspansi 12T',
    description: 'Program jalur ganda Rp 12T untuk menguji skala serapan modal dan diminishing returns.',
    logisticsSharePct: 55,
    humanDevSharePct: 45,
    recommendedTotalTrillion: 12,
  },
];

export interface YearlyGrpProjection {
  year: number;
  yearOffset: number; // 0..5
  baselineGrp: number; // Rp Million / capita
  simulatedGrp: number; // Rp Million / capita
  logisticsGainGrp: number;
  humanDevGainGrp: number;
  synergyGainGrp: number;
  totalPolicyGainGrp: number;
  policyUpliftPct: number;
  baselineIpm: number;
  simulatedIpm: number;
  baselinePoverty: number;
  simulatedPoverty: number;
}

export interface OptimalSplitRecommendation {
  logisticsSharePct: number;
  humanDevSharePct: number;
  projectedGrp2030: number;
  projected5YrGrowthPct: number;
}

export interface BudgetSimulationResult {
  region: RegionRecord;
  input: BudgetAllocationInput;
  totalBudgetTrillion: number;
  logisticsSharePct: number;
  humanDevSharePct: number;
  grp2025: number;
  baselineGrp2030: number;
  projectedGrp2030: number;
  policyGrpGain2030: number;
  baseline5YrGrowthPct: number;
  projected5YrGrowthPct: number;
  policyGrowthBonusPp: number;
  baselineCagrPct: number;
  projectedCagrPct: number;
  cagrBonusPp: number;
  ipm2025: number;
  baselineIpm2030: number;
  projectedIpm2030: number;
  ipmGain2030: number;
  poverty2025: number;
  baselinePoverty2030: number;
  projectedPoverty2030: number;
  povertyDropPp: number;
  /** Additional 2030 GRP per capita (Rp Million) generated per Rp 1 Trillion invested */
  grpGainPerTrillion: number;
  /** Ratio of cumulative 5-year policy GRP uplift % to budget intensity */
  fiscalMultiplierIndex: number;
  logisticsStructuralWeight: number;
  humanDevStructuralWeight: number;
  yearly: YearlyGrpProjection[];
  optimalSplit: OptimalSplitRecommendation;
  policyVerdict: string;
}

const HORIZON_YEARS = [2025, 2026, 2027, 2028, 2029, 2030] as const;

// Realistic multi-year gestation & ramp profiles (Year 0 = 2025 baseline -> Year 5 = 2030)
const LOGISTICS_RAMP = [0, 0.22, 0.48, 0.74, 0.91, 1.0] as const;
const HUMAN_DEV_RAMP = [0, 0.08, 0.23, 0.48, 0.76, 1.0] as const;
const SYNERGY_RAMP = [0, 0.06, 0.21, 0.46, 0.75, 1.0] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, decimals = 2): number {
  const f = Math.pow(10, decimals);
  return Math.round(v * f) / f;
}

interface CoreEvalOutput {
  yearly: YearlyGrpProjection[];
  grp2025: number;
  baselineGrp2030: number;
  projectedGrp2030: number;
  baseline5YrGrowthPct: number;
  projected5YrGrowthPct: number;
  logisticsWeight: number;
  humanDevWeight: number;
}

function evaluateTrajectoryCore(
  region: RegionRecord,
  logisticsBudgetTrillion: number,
  humanDevBudgetTrillion: number,
): CoreEvalOutput {
  const safeLog = clamp(logisticsBudgetTrillion, 0, 20);
  const safeHum = clamp(humanDevBudgetTrillion, 0, 20);

  const baseGrp25 = Math.max(8, getMetricValue(region, 'pdrb_per_kapita', 2025) || 45);
  const baseConn25 = clamp(getMetricValue(region, 'konektivitas', 2025) || 60, 15, 98);
  const baseIpm25 = clamp(getMetricValue(region, 'ipm', 2025) || 72, 40, 92);
  const basePov25 = clamp(getMetricValue(region, 'kemiskinan', 2025) || 10, 1, 50);
  const baseNonMigas25 = clamp(getMetricValue(region, 'pdrb_non_migas', 2025) || 80, 15, 99);

  // Structural return weights calibrated to each region's actual deficit profile
  // Regions with wider connectivity gaps gain higher marginal returns from logistics.
  const connGapNorm = clamp((94 - baseConn25) / 62, 0.12, 1.15);
  const ipmGapNorm = clamp((88 - baseIpm25) / 36, 0.15, 1.15);
  const extractiveNeedBoost = baseNonMigas25 < 65 ? 1.16 : 1.0;

  const logisticsWeight = Number((0.72 + connGapNorm * 0.68).toFixed(3));
  const humanDevWeight = Number(
    ((0.68 + ipmGapNorm * 0.64) * extractiveNeedBoost).toFixed(3),
  );

  // Concave capital absorption curves (diminishing marginal returns per extra Rp 1T)
  const scaleAnchor = 2.6;
  const effLog = Math.log1p(safeLog / scaleAnchor) * scaleAnchor;
  const effHum = Math.log1p(safeHum / scaleAnchor) * scaleAnchor;

  // Percentage GRP uplift potential at Year 5 (2030) before lag phasing
  // Calibrated so a Rp 6T balanced budget yields realistic ~6%–14% cumulative 5-year GRP bonus
  const logMaxPctUplift = effLog * 1.48 * logisticsWeight;
  const humMaxPctUplift = effHum * 1.42 * humanDevWeight;
  const synergyMaxPctUplift =
    Math.sqrt(effLog * effHum) * 0.74 * ((logisticsWeight + humanDevWeight) / 2);

  // HDI (IPM) & Poverty sensitivity (Human Dev drives 70%+ of HDI uplift; Logistics aids access)
  const ipmMaxGain = clamp(
    effHum * 0.46 * humanDevWeight + effLog * 0.16 * logisticsWeight,
    0,
    9.5,
  );
  const povertyMaxDrop = clamp(
    effHum * 0.34 * humanDevWeight +
      effLog * 0.24 * logisticsWeight +
      Math.sqrt(effLog * effHum) * 0.12,
    0,
    Math.max(0.4, basePov25 * 0.55),
  );

  const yearly: YearlyGrpProjection[] = HORIZON_YEARS.map((yr, idx) => {
    const rawBaselineGrp = getMetricValue(region, 'pdrb_per_kapita', yr);
    const baselineGrp = Number.isFinite(rawBaselineGrp) && rawBaselineGrp > 0
      ? rawBaselineGrp
      : baseGrp25 * Math.pow(1.048, idx);

    const rawBaselineIpm = getMetricValue(region, 'ipm', yr);
    const baselineIpm = Number.isFinite(rawBaselineIpm) && rawBaselineIpm > 0
      ? rawBaselineIpm
      : clamp(baseIpm25 + idx * 0.55, 35, 95);

    const rawBaselinePov = getMetricValue(region, 'kemiskinan', yr);
    const baselinePoverty = Number.isFinite(rawBaselinePov) && rawBaselinePov > 0
      ? rawBaselinePov
      : clamp(basePov25 - idx * 0.25, 0.8, 55);

    const logGain = baselineGrp * ((logMaxPctUplift * LOGISTICS_RAMP[idx]) / 100);
    const humGain = baselineGrp * ((humMaxPctUplift * HUMAN_DEV_RAMP[idx]) / 100);
    const synGain = baselineGrp * ((synergyMaxPctUplift * SYNERGY_RAMP[idx]) / 100);
    const totalGain = logGain + humGain + synGain;
    const simulatedGrp = baselineGrp + totalGain;

    const ipmRamp = HUMAN_DEV_RAMP[idx] * 0.72 + LOGISTICS_RAMP[idx] * 0.28;
    const simulatedIpm = clamp(baselineIpm + ipmMaxGain * ipmRamp, baselineIpm, 96.5);
    const simulatedPoverty = clamp(
      baselinePoverty - povertyMaxDrop * ipmRamp,
      0.8,
      baselinePoverty,
    );

    return {
      year: yr,
      yearOffset: idx,
      baselineGrp: round(baselineGrp, 2),
      simulatedGrp: round(simulatedGrp, 2),
      logisticsGainGrp: round(logGain, 2),
      humanDevGainGrp: round(humGain, 2),
      synergyGainGrp: round(synGain, 2),
      totalPolicyGainGrp: round(totalGain, 2),
      policyUpliftPct: round(baselineGrp > 0 ? (totalGain / baselineGrp) * 100 : 0, 2),
      baselineIpm: round(baselineIpm, 2),
      simulatedIpm: round(simulatedIpm, 2),
      baselinePoverty: round(baselinePoverty, 2),
      simulatedPoverty: round(simulatedPoverty, 2),
    };
  });

  const grp2025 = yearly[0].baselineGrp;
  const baselineGrp2030 = yearly[5].baselineGrp;
  const projectedGrp2030 = yearly[5].simulatedGrp;
  const baseline5YrGrowthPct = round(((baselineGrp2030 - grp2025) / grp2025) * 100, 2);
  const projected5YrGrowthPct = round(((projectedGrp2030 - grp2025) / grp2025) * 100, 2);

  return {
    yearly,
    grp2025,
    baselineGrp2030,
    projectedGrp2030,
    baseline5YrGrowthPct,
    projected5YrGrowthPct,
    logisticsWeight,
    humanDevWeight,
  };
}

/**
 * Finds the highest-growth Logistics vs Human Development split (in 5% steps)
 * for a given region and total 5-year budget envelope.
 */
export function findOptimalBudgetSplit(
  region: RegionRecord,
  totalBudgetTrillion: number,
): OptimalSplitRecommendation {
  const budget = clamp(totalBudgetTrillion, 0, 40);
  if (budget <= 0.001) {
    const base = evaluateTrajectoryCore(region, 0, 0);
    return {
      logisticsSharePct: 50,
      humanDevSharePct: 50,
      projectedGrp2030: base.projectedGrp2030,
      projected5YrGrowthPct: base.projected5YrGrowthPct,
    };
  }

  let bestLogPct = 50;
  let bestGrp = -1;
  let bestGrowth = -1;

  for (let logPct = 10; logPct <= 90; logPct += 5) {
    const logBudget = budget * (logPct / 100);
    const humBudget = budget - logBudget;
    const evalRes = evaluateTrajectoryCore(region, logBudget, humBudget);
    if (evalRes.projectedGrp2030 > bestGrp) {
      bestGrp = evalRes.projectedGrp2030;
      bestGrowth = evalRes.projected5YrGrowthPct;
      bestLogPct = logPct;
    }
  }

  return {
    logisticsSharePct: bestLogPct,
    humanDevSharePct: 100 - bestLogPct,
    projectedGrp2030: round(bestGrp, 2),
    projected5YrGrowthPct: round(bestGrowth, 2),
  };
}

/**
 * Simulates a 5-year regional policy budget allocation across Logistics Infrastructure
 * and Human Development, projecting 2025–2030 GRP per capita growth, CAGR, HDI, and poverty.
 */
export function simulateFiveYearBudgetPolicy(
  records: RegionRecord[],
  regionCode: string,
  input: BudgetAllocationInput,
): BudgetSimulationResult | null {
  const region = records.find((r) => r.bpsCode === regionCode);
  if (!region) return null;

  const safeLog = round(clamp(input.logisticsBudgetTrillion, 0, 20), 2);
  const safeHum = round(clamp(input.humanDevBudgetTrillion, 0, 20), 2);
  const totalBudgetTrillion = round(safeLog + safeHum, 2);

  const logisticsSharePct =
    totalBudgetTrillion > 0 ? round((safeLog / totalBudgetTrillion) * 100, 1) : 50;
  const humanDevSharePct =
    totalBudgetTrillion > 0 ? round(100 - logisticsSharePct, 1) : 50;

  const core = evaluateTrajectoryCore(region, safeLog, safeHum);
  const y0 = core.yearly[0];
  const y5 = core.yearly[5];

  const baselineCagrPct = round(
    (Math.pow(core.baselineGrp2030 / Math.max(1, core.grp2025), 1 / 5) - 1) * 100,
    2,
  );
  const projectedCagrPct = round(
    (Math.pow(core.projectedGrp2030 / Math.max(1, core.grp2025), 1 / 5) - 1) * 100,
    2,
  );

  const policyGrpGain2030 = round(core.projectedGrp2030 - core.baselineGrp2030, 2);
  const policyGrowthBonusPp = round(
    core.projected5YrGrowthPct - core.baseline5YrGrowthPct,
    2,
  );
  const cagrBonusPp = round(projectedCagrPct - baselineCagrPct, 2);
  const ipmGain2030 = round(y5.simulatedIpm - y5.baselineIpm, 2);
  const povertyDropPp = round(y5.baselinePoverty - y5.simulatedPoverty, 2);

  const grpGainPerTrillion =
    totalBudgetTrillion > 0 ? round(policyGrpGain2030 / totalBudgetTrillion, 2) : 0;

  // Effective fiscal multiplier proxy (percentage points of 5-yr growth uplift per Rp 1T, scaled)
  const fiscalMultiplierIndex =
    totalBudgetTrillion > 0
      ? round(1 + (y5.policyUpliftPct / Math.max(1, totalBudgetTrillion)) * 0.45, 2)
      : 1.0;

  const optimalSplit = findOptimalBudgetSplit(
    region,
    totalBudgetTrillion > 0 ? totalBudgetTrillion : 6,
  );

  let policyVerdict =
    'Hanya lintasan baseline BPS — alokasikan anggaran Logistik atau Pembangunan Manusia untuk memproyeksikan tambahan pertumbuhan PDRB.';
  if (totalBudgetTrillion > 0) {
    const gapFromOpt = Math.abs(logisticsSharePct - optimalSplit.logisticsSharePct);
    if (gapFromOpt <= 10) {
      policyVerdict = `Bauran mendekati optimal untuk ${region.name}: menyeimbangkan throughput logistik jangka pendek dengan produktivitas SDM majemuk (+${policyGrowthBonusPp.toFixed(1)} pp bonus PDRB 5 tahun).`;
    } else if (logisticsSharePct > optimalSplit.logisticsSharePct + 10) {
      policyVerdict = `Porsi dominan Logistik mempercepat dampak Tahun 1–2, namun menggeser ~${Math.round(gapFromOpt)}% ke Pembangunan Manusia membuka sinergi lebih tinggi di Tahun 4–5 (optimal ~${optimalSplit.logisticsSharePct}/${optimalSplit.humanDevSharePct}).`;
    } else {
      policyVerdict = `Porsi dominan Pembangunan Manusia mempercepat kenaikan IPM (+${ipmGain2030.toFixed(2)} poin) dan penurunan kemiskinan, sementara tambahan ~${Math.round(gapFromOpt)}% ke Logistik dapat mendongkrak pertumbuhan PDRB 5 tahun (optimal ~${optimalSplit.logisticsSharePct}/${optimalSplit.humanDevSharePct}).`;
    }
  }

  return {
    region,
    input: {
      logisticsBudgetTrillion: safeLog,
      humanDevBudgetTrillion: safeHum,
    },
    totalBudgetTrillion,
    logisticsSharePct,
    humanDevSharePct,
    grp2025: core.grp2025,
    baselineGrp2030: core.baselineGrp2030,
    projectedGrp2030: core.projectedGrp2030,
    policyGrpGain2030,
    baseline5YrGrowthPct: core.baseline5YrGrowthPct,
    projected5YrGrowthPct: core.projected5YrGrowthPct,
    policyGrowthBonusPp,
    baselineCagrPct,
    projectedCagrPct,
    cagrBonusPp,
    ipm2025: y0.baselineIpm,
    baselineIpm2030: y5.baselineIpm,
    projectedIpm2030: y5.simulatedIpm,
    ipmGain2030,
    poverty2025: y0.baselinePoverty,
    baselinePoverty2030: y5.baselinePoverty,
    projectedPoverty2030: y5.simulatedPoverty,
    povertyDropPp,
    grpGainPerTrillion,
    fiscalMultiplierIndex,
    logisticsStructuralWeight: core.logisticsWeight,
    humanDevStructuralWeight: core.humanDevWeight,
    yearly: core.yearly,
    optimalSplit,
    policyVerdict,
  };
}

export type ComparisonWinner = 'A' | 'B' | 'tie';

export interface PolicyMatchupPreset {
  id: string;
  label: string;
  description: string;
  policyA: BudgetAllocationInput & { name: string };
  policyB: BudgetAllocationInput & { name: string };
}

export const POLICY_MATCHUP_PRESETS: PolicyMatchupPreset[] = [
  {
    id: 'log-vs-hum-6t',
    label: 'Logistik vs SDM (6T)',
    description: 'Bandingkan fokus infrastruktur logistik (75/25) melawan fokus SDM & IPM (25/75) pada pagu identik Rp 6T.',
    policyA: {
      name: 'Fokus Logistik (75/25)',
      logisticsBudgetTrillion: 4.5,
      humanDevBudgetTrillion: 1.5,
    },
    policyB: {
      name: 'Fokus SDM & IPM (25/75)',
      logisticsBudgetTrillion: 1.5,
      humanDevBudgetTrillion: 4.5,
    },
  },
  {
    id: 'balanced-vs-log-8t',
    label: 'Seimbang vs Logistik (8T)',
    description: 'Uji kekuatan sinergi lintas sektor (50/50) melawan dominasi infrastruktur fisik (80/20) pada pagu Rp 8T.',
    policyA: {
      name: 'Sinergi Seimbang (50/50)',
      logisticsBudgetTrillion: 4.0,
      humanDevBudgetTrillion: 4.0,
    },
    policyB: {
      name: 'Dorongan Logistik (80/20)',
      logisticsBudgetTrillion: 6.5,
      humanDevBudgetTrillion: 1.5,
    },
  },
  {
    id: 'moderate-vs-bigpush',
    label: 'Moderat 4T vs Ekspansi 12T',
    description: 'Uji skala anggaran moderat (Rp 4T) terhadap ekspansi besar (Rp 12T) untuk melihat efisiensi per Rp 1T.',
    policyA: {
      name: 'Fiskal Moderat (4T · 50/50)',
      logisticsBudgetTrillion: 2.0,
      humanDevBudgetTrillion: 2.0,
    },
    policyB: {
      name: 'Ekspansi Besar (12T · 55/45)',
      logisticsBudgetTrillion: 6.5,
      humanDevBudgetTrillion: 5.5,
    },
  },
];

export interface YearlyComparisonPoint {
  year: number;
  baselineGrp: number;
  policyAGrp: number;
  policyBGrp: number;
  gapBMinusAGrp: number;
  policyAIpm: number;
  policyBIpm: number;
  gapBMinusAIpm: number;
}

export interface BudgetPolicyComparisonResult {
  region: RegionRecord;
  policyA: BudgetSimulationResult;
  policyB: BudgetSimulationResult;
  grp2030Diff: number; // B - A (Rp Jt)
  grp2030Winner: ComparisonWinner;
  growth5YrDiffPp: number; // B - A (pp)
  growth5YrWinner: ComparisonWinner;
  cagrDiffPp: number; // B - A (pp/yr)
  ipm2030Diff: number; // B - A (pts)
  ipmWinner: ComparisonWinner;
  povertyDropDiffPp: number; // B - A (pp, positive means B reduces poverty more)
  povertyWinner: ComparisonWinner;
  efficiencyDiff: number; // B - A (Rp Jt per Rp 1T)
  efficiencyWinner: ComparisonWinner;
  totalBudgetDiffTrillion: number; // B - A (Rp T)
  crossoverYear: number | null;
  yearlyComparison: YearlyComparisonPoint[];
  comparisonVerdict: string;
}

function decideWinner(diffBMinusA: number, epsilon = 0.01): ComparisonWinner {
  if (Math.abs(diffBMinusA) <= epsilon) return 'tie';
  return diffBMinusA > 0 ? 'B' : 'A';
}

/**
 * Compares two regional budget allocation policies side-by-side on the same region
 * across the 2025-2030 horizon, computing winners, efficiency trade-offs, and trajectory crossovers.
 */
export function compareBudgetPolicies(
  records: RegionRecord[],
  regionCode: string,
  inputA: BudgetAllocationInput,
  inputB: BudgetAllocationInput,
): BudgetPolicyComparisonResult | null {
  const policyA = simulateFiveYearBudgetPolicy(records, regionCode, inputA);
  const policyB = simulateFiveYearBudgetPolicy(records, regionCode, inputB);
  if (!policyA || !policyB) return null;

  const grp2030Diff = round(policyB.projectedGrp2030 - policyA.projectedGrp2030, 2);
  const growth5YrDiffPp = round(
    policyB.projected5YrGrowthPct - policyA.projected5YrGrowthPct,
    2,
  );
  const cagrDiffPp = round(policyB.projectedCagrPct - policyA.projectedCagrPct, 2);
  const ipm2030Diff = round(policyB.projectedIpm2030 - policyA.projectedIpm2030, 2);
  const povertyDropDiffPp = round(policyB.povertyDropPp - policyA.povertyDropPp, 2);
  const efficiencyDiff = round(policyB.grpGainPerTrillion - policyA.grpGainPerTrillion, 2);
  const totalBudgetDiffTrillion = round(
    policyB.totalBudgetTrillion - policyA.totalBudgetTrillion,
    2,
  );

  const grp2030Winner = decideWinner(grp2030Diff, 0.05);
  const growth5YrWinner = decideWinner(growth5YrDiffPp, 0.05);
  const ipmWinner = decideWinner(ipm2030Diff, 0.02);
  const povertyWinner = decideWinner(povertyDropDiffPp, 0.02);
  const efficiencyWinner = decideWinner(efficiencyDiff, 0.02);

  const yearlyComparison: YearlyComparisonPoint[] = policyA.yearly.map((rowA, idx) => {
    const rowB = policyB.yearly[idx];
    return {
      year: rowA.year,
      baselineGrp: rowA.baselineGrp,
      policyAGrp: rowA.simulatedGrp,
      policyBGrp: rowB.simulatedGrp,
      gapBMinusAGrp: round(rowB.simulatedGrp - rowA.simulatedGrp, 2),
      policyAIpm: rowA.simulatedIpm,
      policyBIpm: rowB.simulatedIpm,
      gapBMinusAIpm: round(rowB.simulatedIpm - rowA.simulatedIpm, 2),
    };
  });

  // Detect first forecast year (2027..2030) where the GRP leader switches between A and B
  let crossoverYear: number | null = null;
  let prevSign = 0;
  for (let i = 1; i < yearlyComparison.length; i++) {
    const diff = yearlyComparison[i].gapBMinusAGrp;
    const sign = Math.abs(diff) <= 0.02 ? 0 : diff > 0 ? 1 : -1;
    if (prevSign !== 0 && sign !== 0 && sign !== prevSign) {
      crossoverYear = yearlyComparison[i].year;
      break;
    }
    if (sign !== 0) prevSign = sign;
  }

  let comparisonVerdict: string;
  if (grp2030Winner === 'tie' && ipmWinner === 'tie') {
    comparisonVerdict = `Kebijakan A dan Kebijakan B menghasilkan proyeksi PDRB 2030 dan IPM yang setara untuk ${policyA.region.name}. Ubah rasio Logistik/SDM atau total pagu untuk menguji trade-off antarkebijakan.`;
  } else if (grp2030Winner === ipmWinner && grp2030Winner !== 'tie') {
    const winLabel = grp2030Winner === 'A' ? 'Kebijakan A' : 'Kebijakan B';
    const grpAbs = Math.abs(grp2030Diff).toFixed(2);
    const ipmAbs = Math.abs(ipm2030Diff).toFixed(2);
    const effNote =
      efficiencyWinner !== grp2030Winner && efficiencyWinner !== 'tie'
        ? ` Namun Kebijakan ${efficiencyWinner} lebih hemat secara efisiensi fiskal per Rp 1T.`
        : '';
    comparisonVerdict = `${winLabel} unggul menyeluruh untuk ${policyA.region.name}: lebih tinggi +Rp ${grpAbs} Jt pada PDRB 2030 dan +${ipmAbs} poin pada IPM.${effNote}`;
  } else {
    const grpLeader = grp2030Winner === 'A' ? 'Kebijakan A' : grp2030Winner === 'B' ? 'Kebijakan B' : 'Keduanya seimbang';
    const ipmLeader = ipmWinner === 'A' ? 'Kebijakan A' : ipmWinner === 'B' ? 'Kebijakan B' : 'keduanya seimbang';
    const crossNote = crossoverYear
      ? ` Titik silang lintasan PDRB terjadi pada tahun ${crossoverYear}.`
      : '';
    comparisonVerdict = `Terjadi trade-off struktural di ${policyA.region.name}: ${grpLeader} menghasilkan PDRB 2030 lebih tinggi (selisih Rp ${Math.abs(grp2030Diff).toFixed(2)} Jt), sedangkan ${ipmLeader} lebih cepat mendongkrak IPM (+${Math.abs(ipm2030Diff).toFixed(2)} poin) dan menekan kemiskinan.${crossNote}`;
  }

  return {
    region: policyA.region,
    policyA,
    policyB,
    grp2030Diff,
    grp2030Winner,
    growth5YrDiffPp,
    growth5YrWinner,
    cagrDiffPp,
    ipm2030Diff,
    ipmWinner,
    povertyDropDiffPp,
    povertyWinner,
    efficiencyDiff,
    efficiencyWinner,
    totalBudgetDiffTrillion,
    crossoverYear,
    yearlyComparison,
    comparisonVerdict,
  };
}

