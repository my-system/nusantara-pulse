import type {
  ColorScaleMode,
  IndicatorPolarity,
  RegionRecord,
  RegionStats,
} from '../types/telemetry';
import { getMetricValue } from '../engine/analyticsEngine';
import {
  BIVARIATE_MATRIX_RGB,
  interpolateRamp,
  ratioToBivariateClass,
  rgbaToCss,
  valueToDivergingRatio,
  valueToPerceptualRatio,
} from './colorScales';

export interface LegendClassTier {
  index: number;
  id: string;
  code: string;
  label: string;
  ratioStart: number;
  ratioEnd: number;
  midpointRatio: number;
  minVal: number;
  maxVal: number;
  swatchCss: string;
  count: number;
  regionCodes: string[];
  sampleRegionName: string | null;
}

export interface BivariateMatrixCell {
  key: string; // `${row}-${col}` where row=height(0..2), col=color(0..2)
  row: number; // 0 = Rendah, 1 = Menengah, 2 = Tinggi
  col: number; // 0 = Rendah, 1 = Menengah, 2 = Tinggi
  label: string;
  shortTag: string;
  swatchCss: string;
  count: number;
  regionCodes: string[];
}

export interface RegionLegendMarker {
  regionCode: string;
  regionName: string;
  value: number;
  perceptualPercent: number; // 0..100
  tierIndex: number;
  tierLabel: string;
  swatchCss: string;
}

const HIGHER_BETTER_TIER_LABELS = [
  'Sangat Rendah',
  'Rendah',
  'Menengah',
  'Tinggi',
  'Sangat Tinggi',
] as const;

const LOWER_BETTER_TIER_LABELS = [
  'Sangat Baik',
  'Baik',
  'Waspada',
  'Tinggi',
  'Kritis',
] as const;

const DIVERGING_TIER_LABELS = [
  'Jauh di Bawah Med',
  'Di Bawah Median',
  'Sekitar Median',
  'Di Atas Median',
  'Jauh di Atas Med',
] as const;

const BIVARIATE_AXIS_NAMES = ['Rendah', 'Menengah', 'Tinggi'] as const;

export const LEGEND_TIER_COUNT = 5;

export function perceptualRatioToValue(
  ratioRaw: number,
  stats: Pick<RegionStats, 'min' | 'max' | 'median' | 'q1' | 'q3' | 'iqr'>,
): number {
  const r = Math.min(1, Math.max(0, Number.isFinite(ratioRaw) ? ratioRaw : 0));
  if (stats.max - stats.min <= 1e-9) return stats.min;

  const upperFence = Math.max(
    stats.q3 + 1.5 * stats.iqr,
    stats.median + (stats.max - stats.min) * 0.25,
  );

  if (stats.max <= upperFence * 1.12 || upperFence <= stats.min + 1e-9) {
    return stats.min + r * (stats.max - stats.min);
  }

  if (r <= 0.84) {
    const coreT = Math.pow(r / 0.84, 1 / 0.88);
    return stats.min + coreT * (upperFence - stats.min);
  }

  const tailT = Math.pow((r - 0.84) / 0.16, 1 / 0.75);
  return upperFence + tailT * (stats.max - upperFence);
}

export function ratioToTierIndex(ratio: number): number {
  if (!Number.isFinite(ratio)) return -1;
  const clamped = Math.min(1, Math.max(0, ratio));
  if (clamped >= 1) return LEGEND_TIER_COUNT - 1;
  return Math.min(
    LEGEND_TIER_COUNT - 1,
    Math.floor(clamped * LEGEND_TIER_COUNT),
  );
}

function getRatioForScale(
  value: number,
  stats: RegionStats,
  scaleMode: ColorScaleMode,
): number {
  if (!Number.isFinite(value)) return Number.NaN;
  return scaleMode === 'diverging'
    ? valueToDivergingRatio(value, stats)
    : valueToPerceptualRatio(value, stats);
}

export function buildLegendScale(
  records: RegionRecord[],
  metricId: string,
  year: number,
  polarity: IndicatorPolarity,
  stats: RegionStats,
  scaleMode: ColorScaleMode = 'standard',
): LegendClassTier[] {
  const labels =
    scaleMode === 'diverging'
      ? DIVERGING_TIER_LABELS
      : polarity === 'lower-is-better'
        ? LOWER_BETTER_TIER_LABELS
        : HIGHER_BETTER_TIER_LABELS;

  const buckets: { code: string; name: string; value: number }[][] = Array.from(
    { length: LEGEND_TIER_COUNT },
    () => [],
  );

  for (const rec of records) {
    const value = getMetricValue(rec, metricId, year);
    if (!Number.isFinite(value)) continue; // Exclude No-Data cells from colored tiers
    const ratio = getRatioForScale(value, stats, scaleMode);
    const tierIdx = ratioToTierIndex(ratio);
    if (tierIdx >= 0) {
      buckets[tierIdx].push({ code: rec.bpsCode, name: rec.name, value });
    }
  }

  return Array.from({ length: LEGEND_TIER_COUNT }, (_, index) => {
    const ratioStart = index / LEGEND_TIER_COUNT;
    const ratioEnd = (index + 1) / LEGEND_TIER_COUNT;
    const midpointRatio = (ratioStart + ratioEnd) / 2;

    const minVal =
      index === 0 ? stats.min : perceptualRatioToValue(ratioStart, stats);
    const maxVal =
      index === LEGEND_TIER_COUNT - 1
        ? stats.max
        : perceptualRatioToValue(ratioEnd, stats);

    const items = buckets[index];
    items.sort((a, b) => b.value - a.value);

    const swatchCss = rgbaToCss(
      interpolateRamp(midpointRatio, polarity, 255, scaleMode),
    );

    return {
      index,
      id: `tier-${index}`,
      code: `I${index + 1}`,
      label: labels[index],
      ratioStart,
      ratioEnd,
      midpointRatio,
      minVal,
      maxVal,
      swatchCss,
      count: items.length,
      regionCodes: items.map((item) => item.code),
      sampleRegionName: items[0]?.name ?? null,
    };
  });
}

