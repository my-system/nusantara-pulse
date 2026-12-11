import type {
  RegionFeatureCollection,
  RegionGeoFeature,
} from '../data/indonesiaGeo';
import { getMetricValue } from '../engine/analyticsEngine';
import type {
  ColorScaleMode,
  GeographicLodTier,
  IndicatorDefinition,
  IslandGroup,
  MapSurfaceMode,
  RegionRecord,
  RegionStats,
  VizMode,
} from '../types/telemetry';
import {
  NO_DATA_RGBA,
  getBivariateCellRgba,
  valueToPerceptualRatio,
  valueToRgba,
  type RGBA,
} from './colorScales';
import { smootherstep } from './mapMotionEasing';

export interface GeographicLodBlend {
  tier: GeographicLodTier;
  isGeographicActive: boolean;
  /** 1 at macro zoom (<= 5.4), tapers smoothly to 0 at zoom >= 7.4 */
  extrusionScale: number;
  /** 1 at macro zoom (<= 5.6), cross-fades to 0 at zoom >= 7.0 (5.2..6.6 in terrain mode) */
  deckPolygonOpacity: number;
  /** Effective alpha (0..255) for primary Deck.gl polygon fill */
  deckFillAlpha: number;
  /** Reference draped fill opacity curve (0 at macro, tinted glass at regional/local, subtle at micro) */
  drapedFillOpacity: number;
  /** Whether kabupaten/kota boundaries should auto-reveal in province mode */
  shouldRevealRegencies: boolean;
  /** Opacity/visibility (0..1) for Terrarium DEM hillshade relief */
  hillshadeOpacity: number;
  /** Alias matching blueprint contract */
  hillshadeVisibility: number;
}

export interface RegencyScopeFilterOptions {
  selectedCode?: string | null;
  provinceCode?: string | null;
  islandGroup?: IslandGroup | null;
  viewportCenter?: [number, number] | null;
  maxRadiusDeg?: number;
}

export interface DrapedGeoJsonOptions {
  records: ReadonlyMap<string, RegionRecord>;
  vizMode: VizMode;
  colorScaleMode: ColorScaleMode;
  activeYear: number;
  primaryMetricId: string;
  secondaryMetricId: string;
  primaryIndicator: IndicatorDefinition;
  secondaryIndicator: IndicatorDefinition;
  primaryStats: RegionStats;
  secondaryStats: RegionStats;
  selectedRegionCode: string | null;
  focusedProvinceCode?: string | null;
  focusedIslandGroup?: IslandGroup | null;
  highlightSet?: ReadonlySet<string> | null;
  quadrantMatchSet?: ReadonlySet<string> | null;
  legendMatchSet?: ReadonlySet<string> | null;
  binMatchSet?: ReadonlySet<string> | null;
  hubCodesSet?: ReadonlySet<string> | null;
  isProjected?: boolean;
}

