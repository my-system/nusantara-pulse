import type { IslandGroup, RegionRecord } from '../types/telemetry';
import { getMetricValue } from './analyticsEngine';

export type ConvergenceTrajectoryClass =
  | 'leapfrogger'
  | 'steady-climber'
  | 'extractive-skew'
  | 'income-trap';

export const CONVERGENCE_TIMELINE_YEARS = [
  2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030, 2035, 2040, 2045,
] as const;

export type ConvergenceYear = (typeof CONVERGENCE_TIMELINE_YEARS)[number];

export interface MotionBubblePoint {
  bpsCode: string;
  name: string;
  provinceName: string;
  islandGroup: IslandGroup;
  pdrb: number;
  ipm: number;
  connectivity: number;
  poverty: number;
  trajectory: ConvergenceTrajectoryClass;
}

export interface ConvergenceRegionProfile {
  bpsCode: string;
  name: string;
  provinceName: string;
  islandGroup: IslandGroup;
  pdrb2022: number;
  pdrb2025: number;
  pdrb2030: number;
  pdrb2045: number;
  ipm2022: number;
  ipm2025: number;
  ipm2030: number;
  ipm2045: number;
  conn2025: number;
  pdrbCagrPct: number; // Annualized 2022-2030 growth (%)
  ipmAnnualGain: number; // Annualized 2022-2030 IPM point gain
  trajectory: ConvergenceTrajectoryClass;
}

export interface SigmaYearPoint {
  year: number;
  pdrbCv: number; // Coefficient of variation (%)
  ipmCv: number; // Coefficient of variation (%)
}

export interface CatchUpCalculation {
  regionCode: string;
  regionName: string;
  benchmarkLabel: string;
  currentPdrb: number;
  targetPdrb: number;
  currentIpm: number;
  targetIpm: number;
  regionPdrbCagrPct: number;
  benchmarkPdrbCagrPct: number;
  pdrbYearsToCatchUp: number | null; // null if diverging / slower than target
  pdrbCatchUpYear: number | null;
  ipmYearsToCatchUp: number | null;
  ipmCatchUpYear: number | null;
  verdict: string;
}

export interface ConvergenceRadarResult {
  regionCount: number;
  betaSlopePdrb: number; // Negative = Beta convergence (poorer catching up)
  betaR2Pdrb: number;
  betaSlopeIpm: number;
  betaVerdict: string;
  sigmaSeries: SigmaYearPoint[];
  sigmaTrendLabel: string;
  profiles: ConvergenceRegionProfile[];
  framesByYear: Record<number, MotionBubblePoint[]>;
  classCounts: Record<ConvergenceTrajectoryClass, number>;
  topLeapfroggers: ConvergenceRegionProfile[];
  incomeTrapWatchlist: ConvergenceRegionProfile[];
}

