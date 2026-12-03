import type {
  ColorScaleMode,
  IndicatorDefinition,
  RegionRecord,
  RegionStats,
  VizMode,
} from '../types/telemetry';
import { formatMetricValue, getIndicator } from '../data/indicators';
import {
  computeRegionStats,
  getMetricValue,
  getRegionRanking,
} from '../engine/analyticsEngine';
import {
  NO_DATA_CSS,
  getBivariateCellRgba,
  rgbaToCss,
  valueToPerceptualRatio,
  valueToRgba,
} from './colorScales';

export interface TooltipScreenPos {
  left: number;
  top: number;
  flippedX: boolean;
  flippedY: boolean;
}

export interface SnapshotMetricItem {
  id: string;
  label: string;
  formattedValue: string;
  unit: string;
  isAvailable: boolean;
}

export interface RegionTooltipTelemetry {
  primaryInd: IndicatorDefinition;
  primaryVal: number;
  primaryFormatted: string;
  primaryAvailable: boolean;
  medianFormatted: string;
  diffVsMedianPct: number | null;
  isFavorableVsMedian: boolean;
  yoyPercent: number | null;
  yoyPositive: boolean;
  nationalRank: number | null;
  nationalTotal: number;
  barPercent: number;
  medianBarPercent: number;
  accentCss: string;
  secondaryInd: IndicatorDefinition | null;
  secondaryVal: number;
  secondaryFormatted: string;
  secondaryAvailable: boolean;
  snapshotMetrics: SnapshotMetricItem[];
}

/**
 * Computes viewport-safe screen coordinates for the dynamic floating tooltip,
 * flipping smoothly away from right/bottom edges and staying clear of the top HUD bar.
 */
export function computeTooltipPosition(
  cursorX: number,
  cursorY: number,
  viewportW: number,
  viewportH: number,
  tooltipW: number,
  tooltipH: number,
  offset = 18,
  topMargin = 66,
  edgeMargin = 12,
): TooltipScreenPos {
  const safeW = Math.max(320, viewportW);
  const safeH = Math.max(320, viewportH);

  const wouldOverflowRight = cursorX + offset + tooltipW + edgeMargin > safeW;
  const wouldOverflowBottom = cursorY + offset + tooltipH + edgeMargin > safeH;

  const rawLeft = wouldOverflowRight
    ? cursorX - tooltipW - offset
    : cursorX + offset;
  const rawTop = wouldOverflowBottom
    ? cursorY - tooltipH - offset
    : cursorY + offset;

  const maxLeft = Math.max(edgeMargin, safeW - tooltipW - edgeMargin);
  const maxTop = Math.max(topMargin, safeH - tooltipH - edgeMargin);

  return {
    left: Math.round(Math.min(maxLeft, Math.max(edgeMargin, rawLeft))),
    top: Math.round(Math.min(maxTop, Math.max(topMargin, rawTop))),
    flippedX: wouldOverflowRight,
    flippedY: wouldOverflowBottom,
  };
}

/**
 * Selects complementary headline indicators (prioritizing PDRB & IPM, then Konektivitas & Kemiskinan)
 * so hovering any 3D polygon always surfaces PDRB/IPM region-specific metrics without duplicating the primary row.
 */
export function selectSnapshotMetricIds(
  primaryMetricId: string,
  secondaryMetricId: string,
  vizMode: VizMode,
): string[] {
  const excluded = new Set<string>([primaryMetricId]);
  if (vizMode === 'bivariate') {
    excluded.add(secondaryMetricId);
  }
  const priorityOrder = ['pdrb_per_kapita', 'ipm', 'konektivitas', 'kemiskinan'];
  return priorityOrder.filter((id) => !excluded.has(id)).slice(0, 2);
}

/**
 * Builds calibrated per-region telemetry for the floating hover tooltip:
 * primary KPI, rank, Δ vs national median, YoY delta, gauge positions, accent swatch, and PDRB/IPM snapshot metrics.
 */