export interface DrapedFeatureProperties {
  bpsCode: string;
  name: string;
  provinceCode: string;
  islandGroup: string;
  fillHex: string;
  lineHex: string;
  isSelected: boolean;
  isFocusedScope: boolean;
  scopeAlpha: number;
  baseFillOpacity: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/** C2-continuous quintic keyframe interpolation between [inMin, inMax] -> [outMin, outMax]. */
function smoothLerpRange(
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
): number {
  if (inMax <= inMin) return outMax;
  const eased = smootherstep(clamp01((value - inMin) / (inMax - inMin)));
  return outMin + (outMax - outMin) * eased;
}

/**
 * Classifies MapLibre zoom level into 4 semantic geographic detail tiers:
 * - macro (< 5.5): National archipelago 3D monoliths
 * - regional (5.5 .. < 7.5): Island/province scale + auto-reveal Kab/Kota + hillshade
 * - local (7.5 .. < 10.0): Regency Tinted Glass (rivers, roads, forests, towns above data tint)
 * - micro (>= 10.0): Urban/corridor scale (airports, rail, buildings, sub-districts)
 */
export function getGeographicLodTier(zoom: number): GeographicLodTier {
  const z = Number.isFinite(zoom) ? zoom : 4.2;
  if (z < 5.5) return 'macro';
  if (z < 7.5) return 'regional';
  if (z < 10.0) return 'local';
  return 'micro';
}

export function getLodTierLabel(tier: GeographicLodTier): string {
  switch (tier) {
    case 'macro':
      return 'SKALA MAKRO';
    case 'regional':
      return 'SKALA PULAU/PROV';
    case 'local':
      return 'GEOGRAFI DAERAH';
    case 'micro':
      return 'DETAIL KAWASAN';
  }
}

/**
 * Computes smooth cross-fade blend factors between Deck.gl 3D extrusion blocks and
 * native MapLibre draped geographic layers across the 4-tier LOD zoom curve.
 */
export function computeGeographicLodBlend(
  zoom: number,
  surfaceMode: MapSurfaceMode,
): GeographicLodBlend {
  if (surfaceMode === 'minimal') {
    return {
      tier: 'macro',
      isGeographicActive: false,
      extrusionScale: 1,
      deckPolygonOpacity: 1,
      deckFillAlpha: 244,
      drapedFillOpacity: 0,
      shouldRevealRegencies: false,
      hillshadeOpacity: 0,
      hillshadeVisibility: 0,
    };
  }

  const z = Number.isFinite(zoom) ? zoom : 4.2;
  const tier = getGeographicLodTier(z);

  // Extrusion blocks smoothly flatten with C2 quintic easing from z 5.4 -> 7.4 (earlier in terrain mode)
  const extrusionStart = surfaceMode === 'terrain' ? 5.0 : 5.4;
  const extrusionEnd = surfaceMode === 'terrain' ? 6.8 : 7.4;
  const extrusionScale =
    z <= extrusionStart
      ? 1
      : z >= extrusionEnd
        ? 0
        : Number(smoothLerpRange(z, extrusionStart, extrusionEnd, 1, 0).toFixed(3));

  // Deck.gl polygon cross-fade: C2 smooth 1 -> 0 over 5.6..7.0 (5.2..6.6 in terrain mode)
  const deckFadeStart = surfaceMode === 'terrain' ? 5.2 : 5.6;
  const deckFadeEnd = surfaceMode === 'terrain' ? 6.6 : 7.0;
  const deckPolygonOpacity =
    z <= deckFadeStart
      ? 1
      : z >= deckFadeEnd
        ? 0
        : Number(smoothLerpRange(z, deckFadeStart, deckFadeEnd, 1, 0).toFixed(3));

  const deckFillAlpha = Math.round(244 * deckPolygonOpacity);

  // Draped Tinted Glass fill opacity: 0 (< 5.2) -> peak 0.42 (6.8) -> 0.26 (8.5) -> 0.10 (>= 10.5)
  let drapedFillOpacity = 0;
  if (z >= 5.2 && z < 6.8) {
    drapedFillOpacity = smoothLerpRange(z, 5.2, 6.8, 0, 0.42);
  } else if (z >= 6.8 && z < 8.5) {
    drapedFillOpacity = smoothLerpRange(z, 6.8, 8.5, 0.42, 0.26);
  } else if (z >= 8.5 && z < 10.5) {
    drapedFillOpacity = smoothLerpRange(z, 8.5, 10.5, 0.26, 0.1);
  } else if (z >= 10.5) {
    drapedFillOpacity = 0.1;
  }
  drapedFillOpacity = Number(drapedFillOpacity.toFixed(3));

  const maxHillshade = surfaceMode === 'terrain' ? 0.62 : 0.42;
  const hillshadeOpacity =
    z < 4.8
      ? 0
      : Number(smoothLerpRange(z, 4.8, 6.5, 0, maxHillshade).toFixed(3));

  return {
    tier,
    isGeographicActive: true,
    extrusionScale,
    deckPolygonOpacity,
    deckFillAlpha,
    drapedFillOpacity,
    shouldRevealRegencies: z >= 5.5,
    hillshadeOpacity,
    hillshadeVisibility: hillshadeOpacity,
  };
}

/**
 * Computes clamped Indonesian archipelago bounding box [[minLng, minLat], [maxLng, maxLat]]
 * across all Polygon and MultiPolygon rings of the given features.
 */
export function computeFeaturesBounds(
  features: readonly RegionGeoFeature[],
): [[number, number], [number, number]] | null {
  if (!features || features.length === 0) return null;

  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  const visitRing = (ring: readonly number[][]) => {
    for (let i = 0; i < ring.length; i++) {
      const pt = ring[i];
      if (!pt || pt.length < 2) continue;
      const lng = pt[0];
      const lat = pt[1];
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  };

  for (const feature of features) {
    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates) {
        visitRing(ring);
      }
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        for (const ring of poly) {
          visitRing(ring);
        }
      }
    }
  }

  if (
    !Number.isFinite(minLng) ||
    !Number.isFinite(minLat) ||
    !Number.isFinite(maxLng) ||
    !Number.isFinite(maxLat)
  ) {
    return null;
  }

  // Clamp safely to Nusantara bounds (lng 92..145, lat -13..9)
  const clampedMinLng = Math.max(92, Math.min(145, minLng));
  const clampedMaxLng = Math.max(92, Math.min(145, maxLng));
  const clampedMinLat = Math.max(-13, Math.min(9, minLat));
  const clampedMaxLat = Math.max(-13, Math.min(9, maxLat));

  if (clampedMaxLng < clampedMinLng || clampedMaxLat < clampedMinLat) {
    return null;
  }

  return [
    [Number(clampedMinLng.toFixed(4)), Number(clampedMinLat.toFixed(4))],
    [Number(clampedMaxLng.toFixed(4)), Number(clampedMaxLat.toFixed(4))],
  ];
}

