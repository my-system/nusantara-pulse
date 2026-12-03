import type { DataLayerHorizon, RegionRecord } from '../types/telemetry';
import {
  AVAILABLE_YEARS,
  BASELINE_HISTORICAL_YEAR,
  HISTORICAL_YEARS,
  PROJECTED_YEARS,
  getYearHorizon,
  isProjectedYear,
} from '../data/indicators';
import { computeRegionStats } from '../engine/analyticsEngine';

export interface TimelineDeltaSummary {
  referenceYear: number;
  currentMedian: number;
  referenceMedian: number;
  absoluteDelta: number;
  percentDelta: number;
  isProjected: boolean;
}

export const TIMELINE_MIN_YEAR = AVAILABLE_YEARS[0];
export const TIMELINE_MAX_YEAR = AVAILABLE_YEARS[AVAILABLE_YEARS.length - 1];

export function clampTimelineYear(year: number): number {
  const rounded = Math.round(year);
  if (rounded < TIMELINE_MIN_YEAR) return TIMELINE_MIN_YEAR;
  if (rounded > TIMELINE_MAX_YEAR) return TIMELINE_MAX_YEAR;
  return rounded;
}

/**
 * Returns the target year when toggling explicitly between Historical and Projected layers.
 * Keeps the user's current year if it already belongs to the chosen horizon.
 */
export function resolveHorizonToggleYear(
  currentYear: number,
  targetHorizon: DataLayerHorizon,
): number {
  if (getYearHorizon(currentYear) === targetHorizon) {
    return currentYear;
  }
  return targetHorizon === 'projected'
    ? PROJECTED_YEARS[PROJECTED_YEARS.length - 1] // 2030 for immediate projected delta visibility
    : HISTORICAL_YEARS[HISTORICAL_YEARS.length - 1]; // 2025 latest historical baseline
}

/**
 * Computes the next year step during timeline playback (wraps from 2030 -> 2022).
 */
export function getNextTimelineYear(currentYear: number): number {
  const idx = AVAILABLE_YEARS.indexOf(
    currentYear as (typeof AVAILABLE_YEARS)[number],
  );
  if (idx === -1 || idx >= AVAILABLE_YEARS.length - 1) {
    return AVAILABLE_YEARS[0];
  }
  return AVAILABLE_YEARS[idx + 1];
}

/**
 * Computes percentage position (0-100) of a year along the full 2022-2030 timeline track.
 */
export function getYearTrackPercent(year: number): number {
  const span = TIMELINE_MAX_YEAR - TIMELINE_MIN_YEAR;
  if (span <= 0) return 0;
  return ((clampTimelineYear(year) - TIMELINE_MIN_YEAR) / span) * 100;
}

/**
 * Computes the median shift for the active year relative to the 2025 historical baseline
 * (when viewing projected years) or relative to 2022 (when viewing historical years).
 */
export function computeTimelineDelta(
  records: RegionRecord[],
  metricId: string,
  activeYear: number,
): TimelineDeltaSummary {
  const projected = isProjectedYear(activeYear);
  const referenceYear = projected
    ? BASELINE_HISTORICAL_YEAR
    : HISTORICAL_YEARS[0];

  const currentStats = computeRegionStats(records, metricId, activeYear);
  const refStats = computeRegionStats(records, metricId, referenceYear);

  const absoluteDelta = currentStats.median - refStats.median;
  const percentDelta =
    Math.abs(refStats.median) > 1e-9
      ? (absoluteDelta / refStats.median) * 100
      : 0;

  return {
    referenceYear,
    currentMedian: currentStats.median,
    referenceMedian: refStats.median,
    absoluteDelta,
    percentDelta,
    isProjected: projected,
  };
}
