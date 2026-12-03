import type {
  CorrelationResult,
  HistogramBin,
  IndicatorDefinition,
  IndicatorPolarity,
  OutlierStatus,
  QuadrantClassification,
  QuadrantCode,
  QuadrantPoint,
  RegionRanking,
  RegionRecord,
  RegionStats,
} from '../types/telemetry';
import { formatMetricValue } from '../data/indicators';
import { valueToPerceptualRatio } from '../utils/colorScales';

export function getMetricValue(
  record: RegionRecord,
  metricId: string,
  year: number,
): number {
  const yearMetrics = record.metricsByYear[year];
  if (!yearMetrics) return NaN;
  const val = yearMetrics[metricId];
  return typeof val === 'number' && Number.isFinite(val) ? val : NaN;
}

export function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1] ?? sorted[base];
  return sorted[base] + rest * (next - sorted[base]);
}

export function computeRegionStats(
  records: RegionRecord[],
  metricId: string,
  year: number,
): RegionStats {
  const values = records
    .map((r) => getMetricValue(r, metricId, year))
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => a - b);

  const count = values.length;
  if (count === 0) {
    return {
      count: 0,
      min: 0,
      max: 0,
      mean: 0,
      median: 0,
      stdDev: 0,
      q1: 0,
      q3: 0,
      iqr: 0,
      lowerFence: 0,
      upperFence: 0,
    };
  }

  const sum = values.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / count;
  const stdDev = Math.sqrt(variance);

  const median = quantileSorted(values, 0.5);
  const q1 = quantileSorted(values, 0.25);
  const q3 = quantileSorted(values, 0.75);
  const iqr = q3 - q1;

  return {
    count,
    min: values[0],
    max: values[count - 1],
    mean,
    median,
    stdDev,
    q1,
    q3,
    iqr,
    lowerFence: q1 - 1.5 * iqr,
    upperFence: q3 + 1.5 * iqr,
  };
}

export function getRegionRanking(
  records: RegionRecord[],
  targetCode: string,
  metricId: string,
  year: number,
  polarity: IndicatorPolarity = 'higher-is-better',
): RegionRanking | null {
  const target = records.find((r) => r.bpsCode === targetCode);
  if (!target) return null;

  const value = getMetricValue(target, metricId, year);
  if (!Number.isFinite(value)) return null;

  const stats = computeRegionStats(records, metricId, year);
  const valid = records
    .map((r) => ({ record: r, val: getMetricValue(r, metricId, year) }))
    .filter((item) => Number.isFinite(item.val));

  // Rank 1 is always best according to polarity
  const sortedNational = [...valid].sort((a, b) =>
    polarity === 'higher-is-better' ? b.val - a.val : a.val - b.val,
  );
  const nationalRank =
    sortedNational.findIndex((item) => item.record.bpsCode === targetCode) + 1;

  const sameProvince = sortedNational.filter(
    (item) => item.record.provinceCode === target.provinceCode,
  );
  const provinceRank =
    sameProvince.findIndex((item) => item.record.bpsCode === targetCode) + 1;

  const sameIsland = sortedNational.filter(
    (item) => item.record.islandGroup === target.islandGroup,
  );
  const islandRank =
    sameIsland.findIndex((item) => item.record.bpsCode === targetCode) + 1;

  const nationalTotal = sortedNational.length;
  const percentile =
    nationalTotal <= 1
      ? 100
      : Math.round(((nationalTotal - nationalRank) / (nationalTotal - 1)) * 100);

  const zScore = stats.stdDev > 1e-9 ? (value - stats.mean) / stats.stdDev : 0;

  let outlierStatus: OutlierStatus = 'normal';
  if (value > stats.upperFence) outlierStatus = 'high-outlier';
  else if (value < stats.lowerFence) outlierStatus = 'low-outlier';

  const prevValue = getMetricValue(target, metricId, year - 1);
  const yoyDelta = Number.isFinite(prevValue) ? value - prevValue : null;
  const yoyPercent =
    yoyDelta !== null && Math.abs(prevValue) > 1e-9
      ? (yoyDelta / prevValue) * 100
      : null;

  return {
    bpsCode: targetCode,
    value,
    nationalRank,
    nationalTotal,
    provinceRank,
    provinceTotal: sameProvince.length,
    islandRank,
    islandTotal: sameIsland.length,
    percentile,
    zScore,
    outlierStatus,
    yoyDelta,
    yoyPercent,
  };
}