function estimateFeatureCenter(feature: RegionGeoFeature): [number, number] | null {
  const bounds = computeFeaturesBounds([feature]);
  if (!bounds) return null;
  return [
    (bounds[0][0] + bounds[1][0]) / 2,
    (bounds[0][1] + bounds[1][1]) / 2,
  ];
}

function deriveProvinceCode(selectedCode?: string | null, provinceCode?: string | null): string | null {
  if (provinceCode && provinceCode.length >= 2) {
    return `${provinceCode.slice(0, 2)}00`;
  }
  if (selectedCode && selectedCode.length >= 2) {
    return `${selectedCode.slice(0, 2)}00`;
  }
  return null;
}

/**
 * Filters the 514-regency GeoJSON to regencies inside the active province, island group,
 * or viewport radius so Auto-Reveal Kab/Kota runs smoothly at 60 FPS when zoomed in.
 */
export function filterScopeRegencyGeo(
  regencyGeo: RegionFeatureCollection,
  scope: RegencyScopeFilterOptions,
): RegionFeatureCollection {
  const targetProv = deriveProvinceCode(scope.selectedCode, scope.provinceCode);
  const targetIsland = scope.islandGroup ?? null;
  const center = scope.viewportCenter ?? null;
  const maxRadiusDeg = Math.max(1.5, scope.maxRadiusDeg ?? 6.5);
  const maxRadiusSq = maxRadiusDeg * maxRadiusDeg;

  const features = regencyGeo.features.filter((feature) => {
    const props = feature.properties;
    if (!props) return false;

    if (scope.selectedCode && props.bpsCode === scope.selectedCode) {
      return true;
    }
    if (targetProv && props.provinceCode === targetProv) {
      return true;
    }
    if (targetIsland && props.islandGroup === targetIsland) {
      return true;
    }
    if (center) {
      const featCenter = estimateFeatureCenter(feature);
      if (featCenter) {
        const dLng = featCenter[0] - center[0];
        const dLat = featCenter[1] - center[1];
        if (dLng * dLng + dLat * dLat <= maxRadiusSq) {
          return true;
        }
      }
    }
    return false;
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

export function rgbaToHex(rgba: RGBA): string {
  const r = Math.max(0, Math.min(255, Math.round(rgba[0])));
  const g = Math.max(0, Math.min(255, Math.round(rgba[1])));
  const b = Math.max(0, Math.min(255, Math.round(rgba[2])));
  return (
    '#' +
    r.toString(16).padStart(2, '0') +
    g.toString(16).padStart(2, '0') +
    b.toString(16).padStart(2, '0')
  );
}

/**
 * Builds a pre-styled MapLibre GeoJSON FeatureCollection for native draped layers
 * (inserted below 'waterway' so rivers, roads, forests, and city labels draw cleanly on top).
 * Intentionally excludes hoveredRegionCode so mousemove never triggers full GeoJSON rebuilds.
 */
export function buildDrapedGeoJson(
  geo: RegionFeatureCollection,
  options: DrapedGeoJsonOptions,
): GeoJSON.FeatureCollection<GeoJSON.Geometry, DrapedFeatureProperties> {
  const {
    records,
    vizMode,
    colorScaleMode,
    activeYear,
    primaryMetricId,
    secondaryMetricId,
    primaryIndicator,
    secondaryIndicator,
    primaryStats,
    secondaryStats,
    selectedRegionCode,
    focusedProvinceCode,
    focusedIslandGroup,
    highlightSet,
    quadrantMatchSet,
    legendMatchSet,
    binMatchSet,
    hubCodesSet,
    isProjected,
  } = options;

  const selectedRec = selectedRegionCode ? records.get(selectedRegionCode) ?? null : null;
  const activeProv = deriveProvinceCode(selectedRegionCode, focusedProvinceCode ?? selectedRec?.provinceCode);
  const activeIsland = focusedIslandGroup ?? selectedRec?.islandGroup ?? null;
  const hasRegionalLens = Boolean(selectedRegionCode || activeIsland);

  const features: GeoJSON.Feature<GeoJSON.Geometry, DrapedFeatureProperties>[] = geo.features.map(
    (feature) => {
      const code = feature.properties?.bpsCode ?? '';
      const rec = records.get(code);
      const provCode = feature.properties?.provinceCode ?? rec?.provinceCode ?? '';
      const island = feature.properties?.islandGroup ?? rec?.islandGroup ?? '';
      const isSelected = selectedRegionCode === code;

      const dimmedByFilter =
        (quadrantMatchSet && !quadrantMatchSet.has(code)) ||
        (highlightSet && !highlightSet.has(code)) ||
        (legendMatchSet && !legendMatchSet.has(code)) ||
        (binMatchSet && !binMatchSet.has(code));

      let isFocusedScope = true;
      let scopeAlpha = 1.0;

      if (hasRegionalLens) {
        if (isSelected) {
          isFocusedScope = true;
          scopeAlpha = 1.0;
        } else if (
          (activeProv && provCode === activeProv) ||
          (activeIsland && island === activeIsland)
        ) {
          isFocusedScope = true;
          scopeAlpha = 0.85;
        } else {
          isFocusedScope = false;
          scopeAlpha = 0.25;
        }
      }

      if (dimmedByFilter) {
        scopeAlpha = Math.min(scopeAlpha, 0.22);
      }

      let fillRgba: RGBA;
      if (isSelected) {
        fillRgba = [184, 101, 43, 255];
      } else if (vizMode === 'flow') {
        fillRgba =
          highlightSet?.has(code) || hubCodesSet?.has(code)
            ? [209, 198, 184, 240]
            : [229, 225, 217, 220];
      } else if (!rec) {
        fillRgba = NO_DATA_RGBA;
      } else if (vizMode === 'bivariate') {
        const pVal = getMetricValue(rec, primaryMetricId, activeYear);
        const sVal = getMetricValue(rec, secondaryMetricId, activeYear);
        if (!Number.isFinite(pVal) || !Number.isFinite(sVal)) {
          fillRgba = NO_DATA_RGBA;
        } else {
          const pRatio = valueToPerceptualRatio(pVal, primaryStats);
          const sRatio = valueToPerceptualRatio(sVal, secondaryStats);
          fillRgba = getBivariateCellRgba(
            pRatio,
            sRatio,
            secondaryIndicator.polarity,
            244,
          );
        }
      } else {
        const val = getMetricValue(rec, primaryMetricId, activeYear);
        if (!Number.isFinite(val)) {
          fillRgba = NO_DATA_RGBA;
        } else {
          fillRgba = valueToRgba(
            val,
            primaryStats.min,
            primaryStats.max,
            primaryIndicator.polarity,
            244,
            primaryStats,
            colorScaleMode,
          );
        }
      }

      let lineHex = isProjected ? '#92400E' : '#334155';
      if (isSelected) {
        lineHex = '#B8652B';
      } else if (highlightSet?.has(code)) {
        lineHex = '#B8652B';
      } else if (quadrantMatchSet?.has(code)) {
        lineHex = '#059669';
      } else if (!isFocusedScope) {
        lineHex = '#94A3B8';
      }

      return {
        type: 'Feature',
        id: code,
        properties: {
          bpsCode: code,
          name: feature.properties?.name ?? rec?.name ?? code,
          provinceCode: provCode,
          islandGroup: island,
          fillHex: rgbaToHex(fillRgba),
          lineHex,
          isSelected,
          isFocusedScope,
          scopeAlpha,
          baseFillOpacity: scopeAlpha,
        },
        geometry: feature.geometry as GeoJSON.Geometry,
      };
    },
  );

  return {
    type: 'FeatureCollection',
    features,
  };
}