export const TRAJECTORY_META: Record<
  ConvergenceTrajectoryClass,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  leapfrogger: {
    label: 'Melesat Cepat (Leapfrogger)',
    shortLabel: 'Leapfrogger',
    color: '#0D9488',
    description: 'Pertumbuhan PDRB sekaligus akselerasi IPM melampaui kuartil atas nasional.',
  },
  'steady-climber': {
    label: 'Tumbuh Stabil (Converging)',
    shortLabel: 'Tumbuh Stabil',
    color: '#2563EB',
    description: 'Laju pembangunan konsisten mengejar rata-rata nasional secara seimbang.',
  },
  'extractive-skew': {
    label: 'Tumbuh Pincang (Ekstraktif)',
    shortLabel: 'Tumbuh Pincang',
    color: '#D97706',
    description: 'PDRB melesat tinggi namun peningkatan IPM rumah tangga tertinggal.',
  },
  'income-trap': {
    label: 'Perangkap Stagnasi (Trap Risk)',
    shortLabel: 'Risiko Stagnasi',
    color: '#DC2626',
    description: 'Basis awal rendah dengan pertumbuhan di bawah median — butuh dorongan struktural.',
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function olsSlopeAndR2(xs: number[], ys: number[]): { slope: number; r2: number } {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return { slope: 0, r2: 0 };
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  if (varX <= 1e-12) return { slope: 0, r2: 0 };
  const slope = cov / varX;
  const r2 = varY > 1e-12 ? (cov * cov) / (varX * varY) : 0;
  return { slope, r2 };
}

function coeffOfVariationPct(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  if (mean <= 0) return 0;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / n;
  return (Math.sqrt(variance) / mean) * 100;
}

/**
 * Projects a region's metrics smoothly beyond 2030 out to 2045 using damped
 * logistic convergence so projections remain realistic and bounded.
 */
function projectHorizonValue(
  rec: RegionRecord,
  year: number,
  cagrPdrb: number,
  annualIpmGain: number,
): { pdrb: number; ipm: number; connectivity: number; poverty: number } {
  if (year <= 2030) {
    const pdrb = getMetricValue(rec, 'pdrb_per_kapita', year);
    const ipm = getMetricValue(rec, 'ipm', year);
    const conn = getMetricValue(rec, 'konektivitas', year);
    const pov = getMetricValue(rec, 'kemiskinan', year);
    return {
      pdrb: Number.isFinite(pdrb) ? pdrb : 50,
      ipm: Number.isFinite(ipm) ? ipm : 70,
      connectivity: Number.isFinite(conn) ? conn : 60,
      poverty: Number.isFinite(pov) ? pov : 10,
    };
  }

  const basePdrb = getMetricValue(rec, 'pdrb_per_kapita', 2030);
  const baseIpm = getMetricValue(rec, 'ipm', 2030);
  const baseConn = getMetricValue(rec, 'konektivitas', 2030);
  const basePov = getMetricValue(rec, 'kemiskinan', 2030);

  const yearsAhead = year - 2030;
  // Slightly damped sustainable CAGR for 2031-2045 horizon
  const sustainableRate = clamp(cagrPdrb * 0.82, 0.015, 0.095);
  const pdrb = basePdrb * Math.pow(1 + sustainableRate, yearsAhead);

  // Logistic ceiling for IPM (asymptotically approaches 94.5)
  const ipmHeadroom = Math.max(0, 94.5 - baseIpm);
  const ipmDelta =
    ipmHeadroom * (1 - Math.exp(-(Math.max(0.15, annualIpmGain) / 14) * yearsAhead));
  const ipm = clamp(baseIpm + ipmDelta, 50, 94.5);

  const conn = clamp(baseConn + yearsAhead * 0.85 * ((98 - baseConn) / 45), 25, 98);
  const pov = clamp(basePov * Math.pow(0.965, yearsAhead), 0.5, 42);

  return {
    pdrb: Number(pdrb.toFixed(1)),
    ipm: Number(ipm.toFixed(2)),
    connectivity: Number(conn.toFixed(1)),
    poverty: Number(pov.toFixed(2)),
  };
}

export function computeConvergenceRadar(
  records: RegionRecord[],
): ConvergenceRadarResult {
  const raw: Array<{
    rec: RegionRecord;
    pdrb2022: number;
    pdrb2025: number;
    pdrb2030: number;
    ipm2022: number;
    ipm2025: number;
    ipm2030: number;
    conn2025: number;
    cagrPdrb: number;
    ipmGainAnnual: number;
  }> = [];

  for (const rec of records) {
    const p22 = getMetricValue(rec, 'pdrb_per_kapita', 2022);
    const p25 = getMetricValue(rec, 'pdrb_per_kapita', 2025);
    const p30 = getMetricValue(rec, 'pdrb_per_kapita', 2030);
    const i22 = getMetricValue(rec, 'ipm', 2022);
    const i25 = getMetricValue(rec, 'ipm', 2025);
    const i30 = getMetricValue(rec, 'ipm', 2030);
    const c25 = getMetricValue(rec, 'konektivitas', 2025);

    if (
      !Number.isFinite(p22) ||
      !Number.isFinite(p30) ||
      p22 <= 0 ||
      p30 <= 0 ||
      !Number.isFinite(i22) ||
      !Number.isFinite(i30)
    ) {
      continue;
    }

    const cagrPdrb = Math.pow(p30 / p22, 1 / 8) - 1;
    const ipmGainAnnual = (i30 - i22) / 8;

    raw.push({
      rec,
      pdrb2022: p22,
      pdrb2025: Number.isFinite(p25) ? p25 : p22,
      pdrb2030: p30,
      ipm2022: i22,
      ipm2025: Number.isFinite(i25) ? i25 : i22,
      ipm2030: i30,
      conn2025: Number.isFinite(c25) ? c25 : 60,
      cagrPdrb,
      ipmGainAnnual,
    });
  }

  const n = raw.length;
  const sortedCagr = raw.map((r) => r.cagrPdrb).sort((a, b) => a - b);
  const sortedIpmGain = raw.map((r) => r.ipmGainAnnual).sort((a, b) => a - b);
  const sortedPdrb22 = raw.map((r) => r.pdrb2022).sort((a, b) => a - b);

  const p70Cagr = sortedCagr[Math.floor(n * 0.7)] ?? 0.06;
  const medCagr = sortedCagr[Math.floor(n * 0.5)] ?? 0.05;
  const medIpmGain = sortedIpmGain[Math.floor(n * 0.5)] ?? 0.55;
  const p65IpmGain = sortedIpmGain[Math.floor(n * 0.65)] ?? 0.65;
  const medPdrb22 = sortedPdrb22[Math.floor(n * 0.5)] ?? 50;

  // Beta-convergence OLS: annualized growth rate vs ln(initial 2022)
  const betaPdrb = olsSlopeAndR2(
    raw.map((r) => Math.log(r.pdrb2022)),
    raw.map((r) => r.cagrPdrb * 100),
  );
  const betaIpm = olsSlopeAndR2(
    raw.map((r) => Math.log(r.ipm2022)),
    raw.map((r) => r.ipmGainAnnual),
  );

  let betaVerdict = 'Konvergensi Parsial (IPM Mengejar, PDRB Terbelah)';
  if (betaPdrb.slope < -0.15 && betaIpm.slope < -0.1) {
    betaVerdict = 'Konvergensi Ganda — Daerah Tertinggal Mengejar di PDRB & IPM';
  } else if (betaPdrb.slope > 0.15 && betaIpm.slope < -0.05) {
    betaVerdict = 'Divergensi Ekonomi + Konvergensi SDM (IPM Mengejar)';
  } else if (betaPdrb.slope > 0.15 && betaIpm.slope >= -0.05) {
    betaVerdict = 'Divergensi Spasial — Daerah Maju Melesat Lebih Cepat';
  }

  const classCounts: Record<ConvergenceTrajectoryClass, number> = {
    leapfrogger: 0,
    'steady-climber': 0,
    'extractive-skew': 0,
    'income-trap': 0,
  };

  const profiles: ConvergenceRegionProfile[] = [];
  const framesByYear: Record<number, MotionBubblePoint[]> = {};
  for (const yr of CONVERGENCE_TIMELINE_YEARS) {
    framesByYear[yr] = [];
  }

  for (const item of raw) {
    let trajectory: ConvergenceTrajectoryClass;
    if (item.cagrPdrb >= p70Cagr && item.ipmGainAnnual >= p65IpmGain) {
      trajectory = 'leapfrogger';
    } else if (item.cagrPdrb >= p70Cagr && item.ipmGainAnnual < medIpmGain) {
      trajectory = 'extractive-skew';
    } else if (
      item.pdrb2022 < medPdrb22 &&
      item.cagrPdrb < medCagr &&
      item.ipmGainAnnual <= p65IpmGain
    ) {
      trajectory = 'income-trap';
    } else {
      trajectory = 'steady-climber';
    }

    classCounts[trajectory] += 1;
    const proj2045 = projectHorizonValue(
      item.rec,
      2045,
      item.cagrPdrb,
      item.ipmGainAnnual,
    );

    profiles.push({
      bpsCode: item.rec.bpsCode,
      name: item.rec.name,
      provinceName: item.rec.provinceName,
      islandGroup: item.rec.islandGroup,
      pdrb2022: Number(item.pdrb2022.toFixed(1)),
      pdrb2025: Number(item.pdrb2025.toFixed(1)),
      pdrb2030: Number(item.pdrb2030.toFixed(1)),
      pdrb2045: proj2045.pdrb,
      ipm2022: Number(item.ipm2022.toFixed(2)),
      ipm2025: Number(item.ipm2025.toFixed(2)),
      ipm2030: Number(item.ipm2030.toFixed(2)),
      ipm2045: proj2045.ipm,
      conn2025: Number(item.conn2025.toFixed(1)),
      pdrbCagrPct: Number((item.cagrPdrb * 100).toFixed(2)),
      ipmAnnualGain: Number(item.ipmGainAnnual.toFixed(3)),
      trajectory,
    });

    for (const yr of CONVERGENCE_TIMELINE_YEARS) {
      const pt = projectHorizonValue(
        item.rec,
        yr,
        item.cagrPdrb,
        item.ipmGainAnnual,
      );
      framesByYear[yr].push({
        bpsCode: item.rec.bpsCode,
        name: item.rec.name,
        provinceName: item.rec.provinceName,
        islandGroup: item.rec.islandGroup,
        pdrb: pt.pdrb,
        ipm: pt.ipm,
        connectivity: pt.connectivity,
        poverty: pt.poverty,
        trajectory,
      });
    }
  }

  // Sigma-convergence across timeline
  const sigmaSeries: SigmaYearPoint[] = CONVERGENCE_TIMELINE_YEARS.map((yr) => {
    const pts = framesByYear[yr];
    return {
      year: yr,
      pdrbCv: Number(coeffOfVariationPct(pts.map((p) => p.pdrb)).toFixed(1)),
      ipmCv: Number(coeffOfVariationPct(pts.map((p) => p.ipm)).toFixed(2)),
    };
  });

  const firstSigma = sigmaSeries[0];
  const midSigma = sigmaSeries.find((s) => s.year === 2030) ?? sigmaSeries[sigmaSeries.length - 1];
  const ipmConverging = midSigma && firstSigma && midSigma.ipmCv < firstSigma.ipmCv;
  const pdrbConverging = midSigma && firstSigma && midSigma.pdrbCv < firstSigma.pdrbCv;
  const sigmaTrendLabel =
    ipmConverging && pdrbConverging
      ? 'Dispersi PDRB & IPM Menyempit'
      : ipmConverging
        ? 'Dispersi IPM Menyempit, PDRB Masih Lebar'
        : 'Dispersi Spasial Cenderung Melebar';

  const topLeapfroggers = [...profiles]
    .filter((p) => p.trajectory === 'leapfrogger')
    .sort((a, b) => b.pdrbCagrPct * 0.6 + b.ipmAnnualGain * 8 - (a.pdrbCagrPct * 0.6 + a.ipmAnnualGain * 8))
    .slice(0, 12);

  const incomeTrapWatchlist = [...profiles]
    .filter((p) => p.trajectory === 'income-trap')
    .sort((a, b) => a.pdrb2025 + a.ipm2025 * 2 - (b.pdrb2025 + b.ipm2025 * 2))
    .slice(0, 12);

  return {
    regionCount: n,
    betaSlopePdrb: Number(betaPdrb.slope.toFixed(3)),
    betaR2Pdrb: Number(betaPdrb.r2.toFixed(3)),
    betaSlopeIpm: Number(betaIpm.slope.toFixed(3)),
    betaVerdict,
    sigmaSeries,
    sigmaTrendLabel,
    profiles,
    framesByYear,
    classCounts,
    topLeapfroggers,
    incomeTrapWatchlist,
  };
}

export type CatchUpBenchmarkId =
  | 'national-mean'
  | 'surabaya-2025'
  | 'jakarta-2025'
  | 'emas-2045';

export function calculateCatchUpTimeline(
  profile: ConvergenceRegionProfile,
  allProfiles: ConvergenceRegionProfile[],
  benchmarkId: CatchUpBenchmarkId,
): CatchUpCalculation {
  const baseYear = 2025;
  const natMeanPdrb =
    allProfiles.reduce((a, b) => a + b.pdrb2025, 0) / Math.max(1, allProfiles.length);
  const natMeanIpm =
    allProfiles.reduce((a, b) => a + b.ipm2025, 0) / Math.max(1, allProfiles.length);

  const surabaya = allProfiles.find((p) => p.bpsCode === '3578');
  const jakarta = allProfiles.find((p) => p.bpsCode === '3171');

  let benchmarkLabel = 'Rata-rata Nasional 2025';
  let targetPdrb = natMeanPdrb;
  let targetIpm = natMeanIpm;
  let benchmarkPdrbCagrPct = 0; // Static target snapshot by default

  if (benchmarkId === 'surabaya-2025') {
    benchmarkLabel = 'Level Kota Surabaya (2025)';
    targetPdrb = surabaya?.pdrb2025 ?? 245;
    targetIpm = surabaya?.ipm2025 ?? 84.7;
  } else if (benchmarkId === 'jakarta-2025') {
    benchmarkLabel = 'Level Jakarta Pusat (2025)';
    targetPdrb = jakarta?.pdrb2025 ?? 520;
    targetIpm = jakarta?.ipm2025 ?? 84.1;
  } else if (benchmarkId === 'emas-2045') {
    benchmarkLabel = 'Target Indonesia Emas 2045';
    targetPdrb = 260; // ~US$16k+ equivalent regional GDP/cap milestone
    targetIpm = 82.0;
  }

  let pdrbYearsToCatchUp: number | null = null;
  if (profile.pdrb2025 >= targetPdrb) {
    pdrbYearsToCatchUp = 0;
  } else if (profile.pdrbCagrPct > benchmarkPdrbCagrPct + 0.2) {
    const rate = profile.pdrbCagrPct / 100;
    const yrs = Math.log(targetPdrb / Math.max(1, profile.pdrb2025)) / Math.log(1 + rate);
    pdrbYearsToCatchUp = Number(clamp(yrs, 0.5, 99).toFixed(1));
  }

  let ipmYearsToCatchUp: number | null = null;
  if (profile.ipm2025 >= targetIpm) {
    ipmYearsToCatchUp = 0;
  } else if (profile.ipmAnnualGain > 0.05) {
    const yrs = (targetIpm - profile.ipm2025) / profile.ipmAnnualGain;
    ipmYearsToCatchUp = Number(clamp(yrs, 0.5, 99).toFixed(1));
  }

  const pdrbCatchUpYear =
    pdrbYearsToCatchUp !== null ? Math.round(baseYear + pdrbYearsToCatchUp) : null;
  const ipmCatchUpYear =
    ipmYearsToCatchUp !== null ? Math.round(baseYear + ipmYearsToCatchUp) : null;

  let verdict = '';
  if (pdrbYearsToCatchUp === 0 && ipmYearsToCatchUp === 0) {
    verdict = `${profile.name} sudah melampaui standar ${benchmarkLabel} pada kedua dimensi.`;
  } else if (
    pdrbCatchUpYear !== null &&
    ipmCatchUpYear !== null &&
    Math.max(pdrbCatchUpYear, ipmCatchUpYear) <= 2045
  ) {
    verdict = `Berada di jalur tepat — diproyeksikan menyamai ${benchmarkLabel} sebelum 2045.`;
  } else if (ipmCatchUpYear !== null && ipmCatchUpYear <= 2045) {
    verdict = `IPM melaju menuju target (${ipmCatchUpYear}), namun PDRB perlu akselerasi hilirisasi tambahan.`;
  } else {
    verdict = `Dengan laju historis saat ini, diperlukan percepatan investasi produktif agar mencapai target sebelum 2045.`;
  }

  return {
    regionCode: profile.bpsCode,
    regionName: profile.name,
    benchmarkLabel,
    currentPdrb: profile.pdrb2025,
    targetPdrb: Number(targetPdrb.toFixed(1)),
    currentIpm: profile.ipm2025,
    targetIpm: Number(targetIpm.toFixed(2)),
    regionPdrbCagrPct: profile.pdrbCagrPct,
    benchmarkPdrbCagrPct,
    pdrbYearsToCatchUp,
    pdrbCatchUpYear,
    ipmYearsToCatchUp,
    ipmCatchUpYear,
    verdict,
  };
}