export function generateAutoInsight(
  record: RegionRecord,
  stats: RegionStats,
  ranking: RegionRanking,
  indicator: IndicatorDefinition,
  allRecords: RegionRecord[],
  year: number,
): string {
  if (!Number.isFinite(ranking.value)) {
    return `Data ${indicator.shortLabel} untuk ${record.name} pada tahun ${year} belum tersedia (N/A).`;
  }

  const zSigned = `${ranking.zScore >= 0 ? '+' : ''}${ranking.zScore.toFixed(2)} SD`;
  const medianDiffPct =
    Math.abs(stats.median) > 1e-9
      ? ((ranking.value - stats.median) / stats.median) * 100
      : 0;
  const diffDir =
    medianDiffPct >= 0
      ? `${Math.abs(medianDiffPct).toFixed(1)}% di atas`
      : `${Math.abs(medianDiffPct).toFixed(1)}% di bawah`;

  const tierText =
    ranking.percentile >= 80
      ? 'kuintil teratas nasional'
      : ranking.percentile >= 55
        ? 'paruh atas nasional'
        : ranking.percentile >= 30
          ? 'paruh bawah nasional'
          : 'kelompok prioritas akselerasi';

  const sentence1 = `${record.name} menempati peringkat #${ranking.nationalRank}/${ranking.nationalTotal} (persentil ke-${ranking.percentile}, ${tierText}) untuk ${indicator.shortLabel} pada ${year} sebesar ${formatMetricValue(ranking.value, indicator)} ${indicator.unit} (${zSigned}; ${diffDir} median ${formatMetricValue(stats.median, indicator)}).`;

  // Indicator-specific cross-check diagnostics (senior analyst lens)
  const pickCross = (id: string) => ({
    val: getMetricValue(record, id, year),
    st: computeRegionStats(allRecords, id, year),
  });

  let sentence2 = '';
  if (indicator.id === 'pdrb_per_kapita') {
    const conn = pickCross('konektivitas');
    const ipm = pickCross('ipm');
    const nonMigas = pickCross('pdrb_non_migas');
    if (ranking.value > stats.median && conn.val < conn.st.median) {
      sentence2 = `Terdeteksi paradoks kemakmuran: output PDRB tinggi tidak diimbangi Konektivitas Logistik (${conn.val.toFixed(1)} vs median ${conn.st.median.toFixed(1)}), dengan porsi non-migas ${nonMigas.val.toFixed(1)}% dan IPM ${ipm.val.toFixed(1)}.`;
    } else if (ranking.value > stats.median && ipm.val < ipm.st.median) {
      sentence2 = `Kapasitas ekonomi melampaui median, namun konversi ke kualitas SDM (IPM ${ipm.val.toFixed(1)} vs median ${ipm.st.median.toFixed(1)}) masih tertinggal—indikasi konsentrasi nilai tambah ekstraktif.`;
    } else if (ranking.value <= stats.median && conn.val > conn.st.median) {
      sentence2 = `Konektivitas logistik sudah melampaui median (${conn.val.toFixed(1)} vs ${conn.st.median.toFixed(1)}), menciptakan landasan kuat bagi hilirisasi dan ekspansi PDRB lokal.`;
    } else {
      sentence2 = `Struktur ekonomi ditopang porsi non-migas ${nonMigas.val.toFixed(1)}% dengan Indeks Konektivitas ${conn.val.toFixed(1)} dan IPM ${ipm.val.toFixed(1)}.`;
    }
  } else if (indicator.id === 'ipm') {
    const pov = pickCross('kemiskinan');
    const pdrb = pickCross('pdrb_per_kapita');
    sentence2 =
      ranking.value >= stats.median && pdrb.val < pdrb.st.median
        ? `Efisiensi pembangunan manusia menonjol: IPM melampaui median meski PDRB per kapita masih di bawah median (${pdrb.val.toFixed(1)} Jt Rp), dengan tingkat kemiskinan ${pov.val.toFixed(2)}%.`
        : `Kualitas SDM ini beriringan dengan tingkat kemiskinan ${pov.val.toFixed(2)}% (median ${pov.st.median.toFixed(2)}%) dan PDRB per kapita ${pdrb.val.toFixed(1)} Jt Rp.`;
  } else if (indicator.id === 'kemiskinan') {
    const spend = pickCross('pengeluaran_kapita');
    const ipm = pickCross('ipm');
    sentence2 =
      ranking.value > stats.median
        ? `Tekanan kemiskinan di atas median nasional berkorelasi dengan daya beli ${spend.val.toFixed(1)} Jt Rp/thn dan IPM ${ipm.val.toFixed(1)}, menandakan urgensi intervensi akses dasar & logistik.`
        : `Pengendalian kemiskinan yang relatif rendah ditopang pengeluaran per kapita ${spend.val.toFixed(1)} Jt Rp/thn dan capaian IPM ${ipm.val.toFixed(1)}.`;
  } else if (indicator.id === 'pdrb_non_migas') {
    const pdrb = pickCross('pdrb_per_kapita');
    sentence2 =
      ranking.value < stats.median && pdrb.val > pdrb.st.median
        ? `Ketergantungan komoditas ekstraktif tinggi: PDRB per kapita besar (${pdrb.val.toFixed(1)} Jt Rp) tetapi diversifikasi non-migas di bawah median, rawan fluktuasi harga global.`
        : `Diversifikasi ekonomi non-migas berada pada ${ranking.value.toFixed(1)}% dengan dukungan PDRB per kapita ${pdrb.val.toFixed(1)} Jt Rp.`;
  } else if (indicator.id === 'risiko_bencana') {
    const conn = pickCross('konektivitas');
    sentence2 =
      ranking.value > stats.median
        ? `Paparan risiko bencana di atas median menuntut redundansi rantai pasok, mengingat skor Konektivitas Logistik saat ini ${conn.val.toFixed(1)}.`
        : `Profil risiko bencana lebih terkendali dibanding median nasional, mendukung stabilitas koridor logistik (skor ${conn.val.toFixed(1)}).`;
  } else {
    const pdrb = pickCross('pdrb_per_kapita');
    const pdrbDir = pdrb.val >= pdrb.st.median ? 'di atas' : 'di bawah';
    sentence2 = `Secara paralel, kapasitas PDRB per Kapita berada ${pdrbDir} median nasional (${pdrb.val.toFixed(1)} vs ${pdrb.st.median.toFixed(1)} Jt Rp).`;
  }

  // Regional benchmark (island group for province level, province for regency level — NEVER "#1 dari 1"!)
  const peerClause =
    record.level === 'province'
      ? `peringkat #${ranking.islandRank} dari ${ranking.islandTotal} provinsi di koridor ${record.islandGroup}`
      : `peringkat #${ranking.provinceRank} dari ${ranking.provinceTotal} kab/kota di ${record.provinceName}`;

  let sentence3 = '';
  if (ranking.outlierStatus === 'high-outlier') {
    sentence3 = `Secara Tukey IQR, wilayah ini merupakan pencilan atas (> ${formatMetricValue(stats.upperFence, indicator)} ${indicator.unit}) dan menempati ${peerClause}.`;
  } else if (ranking.outlierStatus === 'low-outlier') {
    sentence3 = `Secara Tukey IQR, wilayah ini terdeteksi sebagai pencilan bawah (< ${formatMetricValue(stats.lowerFence, indicator)} ${indicator.unit}) pada ${peerClause}.`;
  } else if (ranking.yoyPercent !== null) {
    const sign = ranking.yoyPercent >= 0 ? '+' : '';
    const horizonTag = year >= 2026 ? 'proyeksi' : 'historis';
    sentence3 = `Lintasan ${horizonTag} ${year - 1}→${year} bergerak ${sign}${ranking.yoyPercent.toFixed(1)}% pada ${peerClause}.`;
  } else {
    sentence3 = `Dalam kelompok geografisnya, wilayah ini berada di ${peerClause}.`;
  }

  return [sentence1, sentence2, sentence3].filter(Boolean).join(' ');
}

