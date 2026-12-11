import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Layer } from '@deck.gl/core';
import { MapboxOverlay } from '@deck.gl/mapbox';
import {
  ArcLayer,
  GeoJsonLayer,
  LineLayer,
  PathLayer,
  ScatterplotLayer,
  TextLayer,
} from '@deck.gl/layers';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import {
  getImmediateGeo,
  getRecordsByLevel,
  loadIndonesiaGeo,
  type RegionFeatureCollection,
  type RegionGeoFeature,
} from '../../data/indonesiaGeo';
import {
  formatMetricValue,
  getIndicator,
  isProjectedYear,
} from '../../data/indicators';
import { CONNECTIVITY_ARCS } from '../../data/connectivityArcs';
import {
  computeRegionStats,
  getMetricValue,
} from '../../engine/analyticsEngine';
import {
  NO_DATA_RGBA,
  getBivariateCellRgba,
  valueToPerceptualRatio,
  valueToRgba,
  type RGBA,
} from '../../utils/colorScales';
import {
  NUSANTARA_ATLAS_LABELS,
  STRATEGIC_HUB_MARKERS,
  buildExtrusionGeo,
  type AtlasLabel,
  type StrategicHubMarker,
} from '../../utils/geoVisuals';
import {
  buildDrapedGeoJson,
  computeGeographicLodBlend,
  filterScopeRegencyGeo,
} from '../../utils/geographicLod';
import {
  getExtrusionTransitionConfig,
  planMapCameraTransition,
  zoomStepEasing,
} from '../../utils/mapMotionEasing';
import { computeActiveRegionFilterSets } from '../../utils/regionFilterSets';
import {
  IDLE_AUTO_ROTATE_DELAY_MS,
  computeIdleOrbitFrame,
  shouldAutoRotateRun,
  type OrbitAnchor,
} from '../../utils/cameraOrbit';
import {
  blendCameraStates,
  buildFlowArcPhotons,
  computeRadarPulseRing,
  interpolateShowcaseCamera,
  type ArcPhotonSample,
} from '../../utils/showcaseDirectorMath';
import { showcaseRuntime } from '../../utils/showcaseRuntime';
import type {
  CameraViewState,
  ConnectivityArc,
  MapSurfaceMode,
  RegionRecord,
} from '../../types/telemetry';
import { MapTooltip, type HoverTooltipData } from './MapTooltip';
import { MapZoomToolbar } from './MapZoomToolbar';
import { WebGLFallback } from './WebGLFallback';
import { WebGLRecoveryModal } from './WebGLRecoveryModal';
import {
  DARK_VECTOR_BASEMAP_URL,
  DRAPED_BEFORE_LAYER_ID,
  GEOGRAPHIC_BASEMAP_URL,
  GRATICULE_LINES,
  HILLSHADE_LAYER_ID,
  STUDIO_LIGHTING_EFFECT,
  TERRARIUM_DEM_SOURCE_ID,
  buildLocalDarkStyle,
  detectWebGL2Support,
  patchCartoBasemapStyle,
  patchGeographicBasemapStyle,
  type GraticuleLine,
} from './mapStyleConfig';
import {
  isCanvasMostlyBlank,
  renderFallbackMapDataUrl,
} from '../../utils/studioExport';

// Point MapLibre GL JS directly to its self-contained ESM worker so Vite dev & prod load with 0 worker errors
if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl(maplibreWorkerUrl);
}

const DRAPED_PRIMARY_SOURCE_ID = 'nusantara-draped-regions';
const DRAPED_PRIMARY_FILL_ID = 'nusantara-draped-regions-fill';
const DRAPED_PRIMARY_LINE_ID = 'nusantara-draped-regions-line';
const DRAPED_PRIMARY_SELECTED_ID = 'nusantara-draped-regions-selected';

const DRAPED_REGENCY_SOURCE_ID = 'nusantara-draped-auto-regencies';
const DRAPED_REGENCY_FILL_ID = 'nusantara-draped-auto-regencies-fill';
const DRAPED_REGENCY_LINE_ID = 'nusantara-draped-auto-regencies-line';

const EMPTY_FEATURE_COLLECTION: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

type PatchedBasemapStyle = maplibregl.StyleSpecification;

const cachedBasemapStyles: Partial<Record<MapSurfaceMode, PatchedBasemapStyle>> = {};
const basemapPreloadPromises: Partial<
  Record<MapSurfaceMode, Promise<PatchedBasemapStyle | null>>
> = {};

function cloneBasemapStyle(style: PatchedBasemapStyle): PatchedBasemapStyle {
  try {
    return structuredClone(style);
  } catch {
    return style;
  }
}

export function preloadBasemapStyle(
  timeoutMs = 5000,
  mode: MapSurfaceMode = 'auto',
): Promise<PatchedBasemapStyle | null> {
  const existing = cachedBasemapStyles[mode];
  if (existing) {
    return Promise.resolve(existing);
  }
  const inflight = basemapPreloadPromises[mode];
  if (inflight) {
    return inflight;
  }

  const url =
    mode === 'minimal' ? DARK_VECTOR_BASEMAP_URL : GEOGRAPHIC_BASEMAP_URL;

  const promise = (async () => {
    const abortController = new AbortController();
    const timeoutId = window.setTimeout(() => abortController.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: abortController.signal,
      });
      const styleJson = res.ok ? await res.json() : null;
      if (styleJson && styleJson.version === 8) {
        const patched =
          mode === 'minimal'
            ? patchCartoBasemapStyle(styleJson)
            : patchGeographicBasemapStyle(styleJson, mode);
        cachedBasemapStyles[mode] = patched;
        return patched;
      }
    } catch {
      // Offline / blocked fallback uses buildLocalDarkStyle()
    } finally {
      window.clearTimeout(timeoutId);
    }
    if (!cachedBasemapStyles[mode]) {
      delete basemapPreloadPromises[mode];
    }
    return null;
  })();

  basemapPreloadPromises[mode] = promise;
  return promise;
}

function findBeforeLayerId(
  map: maplibregl.Map,
  preferredId: string,
): string | undefined {
  if (map.getLayer(preferredId)) {
    return preferredId;
  }
  const styleLayers = map.getStyle()?.layers ?? [];
  const firstSymbol = styleLayers.find((l) => l.type === 'symbol');
  return firstSymbol?.id;
}

function findFirstSymbolLayerId(map: maplibregl.Map): string | undefined {
  const styleLayers = map.getStyle()?.layers ?? [];
  return styleLayers.find((l) => l.type === 'symbol')?.id;
}

interface CalloutPinItem {
  bpsCode: string;
  label: string;
  basePos: [number, number, number];
  topPos: [number, number, number];
  labelPos: [number, number, number];
}

function shortenCalloutName(name: string): string {
  return name
    .replace(/^Kabupaten\s+/i, 'Kab. ')
    .replace(/^Kepulauan\s+/i, 'Kep. ')
    .replace(/^Daerah Khusus Ibukota\s+/i, 'DKI ');
}

interface MapCanvas3DProps {
  onRegisterCapture?: (captureFn: () => string) => void;
  customCorridorArc?: ConnectivityArc | null;
}

