import type {
  ColorScaleMode,
  DistributionBinFilter,
  IndicatorDefinition,
  QuadrantCode,
  RegionRecord,
  RegionStats,
  VizMode,
} from '../types/telemetry';
import { getIndicator } from '../data/indicators';
import { classifyQuadrants, getMetricValue } from '../engine/analyticsEngine';
import {
  buildBivariateMatrix,
  buildLegendScale,
  getMatchingBivariateCodes,
  getMatchingTierCodes,
} from './legendHelpers';

export interface ActiveMapFilterInput {
  records: RegionRecord[];
  vizMode: VizMode;
  colorScaleMode: ColorScaleMode;
  activeYear: number;
  primaryMetricId: string;
  secondaryMetricId: string;
  primaryInd: IndicatorDefinition;
  secondaryInd: IndicatorDefinition;
  primaryStats: RegionStats;
  secondaryStats: RegionStats;
  scatterXMetricId: string;
  scatterYMetricId: string;
  activeQuadrantFilter: QuadrantCode | null;
  activeDistributionBin: DistributionBinFilter | null;
  activeLegendTiers: number[];
  hoveredLegendTier: number | null;
  activeBivariateCells: string[];
  hoveredBivariateCell: string | null;
}

/**
 * Single source of truth computing the active map highlight filter set
 * (shared across MapCanvas3D and WebGLFallback so filter semantics never diverge).
 */
export function computeActiveRegionFilterSets(input: ActiveMapFilterInput): {
  quadrantMatchSet: Set<string> | null;
  legendMatchSet: Set<string> | null;
  binMatchSet: Set<string> | null;
} {
  let quadrantMatchSet: Set<string> | null = null;
  if (input.activeQuadrantFilter) {
    const indX = getIndicator(input.scatterXMetricId);
    const indY = getIndicator(input.scatterYMetricId);
    const classified = classifyQuadrants(
      input.records,
      input.scatterXMetricId,
      input.scatterYMetricId,
      input.activeYear,
      indX.polarity,
      indY.polarity,
    );
    quadrantMatchSet = new Set(
      classified.points
        .filter((p) => p.quadrant === input.activeQuadrantFilter)
        .map((p) => p.record.bpsCode),
    );
  }

  let legendMatchSet: Set<string> | null = null;
  if (input.vizMode === 'bivariate') {
    if (
      input.activeBivariateCells.length > 0 ||
      input.hoveredBivariateCell !== null
    ) {
      const cells = buildBivariateMatrix(
        input.records,
        input.primaryMetricId,
        input.secondaryMetricId,
        input.activeYear,
        input.primaryStats,
        input.secondaryStats,
        input.secondaryInd.polarity,
      );
      legendMatchSet = getMatchingBivariateCodes(
        cells,
        input.activeBivariateCells,
        input.hoveredBivariateCell,
      );
    }
  } else if (
    input.activeLegendTiers.length > 0 ||
    input.hoveredLegendTier !== null
  ) {
    const tiers = buildLegendScale(
      input.records,
      input.primaryMetricId,
      input.activeYear,
      input.primaryInd.polarity,
      input.primaryStats,
      input.colorScaleMode,
    );
    legendMatchSet = getMatchingTierCodes(
      tiers,
      input.activeLegendTiers,
      input.hoveredLegendTier,
    );
  }

  let binMatchSet: Set<string> | null = null;
  if (input.activeDistributionBin) {
    const { start, end } = input.activeDistributionBin;
    binMatchSet = new Set<string>();
    for (const rec of input.records) {
      const v = getMetricValue(rec, input.primaryMetricId, input.activeYear);
      if (Number.isFinite(v) && v >= start && v <= end + 1e-6) {
        binMatchSet.add(rec.bpsCode);
      }
    }
  }

  return { quadrantMatchSet, legendMatchSet, binMatchSet };
}