function assignAverageRanks(values: number[]): number[] {
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) {
      j++;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) {
      ranks[indexed[k].i] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

function pearsonFromArrays(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  return denom > 1e-12 ? num / denom : 0;
}

export function computeCorrelation(
  records: RegionRecord[],
  metricX: string,
  metricY: string,
  year: number,
): CorrelationResult {
  const xs: number[] = [];
  const ys: number[] = [];

  for (const r of records) {
    const x = getMetricValue(r, metricX, year);
    const y = getMetricValue(r, metricY, year);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      xs.push(x);
      ys.push(y);
    }
  }

  const n = xs.length;
  if (n < 2) {
    return {
      pearsonR: 0,
      spearmanRho: 0,
      slope: 0,
      intercept: 0,
      n,
      strengthLabel: 'Data tidak cukup',
    };
  }

  const pearsonR = pearsonFromArrays(xs, ys);
  const rankX = assignAverageRanks(xs);
  const rankY = assignAverageRanks(ys);
  const spearmanRho = pearsonFromArrays(rankX, rankY);

  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let cov = 0;
  let varX = 0;
  for (let i = 0; i < n; i++) {
    cov += (xs[i] - meanX) * (ys[i] - meanY);
    varX += (xs[i] - meanX) * (xs[i] - meanX);
  }
  const slope = varX > 1e-12 ? cov / varX : 0;
  const intercept = meanY - slope * meanX;

  const absR = Math.abs(pearsonR);
  const dir = pearsonR >= 0 ? 'positif' : 'negatif';
  let strengthLabel = 'Sangat lemah';
  if (absR >= 0.7) strengthLabel = `Kuat (${dir})`;
  else if (absR >= 0.45) strengthLabel = `Moderat (${dir})`;
  else if (absR >= 0.2) strengthLabel = `Lemah (${dir})`;

  return {
    pearsonR,
    spearmanRho,
    slope,
    intercept,
    n,
    strengthLabel,
  };
}