export function buildRegionTooltipTelemetry(
  region: RegionRecord,
  levelRecords: RegionRecord[],
  activeYear: number,
  primaryMetricId: string,
  secondaryMetricId: string,
  vizMode: VizMode,
  colorScaleMode: ColorScaleMode,
  precomputedPrimaryStats?: RegionStats,
  precomputedSecondaryStats?: RegionStats,
): RegionTooltipTelemetry {
  const primaryInd = getIndicator(primaryMetricId);
  const secondaryInd = vizMode === 'bivariate' ? getIndicator(secondaryMetricId) : null;

  const primaryStats =
    precomputedPrimaryStats ??
    computeRegionStats(levelRecords, primaryMetricId, activeYear);
  const secondaryStats =
    vizMode === 'bivariate'
      ? precomputedSecondaryStats ??
        computeRegionStats(levelRecords, secondaryMetricId, activeYear)
      : null;

  const primaryVal = getMetricValue(region, primaryMetricId, activeYear);
  const primaryAvailable = Number.isFinite(primaryVal);
  const primaryFormatted = primaryAvailable
    ? formatMetricValue(primaryVal, primaryInd)
    : 'N/A';

  const secondaryVal = secondaryInd
    ? getMetricValue(region, secondaryMetricId, activeYear)
    : Number.NaN;
  const secondaryAvailable = Boolean(secondaryInd) && Number.isFinite(secondaryVal);
  const secondaryFormatted =
    secondaryInd && secondaryAvailable
      ? formatMetricValue(secondaryVal, secondaryInd)
      : 'N/A';

  const ranking = primaryAvailable
    ? getRegionRanking(
        levelRecords,
        region.bpsCode,
        primaryMetricId,
        activeYear,
        primaryInd.polarity,
      )
    : null;

  const diffVsMedianPct =
    primaryAvailable && Math.abs(primaryStats.median) > 1e-9
      ? ((primaryVal - primaryStats.median) / Math.abs(primaryStats.median)) * 100
      : null;

  const isFavorableVsMedian = primaryAvailable
    ? primaryInd.polarity === 'higher-is-better'
      ? primaryVal >= primaryStats.median
      : primaryVal <= primaryStats.median
    : true;

  const yoyPercent =
    ranking && ranking.yoyPercent !== null && Number.isFinite(ranking.yoyPercent)
      ? ranking.yoyPercent
      : null;

  const yoyPositive =
    ranking && ranking.yoyDelta !== null
      ? primaryInd.polarity === 'higher-is-better'
        ? ranking.yoyDelta >= 0
        : ranking.yoyDelta <= 0
      : true;

  const primaryRatio = primaryAvailable
    ? valueToPerceptualRatio(primaryVal, primaryStats)
    : Number.NaN;
  const medianRatio = valueToPerceptualRatio(primaryStats.median, primaryStats);

  const barPercent = Number.isFinite(primaryRatio)
    ? Math.min(100, Math.max(4, Math.round(primaryRatio * 100)))
    : 0;
  const medianBarPercent = Number.isFinite(medianRatio)
    ? Math.min(94, Math.max(6, Math.round(medianRatio * 100)))
    : 50;

  // Match the active map polygon fill swatch
  let accentCss = NO_DATA_CSS;
  if (vizMode === 'bivariate' && secondaryInd && secondaryStats) {
    if (primaryAvailable && secondaryAvailable) {
      const sRatio = valueToPerceptualRatio(secondaryVal, secondaryStats);
      accentCss = rgbaToCss(
        getBivariateCellRgba(primaryRatio, sRatio, secondaryInd.polarity, 255),
      );
    }
  } else if (primaryAvailable) {
    accentCss = rgbaToCss(
      valueToRgba(
        primaryVal,
        primaryStats.min,
        primaryStats.max,
        primaryInd.polarity,
        255,
        primaryStats,
        colorScaleMode,
      ),
    );
  }

  const snapshotIds = selectSnapshotMetricIds(
    primaryMetricId,
    secondaryMetricId,
    vizMode,
  );
  const snapshotMetrics: SnapshotMetricItem[] = snapshotIds.map((id) => {
    const ind = getIndicator(id);
    const val = getMetricValue(region, id, activeYear);
    const isAvailable = Number.isFinite(val);
    return {
      id,
      label: ind.shortLabel,
      formattedValue: isAvailable ? formatMetricValue(val, ind) : 'N/A',
      unit: ind.unit,
      isAvailable,
    };
  });

  return {
    primaryInd,
    primaryVal,
    primaryFormatted,
    primaryAvailable,
    medianFormatted: formatMetricValue(primaryStats.median, primaryInd),
    diffVsMedianPct,
    isFavorableVsMedian,
    yoyPercent,
    yoyPositive,
    nationalRank: ranking?.nationalRank ?? null,
    nationalTotal: ranking?.nationalTotal ?? levelRecords.length,
    barPercent,
    medianBarPercent,
    accentCss,
    secondaryInd,
    secondaryVal,
    secondaryFormatted,
    secondaryAvailable,
    snapshotMetrics,
  };
}