/**
 * Build a 3x3 interactive Bivariate Matrix (row = Primary/Height 0..2, col = Secondary/Color 0..2).
 * Rows are returned top-down (row 2 -> 0) for direct CSS grid rendering.
 */
export function buildBivariateMatrix(
  records: RegionRecord[],
  primaryMetricId: string,
  secondaryMetricId: string,
  year: number,
  primaryStats: RegionStats,
  secondaryStats: RegionStats,
  secondaryPolarity: IndicatorPolarity,
): BivariateMatrixCell[] {
  const buckets = new Map<string, string[]>();
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      buckets.set(`${r}-${c}`, []);
    }
  }

  for (const rec of records) {
    const pVal = getMetricValue(rec, primaryMetricId, year);
    const sVal = getMetricValue(rec, secondaryMetricId, year);
    if (!Number.isFinite(pVal) || !Number.isFinite(sVal)) continue;

    const pRatio = valueToPerceptualRatio(pVal, primaryStats);
    const sRatioRaw = valueToPerceptualRatio(sVal, secondaryStats);
    const sRatio =
      secondaryPolarity === 'lower-is-better' ? 1 - sRatioRaw : sRatioRaw;

    const row = ratioToBivariateClass(pRatio);
    const col = ratioToBivariateClass(sRatio);
    if (row >= 0 && col >= 0) {
      buckets.get(`${row}-${col}`)?.push(rec.bpsCode);
    }
  }

  const cells: BivariateMatrixCell[] = [];
  for (let row = 2; row >= 0; row--) {
    for (let col = 0; col < 3; col++) {
      const key = `${row}-${col}`;
      const rgb = BIVARIATE_MATRIX_RGB[row][col];
      const codes = buckets.get(key) ?? [];
      let shortTag = `${BIVARIATE_AXIS_NAMES[row]} × ${BIVARIATE_AXIS_NAMES[col]}`;
      if (row === 2 && col === 0) shortTag = 'Paradoks (Tinggi × Rendah)';
      else if (row === 2 && col === 2) shortTag = 'Unggul Seimbang';
      else if (row === 0 && col === 0) shortTag = 'Tertinggal Ganda';
      else if (row === 0 && col === 2) shortTag = 'Inklusif Moderat';

      cells.push({
        key,
        row,
        col,
        label: `Elevasi ${BIVARIATE_AXIS_NAMES[row]} × Warna ${BIVARIATE_AXIS_NAMES[col]}`,
        shortTag,
        swatchCss: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
        count: codes.length,
        regionCodes: codes,
      });
    }
  }
  return cells;
}

export function getMatchingBivariateCodes(
  cells: BivariateMatrixCell[],
  activeCellKeys: string[],
  hoveredCellKey: string | null,
): Set<string> | null {
  if (activeCellKeys.length === 0 && hoveredCellKey === null) return null;
  const targets = new Set<string>(activeCellKeys);
  if (hoveredCellKey) targets.add(hoveredCellKey);
  const matched = new Set<string>();
  for (const cell of cells) {
    if (!targets.has(cell.key)) continue;
    for (const code of cell.regionCodes) {
      matched.add(code);
    }
  }
  return matched;
}

export function getMedianPercent(
  stats: RegionStats,
  scaleMode: ColorScaleMode = 'standard',
): number {
  if (scaleMode === 'diverging') return 50;
  const ratio = valueToPerceptualRatio(stats.median, stats);
  if (!Number.isFinite(ratio)) return 50;
  return Math.min(98, Math.max(2, Number((ratio * 100).toFixed(1))));
}

export function getRegionLegendMarker(
  record: RegionRecord | null | undefined,
  metricId: string,
  year: number,
  polarity: IndicatorPolarity,
  stats: RegionStats,
  scaleMode: ColorScaleMode = 'standard',
): RegionLegendMarker | null {
  if (!record) return null;
  const value = getMetricValue(record, metricId, year);
  if (!Number.isFinite(value)) return null;
  const ratio = getRatioForScale(value, stats, scaleMode);
  const tierIndex = ratioToTierIndex(ratio);
  const labels =
    scaleMode === 'diverging'
      ? DIVERGING_TIER_LABELS
      : polarity === 'lower-is-better'
        ? LOWER_BETTER_TIER_LABELS
        : HIGHER_BETTER_TIER_LABELS;

  return {
    regionCode: record.bpsCode,
    regionName: record.name,
    value,
    perceptualPercent: Math.min(99, Math.max(1, Number((ratio * 100).toFixed(1)))),
    tierIndex,
    tierLabel: labels[tierIndex] ?? 'Menengah',
    swatchCss: rgbaToCss(interpolateRamp(ratio, polarity, 255, scaleMode)),
  };
}

export function getMatchingTierCodes(
  tiers: LegendClassTier[],
  activeTierIndices: number[],
  hoveredTierIndex: number | null,
): Set<string> | null {
  if (activeTierIndices.length === 0 && hoveredTierIndex === null) {
    return null;
  }

  const matched = new Set<string>();
  const targetIndices = new Set<number>(activeTierIndices);
  if (hoveredTierIndex !== null) {
    targetIndices.add(hoveredTierIndex);
  }

  for (const idx of targetIndices) {
    const tier = tiers[idx];
    if (!tier) continue;
    for (const code of tier.regionCodes) {
      matched.add(code);
    }
  }
  return matched;
}
