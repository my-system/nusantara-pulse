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
import type { CameraViewState, ConnectivityArc } from '../../types/telemetry';
import { MapTooltip, type HoverTooltipData } from './MapTooltip';
import { MapZoomToolbar } from './MapZoomToolbar';
import { WebGLFallback } from './WebGLFallback';
import { WebGLRecoveryModal } from './WebGLRecoveryModal';
import {
  DARK_VECTOR_BASEMAP_URL,
  GRATICULE_LINES,
  STUDIO_LIGHTING_EFFECT,
  buildLocalDarkStyle,
  detectWebGL2Support,
  patchCartoBasemapStyle,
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

type PatchedBasemapStyle = ReturnType<typeof patchCartoBasemapStyle>;
let cachedPatchedBasemapStyle: PatchedBasemapStyle | null = null;
let basemapPreloadPromise: Promise<PatchedBasemapStyle | null> | null = null;

function cloneBasemapStyle(style: PatchedBasemapStyle): PatchedBasemapStyle {
  try {
    return structuredClone(style);
  } catch {
    return style;
  }
}

export function preloadBasemapStyle(
  timeoutMs = 5000,
): Promise<PatchedBasemapStyle | null> {
  if (cachedPatchedBasemapStyle) {
    return Promise.resolve(cachedPatchedBasemapStyle);
  }
  if (!basemapPreloadPromise) {
    basemapPreloadPromise = (async () => {
      const abortController = new AbortController();
      const timeoutId = window.setTimeout(() => abortController.abort(), timeoutMs);
      try {
        const res = await fetch(DARK_VECTOR_BASEMAP_URL, {
          signal: abortController.signal,
        });
        const styleJson = res.ok ? await res.json() : null;
        if (styleJson && styleJson.version === 8) {
          cachedPatchedBasemapStyle = patchCartoBasemapStyle(styleJson);
          return cachedPatchedBasemapStyle;
        }
      } catch {
        // Offline / blocked fallback uses buildLocalDarkStyle()
      } finally {
        window.clearTimeout(timeoutId);
      }
      if (!cachedPatchedBasemapStyle) {
        basemapPreloadPromise = null;
      }
      return null;
    })();
  }
  return basemapPreloadPromise;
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
}

export function MapCanvas3D({ onRegisterCapture }: MapCanvas3DProps = {}) {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const vizMode = useTelemetryStore((s) => s.vizMode);
  const colorScaleMode = useTelemetryStore((s) => s.colorScaleMode);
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
  const resetCamera = useTelemetryStore((s) => s.resetCamera);
  const togglePitch3D = useTelemetryStore((s) => s.togglePitch3D);
  const syncCameraFromMap = useTelemetryStore((s) => s.syncCameraFromMap);
  const setForce2DFallback = useTelemetryStore((s) => s.setForce2DFallback);
  const toggleAutoRotate = useTelemetryStore((s) => s.toggleAutoRotate);

  const [webglSupported] = useState<boolean>(() => detectWebGL2Support());
  const [contextLost, setContextLost] = useState(false);
  const [mapInitError, setMapInitError] = useState<string | null>(null);
  const [mapInstanceKey, setMapInstanceKey] = useState(0);
  const [showAtlasLabels, setShowAtlasLabels] = useState(true);
  const [isAutoRotating, setIsAutoRotating] = useState(false);
  const [tooltip, setTooltip] = useState<HoverTooltipData | null>(null);
  const [geoData, setGeoData] = useState<RegionFeatureCollection>(() =>
    getImmediateGeo(spatialLevel),
  );

  // Filtered geometry for 3D extrusion so offshore micro-islets stay crisp & flat on the coastal glow layer
  const extrusionGeoData = useMemo(
    () => buildExtrusionGeo(geoData, spatialLevel),
    [geoData, spatialLevel],
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const lastHoveredCodeRef = useRef<string | null>(null);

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

  const records = useMemo(() => getRecordsByLevel(spatialLevel), [spatialLevel]);
  const recordMap = useMemo(
    () => new Map(records.map((r) => [r.bpsCode, r])),
    [records],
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
    if (arcCategoryFilter === 'all') return CONNECTIVITY_ARCS;
    return CONNECTIVITY_ARCS.filter((a) => a.category === arcCategoryFilter);
  }, [vizMode, arcCategoryFilter]);

  const hubCodesSet = useMemo(() => {
    const s = new Set<string>();
    for (const a of visibleArcs) {
      s.add(a.originCode);
      s.add(a.destCode);
    }
    return s;
  }, [visibleArcs]);

  // Mount MapLibre GL JS + Deck.gl MapboxOverlay once
  useEffect(() => {
    if (!webglSupported || force2DFallback || !containerRef.current) return;

    let isDisposed = false;
    let map: maplibregl.Map | null = null;
    let overlay: MapboxOverlay | null = null;

    try {
      const initialCam = useTelemetryStore.getState().cameraViewState;
      const initialStyle = cachedPatchedBasemapStyle
        ? cloneBasemapStyle(cachedPatchedBasemapStyle)
        : buildLocalDarkStyle();
      map = new maplibregl.Map({
        container: containerRef.current,
        style: initialStyle,
        center: [initialCam.lng, initialCam.lat],
        zoom: initialCam.zoom,
        pitch: initialCam.pitch,
        bearing: initialCam.bearing,
        maxPitch: 68,
        minZoom: 3.4,
        maxZoom: 11.5,
        attributionControl: false,
        canvasContextAttributes: {
          antialias: true,
          preserveDrawingBuffer: true,
        },
      });

      map.addControl(
        new maplibregl.AttributionControl({
          compact: true,
          customAttribution: 'Nusantara Pulse 3D · Batas Wilayah BIG/BPS',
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

      // Load real dark cartographic basemap (ASEAN & ocean context) with clean offline fallback
      if (!cachedPatchedBasemapStyle) {
        void preloadBasemapStyle(3000).then((patchedStyle) => {
          if (!isDisposed && map && patchedStyle) {
            map.setStyle(cloneBasemapStyle(patchedStyle));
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

      const handleMoveEnd = () => {
        if (!map || isOrbitFrameRef.current) return;
        const center = map.getCenter();
        syncCameraFromMap({
          lng: Number(center.lng.toFixed(3)),
          lat: Number(center.lat.toFixed(3)),
          zoom: Number(map.getZoom().toFixed(2)),
          pitch: Math.round(map.getPitch()),
          bearing: Math.round(map.getBearing()),
        });
      };
      map.on('moveend', handleMoveEnd);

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
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);
        canvas.removeEventListener('pointerdown', markGestureStart);
        canvas.removeEventListener('pointerup', markGestureEnd);
        canvas.removeEventListener('pointercancel', markGestureEnd);
        canvas.removeEventListener('touchstart', markGestureStart);
        canvas.removeEventListener('touchend', markGestureEnd);
        canvas.removeEventListener('wheel', markTransientActivity);
        map?.off('moveend', handleMoveEnd);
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

  // Smooth camera flyTo when store triggers navigation (non-Showcase modes; Showcase uses continuous spline)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || flyToNonce === 0 || isShowcaseMode) return;

    // Reset idle orbit timer so programmatic camera flights are never interrupted
    forceImmediateOrbitRef.current = false;
    lastActivityTsRef.current = performance.now();

    map.flyTo({
      center: [cameraViewState.lng, cameraViewState.lat],
      zoom: cameraViewState.zoom,
      pitch: cameraViewState.pitch,
      bearing: cameraViewState.bearing,
      duration: cameraTransitionDuration,
      essential: true,
    });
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
                pitch: Math.max(38, Math.min(54, baseTarget.pitch + Math.sin(now / 2600) * 1.4)),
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

    const computeElevation = (code: string): number => {
      if (!isExtruded) return 0;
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
      const height = baseElevation + Math.pow(ratio, 1.08) * maxElevation;
      return dimmed ? height * 0.22 : height;
    };

    const graticuleLayer = new PathLayer<GraticuleLine>({
      id: 'nusantara-graticule',
      data: GRATICULE_LINES,
      pickable: false,
      widthUnits: 'pixels',
      getPath: (d) => d.path,
      getColor: (d): RGBA =>
        d.isEquator
          ? isProjected
            ? [180, 83, 9, 145]
            : [184, 101, 43, 132]
          : [17, 17, 17, 22],
      getWidth: (d) => (d.isEquator ? 1.4 : 0.75),
    });

    const coastalHaloLayer = new GeoJsonLayer<RegionGeoFeature['properties']>({
      id: `nusantara-coast-halo-${spatialLevel}`,
      data: geoData as unknown as GeoJSON.FeatureCollection,
      pickable: false,
      stroked: true,
      filled: true,
      extruded: false,
      lineWidthMinPixels: spatialLevel === 'province' ? 2.2 : 1.4,
      getFillColor: (): RGBA =>
        vizMode === 'flow' ? [232, 228, 220, 220] : [235, 231, 223, 235],
      getLineColor: (): RGBA =>
        isProjected ? [180, 83, 9, 72] : [120, 113, 108, 68],
      updateTriggers: {
        getFillColor: [vizMode],
        getLineColor: [isProjected],
      },
    });

    const binKey = activeDistributionBin
      ? `${activeDistributionBin.start}-${activeDistributionBin.end}`
      : '';

    const geoLayer = new GeoJsonLayer<RegionGeoFeature['properties']>({
      id: `nusantara-regions-${spatialLevel}-${vizMode}`,
      data: (isExtruded
        ? extrusionGeoData
        : geoData) as unknown as GeoJSON.FeatureCollection,
      pickable: true,
      autoHighlight: true,
      highlightColor: [17, 17, 17, 36],
      stroked: true,
      filled: true,
      extruded: isExtruded,
      wireframe: false,
      material: {
        ambient: 0.42,
        diffuse: 0.72,
        shininess: 32,
        specularColor: [248, 244, 238],
      },
      transitions: {
        getElevation: {
          duration: 820,
          easing: (t: number) => 1 - Math.pow(1 - t, 3),
        },
        getFillColor: {
          duration: 620,
          easing: (t: number) => 1 - Math.pow(1 - t, 3),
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

        if (isSelected) return [184, 101, 43, 252];

        if (vizMode === 'flow') {
          if (highlightSet?.has(code) || hubCodesSet.has(code)) {
            return [209, 198, 184, 246];
          }
          return [229, 225, 217, 232];
        }

        if (!rec) return NO_DATA_RGBA;

        if (vizMode === 'bivariate') {
          const pVal = getMetricValue(rec, primaryMetricId, activeYear);
          const sVal = getMetricValue(rec, secondaryMetricId, activeYear);
          if (!Number.isFinite(pVal) || !Number.isFinite(sVal)) {
            return [NO_DATA_RGBA[0], NO_DATA_RGBA[1], NO_DATA_RGBA[2], dimmed ? 48 : 210];
          }
          const pRatio = valueToPerceptualRatio(pVal, primaryStats);
          const sRatio = valueToPerceptualRatio(sVal, secondaryStats);
          return getBivariateCellRgba(
            pRatio,
            sRatio,
            secondaryIndicator.polarity,
            dimmed ? 46 : 244,
          );
        }

        const val = getMetricValue(rec, primaryMetricId, activeYear);
        if (!Number.isFinite(val)) {
          return [NO_DATA_RGBA[0], NO_DATA_RGBA[1], NO_DATA_RGBA[2], dimmed ? 48 : 210];
        }
        return valueToRgba(
          val,
          primaryStats.min,
          primaryStats.max,
          primaryIndicator.polarity,
          dimmed ? 46 : 244,
          primaryStats,
          colorScaleMode,
        );
      },
      getLineColor: (f): RGBA => {
        const code = f.properties?.bpsCode ?? '';
        if (selectedRegionCode === code) return [17, 17, 17, 255];
        if (highlightSet?.has(code)) return [184, 101, 43, 250];
        if (legendMatchSet?.has(code) || binMatchSet?.has(code)) {
          return [17, 17, 17, 225];
        }
        if (quadrantMatchSet?.has(code)) return [5, 150, 105, 230];
        if (isProjected) {
          return spatialLevel === 'province'
            ? [255, 251, 245, 215]
            : [255, 251, 245, 175];
        }
        return spatialLevel === 'province'
          ? [255, 255, 255, 210]
          : [255, 255, 255, 165];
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
        ],
      },
      onHover: (info) => {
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
        const code = info.object?.properties?.bpsCode;
        if (code) {
          selectRegion(code, false);
        }
      },
    });

    const layers: Layer[] = [graticuleLayer, coastalHaloLayer, geoLayer];

    // Strategic hub anchor points + Connectivity Arcs in Flow mode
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
          getSourceColor: [245, 158, 11, 245],
          getTargetColor: [16, 185, 129, 245],
          getWidth: (d) => 1.8 + (d.volume / 100) * 5.2,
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
      const z = computeElevation(selectedRec.bpsCode) + 2500;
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
      const stemHeight = spatialLevel === 'province' ? 56000 : 38000;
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
          labelPos: [rec.centroid[0], rec.centroid[1], baseZ + stemHeight + 8000],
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
    if (showAtlasLabels) {
      const labelElevation = isExtruded
        ? spatialLevel === 'province'
          ? 128000
          : 82000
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
            getPosition: [isExtruded, spatialLevel],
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
  ]);

  // Lightweight dynamic overlay sync: appends hover beacon, animated spotlight radar pulses,
  // and streaming 3D maritime/energy photons WITHOUT EVER rebuilding the heavy GeoJsonLayer!
  const animClockSecRef = useRef(0);
  const dynamicOverlayDepsRef = useRef({
    baseLayers,
    hoveredRegionCode,
    selectedRegionCode,
    recordMap,
    highlightedCodes,
    visibleArcs,
    vizMode,
    isShowcaseMode,
    isStoryMode,
    activeYear,
    spatialLevel,
    primaryMetricId,
    primaryStats,
  });
  dynamicOverlayDepsRef.current = {
    baseLayers,
    hoveredRegionCode,
    selectedRegionCode,
    recordMap,
    highlightedCodes,
    visibleArcs,
    vizMode,
    isShowcaseMode,
    isStoryMode,
    activeYear,
    spatialLevel,
    primaryMetricId,
    primaryStats,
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
        let baseZ = 1800;
        if (isExtruded) {
          const val = getMetricValue(rec, deps.primaryMetricId, deps.activeYear);
          const ratio = Number.isFinite(val)
            ? valueToPerceptualRatio(val, deps.primaryStats)
            : 0;
          if (Number.isFinite(ratio)) {
            baseZ = baseElevation + Math.pow(ratio, 1.08) * maxElevation + 2200;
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
        ? deps.recordMap.get(deps.hoveredRegionCode)
        : null;
    if (hoveredRec) {
      extras.push(
        new ScatterplotLayer<{ position: [number, number, number] }>({
          id: 'nusantara-hover-beacon',
          data: [{ position: [hoveredRec.centroid[0], hoveredRec.centroid[1], 16000] }],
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
    map.zoomTo(map.getZoom() + delta, { duration: 280 });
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
          cameraViewState={cameraViewState}
          isAnalyticsLabOpen={isAnalyticsLabOpen}
          showAtlasLabels={showAtlasLabels}
          autoRotateEnabled={autoRotateEnabled}
          isAutoRotating={isAutoRotating}
          onZoomBy={handleZoomBy}
          onTogglePitch3D={togglePitch3D}
          onResetCamera={resetCamera}
          onToggleAutoRotate={handleToggleAutoRotate}
          onToggleAtlasLabels={() => setShowAtlasLabels((v) => !v)}
          onSwitchTo2D={() => setForce2DFallback(true)}
        />
      )}

      <MapTooltip
        data={tooltip}
        records={records}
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