export function classifyQuadrants(
  records: RegionRecord[],
  metricX: string,
  metricY: string,
  year: number,
  polarityX: IndicatorPolarity = 'higher-is-better',
  polarityY: IndicatorPolarity = 'higher-is-better',
): QuadrantClassification {
  const statsX = computeRegionStats(records, metricX, year);
  const statsY = computeRegionStats(records, metricY, year);

  const counts: Record<QuadrantCode, number> = { HH: 0, HL: 0, LH: 0, LL: 0 };
  const points: QuadrantPoint[] = [];

  for (const record of records) {
    const x = getMetricValue(record, metricX, year);
    const y = getMetricValue(record, metricY, year);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

    const goodX =
      polarityX === 'higher-is-better'
        ? x >= statsX.median
        : x <= statsX.median;
    const goodY =
      polarityY === 'higher-is-better'
        ? y >= statsY.median
        : y <= statsY.median;

    let quadrant: QuadrantCode = 'LL';
    if (goodX && goodY) quadrant = 'HH';
    else if (goodX && !goodY) quadrant = 'HL';
    else if (!goodX && goodY) quadrant = 'LH';

    counts[quadrant]++;
    points.push({ record, x, y, quadrant });
  }

  return {
    medianX: statsX.median,
    medianY: statsY.median,
    points,
    counts,
  };
}

export function computeHistogram(
  records: RegionRecord[],
  metricId: string,
  year: number,
  binCount = 10,
  selectedCode: string | null = null,
): HistogramBin[] {
  const pairs = records
    .map((r) => ({ code: r.bpsCode, val: getMetricValue(r, metricId, year) }))
    .filter((p) => Number.isFinite(p.val));

  if (pairs.length === 0) return [];
  const min = Math.min(...pairs.map((p) => p.val));
  const max = Math.max(...pairs.map((p) => p.val));
  const span = max - min || 1;
  const step = span / binCount;

  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, idx) => {
    const start = min + idx * step;
    const end = idx === binCount - 1 ? max : min + (idx + 1) * step;
    return {
      start,
      end,
      label: `${start.toFixed(1)}–${end.toFixed(1)}`,
      count: 0,
      containsSelected: false,
    };
  });

  for (const pair of pairs) {
    const rawIdx = Math.floor((pair.val - min) / step);
    const idx = Math.min(binCount - 1, Math.max(0, rawIdx));
    bins[idx].count++;
    if (selectedCode && pair.code === selectedCode) {
      bins[idx].containsSelected = true;
    }
  }

  return bins;
}

export function normalizeScore(
  value: number,
  min: number,
  max: number,
  polarity: IndicatorPolarity,
): number {
  if (!Number.isFinite(value) || max - min < 1e-9) return 50;
  const ratio = Math.min(1, Math.max(0, (value - min) / (max - min)));
  const directed = polarity === 'higher-is-better' ? ratio : 1 - ratio;
  return Math.round(directed * 100);
}

/**
 * Outlier-resistant perceptual radar score (0-100) using IQR-damped scaling so extreme
 * outliers like DKI Jakarta PDRB (342.6 Jt) do not flatten all other provinces on radar axes.
 */
export function normalizePerceptualScore(
  value: number,
  stats: RegionStats,
  polarity: IndicatorPolarity,
): number {
  if (!Number.isFinite(value)) return 0;
  const ratio = valueToPerceptualRatio(value, stats);
  if (!Number.isFinite(ratio)) return 0;
  const directed = polarity === 'higher-is-better' ? ratio : 1 - ratio;
  return Math.round(directed * 100);
}

export const QUADRANT_META: Record<
  QuadrantCode,
  { name: string; subtitle: string; color: string; bgTint: string }
> = {
  HH: {
    name: 'Unggul (HH)',
    subtitle: 'Sumbu X & Y di atas median',
    color: '#10B981',
    bgTint: 'rgba(16, 185, 129, 0.14)',
  },
  HL: {
    name: 'Paradoks (HL)',
    subtitle: 'X unggul, Y tertinggal',
    color: '#F59E0B',
    bgTint: 'rgba(245, 158, 11, 0.14)',
  },
  LH: {
    name: 'Potensial (LH)',
    subtitle: 'X tertinggal, Y unggul',
    color: '#06B6D4',
    bgTint: 'rgba(6, 182, 212, 0.14)',
  },
  LL: {
    name: 'Prioritas (LL)',
    subtitle: 'Perlu akselerasi X & Y',
    color: '#F43F5E',
    bgTint: 'rgba(244, 63, 94, 0.14)',
  },
};
