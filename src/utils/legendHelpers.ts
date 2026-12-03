import type {
  IndicatorPolarity,
  RegionRecord,
  RegionStats,
} from '../types/telemetry';
import { getMetricValue } from '../engine/analyticsEngine';
import {
  interpolateRamp,
  rgbaToCss,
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

export const LEGEND_TIER_COUNT = 5;

/**
 * Invert `valueToPerceptualRatio` back to an approximate raw metric threshold
 * so scale tick boundaries match the exact perceptual color ramp rendered on the map.
 */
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

/**
 * Map a perceptual ratio (0..1) to its discrete 0..4 tier index.
 */
export function ratioToTierIndex(ratio: number): number {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0));
  if (clamped >= 1) return LEGEND_TIER_COUNT - 1;
  return Math.min(
    LEGEND_TIER_COUNT - 1,
    Math.floor(clamped * LEGEND_TIER_COUNT),
  );
}

/**
 * Build 5 calibrated, color-coded index tiers for the currently active data layer,
 * strictly aligned with the map's perceptual color scale and containing live region counts.
 */
export function buildLegendScale(
  records: RegionRecord[],
  metricId: string,
  year: number,
  polarity: IndicatorPolarity,
  stats: RegionStats,
): LegendClassTier[] {
  const labels =
    polarity === 'lower-is-better'
      ? LOWER_BETTER_TIER_LABELS
      : HIGHER_BETTER_TIER_LABELS;

  const buckets: { code: string; name: string; value: number }[][] = Array.from(
    { length: LEGEND_TIER_COUNT },
    () => [],
  );

  for (const rec of records) {
    const value = getMetricValue(rec, metricId, year);
    const ratio = valueToPerceptualRatio(value, stats);
    const tierIdx = ratioToTierIndex(ratio);
    buckets[tierIdx].push({ code: rec.bpsCode, name: rec.name, value });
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

    const swatchCss = rgbaToCss(interpolateRamp(midpointRatio, polarity, 255));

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
 * Compute exact perceptual position (0..100%) of the national median tick on the scale bar.
 */
export function getMedianPercent(stats: RegionStats): number {
  const ratio = valueToPerceptualRatio(stats.median, stats);
  return Math.min(98, Math.max(2, Number((ratio * 100).toFixed(1))));
}

/**
 * Compute live scale needle coordinates for a hovered or selected region.
 */
export function getRegionLegendMarker(
  record: RegionRecord | null | undefined,
  metricId: string,
  year: number,
  polarity: IndicatorPolarity,
  stats: RegionStats,
): RegionLegendMarker | null {
  if (!record) return null;
  const value = getMetricValue(record, metricId, year);
  const ratio = valueToPerceptualRatio(value, stats);
  const tierIndex = ratioToTierIndex(ratio);
  const labels =
    polarity === 'lower-is-better'
      ? LOWER_BETTER_TIER_LABELS
      : HIGHER_BETTER_TIER_LABELS;

  return {
    regionCode: record.bpsCode,
    regionName: record.name,
    value,
    perceptualPercent: Math.min(99, Math.max(1, Number((ratio * 100).toFixed(1)))),
    tierIndex,
    tierLabel: labels[tierIndex],
    swatchCss: rgbaToCss(interpolateRamp(ratio, polarity, 255)),
  };
}

/**
 * Resolve the active set of BPS region codes matching either the hovered legend tier
 * or the user's locked/toggled legend tiers (returns null when no legend filter is active).
 */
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