export function MapCanvas3D({
  onRegisterCapture,
  customCorridorArc = null,
}: MapCanvas3DProps = {}) {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const vizMode = useTelemetryStore((s) => s.vizMode);
  const colorScaleMode = useTelemetryStore((s) => s.colorScaleMode);
  const mapSurfaceMode = useTelemetryStore((s) => s.mapSurfaceMode);
  const autoRevealRegencies = useTelemetryStore((s) => s.autoRevealRegencies);
  const focusedIslandGroup = useTelemetryStore((s) => s.focusedIslandGroup);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);
  const secondaryMetricId = useTelemetryStore((s) => s.secondaryMetricId);
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const hoveredRegionCode = useTelemetryStore((s) => s.hoveredRegionCode);
  const highlightedCodes = useTelemetryStore((s) => s.highlightedCodes);
  const activeLegendTiers = useTelemetryStore((s) => s.activeLegendTiers);
  const hoveredLegendTier = useTelemetryStore((s) => s.hoveredLegendTier);
  const activeBivariateCells = useTelemetryStore((s) => s.activeBivariateCells);
  const hoveredBivariateCell = useTelemetryStore((s) => s.hoveredBivariateCell);
  const activeDistributionBin = useTelemetryStore((s) => s.activeDistributionBin);
  const cameraViewState = useTelemetryStore((s) => s.cameraViewState);
  const cameraTransitionDuration = useTelemetryStore((s) => s.cameraTransitionDuration);
  const flyToNonce = useTelemetryStore((s) => s.flyToNonce);
  const activeQuadrantFilter = useTelemetryStore((s) => s.activeQuadrantFilter);
  const scatterXMetricId = useTelemetryStore((s) => s.scatterXMetricId);
  const scatterYMetricId = useTelemetryStore((s) => s.scatterYMetricId);
  const arcCategoryFilter = useTelemetryStore((s) => s.arcCategoryFilter);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const isAnalyticsLabOpen = useTelemetryStore((s) => s.isAnalyticsLabOpen);
  const isSearchOpen = useTelemetryStore((s) => s.isSearchOpen);
  const isMethodologyOpen = useTelemetryStore((s) => s.isMethodologyOpen);
  const force2DFallback = useTelemetryStore((s) => s.force2DFallback);
  const autoRotateEnabled = useTelemetryStore((s) => s.autoRotateEnabled);

  const selectRegion = useTelemetryStore((s) => s.selectRegion);
  const setHoveredRegion = useTelemetryStore((s) => s.setHoveredRegion);
  const setMapSurfaceMode = useTelemetryStore((s) => s.setMapSurfaceMode);
  const resetCamera = useTelemetryStore((s) => s.resetCamera);
  const togglePitch3D = useTelemetryStore((s) => s.togglePitch3D);
  const syncCameraFromMap = useTelemetryStore((s) => s.syncCameraFromMap);
  const setForce2DFallback = useTelemetryStore((s) => s.setForce2DFallback);
  const toggleAutoRotate = useTelemetryStore((s) => s.toggleAutoRotate);

  const [webglSupported] = useState<boolean>(() => detectWebGL2Support());
  const [contextLost, setContextLost] = useState(false);
  const [mapInitError, setMapInitError] = useState<string | null>(null);
  const [mapInstanceKey, setMapInstanceKey] = useState(0);
  const [styleEpoch, setStyleEpoch] = useState(0);
  const [showAtlasLabels, setShowAtlasLabels] = useState(true);
  const [isAutoRotating, setIsAutoRotating] = useState(false);
  const [tooltip, setTooltip] = useState<HoverTooltipData | null>(null);
  const [liveZoom, setLiveZoom] = useState<number>(() => cameraViewState.zoom);
  const [liveCenter, setLiveCenter] = useState<[number, number]>(() => [
    cameraViewState.lng,
    cameraViewState.lat,
  ]);
  const [geoData, setGeoData] = useState<RegionFeatureCollection>(() =>
    getImmediateGeo(spatialLevel),
  );
  const [autoRegencyGeo, setAutoRegencyGeo] =
    useState<RegionFeatureCollection | null>(null);

  // Filtered geometry for 3D extrusion so offshore micro-islets stay crisp & flat on the coastal glow layer
  const extrusionGeoData = useMemo(
    () => buildExtrusionGeo(geoData, spatialLevel),
    [geoData, spatialLevel],
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const appliedStyleModeRef = useRef<MapSurfaceMode | 'local'>('local');
  const lastHoveredCodeRef = useRef<string | null>(null);
  const lastLiveZoomRef = useRef<number>(cameraViewState.zoom);
  const lastLiveCenterRef = useRef<[number, number]>([
    cameraViewState.lng,
    cameraViewState.lat,
  ]);

  // Refs for 60 FPS zero-rerender idle orbital camera loop
  const isOrbitFrameRef = useRef(false);
  const isUserInteractingRef = useRef(false);
  const lastActivityTsRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : 0,
  );
  const forceImmediateOrbitRef = useRef(false);
  const orbitActiveRef = useRef(false);
  const orbitOriginRef = useRef<OrbitAnchor | null>(null);
  const orbitStartTsRef = useRef<number>(0);
  const lastReadoutSyncTsRef = useRef<number>(0);
  const orbitFlagsRef = useRef({
    autoRotateEnabled,
    isShowcaseMode,
    isStoryMode,
    isSearchOpen,
    isMethodologyOpen,
    isAnalyticsLabOpen,
    selectedRegionCode,
  });
  orbitFlagsRef.current = {
    autoRotateEnabled,
    isShowcaseMode,
    isStoryMode,
    isSearchOpen,
    isMethodologyOpen,
    isAnalyticsLabOpen,
    selectedRegionCode,
  };

  // Smooth Semantic Geographic LOD blend across 4 zoom tiers (macro -> regional -> local -> micro)
  const geoLod = useMemo(
    () => computeGeographicLodBlend(liveZoom, mapSurfaceMode),
    [liveZoom, mapSurfaceMode],
  );

  // Determine whether Auto-Reveal Kab/Kota boundaries should render beneath rivers/roads in province mode
  const shouldAutoRevealRegencies =
    spatialLevel === 'province' &&
    autoRevealRegencies &&
    geoLod.isGeographicActive &&
    geoLod.shouldRevealRegencies;

  // Load real high-precision BIG/Kemendagri GeoJSON (38 provinces / 514 regencies)
  useEffect(() => {
    let active = true;
    void loadIndonesiaGeo(spatialLevel).then((loaded) => {
      if (active) setGeoData(loaded);
    });
    return () => {
      active = false;
    };
  }, [spatialLevel]);

  // Lazily load 514 Kab/Kota GeoJSON when Auto-Reveal activates at zoom >= 5.5
  useEffect(() => {
    if (!shouldAutoRevealRegencies || autoRegencyGeo) return;
    let active = true;
    void loadIndonesiaGeo('regency').then((loaded) => {
      if (active) setAutoRegencyGeo(loaded);
    });
    return () => {
      active = false;
    };
  }, [shouldAutoRevealRegencies, autoRegencyGeo]);

  const records = useMemo(() => getRecordsByLevel(spatialLevel), [spatialLevel]);
  const recordMap = useMemo(
    () => new Map(records.map((r) => [r.bpsCode, r])),
    [records],
  );

  const regencyRecords = useMemo(
    () => (shouldAutoRevealRegencies ? getRecordsByLevel('regency') : []),
    [shouldAutoRevealRegencies],
  );
  const regencyRecordMap = useMemo(
    () => new Map(regencyRecords.map((r) => [r.bpsCode, r])),
    [regencyRecords],
  );

  const primaryIndicator = getIndicator(primaryMetricId);
  const secondaryIndicator = getIndicator(secondaryMetricId);

  const primaryStats = useMemo(
    () => computeRegionStats(records, primaryMetricId, activeYear),
    [records, primaryMetricId, activeYear],
  );
  const secondaryStats = useMemo(
    () => computeRegionStats(records, secondaryMetricId, activeYear),
    [records, secondaryMetricId, activeYear],
  );

  const regencyPrimaryStats = useMemo(
    () =>
      shouldAutoRevealRegencies
        ? computeRegionStats(regencyRecords, primaryMetricId, activeYear)
        : primaryStats,
    [shouldAutoRevealRegencies, regencyRecords, primaryMetricId, activeYear, primaryStats],
  );
  const regencySecondaryStats = useMemo(
    () =>
      shouldAutoRevealRegencies
        ? computeRegionStats(regencyRecords, secondaryMetricId, activeYear)
        : secondaryStats,
    [shouldAutoRevealRegencies, regencyRecords, secondaryMetricId, activeYear, secondaryStats],
  );

  const highlightSet = useMemo(
    () => (highlightedCodes.length > 0 ? new Set(highlightedCodes) : null),
    [highlightedCodes],
  );

  const { quadrantMatchSet, legendMatchSet, binMatchSet } = useMemo(
    () =>
      computeActiveRegionFilterSets({
        records,
        vizMode,
        colorScaleMode,
        activeYear,
        primaryMetricId,
        secondaryMetricId,
        primaryInd: primaryIndicator,
        secondaryInd: secondaryIndicator,
        primaryStats,
        secondaryStats,
        scatterXMetricId,
        scatterYMetricId,
        activeQuadrantFilter,
        activeDistributionBin,
        activeLegendTiers,
        hoveredLegendTier,
        activeBivariateCells,
        hoveredBivariateCell,
      }),
    [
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
      scatterXMetricId,
      scatterYMetricId,
      activeQuadrantFilter,
      activeDistributionBin,
      activeLegendTiers,
      hoveredLegendTier,
      activeBivariateCells,
      hoveredBivariateCell,
    ],
  );

  const visibleArcs = useMemo(() => {
    if (vizMode !== 'flow') return [];
    const baseArcs =
      arcCategoryFilter === 'all'
        ? CONNECTIVITY_ARCS
        : CONNECTIVITY_ARCS.filter((a) => a.category === arcCategoryFilter);
    return customCorridorArc ? [customCorridorArc, ...baseArcs] : baseArcs;
  }, [vizMode, arcCategoryFilter, customCorridorArc]);

  const hubCodesSet = useMemo(() => {
    const s = new Set<string>();
    for (const a of visibleArcs) {
      s.add(a.originCode);
      s.add(a.destCode);
    }
    return s;
  }, [visibleArcs]);

  // Pre-styled native MapLibre Draped GeoJSON for primary regions (inserted BELOW 'waterway')
  const drapedPrimaryGeoJson = useMemo(() => {
    if (!geoLod.isGeographicActive) {
      return EMPTY_FEATURE_COLLECTION;
    }
    const selectedRec = selectedRegionCode ? recordMap.get(selectedRegionCode) : null;
    return buildDrapedGeoJson(geoData, {
      records: recordMap,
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
      focusedProvinceCode: selectedRec?.provinceCode ?? null,
      focusedIslandGroup,
      highlightSet,
      quadrantMatchSet,
      legendMatchSet,
      binMatchSet,
      hubCodesSet,
      isProjected: isProjectedYear(activeYear),
    });
  }, [
    geoLod.isGeographicActive,
    geoData,
    recordMap,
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
    focusedIslandGroup,
    highlightSet,
    quadrantMatchSet,
    legendMatchSet,
    binMatchSet,
    hubCodesSet,
  ]);

  // Scoped Auto-Reveal Kab/Kota Draped GeoJSON (viewport-filtered for smooth 60 FPS zoom)
  const drapedAutoRegencyGeoJson = useMemo(() => {
    if (!shouldAutoRevealRegencies || !autoRegencyGeo) {
      return EMPTY_FEATURE_COLLECTION;
    }
    const selectedRec = selectedRegionCode ? recordMap.get(selectedRegionCode) : null;
    const scoped = filterScopeRegencyGeo(autoRegencyGeo, {
      selectedCode: selectedRegionCode,
      provinceCode: selectedRec?.provinceCode ?? null,
      islandGroup: focusedIslandGroup,
      viewportCenter: liveCenter,
      maxRadiusDeg: liveZoom >= 8.5 ? 3.2 : 6.2,
    });
    if (scoped.features.length === 0) {
      return EMPTY_FEATURE_COLLECTION;
    }
    return buildDrapedGeoJson(scoped, {
      records: regencyRecordMap,
      vizMode,
      colorScaleMode,
      activeYear,
      primaryMetricId,
      secondaryMetricId,
      primaryIndicator,
      secondaryIndicator,
      primaryStats: regencyPrimaryStats,
      secondaryStats: regencySecondaryStats,
      selectedRegionCode,
      focusedProvinceCode: selectedRec?.provinceCode ?? null,
      focusedIslandGroup,
      highlightSet,
      hubCodesSet,
      isProjected: isProjectedYear(activeYear),
    });
  }, [
    shouldAutoRevealRegencies,
    autoRegencyGeo,
    selectedRegionCode,
    recordMap,
    focusedIslandGroup,
    liveCenter,
    liveZoom,
    regencyRecordMap,
    vizMode,
    colorScaleMode,
    activeYear,
    primaryMetricId,
    secondaryMetricId,
    primaryIndicator,
    secondaryIndicator,
    regencyPrimaryStats,
    regencySecondaryStats,
    highlightSet,
    hubCodesSet,
  ]);

  // Refs for native MapLibre draped hover/click picking when Deck.gl polygons have cross-faded out at local/micro zoom
  const nativePickStateRef = useRef<{
    enabled: boolean;
    useAutoRegencies: boolean;
    primaryRecordMap: ReadonlyMap<string, RegionRecord>;
    regencyRecordMap: ReadonlyMap<string, RegionRecord>;
    selectRegion: (code: string | null, shouldFlyTo?: boolean) => void;
    setHoveredRegion: (code: string | null) => void;
  }>({
    enabled: false,
    useAutoRegencies: false,
    primaryRecordMap: recordMap,
    regencyRecordMap,
    selectRegion,
    setHoveredRegion,
  });
  nativePickStateRef.current = {
    enabled: geoLod.isGeographicActive && geoLod.deckPolygonOpacity <= 0.08,
    useAutoRegencies: shouldAutoRevealRegencies && Boolean(autoRegencyGeo),
    primaryRecordMap: recordMap,
    regencyRecordMap,
    selectRegion,
    setHoveredRegion,
  };

  // Mount MapLibre GL JS + Deck.gl MapboxOverlay once
  useEffect(() => {
    if (!webglSupported || force2DFallback || !containerRef.current) return;

    let isDisposed = false;
    let map: maplibregl.Map | null = null;
    let overlay: MapboxOverlay | null = null;
    let zoomRafId: number | null = null;

    try {
      const initialState = useTelemetryStore.getState();
      const initialCam = initialState.cameraViewState;
      const initialMode = initialState.mapSurfaceMode;
      const cachedInitialStyle = cachedBasemapStyles[initialMode];
      const initialStyle = cachedInitialStyle
        ? cloneBasemapStyle(cachedInitialStyle)
        : buildLocalDarkStyle();
      appliedStyleModeRef.current = cachedInitialStyle ? initialMode : 'local';

      map = new maplibregl.Map({
        container: containerRef.current,
        style: initialStyle,
        center: [initialCam.lng, initialCam.lat],
        zoom: initialCam.zoom,
        pitch: initialCam.pitch,
        bearing: initialCam.bearing,
        maxPitch: 68,
        minZoom: 3.4,
        maxZoom: 16.0,
        attributionControl: false,
        canvasContextAttributes: {
          antialias: true,
          preserveDrawingBuffer: true,
        },
      });

      map.addControl(
        new maplibregl.AttributionControl({
          compact: true,
          customAttribution: 'Nusantara Pulse 3D · Batas Wilayah BIG/BPS · Peta CARTO/OSM',
        }),
        'bottom-right',
      );

      overlay = new MapboxOverlay({
        interleaved: false,
        effects: [STUDIO_LIGHTING_EFFECT],
        layers: [],
      });
      map.addControl(overlay as unknown as maplibregl.IControl);

      mapRef.current = map;
      overlayRef.current = overlay;

      const handleStyleLoad = () => {
        if (!isDisposed) {
          setStyleEpoch((e) => e + 1);
        }
      };
      map.on('style.load', handleStyleLoad);

      // Load real cartographic basemap (Voyager Geographic with roads/rivers/buildings/labels or Minimalist Positron)
      if (!cachedInitialStyle) {
        void preloadBasemapStyle(4500, initialMode).then((patchedStyle) => {
          if (!isDisposed && map && patchedStyle) {
            const currentMode = useTelemetryStore.getState().mapSurfaceMode;
            if (currentMode === initialMode) {
              appliedStyleModeRef.current = initialMode;
              map.setStyle(cloneBasemapStyle(patchedStyle));
            }
          }
        });
      }

      const canvas = map.getCanvas();
      const handleContextLost = (event: Event) => {
        event.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      canvas.addEventListener('webglcontextlost', handleContextLost, false);
      canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

      // Smoothly track live zoom & center during user pinch/wheel/flyTo for fluid 4-tier Semantic Geographic LOD
      const flushLiveViewport = () => {
        zoomRafId = null;
        if (!map || isDisposed) return;
        const nextZoom = Number(map.getZoom().toFixed(2));
        const center = map.getCenter();
        const nextLng = Number(center.lng.toFixed(3));
        const nextLat = Number(center.lat.toFixed(3));

        if (Math.abs(nextZoom - lastLiveZoomRef.current) >= 0.04) {
          lastLiveZoomRef.current = nextZoom;
          setLiveZoom(nextZoom);
        }
        const [prevLng, prevLat] = lastLiveCenterRef.current;
        if (Math.hypot(nextLng - prevLng, nextLat - prevLat) >= 0.18) {
          lastLiveCenterRef.current = [nextLng, nextLat];
          setLiveCenter([nextLng, nextLat]);
        }
      };

      const scheduleLiveViewport = () => {
        if (zoomRafId === null) {
          zoomRafId = window.requestAnimationFrame(flushLiveViewport);
        }
      };

      const handleMoveEnd = () => {
        if (!map || isOrbitFrameRef.current) return;
        const center = map.getCenter();
        const nextZoom = Number(map.getZoom().toFixed(2));
        const nextLng = Number(center.lng.toFixed(3));
        const nextLat = Number(center.lat.toFixed(3));

        lastLiveZoomRef.current = nextZoom;
        lastLiveCenterRef.current = [nextLng, nextLat];
        setLiveZoom(nextZoom);
        setLiveCenter([nextLng, nextLat]);

        syncCameraFromMap({
          lng: nextLng,
          lat: nextLat,
          zoom: nextZoom,
          pitch: Math.round(map.getPitch()),
          bearing: Math.round(map.getBearing()),
        });
      };

      map.on('zoom', scheduleLiveViewport);
      map.on('move', scheduleLiveViewport);
      map.on('moveend', handleMoveEnd);

      // Native MapLibre hover/click picking on draped Tinted Glass layers when Deck.gl has faded out at zoom >= 7
      const pickDrapedFeature = (
        point: maplibregl.Point,
      ): { code: string; record: RegionRecord } | null => {
        if (!map) return null;
        const pick = nativePickStateRef.current;
        const candidateLayers: string[] = [];
        if (pick.useAutoRegencies && map.getLayer(DRAPED_REGENCY_FILL_ID)) {
          candidateLayers.push(DRAPED_REGENCY_FILL_ID);
        }
        if (map.getLayer(DRAPED_PRIMARY_FILL_ID)) {
          candidateLayers.push(DRAPED_PRIMARY_FILL_ID);
        }
        if (candidateLayers.length === 0) return null;

        const hits = map.queryRenderedFeatures(point, { layers: candidateLayers });
        for (const feat of hits) {
          const code = String(feat.properties?.bpsCode ?? '');
          if (!code) continue;
          const rec =
            pick.regencyRecordMap.get(code) ?? pick.primaryRecordMap.get(code);
          if (rec) return { code, record: rec };
        }
        return null;
      };

      const handleNativeMouseMove = (e: maplibregl.MapMouseEvent) => {
        const pick = nativePickStateRef.current;
        if (!pick.enabled) return;
        const hit = pickDrapedFeature(e.point);
        const code = hit?.code ?? null;
        if (code !== lastHoveredCodeRef.current) {
          lastHoveredCodeRef.current = code;
          pick.setHoveredRegion(code);
        }
        if (hit) {
          setTooltip({
            x: e.point.x,
            y: e.point.y,
            kind: 'region',
            region: hit.record,
          });
        } else {
          setTooltip((prev) => (prev?.kind === 'region' ? null : prev));
        }
      };

      const handleNativeClick = (e: maplibregl.MapMouseEvent) => {
        const pick = nativePickStateRef.current;
        if (!pick.enabled) return;
        const hit = pickDrapedFeature(e.point);
        if (hit) {
          pick.selectRegion(hit.code, false);
        }
      };

      map.on('mousemove', handleNativeMouseMove);
      map.on('click', handleNativeClick);

      // Pause idle orbit instantaneously on any user gesture on the map canvas
      const markGestureStart = () => {
        isUserInteractingRef.current = true;
        forceImmediateOrbitRef.current = false;
        lastActivityTsRef.current = performance.now();
      };
      const markGestureEnd = () => {
        isUserInteractingRef.current = false;
        lastActivityTsRef.current = performance.now();
      };
      const markTransientActivity = () => {
        forceImmediateOrbitRef.current = false;
        lastActivityTsRef.current = performance.now();
      };

      map.on('dragstart', markGestureStart);
      map.on('rotatestart', markGestureStart);
      map.on('pitchstart', markGestureStart);
      map.on('dragend', markGestureEnd);
      map.on('rotateend', markGestureEnd);
      map.on('pitchend', markGestureEnd);

      canvas.addEventListener('pointerdown', markGestureStart, { passive: true });
      canvas.addEventListener('pointerup', markGestureEnd, { passive: true });
      canvas.addEventListener('pointercancel', markGestureEnd, { passive: true });
      canvas.addEventListener('touchstart', markGestureStart, { passive: true });
      canvas.addEventListener('touchend', markGestureEnd, { passive: true });
      canvas.addEventListener('wheel', markTransientActivity, { passive: true });

      return () => {
        isDisposed = true;
        if (zoomRafId !== null) window.cancelAnimationFrame(zoomRafId);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);
        canvas.removeEventListener('pointerdown', markGestureStart);
        canvas.removeEventListener('pointerup', markGestureEnd);
        canvas.removeEventListener('pointercancel', markGestureEnd);
        canvas.removeEventListener('touchstart', markGestureStart);
        canvas.removeEventListener('touchend', markGestureEnd);
        canvas.removeEventListener('wheel', markTransientActivity);
        map?.off('style.load', handleStyleLoad);
        map?.off('zoom', scheduleLiveViewport);
        map?.off('move', scheduleLiveViewport);
        map?.off('moveend', handleMoveEnd);
        map?.off('mousemove', handleNativeMouseMove);
        map?.off('click', handleNativeClick);
        map?.off('dragstart', markGestureStart);
        map?.off('rotatestart', markGestureStart);
        map?.off('pitchstart', markGestureStart);
        map?.off('dragend', markGestureEnd);
        map?.off('rotateend', markGestureEnd);
        map?.off('pitchend', markGestureEnd);
        if (overlay && map) {
          try {
            map.removeControl(overlay as unknown as maplibregl.IControl);
          } catch {
            // ignore cleanup errors
          }
          try {
            (overlay as unknown as { finalize?: () => void }).finalize?.();
          } catch {
            // ignore finalize errors
          }
        }
        map?.remove();
        mapRef.current = null;
        overlayRef.current = null;
      };
    } catch (err) {
      setMapInitError(
        err instanceof Error ? err.message : 'Gagal menginisialisasi WebGL2',
      );
      return undefined;
    }
  }, [webglSupported, force2DFallback, mapInstanceKey, syncCameraFromMap]);

  // Dynamically switch MapLibre basemap style when user changes mapSurfaceMode ('auto' | 'terrain' | 'minimal')
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !webglSupported || force2DFallback) return;
    if (appliedStyleModeRef.current === mapSurfaceMode) return;

    let cancelled = false;
    void preloadBasemapStyle(5000, mapSurfaceMode).then((patchedStyle) => {
      if (cancelled || !mapRef.current || !patchedStyle) return;
      appliedStyleModeRef.current = mapSurfaceMode;
      mapRef.current.setStyle(cloneBasemapStyle(patchedStyle));
    });

    return () => {
      cancelled = true;
    };
  }, [mapSurfaceMode, webglSupported, force2DFallback, mapInstanceKey]);

  // Mount & update native MapLibre Draped Tinted-Glass GeoJSON layers BELOW 'waterway'
  // so real Voyager rivers, roads, parks, buildings, and town labels render CRISP ON TOP!
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !webglSupported || force2DFallback) return;
    if (!map.isStyleLoaded()) return;

    const beforeWaterwayId = findBeforeLayerId(map, DRAPED_BEFORE_LAYER_ID);
    const beforeSymbolId = findFirstSymbolLayerId(map);

    const syncSourceAndLayers = (
      sourceId: string,
      fillId: string,
      lineId: string,
      selectedLineId: string | null,
      data: GeoJSON.FeatureCollection,
      lineWidth: number,
    ) => {
      const existingSource = map.getSource(sourceId) as
        | maplibregl.GeoJSONSource
        | undefined;
      if (existingSource) {
        existingSource.setData(data);
      } else {
        map.addSource(sourceId, {
          type: 'geojson',
          data,
        });
      }

      if (!map.getLayer(fillId)) {
        map.addLayer(
          {
            id: fillId,
            type: 'fill',
            source: sourceId,
            paint: {
              'fill-color': ['coalesce', ['get', 'fillHex'], '#CBD5E1'],
              'fill-opacity': 0,
            },
          },
          beforeWaterwayId,
        );
      }

      if (!map.getLayer(lineId)) {
        map.addLayer(
          {
            id: lineId,
            type: 'line',
            source: sourceId,
            paint: {
              'line-color': ['coalesce', ['get', 'lineHex'], '#334155'],
              'line-width': lineWidth,
              'line-opacity': 0,
            },
          },
          beforeWaterwayId,
        );
      }

      if (selectedLineId && !map.getLayer(selectedLineId)) {
        map.addLayer(
          {
            id: selectedLineId,
            type: 'line',
            source: sourceId,
            filter: ['==', ['get', 'isSelected'], true],
            paint: {
              'line-color': '#B8652B',
              'line-width': 2.6,
              'line-opacity': 0.92,
            },
          },
          beforeSymbolId,
        );
      }
    };

    try {
      syncSourceAndLayers(
        DRAPED_PRIMARY_SOURCE_ID,
        DRAPED_PRIMARY_FILL_ID,
        DRAPED_PRIMARY_LINE_ID,
        DRAPED_PRIMARY_SELECTED_ID,
        drapedPrimaryGeoJson,
        spatialLevel === 'province' ? 1.35 : 0.9,
      );

      syncSourceAndLayers(
        DRAPED_REGENCY_SOURCE_ID,
        DRAPED_REGENCY_FILL_ID,
        DRAPED_REGENCY_LINE_ID,
        null,
        drapedAutoRegencyGeoJson,
        0.85,
      );
    } catch {
      // Style may be mid-transition; next styleEpoch re-applies cleanly
    }
  }, [
    styleEpoch,
    drapedPrimaryGeoJson,
    drapedAutoRegencyGeoJson,
    spatialLevel,
    webglSupported,
    force2DFallback,
    mapInstanceKey,
  ]);

  // Lightweight paint-only LOD sync for draped fill/line opacity, Terrarium DEM hillshade, and 3D terrain relief
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !webglSupported || force2DFallback) return;
    if (!map.isStyleLoaded()) return;

    try {
      const hasAutoRegencies =
        shouldAutoRevealRegencies && drapedAutoRegencyGeoJson.features.length > 0;
      const primaryFillFactor = hasAutoRegencies
        ? geoLod.drapedFillOpacity * 0.25
        : geoLod.drapedFillOpacity;
      const regencyFillFactor = hasAutoRegencies ? geoLod.drapedFillOpacity : 0;
      const lineAlpha = geoLod.isGeographicActive
        ? Number(Math.min(0.78, (1 - geoLod.deckPolygonOpacity) * 0.78).toFixed(3))
        : 0;

      if (map.getLayer(DRAPED_PRIMARY_FILL_ID)) {
        map.setPaintProperty(DRAPED_PRIMARY_FILL_ID, 'fill-opacity', [
          '*',
          ['coalesce', ['get', 'baseFillOpacity'], 1],
          primaryFillFactor,
        ]);
      }
      if (map.getLayer(DRAPED_PRIMARY_LINE_ID)) {
        map.setPaintProperty(
          DRAPED_PRIMARY_LINE_ID,
          'line-opacity',
          hasAutoRegencies ? lineAlpha * 0.9 : lineAlpha,
        );
      }
      if (map.getLayer(DRAPED_PRIMARY_SELECTED_ID)) {
        map.setPaintProperty(
          DRAPED_PRIMARY_SELECTED_ID,
          'line-opacity',
          geoLod.isGeographicActive && lineAlpha > 0.05 ? 0.94 : 0,
        );
      }

      if (map.getLayer(DRAPED_REGENCY_FILL_ID)) {
        map.setPaintProperty(DRAPED_REGENCY_FILL_ID, 'fill-opacity', [
          '*',
          ['coalesce', ['get', 'baseFillOpacity'], 1],
          regencyFillFactor,
        ]);
      }
      if (map.getLayer(DRAPED_REGENCY_LINE_ID)) {
        map.setPaintProperty(
          DRAPED_REGENCY_LINE_ID,
          'line-opacity',
          hasAutoRegencies ? lineAlpha * 0.72 : 0,
        );
      }

      // Sync Terrarium DEM Hillshade relief intensity
      if (map.getLayer(HILLSHADE_LAYER_ID)) {
        const showHillshade = geoLod.hillshadeOpacity > 0.01;
        map.setLayoutProperty(
          HILLSHADE_LAYER_ID,
          'visibility',
          showHillshade ? 'visible' : 'none',
        );
        if (showHillshade) {
          map.setPaintProperty(
            HILLSHADE_LAYER_ID,
            'hillshade-exaggeration',
            geoLod.hillshadeOpacity,
          );
        }
      }

      // Enable / disable real 3D Terrarium DEM mountain elevation relief in Terrain mode
      if (
        mapSurfaceMode === 'terrain' &&
        map.getSource(TERRARIUM_DEM_SOURCE_ID)
      ) {
        map.setTerrain({
          source: TERRARIUM_DEM_SOURCE_ID,
          exaggeration: 1.35,
        });
      } else if (map.getTerrain()) {
        map.setTerrain(null);
      }
    } catch {
      // Ignore transient style-reload race; styleEpoch re-triggers automatically
    }
  }, [
    styleEpoch,
    geoLod.drapedFillOpacity,
    geoLod.deckPolygonOpacity,
    geoLod.hillshadeOpacity,
    geoLod.isGeographicActive,
    shouldAutoRevealRegencies,
    drapedAutoRegencyGeoJson.features.length,
    mapSurfaceMode,
    webglSupported,
    force2DFallback,
    mapInstanceKey,
  ]);

  // Smooth camera transition with keyframe easing (easeTo for in-place pitch/bearing, flyTo for archipelago hops)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || flyToNonce === 0 || isShowcaseMode) return;

    // Reset idle orbit timer so programmatic camera flights are never interrupted
    forceImmediateOrbitRef.current = false;
    lastActivityTsRef.current = performance.now();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const currentCenter = map.getCenter();
    const fromCam: CameraViewState = {
      lng: currentCenter.lng,
      lat: currentCenter.lat,
      zoom: map.getZoom(),
      pitch: map.getPitch(),
      bearing: map.getBearing(),
    };

    const plan = planMapCameraTransition(fromCam, cameraViewState, {
      baseDurationMs: cameraTransitionDuration,
      prefersReducedMotion,
    });

    if (plan.mode === 'easeTo') {
      map.easeTo({
        center: [cameraViewState.lng, cameraViewState.lat],
        zoom: cameraViewState.zoom,
        pitch: cameraViewState.pitch,
        bearing: cameraViewState.bearing,
        duration: plan.duration,
        easing: plan.easing,
        essential: true,
      });
    } else {
      map.flyTo({
        center: [cameraViewState.lng, cameraViewState.lat],
        zoom: cameraViewState.zoom,
        pitch: cameraViewState.pitch,
        bearing: cameraViewState.bearing,
        duration: plan.duration,
        curve: plan.curve,
        easing: plan.easing,
        essential: true,
      });
    }
  }, [flyToNonce, isShowcaseMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Continuous 60 FPS documentary camera director for Showcase Mode (supports both Director's Cut & Atlas Audio)
  useEffect(() => {
    if (!isShowcaseMode || !webglSupported || force2DFallback) return undefined;

    let rafId: number | null = null;
    let disposed = false;
    let lastHandledSeek = showcaseRuntime.seekNonce;
    let lastHandledResume = showcaseRuntime.resumeNonce;
    let resumeFromCam: CameraViewState | null = null;
    let resumeStartMs = 0;
    const RESUME_BLEND_MS = 650;

    const resolveTargetCamera = (): CameraViewState | null => {
      if (showcaseRuntime.mode === 'directors-cut') {
        return showcaseRuntime.directorCamera;
      }
      return interpolateShowcaseCamera(showcaseRuntime.timeSec);
    };

    const applyShowcaseCamera = (cam: CameraViewState | null) => {
      const map = mapRef.current;
      if (!map || !cam || disposed) return;
      isOrbitFrameRef.current = true;
      try {
        map.jumpTo({
          center: [cam.lng, cam.lat],
          zoom: cam.zoom,
          pitch: cam.pitch,
          bearing: cam.bearing,
        });
      } catch {
        // Map may have been disposed during rapid route switch
      } finally {
        isOrbitFrameRef.current = false;
      }
    };

    // Snap cleanly to opening showcase frame immediately on entering Showcase Mode
    applyShowcaseCamera(resolveTargetCamera());

    let lastTickTs = performance.now();
    let orbitBearingOffset = 0;

    const tickShowcaseCamera = (now: number) => {
      if (disposed) return;
      const dtSec = Math.min(0.08, Math.max(0, (now - lastTickTs) / 1000));
      lastTickTs = now;
      const map = mapRef.current;
      if (map) {
        if (showcaseRuntime.seekNonce !== lastHandledSeek) {
          lastHandledSeek = showcaseRuntime.seekNonce;
          resumeFromCam = null;
          orbitBearingOffset = 0;
          applyShowcaseCamera(resolveTargetCamera());
        }

        if (showcaseRuntime.resumeNonce !== lastHandledResume) {
          lastHandledResume = showcaseRuntime.resumeNonce;
          const center = map.getCenter();
          resumeFromCam = {
            lng: center.lng,
            lat: center.lat,
            zoom: map.getZoom(),
            pitch: map.getPitch(),
            bearing: map.getBearing(),
          };
          resumeStartMs = now;
        }

        const isFinaleAutoOrbit =
          showcaseRuntime.mode === 'directors-cut' &&
          showcaseRuntime.directorOrbitActive &&
          !useTelemetryStore.getState().showcasePausedByUser;

        if (showcaseRuntime.isPlaying || isFinaleAutoOrbit) {
          const baseTarget = resolveTargetCamera();
          if (baseTarget) {
            let target = baseTarget;
            if (!showcaseRuntime.isPlaying && isFinaleAutoOrbit) {
              orbitBearingOffset = (orbitBearingOffset + 2.4 * dtSec) % 360;
              target = {
                ...baseTarget,
                bearing: baseTarget.bearing + orbitBearingOffset,
                pitch: Math.max(
                  38,
                  Math.min(54, baseTarget.pitch + Math.sin(now / 2600) * 1.4),
                ),
              };
            } else {
              orbitBearingOffset = 0;
            }

            if (resumeFromCam) {
              const progress = Math.min(1, (now - resumeStartMs) / RESUME_BLEND_MS);
              applyShowcaseCamera(blendCameraStates(resumeFromCam, target, progress));
              if (progress >= 1) {
                resumeFromCam = null;
              }
            } else {
              applyShowcaseCamera(target);
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(tickShowcaseCamera);
    };

    rafId = window.requestAnimationFrame(tickShowcaseCamera);
    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [isShowcaseMode, webglSupported, force2DFallback, mapInstanceKey]);

  // Cinematic idle auto-rotate camera orbit loop around Indonesia's archipelago center
  useEffect(() => {
    if (!webglSupported || force2DFallback) {
      orbitActiveRef.current = false;
      setIsAutoRotating(false);
      return undefined;
    }

    let rafId: number | null = null;
    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    const syncCurrentCameraOnce = () => {
      const map = mapRef.current;
      if (!map) return;
      const center = map.getCenter();
      syncCameraFromMap({
        lng: Number(center.lng.toFixed(3)),
        lat: Number(center.lat.toFixed(3)),
        zoom: Number(map.getZoom().toFixed(2)),
        pitch: Math.round(map.getPitch()),
        bearing: Math.round(map.getBearing()),
      });
    };

    const stopOrbit = (shouldSync = true) => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (orbitActiveRef.current) {
        orbitActiveRef.current = false;
        orbitOriginRef.current = null;
        setIsAutoRotating(false);
        if (shouldSync) syncCurrentCameraOnce();
      }
    };

    const canRunNow = (now: number): boolean => {
      const flags = orbitFlagsRef.current;
      const isIdle = now - lastActivityTsRef.current >= IDLE_AUTO_ROTATE_DELAY_MS;
      return shouldAutoRotateRun({
        enabled: flags.autoRotateEnabled,
        isIdle,
        isShowcaseMode: flags.isShowcaseMode,
        isStoryMode: flags.isStoryMode,
        isSearchOpen: flags.isSearchOpen,
        isMethodologyOpen: flags.isMethodologyOpen,
        isAnalyticsLabOpen: flags.isAnalyticsLabOpen,
        selectedRegionCode: flags.selectedRegionCode,
        isUserInteracting: isUserInteractingRef.current,
        isPageHidden: typeof document !== 'undefined' && document.hidden,
        prefersReducedMotion: reducedMotionQuery?.matches ?? false,
        forceImmediate: forceImmediateOrbitRef.current,
      });
    };

    const stepOrbit = (now: number) => {
      const map = mapRef.current;
      if (!map || !canRunNow(now)) {
        stopOrbit(true);
        return;
      }

      if (!orbitOriginRef.current) {
        const center = map.getCenter();
        orbitOriginRef.current = {
          lng: center.lng,
          lat: center.lat,
          bearing: map.getBearing(),
          pitch: map.getPitch(),
          zoom: map.getZoom(),
        };
        orbitStartTsRef.current = now;
        lastReadoutSyncTsRef.current = now;
      }

      const elapsedSec = (now - orbitStartTsRef.current) / 1000;
      const frame = computeIdleOrbitFrame(orbitOriginRef.current, elapsedSec);

      isOrbitFrameRef.current = true;
      try {
        map.jumpTo({
          center: [frame.lng, frame.lat],
          bearing: frame.bearing,
          pitch: frame.pitch,
        });
      } finally {
        isOrbitFrameRef.current = false;
      }

      // Gently update desktop camera telemetry readout at 2.5Hz without causing 60Hz React churn
      if (now - lastReadoutSyncTsRef.current >= 400) {
        lastReadoutSyncTsRef.current = now;
        syncCameraFromMap({
          lng: Number(frame.lng.toFixed(3)),
          lat: Number(frame.lat.toFixed(3)),
          zoom: Number(map.getZoom().toFixed(2)),
          pitch: Math.round(frame.pitch),
          bearing: Math.round(frame.bearing),
        });
      }

      rafId = window.requestAnimationFrame(stepOrbit);
    };

    const evaluateAndMaybeStart = () => {
      const now = performance.now();
      if (!canRunNow(now)) {
        if (orbitActiveRef.current) stopOrbit(true);
        return;
      }
      if (!orbitActiveRef.current && mapRef.current) {
        orbitActiveRef.current = true;
        orbitOriginRef.current = null;
        setIsAutoRotating(true);
        rafId = window.requestAnimationFrame(stepOrbit);
      }
    };

    const handleKeyDown = () => {
      forceImmediateOrbitRef.current = false;
      lastActivityTsRef.current = performance.now();
      if (orbitActiveRef.current) stopOrbit(true);
    };

    const handleVisibilityChange = () => {
      if (document.hidden && orbitActiveRef.current) {
        stopOrbit(false);
      } else if (!document.hidden) {
        lastActivityTsRef.current = performance.now();
      }
    };

    // Immediate evaluation (handles explicit user toggle-on cleanly) + lightweight 400ms idle poll
    evaluateAndMaybeStart();
    const idleCheckTimer = window.setInterval(evaluateAndMaybeStart, 400);
    window.addEventListener('keydown', handleKeyDown, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(idleCheckTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      stopOrbit(false);
    };
  }, [
    webglSupported,
    force2DFallback,
    mapInstanceKey,
    autoRotateEnabled,
    isShowcaseMode,
    isStoryMode,
    isSearchOpen,
    isMethodologyOpen,
    isAnalyticsLabOpen,
    selectedRegionCode,
    syncCameraFromMap,
  ]);

  // Memoize core Deck.gl layers WITHOUT hoveredRegionCode so mousemove runs at 60 FPS with 0 attribute rebuilds!
  const baseLayers = useMemo<Layer[]>(() => {
    const isExtruded = vizMode === 'extrusion' || vizMode === 'bivariate';
    const isProjected = isProjectedYear(activeYear);
    const maxElevation = spatialLevel === 'province' ? 112000 : 68000;
    const baseElevation = spatialLevel === 'province' ? 3800 : 2200;

    const extrusionScale = geoLod.extrusionScale;
    const deckOpacity = geoLod.deckPolygonOpacity;
    const showDeckPolygons = deckOpacity > 0.05;

    const transitionProfile = getExtrusionTransitionConfig(
      extrusionScale < 0.99 ? 'zoom-lod' : 'metric-or-year',
    );

    const computeElevation = (code: string): number => {
      if (!isExtruded || extrusionScale <= 0.001) return 0;
      const rec = recordMap.get(code);
      if (!rec) return 0;
      const val = getMetricValue(rec, primaryMetricId, activeYear);
      if (!Number.isFinite(val)) return 0;

      const dimmed =
        (quadrantMatchSet && !quadrantMatchSet.has(code)) ||
        (highlightSet && !highlightSet.has(code)) ||
        (legendMatchSet && !legendMatchSet.has(code)) ||
        (binMatchSet && !binMatchSet.has(code));

      const ratio = valueToPerceptualRatio(val, primaryStats);
      if (!Number.isFinite(ratio)) return 0;
      const height = (baseElevation + Math.pow(ratio, 1.08) * maxElevation) * extrusionScale;
      return dimmed ? height * 0.22 : height;
    };

    const layers: Layer[] = [];

    // Subtle geographic graticule fades smoothly as you zoom into city/street level
    const graticuleOpacity = geoLod.isGeographicActive
      ? Math.max(0, Math.min(1, (7.0 - liveZoom) / 1.5))
      : 1;
    if (graticuleOpacity > 0.04) {
      layers.push(
        new PathLayer<GraticuleLine>({
          id: 'nusantara-graticule',
          data: GRATICULE_LINES,
          pickable: false,
          widthUnits: 'pixels',
          getPath: (d) => d.path,
          getColor: (d): RGBA =>
            d.isEquator
              ? isProjected
                ? [180, 83, 9, Math.round(145 * graticuleOpacity)]
                : [184, 101, 43, Math.round(132 * graticuleOpacity)]
              : [17, 17, 17, Math.round(22 * graticuleOpacity)],
          getWidth: (d) => (d.isEquator ? 1.4 : 0.75),
          updateTriggers: {
            getColor: [isProjected, Math.round(graticuleOpacity * 20)],
          },
        }),
      );
    }

    // Macro 3D Deck.gl polygons smoothly cross-fade out at zoom 5.6..7.0 so native Voyager roads/rivers/buildings shine cleanly
    if (showDeckPolygons) {
      const haloFillAlpha = Math.round(
        (vizMode === 'flow' ? 220 : 235) * deckOpacity,
      );
      const haloLineAlpha = Math.round((isProjected ? 72 : 68) * deckOpacity);

      layers.push(
        new GeoJsonLayer<RegionGeoFeature['properties']>({
          id: `nusantara-coast-halo-${spatialLevel}`,
          data: geoData as unknown as GeoJSON.FeatureCollection,
          pickable: false,
          stroked: true,
          filled: true,
          extruded: false,
          lineWidthMinPixels: spatialLevel === 'province' ? 2.2 : 1.4,
          getFillColor: (): RGBA =>
            vizMode === 'flow'
              ? [232, 228, 220, haloFillAlpha]
              : [235, 231, 223, haloFillAlpha],
          getLineColor: (): RGBA =>
            isProjected
              ? [180, 83, 9, haloLineAlpha]
              : [120, 113, 108, haloLineAlpha],
          updateTriggers: {
            getFillColor: [vizMode, haloFillAlpha],
            getLineColor: [isProjected, haloLineAlpha],
          },
        }),
      );

      const binKey = activeDistributionBin
        ? `${activeDistributionBin.start}-${activeDistributionBin.end}`
        : '';

      const scaleAlpha = (baseAlpha: number) =>
        Math.max(0, Math.min(255, Math.round(baseAlpha * deckOpacity)));

      layers.push(
        new GeoJsonLayer<RegionGeoFeature['properties']>({
          id: `nusantara-regions-${spatialLevel}-${vizMode}`,
          data: (isExtruded
            ? extrusionGeoData
            : geoData) as unknown as GeoJSON.FeatureCollection,
          pickable: deckOpacity > 0.08,
          autoHighlight: deckOpacity > 0.08,
          highlightColor: [17, 17, 17, Math.round(36 * deckOpacity)],
          stroked: true,
          filled: true,
          extruded: isExtruded && extrusionScale > 0.01,
          wireframe: false,
          material: {
            ambient: 0.42,
            diffuse: 0.72,
            shininess: 32,
            specularColor: [248, 244, 238],
          },
          transitions: {
            getElevation: {
              duration: transitionProfile.elevationDuration,
              easing: transitionProfile.elevationEasing,
            },
            getFillColor: {
              duration: transitionProfile.colorDuration,
              easing: transitionProfile.colorEasing,
            },
          },
          lineWidthMinPixels: spatialLevel === 'province' ? 1.2 : 0.7,
          getFillColor: (f): RGBA => {
            const code = f.properties?.bpsCode ?? '';
            const rec = recordMap.get(code);
            const isSelected = selectedRegionCode === code;
            const dimmed =
              (quadrantMatchSet && !quadrantMatchSet.has(code)) ||
              (highlightSet && !highlightSet.has(code)) ||
              (legendMatchSet && !legendMatchSet.has(code)) ||
              (binMatchSet && !binMatchSet.has(code));

            if (isSelected) return [184, 101, 43, scaleAlpha(252)];

            if (vizMode === 'flow') {
              if (highlightSet?.has(code) || hubCodesSet.has(code)) {
                return [209, 198, 184, scaleAlpha(246)];
              }
              return [229, 225, 217, scaleAlpha(232)];
            }

            if (!rec) {
              return [
                NO_DATA_RGBA[0],
                NO_DATA_RGBA[1],
                NO_DATA_RGBA[2],
                scaleAlpha(NO_DATA_RGBA[3]),
              ];
            }

            if (vizMode === 'bivariate') {
              const pVal = getMetricValue(rec, primaryMetricId, activeYear);
              const sVal = getMetricValue(rec, secondaryMetricId, activeYear);
              if (!Number.isFinite(pVal) || !Number.isFinite(sVal)) {
                return [
                  NO_DATA_RGBA[0],
                  NO_DATA_RGBA[1],
                  NO_DATA_RGBA[2],
                  scaleAlpha(dimmed ? 48 : 210),
                ];
              }
              const pRatio = valueToPerceptualRatio(pVal, primaryStats);
              const sRatio = valueToPerceptualRatio(sVal, secondaryStats);
              return getBivariateCellRgba(
                pRatio,
                sRatio,
                secondaryIndicator.polarity,
                scaleAlpha(dimmed ? 46 : 244),
              );
            }

            const val = getMetricValue(rec, primaryMetricId, activeYear);
            if (!Number.isFinite(val)) {
              return [
                NO_DATA_RGBA[0],
                NO_DATA_RGBA[1],
                NO_DATA_RGBA[2],
                scaleAlpha(dimmed ? 48 : 210),
              ];
            }
            return valueToRgba(
              val,
              primaryStats.min,
              primaryStats.max,
              primaryIndicator.polarity,
              scaleAlpha(dimmed ? 46 : 244),
              primaryStats,
              colorScaleMode,
            );
          },
          getLineColor: (f): RGBA => {
            const code = f.properties?.bpsCode ?? '';
            if (selectedRegionCode === code) return [17, 17, 17, scaleAlpha(255)];
            if (highlightSet?.has(code)) return [184, 101, 43, scaleAlpha(250)];
            if (legendMatchSet?.has(code) || binMatchSet?.has(code)) {
              return [17, 17, 17, scaleAlpha(225)];
            }
            if (quadrantMatchSet?.has(code)) return [5, 150, 105, scaleAlpha(230)];
            if (isProjected) {
              return spatialLevel === 'province'
                ? [255, 251, 245, scaleAlpha(215)]
                : [255, 251, 245, scaleAlpha(175)];
            }
            return spatialLevel === 'province'
              ? [255, 255, 255, scaleAlpha(210)]
              : [255, 255, 255, scaleAlpha(165)];
          },
          getElevation: (f): number => computeElevation(f.properties?.bpsCode ?? ''),
          updateTriggers: {
            getFillColor: [
              vizMode,
              colorScaleMode,
              activeYear,
              primaryMetricId,
              secondaryMetricId,
              selectedRegionCode,
              activeQuadrantFilter,
              highlightedCodes.join(','),
              activeLegendTiers.join(','),
              hoveredLegendTier,
              activeBivariateCells.join(','),
              hoveredBivariateCell,
              binKey,
              arcCategoryFilter,
              geoLod.deckFillAlpha,
            ],
            getLineColor: [
              activeYear,
              selectedRegionCode,
              activeQuadrantFilter,
              highlightedCodes.join(','),
              activeLegendTiers.join(','),
              hoveredLegendTier,
              activeBivariateCells.join(','),
              hoveredBivariateCell,
              binKey,
              geoLod.deckFillAlpha,
            ],
            getElevation: [
              vizMode,
              activeYear,
              primaryMetricId,
              activeQuadrantFilter,
              highlightedCodes.join(','),
              activeLegendTiers.join(','),
              hoveredLegendTier,
              activeBivariateCells.join(','),
              hoveredBivariateCell,
              binKey,
              extrusionScale,
            ],
          },
          onHover: (info) => {
            if (deckOpacity <= 0.08) return;
            const code = info.object?.properties?.bpsCode ?? null;
            if (code !== lastHoveredCodeRef.current) {
              lastHoveredCodeRef.current = code;
              setHoveredRegion(code);
            }
            if (code) {
              const rec = recordMap.get(code);
              if (rec) {
                setTooltip({
                  x: info.x,
                  y: info.y,
                  kind: 'region',
                  region: rec,
                });
              }
            } else {
              setTooltip((prev) => (prev?.kind === 'region' ? null : prev));
            }
          },
          onClick: (info) => {
            if (deckOpacity <= 0.08) return;
            const code = info.object?.properties?.bpsCode;
            if (code) {
              selectRegion(code, false);
            }
          },
        }),
      );
    }

    // Strategic hub anchor points + Connectivity Arcs in Flow mode (including Custom Corridor Sandbox arc)
    if (vizMode === 'flow' && visibleArcs.length > 0) {
      layers.push(
        new ScatterplotLayer<StrategicHubMarker>({
          id: 'nusantara-strategic-hubs',
          data: STRATEGIC_HUB_MARKERS,
          pickable: false,
          stroked: true,
          filled: true,
          radiusUnits: 'pixels',
          getPosition: (d) => d.position,
          getRadius: 4.5,
          getFillColor: [245, 158, 11, 225],
          getLineColor: [255, 255, 255, 185],
          lineWidthMinPixels: 1,
        }),
        new ArcLayer<ConnectivityArc>({
          id: 'nusantara-connectivity-arcs',
          data: visibleArcs,
          pickable: true,
          greatCircle: false,
          getSourcePosition: (d) => d.originCoords,
          getTargetPosition: (d) => d.destCoords,
          getSourceColor: (d): RGBA =>
            d.id.startsWith('custom-corridor-')
              ? [184, 101, 43, 255]
              : [245, 158, 11, 245],
          getTargetColor: (d): RGBA =>
            d.id.startsWith('custom-corridor-')
              ? [5, 150, 105, 255]
              : [16, 185, 129, 245],
          getWidth: (d) =>
            d.id.startsWith('custom-corridor-')
              ? 6.5
              : 1.8 + (d.volume / 100) * 5.2,
          getHeight: 0.42,
          widthUnits: 'pixels',
          onHover: (info) => {
            if (info.object) {
              setTooltip({
                x: info.x,
                y: info.y,
                kind: 'arc',
                arc: info.object,
              });
            } else {
              setTooltip((prev) => (prev?.kind === 'arc' ? null : prev));
            }
          },
        }),
      );
    }

    // Selected region target beacon ring
    const selectedRec = selectedRegionCode ? recordMap.get(selectedRegionCode) : null;
    if (selectedRec) {
      const z = computeElevation(selectedRec.bpsCode) + (extrusionScale > 0.05 ? 2500 : 120);
      layers.push(
        new ScatterplotLayer<{ position: [number, number, number] }>({
          id: 'nusantara-selected-beacon',
          data: [{ position: [selectedRec.centroid[0], selectedRec.centroid[1], z] }],
          pickable: false,
          stroked: true,
          filled: false,
          radiusUnits: 'pixels',
          getPosition: (d) => d.position,
          getRadius: 15,
          getLineColor: [17, 17, 17, 235],
          lineWidthMinPixels: 2.2,
        }),
      );
    }

    // 3D Showcase / Story Spotlight Callout Pins with vertical leader lines
    if ((isShowcaseMode || isStoryMode) && highlightedCodes.length > 0) {
      const stemHeight = (spatialLevel === 'province' ? 56000 : 38000) * Math.max(0.25, extrusionScale);
      const callouts: CalloutPinItem[] = [];
      for (const code of highlightedCodes.slice(0, 5)) {
        const rec = recordMap.get(code);
        if (!rec) continue;
        const baseZ = computeElevation(code);
        const pVal = getMetricValue(rec, primaryMetricId, activeYear);
        let metricTag = `${formatMetricValue(pVal, primaryIndicator)} ${primaryIndicator.unit}`;
        if (vizMode === 'bivariate') {
          const sVal = getMetricValue(rec, secondaryMetricId, activeYear);
          metricTag = `${formatMetricValue(pVal, primaryIndicator)} · ${secondaryIndicator.shortLabel} ${formatMetricValue(sVal, secondaryIndicator)}`;
        }
        callouts.push({
          bpsCode: code,
          label: `${shortenCalloutName(rec.name).toUpperCase()} · ${metricTag}`,
          basePos: [rec.centroid[0], rec.centroid[1], baseZ + 1200],
          topPos: [rec.centroid[0], rec.centroid[1], baseZ + stemHeight],
          labelPos: [rec.centroid[0], rec.centroid[1], baseZ + stemHeight + 8000 * Math.max(0.25, extrusionScale)],
        });
      }

      if (callouts.length > 0) {
        layers.push(
          new LineLayer<CalloutPinItem>({
            id: 'nusantara-callout-stems',
            data: callouts,
            pickable: false,
            widthUnits: 'pixels',
            getSourcePosition: (d) => d.basePos,
            getTargetPosition: (d) => d.topPos,
            getColor: isProjected ? [180, 83, 9, 235] : [17, 17, 17, 225],
            getWidth: 1.8,
          }),
          new ScatterplotLayer<CalloutPinItem>({
            id: 'nusantara-callout-anchors',
            data: callouts,
            pickable: false,
            stroked: true,
            filled: true,
            radiusUnits: 'pixels',
            getPosition: (d) => d.basePos,
            getRadius: 4.2,
            getFillColor: isProjected ? [180, 83, 9, 255] : [184, 101, 43, 255],
            getLineColor: [255, 255, 255, 245],
            lineWidthMinPixels: 1.4,
          }),
          new TextLayer<CalloutPinItem>({
            id: 'nusantara-callout-badges',
            data: callouts,
            pickable: false,
            fontFamily: 'JetBrains Mono, monospace',
            fontWeight: 600,
            characterSet: 'auto',
            sizeUnits: 'pixels',
            background: true,
            backgroundPadding: [7, 3, 7, 3],
            getBackgroundColor: [255, 255, 255, 246],
            getBorderColor: isProjected ? [180, 83, 9, 220] : [17, 17, 17, 210],
            getBorderWidth: 1,
            getPosition: (d) => d.labelPos,
            getText: (d) => d.label,
            getSize: 10.5,
            getColor: [17, 17, 17, 255],
            getTextAnchor: 'middle',
            getAlignmentBaseline: 'bottom',
          }),
        );
      }
    }

    // Curated anti-collision sea, equator, and archipelago reference labels
    // Automatically step back at zoom >= 6.8 in Geographic mode so local Voyager city/district labels stay crystal clear
    const showMacroAtlasLabels =
      showAtlasLabels && (!geoLod.isGeographicActive || liveZoom < 6.8);
    if (showMacroAtlasLabels) {
      const labelElevation =
        isExtruded && extrusionScale > 0.05
          ? (spatialLevel === 'province' ? 128000 : 82000) * extrusionScale
          : 0;
      layers.push(
        new TextLayer<AtlasLabel>({
          id: 'nusantara-atlas-labels',
          data: NUSANTARA_ATLAS_LABELS,
          pickable: false,
          fontFamily: 'Space Grotesk, Plus Jakarta Sans, sans-serif',
          fontWeight: 600,
          characterSet: 'auto',
          fontSettings: { sdf: true },
          background: true,
          backgroundPadding: [5, 2, 5, 2],
          getBackgroundColor: (d): RGBA =>
            d.kind === 'island' ? [255, 255, 255, 228] : [0, 0, 0, 0],
          outlineWidth: 2.5,
          outlineColor: [242, 239, 233, 235],
          sizeUnits: 'pixels',
          getPosition: (d) =>
            d.kind === 'island'
              ? [d.position[0], d.position[1], labelElevation]
              : [d.position[0], d.position[1], 1400],
          getText: (d) => d.text,
          getSize: (d) => d.size,
          getColor: (d): RGBA => {
            if (d.kind === 'equator') {
              return isProjected
                ? [180, 83, 9, 210]
                : [184, 101, 43, 200];
            }
            if (d.kind === 'island') {
              return [17, 17, 17, 242];
            }
            return [102, 102, 110, 185];
          },
          getTextAnchor: 'middle',
          getAlignmentBaseline: 'center',
          updateTriggers: {
            getPosition: [isExtruded, spatialLevel, extrusionScale],
            getColor: [isProjected],
          },
        }),
      );
    }

    return layers;
  }, [
    geoData,
    extrusionGeoData,
    spatialLevel,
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
    highlightedCodes,
    highlightSet,
    activeLegendTiers,
    hoveredLegendTier,
    activeBivariateCells,
    hoveredBivariateCell,
    activeDistributionBin,
    legendMatchSet,
    binMatchSet,
    activeQuadrantFilter,
    quadrantMatchSet,
    visibleArcs,
    hubCodesSet,
    arcCategoryFilter,
    recordMap,
    selectRegion,
    setHoveredRegion,
    showAtlasLabels,
    isShowcaseMode,
    isStoryMode,
    geoLod.extrusionScale,
    geoLod.deckPolygonOpacity,
    geoLod.deckFillAlpha,
    geoLod.isGeographicActive,
    liveZoom,
  ]);

  // Lightweight dynamic overlay sync: appends hover beacon, animated spotlight radar pulses,
  // and streaming 3D maritime/energy photons WITHOUT EVER rebuilding the heavy GeoJsonLayer!
  const animClockSecRef = useRef(0);
  const dynamicOverlayDepsRef = useRef({
    baseLayers,
    hoveredRegionCode,
    selectedRegionCode,
    recordMap,
    regencyRecordMap,
    highlightedCodes,
    visibleArcs,
    vizMode,
    isShowcaseMode,
    isStoryMode,
    activeYear,
    spatialLevel,
    primaryMetricId,
    primaryStats,
    extrusionScale: geoLod.extrusionScale,
  });
  dynamicOverlayDepsRef.current = {
    baseLayers,
    hoveredRegionCode,
    selectedRegionCode,
    recordMap,
    regencyRecordMap,
    highlightedCodes,
    visibleArcs,
    vizMode,
    isShowcaseMode,
    isStoryMode,
    activeYear,
    spatialLevel,
    primaryMetricId,
    primaryStats,
    extrusionScale: geoLod.extrusionScale,
  };

  const pushDynamicOverlayLayers = useCallback((elapsedSec: number) => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const deps = dynamicOverlayDepsRef.current;
    const extras: Layer[] = [];
    const isProjected = isProjectedYear(deps.activeYear);

    // 1. Expanding concentric radar pulse rings on spotlighted regions in Showcase / Story mode
    if ((deps.isShowcaseMode || deps.isStoryMode) && deps.highlightedCodes.length > 0) {
      const isExtruded = deps.vizMode === 'extrusion' || deps.vizMode === 'bivariate';
      const maxElevation = deps.spatialLevel === 'province' ? 112000 : 68000;
      const baseElevation = deps.spatialLevel === 'province' ? 3800 : 2200;

      interface PulseRingDatum {
        position: [number, number, number];
        radius: number;
        color: RGBA;
      }

      const pulseData: PulseRingDatum[] = [];
      const baseRgb: [number, number, number] = isProjected
        ? [180, 83, 9]
        : [184, 101, 43];

      for (let i = 0; i < Math.min(5, deps.highlightedCodes.length); i++) {
        const rec = deps.recordMap.get(deps.highlightedCodes[i]);
        if (!rec) continue;
        let baseZ = 1800 * Math.max(0.1, deps.extrusionScale);
        if (isExtruded && deps.extrusionScale > 0.01) {
          const val = getMetricValue(rec, deps.primaryMetricId, deps.activeYear);
          const ratio = Number.isFinite(val)
            ? valueToPerceptualRatio(val, deps.primaryStats)
            : 0;
          if (Number.isFinite(ratio)) {
            baseZ =
              (baseElevation + Math.pow(ratio, 1.08) * maxElevation) *
                deps.extrusionScale +
              2200 * deps.extrusionScale;
          }
        }

        // Two staggered concentric rings per spotlighted region
        for (let ringIdx = 0; ringIdx < 2; ringIdx++) {
          const phase = (elapsedSec * 0.58 + i * 0.17 + ringIdx * 0.5) % 1;
          const sample = computeRadarPulseRing(phase, 6, 30);
          pulseData.push({
            position: [rec.centroid[0], rec.centroid[1], baseZ],
            radius: sample.radius,
            color: [baseRgb[0], baseRgb[1], baseRgb[2], sample.alpha],
          });
        }
      }

      if (pulseData.length > 0) {
        extras.push(
          new ScatterplotLayer<PulseRingDatum>({
            id: 'nusantara-spotlight-radar-pulses',
            data: pulseData,
            pickable: false,
            stroked: true,
            filled: false,
            radiusUnits: 'pixels',
            lineWidthUnits: 'pixels',
            getPosition: (d) => d.position,
            getRadius: (d) => d.radius,
            getLineColor: (d) => d.color,
            getLineWidth: 2,
          }),
        );
      }
    }

    // 2. Streaming luminous cargo/energy photons gliding along 3D Flow Arcs
    if (deps.vizMode === 'flow' && deps.visibleArcs.length > 0) {
      const photons = buildFlowArcPhotons(deps.visibleArcs, elapsedSec, 2);
      if (photons.length > 0) {
        extras.push(
          new ScatterplotLayer<ArcPhotonSample>({
            id: 'nusantara-arc-photon-halos',
            data: photons,
            pickable: false,
            stroked: false,
            filled: true,
            radiusUnits: 'pixels',
            getPosition: (d) => d.position,
            getRadius: (d) => d.radius * 2.15,
            getFillColor: (d): RGBA => [
              d.color[0],
              d.color[1],
              d.color[2],
              Math.round(d.color[3] * 0.28),
            ],
          }),
          new ScatterplotLayer<ArcPhotonSample>({
            id: 'nusantara-arc-photons',
            data: photons,
            pickable: false,
            stroked: false,
            filled: true,
            radiusUnits: 'pixels',
            getPosition: (d) => d.position,
            getRadius: (d) => d.radius,
            getFillColor: (d): RGBA => [255, 252, 240, d.color[3]],
          }),
        );
      }
    }

    // 3. Lightweight hover beacon ring
    const hoveredRec =
      deps.hoveredRegionCode && deps.hoveredRegionCode !== deps.selectedRegionCode
        ? (deps.recordMap.get(deps.hoveredRegionCode) ??
          deps.regencyRecordMap.get(deps.hoveredRegionCode) ??
          null)
        : null;
    if (hoveredRec) {
      extras.push(
        new ScatterplotLayer<{ position: [number, number, number] }>({
          id: 'nusantara-hover-beacon',
          data: [
            {
              position: [
                hoveredRec.centroid[0],
                hoveredRec.centroid[1],
                deps.extrusionScale > 0.05 ? 16000 * deps.extrusionScale : 80,
              ],
            },
          ],
          pickable: false,
          stroked: true,
          filled: false,
          radiusUnits: 'pixels',
          getPosition: (d) => d.position,
          getRadius: 11,
          getLineColor: [184, 101, 43, 240],
          lineWidthMinPixels: 2.2,
        }),
      );
    }

    overlay.setProps({
      layers: extras.length > 0 ? [...deps.baseLayers, ...extras] : deps.baseLayers,
    });
  }, []);

  useEffect(() => {
    pushDynamicOverlayLayers(animClockSecRef.current);
  }, [
    baseLayers,
    hoveredRegionCode,
    selectedRegionCode,
    recordMap,
    regencyRecordMap,
    mapInstanceKey,
    pushDynamicOverlayLayers,
  ]);

  // Run lightweight ~25Hz pulse animation loop ONLY when Flow Arcs or Showcase/Story spotlights are visible
  const hasAnimatedOverlay =
    (vizMode === 'flow' && visibleArcs.length > 0) ||
    ((isShowcaseMode || isStoryMode) && highlightedCodes.length > 0);

  useEffect(() => {
    if (!hasAnimatedOverlay || !webglSupported || force2DFallback) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return undefined;

    let rafId: number | null = null;
    let lastPaintMs = 0;
    const startMs = performance.now();

    const stepOverlay = (now: number) => {
      if (now - lastPaintMs >= 65) {
        lastPaintMs = now;
        const elapsedSec = (now - startMs) / 1000;
        animClockSecRef.current = elapsedSec;
        pushDynamicOverlayLayers(elapsedSec);
      }
      rafId = window.requestAnimationFrame(stepOverlay);
    };

    rafId = window.requestAnimationFrame(stepOverlay);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [hasAnimatedOverlay, webglSupported, force2DFallback, mapInstanceKey, pushDynamicOverlayLayers]);

  const handleZoomBy = useCallback((delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    forceImmediateOrbitRef.current = false;
    lastActivityTsRef.current = performance.now();
    const targetZoom = Math.max(3.4, Math.min(16.0, map.getZoom() + delta));
    map.zoomTo(targetZoom, {
      duration: 320,
      easing: zoomStepEasing,
    });
  }, []);

  const handleToggleAutoRotate = useCallback(() => {
    const currentlyEnabled = useTelemetryStore.getState().autoRotateEnabled;
    if (!currentlyEnabled) {
      forceImmediateOrbitRef.current = true;
      lastActivityTsRef.current = performance.now();
    } else {
      forceImmediateOrbitRef.current = false;
    }
    toggleAutoRotate();
  }, [toggleAutoRotate]);

  const handleToggleTerrainMode = useCallback(() => {
    const current = useTelemetryStore.getState().mapSurfaceMode;
    setMapSurfaceMode(current === 'terrain' ? 'auto' : 'terrain');
  }, [setMapSurfaceMode]);

  // Register Studio Export HD map snapshot handler with automatic anti-blank vector fallback
  useEffect(() => {
    if (!onRegisterCapture) return;
    onRegisterCapture(() => {
      const state = useTelemetryStore.getState();
      const container = containerRef.current;

      if (container && webglSupported && !force2DFallback && !mapInitError) {
        try {
          const canvases = Array.from(container.querySelectorAll('canvas')).filter(
            (c) => c.width > 0 && c.height > 0,
          );
          if (canvases.length > 0) {
            const width = canvases[0].width;
            const height = canvases[0].height;
            const out = document.createElement('canvas');
            out.width = width;
            out.height = height;
            const ctx = out.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#F2EFE9';
              ctx.fillRect(0, 0, width, height);
              for (const c of canvases) {
                ctx.drawImage(c, 0, 0, width, height);
              }
              if (!isCanvasMostlyBlank(out)) {
                return out.toDataURL('image/png');
              }
            }
          }
        } catch {
          // Fall through to guaranteed vector choropleth fallback
        }
      }

      return renderFallbackMapDataUrl({
        spatialLevel: state.spatialLevel,
        metricId: state.primaryMetricId,
        year: state.activeYear,
        colorScaleMode: state.colorScaleMode,
        selectedRegionCode: state.selectedRegionCode,
      });
    });
  }, [onRegisterCapture, webglSupported, force2DFallback, mapInitError]);

  const liveCameraReadout = useMemo<CameraViewState>(
    () => ({
      ...cameraViewState,
      zoom: liveZoom,
    }),
    [cameraViewState, liveZoom],
  );

  if (!webglSupported || force2DFallback || mapInitError) {
    return (
      <WebGLFallback
        reason={
          mapInitError
            ? 'Mode 2D Ringan (WebGL tidak tersedia)'
            : !webglSupported
              ? 'Mode 2D Ringan (Browser tanpa WebGL2)'
              : 'Mode Peta Vektor 2D Ringan'
        }
        canRestore3D={webglSupported && !mapInitError}
        onRestore3D={() => setForce2DFallback(false)}
      />
    );
  }

  return (
    <div
      data-testid="map-canvas-3d"
      data-viz-mode={vizMode}
      data-color-scale={colorScaleMode}
      data-spatial-level={spatialLevel}
      data-surface-mode={mapSurfaceMode}
      data-lod-tier={geoLod.tier}
      data-zoom={liveZoom.toFixed(2)}
      data-year={activeYear}
      data-horizon={isProjectedYear(activeYear) ? 'projected' : 'historical'}
      data-auto-rotate={
        isAutoRotating ? 'orbiting' : autoRotateEnabled ? 'idle-wait' : 'off'
      }
      onMouseLeave={() => {
        if (lastHoveredCodeRef.current !== null) {
          lastHoveredCodeRef.current = null;
          setHoveredRegion(null);
        }
        setTooltip(null);
      }}
      className="relative h-full w-full overflow-hidden bg-[#F2EFE9]"
    >
      {/* Dedicated empty mount div for MapLibre WebGL canvas */}
      <div ref={containerRef} className="h-full w-full cursor-crosshair" />

      {/* Subtle Warm Alabaster Editorial Vignette framing the Indonesian Archipelago */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{
          background:
            'radial-gradient(ellipse 88% 82% at 54% 52%, rgba(255, 255, 255, 0) 60%, rgba(220, 214, 203, 0.36) 100%)',
        }}
      />

      {contextLost && (
        <WebGLRecoveryModal
          onRestore3D={() => {
            setContextLost(false);
            setMapInstanceKey((k) => k + 1);
          }}
          onUse2D={() => {
            setContextLost(false);
            setForce2DFallback(true);
          }}
        />
      )}

      {!isStoryMode && !isShowcaseMode && (
        <MapZoomToolbar
          cameraViewState={liveCameraReadout}
          isAnalyticsLabOpen={isAnalyticsLabOpen}
          isRegionDrawerOpen={Boolean(selectedRegionCode)}
          showAtlasLabels={showAtlasLabels}
          autoRotateEnabled={autoRotateEnabled}
          isAutoRotating={isAutoRotating}
          mapSurfaceMode={mapSurfaceMode}
          lodTier={geoLod.tier}
          onZoomBy={handleZoomBy}
          onTogglePitch3D={togglePitch3D}
          onResetCamera={resetCamera}
          onToggleAutoRotate={handleToggleAutoRotate}
          onToggleAtlasLabels={() => setShowAtlasLabels((v) => !v)}
          onToggleTerrainMode={handleToggleTerrainMode}
          onSwitchTo2D={() => setForce2DFallback(true)}
        />
      )}

      <MapTooltip
        data={tooltip}
        records={shouldAutoRevealRegencies ? [...records, ...regencyRecords] : records}
        vizMode={vizMode}
        colorScaleMode={colorScaleMode}
        activeYear={activeYear}
        primaryMetricId={primaryMetricId}
        secondaryMetricId={secondaryMetricId}
        primaryStats={primaryStats}
        secondaryStats={secondaryStats}
      />
    </div>
  );
}
