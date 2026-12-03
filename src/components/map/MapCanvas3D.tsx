import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {
  AmbientLight,
  DirectionalLight,
  LightingEffect,
} from '@deck.gl/core';
import { MapboxOverlay } from '@deck.gl/mapbox';
import {
  ArcLayer,
  GeoJsonLayer,
  PathLayer,
  ScatterplotLayer,
  TextLayer,
} from '@deck.gl/layers';
import {
  AlertTriangle,
  Box,
  Compass,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Tag,
} from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import {
  getImmediateGeo,
  getRecordsByLevel,
  loadIndonesiaGeo,
  type RegionFeatureCollection,
  type RegionGeoFeature,
} from '../../data/indonesiaGeo';
import { getIndicator, isProjectedYear } from '../../data/indicators';
import { CONNECTIVITY_ARCS } from '../../data/connectivityArcs';
import {
  classifyQuadrants,
  computeRegionStats,
  getMetricValue,
} from '../../engine/analyticsEngine';
import {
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
  buildLegendScale,
  getMatchingTierCodes,
} from '../../utils/legendHelpers';
import type { ConnectivityArc } from '../../types/telemetry';
import { MapTooltip, type HoverTooltipData } from './MapTooltip';
import { WebGLFallback } from './WebGLFallback';

// Point MapLibre GL JS directly to its self-contained ESM worker so Vite dev & prod load with 0 worker errors
if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl(maplibreWorkerUrl);
}

// Balanced 3-light studio rig: rich saturated colors on top faces with crisp sculptural bevel shading
const STUDIO_LIGHTING_EFFECT = new LightingEffect({
  ambientLight: new AmbientLight({
    color: [185, 210, 245],
    intensity: 0.68,
  }),
  keyLight: new DirectionalLight({
    color: [255, 248, 236],
    intensity: 1.05,
    direction: [-1.4, -2.2, -2.8],
  }),
  rimLight: new DirectionalLight({
    color: [72, 188, 245],
    intensity: 0.45,
    direction: [2.4, 1.2, -1.4],
  }),
});

const DARK_VECTOR_BASEMAP_URL =
  'https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json';

interface GraticuleLine {
  path: [number, number][];
  isEquator: boolean;
}

const GRATICULE_LINES: GraticuleLine[] = (() => {
  const lines: GraticuleLine[] = [];
  for (let lng = 90; lng <= 150; lng += 5) {
    lines.push({
      path: [
        [lng, -18],
        [lng, 14],
      ],
      isEquator: false,
    });
  }
  for (let lat = -15; lat <= 10; lat += 5) {
    lines.push({
      path: [
        [88, lat],
        [152, lat],
      ],
      isEquator: lat === 0,
    });
  }
  return lines;
})();

function detectWebGL2Support(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch {
    return false;
  }
}

function buildLocalDarkStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    name: 'Nusantara Dark Technical Cartography',
    sources: {},
    layers: [
      {
        id: 'ocean-bg',
        type: 'background',
        paint: {
          'background-color': '#050914',
        },
      },
    ],
  };
}

export function MapCanvas3D() {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const vizMode = useTelemetryStore((s) => s.vizMode);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);
  const secondaryMetricId = useTelemetryStore((s) => s.secondaryMetricId);
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const hoveredRegionCode = useTelemetryStore((s) => s.hoveredRegionCode);
  const highlightedCodes = useTelemetryStore((s) => s.highlightedCodes);
  const activeLegendTiers = useTelemetryStore((s) => s.activeLegendTiers);
  const hoveredLegendTier = useTelemetryStore((s) => s.hoveredLegendTier);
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
  const force2DFallback = useTelemetryStore((s) => s.force2DFallback);

  const selectRegion = useTelemetryStore((s) => s.selectRegion);
  const setHoveredRegion = useTelemetryStore((s) => s.setHoveredRegion);
  const resetCamera = useTelemetryStore((s) => s.resetCamera);
  const togglePitch3D = useTelemetryStore((s) => s.togglePitch3D);
  const syncCameraFromMap = useTelemetryStore((s) => s.syncCameraFromMap);
  const setForce2DFallback = useTelemetryStore((s) => s.setForce2DFallback);

  const [webglSupported] = useState<boolean>(() => detectWebGL2Support());
  const [contextLost, setContextLost] = useState(false);
  const [mapInitError, setMapInitError] = useState<string | null>(null);
  const [mapInstanceKey, setMapInstanceKey] = useState(0);
  const [showAtlasLabels, setShowAtlasLabels] = useState(true);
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

  const quadrantMatchSet = useMemo(() => {
    if (!activeQuadrantFilter) return null;
    const indX = getIndicator(scatterXMetricId);
    const indY = getIndicator(scatterYMetricId);
    const classified = classifyQuadrants(
      records,
      scatterXMetricId,
      scatterYMetricId,
      activeYear,
      indX.polarity,
      indY.polarity,
    );
    return new Set(
      classified.points
        .filter((p) => p.quadrant === activeQuadrantFilter)
        .map((p) => p.record.bpsCode),
    );
  }, [activeQuadrantFilter, records, scatterXMetricId, scatterYMetricId, activeYear]);

  const highlightSet = useMemo(
    () => (highlightedCodes.length > 0 ? new Set(highlightedCodes) : null),
    [highlightedCodes],
  );

  const legendMatchSet = useMemo(() => {
    if (
      vizMode === 'flow' ||
      (activeLegendTiers.length === 0 && hoveredLegendTier === null)
    ) {
      return null;
    }
    const activeColorInd =
      vizMode === 'bivariate' ? secondaryIndicator : primaryIndicator;
    const activeColorStats =
      vizMode === 'bivariate' ? secondaryStats : primaryStats;
    const tiers = buildLegendScale(
      records,
      activeColorInd.id,
      activeYear,
      activeColorInd.polarity,
      activeColorStats,
    );
    return getMatchingTierCodes(tiers, activeLegendTiers, hoveredLegendTier);
  }, [
    vizMode,
    activeLegendTiers,
    hoveredLegendTier,
    records,
    primaryIndicator,
    secondaryIndicator,
    primaryStats,
    secondaryStats,
    activeYear,
  ]);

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
      map = new maplibregl.Map({
        container: containerRef.current,
        style: buildLocalDarkStyle(),
        center: [initialCam.lng, initialCam.lat],
        zoom: initialCam.zoom,
        pitch: initialCam.pitch,
        bearing: initialCam.bearing,
        maxPitch: 68,
        minZoom: 3.4,
        maxZoom: 11.5,
        attributionControl: false,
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

      // Load real dark cartographic basemap (showing surrounding ASEAN & ocean context) with clean offline fallback
      const abortController = new AbortController();
      const timeoutId = window.setTimeout(() => abortController.abort(), 3000);
      fetch(DARK_VECTOR_BASEMAP_URL, { signal: abortController.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((styleJson) => {
          window.clearTimeout(timeoutId);
          if (!isDisposed && map && styleJson && styleJson.version === 8) {
            // Harmonize basemap palette with deep #050914 abyssal ocean and crisp #0F1A2E neighbor landmasses
            const rawLayers = Array.isArray(styleJson.layers) ? styleJson.layers : [];
            styleJson.layers = rawLayers
              .filter((lyr: { type?: string }) => lyr.type !== 'symbol')
              .map((lyr: { id?: string; type?: string; paint?: Record<string, unknown> }) => {
                const paint = lyr.paint ? { ...lyr.paint } : undefined;
                if (lyr.type === 'background' && paint) {
                  paint['background-color'] = '#050914';
                }
                if (lyr.id === 'water' && paint && 'fill-color' in paint) {
                  paint['fill-color'] = '#050914';
                }
                if (
                  (lyr.id === 'landcover' ||
                    lyr.id === 'landuse' ||
                    lyr.id === 'park' ||
                    lyr.id === 'land') &&
                  paint &&
                  'fill-color' in paint
                ) {
                  paint['fill-color'] = '#0E182B';
                }
                if (lyr.id?.includes('boundary') && paint && 'line-color' in paint) {
                  paint['line-color'] = '#23385A';
                }
                return paint ? { ...lyr, paint } : lyr;
              });
            map.setStyle(styleJson);
          }
        })
        .catch(() => {
          window.clearTimeout(timeoutId);
          // Stay cleanly on local dark ocean + graticule style if offline
        });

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
      map.on('moveend', handleMoveEnd);

      return () => {
        isDisposed = true;
        abortController.abort();
        window.clearTimeout(timeoutId);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);
        map?.off('moveend', handleMoveEnd);
        if (overlay && map) {
          try {
            map.removeControl(overlay as unknown as maplibregl.IControl);
          } catch {
            // ignore cleanup errors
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

  // Smooth camera flyTo when store triggers navigation
  useEffect(() => {
    const map = mapRef.current;
    if (!map || flyToNonce === 0) return;

    map.flyTo({
      center: [cameraViewState.lng, cameraViewState.lat],
      zoom: cameraViewState.zoom,
      pitch: cameraViewState.pitch,
      bearing: cameraViewState.bearing,
      duration: cameraTransitionDuration,
      essential: true,
    });
  }, [flyToNonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // Update Deck.gl layers whenever data or visualization state changes
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const isExtruded = vizMode === 'extrusion' || vizMode === 'bivariate';
    const isProjected = isProjectedYear(activeYear);
    const colorMetricId =
      vizMode === 'bivariate' ? secondaryMetricId : primaryMetricId;
    const colorInd =
      vizMode === 'bivariate' ? secondaryIndicator : primaryIndicator;
    const colorStats =
      vizMode === 'bivariate' ? secondaryStats : primaryStats;

    // Refined architectural relief scale keeps straits open & coastlines sculptural
    const maxElevation = spatialLevel === 'province' ? 112000 : 68000;
    const baseElevation = spatialLevel === 'province' ? 3800 : 2200;

    const graticuleLayer = new PathLayer<GraticuleLine>({
      id: 'nusantara-graticule',
      data: GRATICULE_LINES,
      pickable: false,
      widthUnits: 'pixels',
      getPath: (d) => d.path,
      getColor: (d): RGBA =>
        d.isEquator
          ? isProjected
            ? [186, 132, 42, 165]
            : [20, 148, 184, 155]
          : [22, 39, 68, 105],
      getWidth: (d) => (d.isEquator ? 1.5 : 0.75),
    });

    // Luminous flat coastal footprint layer: keeps 100% of micro-islets (Natuna, Raja Ampat, Mentawai, Sangihe)
    // anchored cleanly to the ocean with a subtle bathymetric shelf glow
    const coastalHaloLayer = new GeoJsonLayer<RegionGeoFeature['properties']>({
      id: `nusantara-coast-halo-${spatialLevel}`,
      data: geoData as unknown as GeoJSON.FeatureCollection,
      pickable: false,
      stroked: true,
      filled: true,
      extruded: false,
      lineWidthMinPixels: spatialLevel === 'province' ? 2.6 : 1.6,
      getFillColor: (): RGBA =>
        vizMode === 'flow' ? [12, 24, 46, 200] : [13, 30, 56, 225],
      getLineColor: (): RGBA =>
        isProjected ? [245, 158, 11, 72] : [14, 165, 233, 78],
      updateTriggers: {
        getFillColor: [vizMode],
        getLineColor: [isProjected],
      },
    });

    const geoLayer = new GeoJsonLayer<RegionGeoFeature['properties']>({
      id: `nusantara-regions-${spatialLevel}-${vizMode}`,
      data: (isExtruded
        ? extrusionGeoData
        : geoData) as unknown as GeoJSON.FeatureCollection,
      pickable: true,
      stroked: true,
      filled: true,
      extruded: isExtruded,
      wireframe: false,
      material: {
        ambient: 0.36,
        diffuse: 0.68,
        shininess: 36,
        specularColor: [55, 110, 155],
      },
      lineWidthMinPixels: spatialLevel === 'province' ? 1.15 : 0.65,
      getFillColor: (f): RGBA => {
        const code = f.properties?.bpsCode ?? '';
        const rec = recordMap.get(code);
        const isSelected = selectedRegionCode === code;
        const isHovered = hoveredRegionCode === code;
        const dimmed =
          (quadrantMatchSet && !quadrantMatchSet.has(code)) ||
          (highlightSet && !highlightSet.has(code)) ||
          (legendMatchSet && !legendMatchSet.has(code));

        if (isSelected) return [56, 224, 248, 252];
        if (isHovered) return [251, 191, 36, 248];

        if (vizMode === 'flow') {
          if (highlightSet?.has(code) || hubCodesSet.has(code)) {
            return [28, 62, 108, 238];
          }
          return [16, 28, 52, 212];
        }

        if (!rec) return [18, 32, 58, 190];
        const val = getMetricValue(rec, colorMetricId, activeYear);
        return valueToRgba(
          val,
          colorStats.min,
          colorStats.max,
          colorInd.polarity,
          dimmed ? 46 : 238,
          colorStats,
        );
      },
      getLineColor: (f): RGBA => {
        const code = f.properties?.bpsCode ?? '';
        if (selectedRegionCode === code) return [255, 255, 255, 255];
        if (hoveredRegionCode === code) return [251, 191, 36, 255];
        if (highlightSet?.has(code)) return [34, 211, 238, 245];
        if (legendMatchSet?.has(code)) return [240, 249, 255, 230];
        if (quadrantMatchSet?.has(code)) return [52, 211, 153, 220];
        if (isProjected) {
          return spatialLevel === 'province'
            ? [226, 172, 82, 195]
            : [188, 142, 68, 168];
        }
        return spatialLevel === 'province'
          ? [125, 178, 224, 185]
          : [88, 132, 175, 155];
      },
      getElevation: (f): number => {
        if (!isExtruded) return 0;
        const code = f.properties?.bpsCode ?? '';
        const rec = recordMap.get(code);
        if (!rec) return baseElevation;

        const dimmed =
          (quadrantMatchSet && !quadrantMatchSet.has(code)) ||
          (highlightSet && !highlightSet.has(code)) ||
          (legendMatchSet && !legendMatchSet.has(code));

        const val = getMetricValue(rec, primaryMetricId, activeYear);
        const ratio = valueToPerceptualRatio(val, primaryStats);
        const height = baseElevation + Math.pow(ratio, 1.08) * maxElevation;
        return dimmed ? height * 0.22 : height;
      },
      updateTriggers: {
        getFillColor: [
          vizMode,
          activeYear,
          primaryMetricId,
          secondaryMetricId,
          selectedRegionCode,
          hoveredRegionCode,
          activeQuadrantFilter,
          highlightedCodes.join(','),
          activeLegendTiers.join(','),
          hoveredLegendTier,
          arcCategoryFilter,
        ],
        getLineColor: [
          activeYear,
          selectedRegionCode,
          hoveredRegionCode,
          activeQuadrantFilter,
          highlightedCodes.join(','),
          activeLegendTiers.join(','),
          hoveredLegendTier,
        ],
        getElevation: [
          vizMode,
          activeYear,
          primaryMetricId,
          activeQuadrantFilter,
          highlightedCodes.join(','),
          activeLegendTiers.join(','),
          hoveredLegendTier,
        ],
      },
      onHover: (info) => {
        const code = info.object?.properties?.bpsCode ?? null;
        if (code) {
          setHoveredRegion(code);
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
          setHoveredRegion(null);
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

    const layers: Array<
      | PathLayer<GraticuleLine>
      | GeoJsonLayer<RegionGeoFeature['properties']>
      | ArcLayer<ConnectivityArc>
      | ScatterplotLayer<StrategicHubMarker>
      | ScatterplotLayer<{ position: [number, number] }>
      | TextLayer<AtlasLabel>
    > = [graticuleLayer, coastalHaloLayer, geoLayer];

    // Subtle strategic hub anchor points in Flow mode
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
          getFillColor: [245, 158, 11, 220],
          getLineColor: [255, 255, 255, 180],
          lineWidthMinPixels: 1,
        }),
        new ArcLayer<ConnectivityArc>({
          id: 'nusantara-connectivity-arcs',
          data: visibleArcs,
          pickable: true,
          greatCircle: false,
          getSourcePosition: (d) => d.originCoords,
          getTargetPosition: (d) => d.destCoords,
          getSourceColor: [245, 158, 11, 245], // Amber #F59E0B
          getTargetColor: [16, 185, 129, 245], // Emerald #10B981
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
      layers.push(
        new ScatterplotLayer<{ position: [number, number] }>({
          id: 'nusantara-selected-beacon',
          data: [{ position: selectedRec.centroid }],
          pickable: false,
          stroked: true,
          filled: false,
          radiusUnits: 'pixels',
          getPosition: (d) => d.position,
          getRadius: 15,
          getLineColor: [34, 211, 238, 220],
          lineWidthMinPixels: 2,
        }),
      );
    }

    // Curated sea, equator, and archipelago reference labels (stable layer ID avoids SDF rebuilds)
    if (showAtlasLabels) {
      const labelElevation = isExtruded
        ? spatialLevel === 'province'
          ? 124000
          : 78000
        : 0;
      layers.push(
        new TextLayer<AtlasLabel>({
          id: 'nusantara-atlas-labels',
          data: NUSANTARA_ATLAS_LABELS,
          pickable: false,
          fontFamily: 'Inter, system-ui, sans-serif',
          fontWeight: 600,
          characterSet: 'auto',
          fontSettings: { sdf: true },
          outlineWidth: 3.5,
          outlineColor: [5, 10, 20, 235],
          sizeUnits: 'pixels',
          getPosition: (d) =>
            d.kind === 'island'
              ? [d.position[0], d.position[1], labelElevation]
              : [d.position[0], d.position[1], 1500],
          getText: (d) => d.text,
          getSize: (d) => d.size,
          getColor: (d): RGBA => {
            if (d.kind === 'equator') {
              return isProjected
                ? [245, 180, 72, 175]
                : [56, 189, 248, 165];
            }
            if (d.kind === 'island') {
              return [226, 238, 250, 215];
            }
            return [116, 152, 192, 132];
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

    overlay.setProps({ layers });
  }, [
    geoData,
    extrusionGeoData,
    spatialLevel,
    vizMode,
    activeYear,
    primaryMetricId,
    secondaryMetricId,
    primaryIndicator,
    secondaryIndicator,
    primaryStats,
    secondaryStats,
    selectedRegionCode,
    hoveredRegionCode,
    highlightedCodes,
    highlightSet,
    activeLegendTiers,
    hoveredLegendTier,
    legendMatchSet,
    activeQuadrantFilter,
    quadrantMatchSet,
    visibleArcs,
    hubCodesSet,
    arcCategoryFilter,
    recordMap,
    selectRegion,
    setHoveredRegion,
    force2DFallback,
    mapInstanceKey,
    showAtlasLabels,
  ]);

  const handleZoomBy = useCallback((delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.zoomTo(map.getZoom() + delta, { duration: 280 });
  }, []);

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
      data-spatial-level={spatialLevel}
      data-year={activeYear}
      data-horizon={isProjectedYear(activeYear) ? 'projected' : 'historical'}
      className="relative h-full w-full overflow-hidden bg-[#050914]"
    >
      {/* Dedicated empty mount div for MapLibre WebGL canvas */}
      <div ref={containerRef} className="h-full w-full cursor-crosshair" />

      {/* Subtle Atmospheric Oceanic Vignette framing the Indonesian Archipelago */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{
          background:
            'radial-gradient(ellipse 84% 78% at 54% 52%, rgba(6, 182, 212, 0.04) 0%, rgba(5, 9, 20, 0) 58%, rgba(3, 6, 14, 0.62) 100%)',
        }}
      />

      {/* WebGL Context Lost Recovery Overlay */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060A12]/85 p-4"
        >
          <div className="hud-panel max-w-md rounded-xl p-6 text-center">
            <AlertTriangle className="mx-auto h-9 w-9 text-amber-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-100">
              Konteks GPU WebGL Terputus
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Driver grafis perangkat melakukan reset memori. Anda dapat
              memulihkan kanvas 3D atau beralih ke peta vektor 2D ringan tanpa
              kehilangan data analisis.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setContextLost(false);
                  setMapInstanceKey((k) => k + 1);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Pulihkan Kanvas 3D
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextLost(false);
                  setForce2DFallback(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500"
              >
                <Layers className="h-3.5 w-3.5" />
                Gunakan Mode 2D Ringan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Camera & View Controls (Bottom-Right) */}
      {!isStoryMode && !isShowcaseMode && (
        <div
          className={`fixed right-3 z-20 flex flex-col items-end gap-2 transition-all duration-200 md:right-4 ${
            isAnalyticsLabOpen ? 'bottom-[348px] hidden md:flex' : 'bottom-16 md:bottom-10'
          }`}
        >
          <div className="hud-panel flex flex-col overflow-hidden rounded-lg">
            <button
              type="button"
              onClick={() => handleZoomBy(0.8)}
              aria-label="Perbesar peta"
              title="Perbesar peta"
              className="flex h-11 w-11 items-center justify-center border-b border-slate-800/80 text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-cyan-300 md:h-9 md:w-9"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomBy(-0.8)}
              aria-label="Perkecil peta"
              title="Perkecil peta"
              className="flex h-11 w-11 items-center justify-center border-b border-slate-800/80 text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-cyan-300 md:h-9 md:w-9"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={togglePitch3D}
              aria-label="Ubah sudut kamera 2D dan 3D"
              title="Toggle 2D / 3D Pitch"
              className="flex h-11 w-11 items-center justify-center border-b border-slate-800/80 text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-cyan-300 md:h-9 md:w-9"
            >
              <Box className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={resetCamera}
              aria-label="Reset pandangan kamera Nusantara"
              title="Reset View Nusantara"
              className="flex h-11 w-11 items-center justify-center border-b border-slate-800/80 text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-cyan-300 md:h-9 md:w-9"
            >
              <Compass className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowAtlasLabels((v) => !v)}
              aria-pressed={showAtlasLabels}
              aria-label={showAtlasLabels ? 'Sembunyikan label peta' : 'Tampilkan label peta'}
              title={showAtlasLabels ? 'Sembunyikan Label Peta' : 'Tampilkan Label Peta'}
              className={`flex h-11 w-11 items-center justify-center border-b border-slate-800/80 transition-colors hover:bg-slate-800/70 md:h-9 md:w-9 ${
                showAtlasLabels
                  ? 'text-cyan-300'
                  : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              <Tag className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setForce2DFallback(true)}
              aria-label="Beralih ke mode 2D ringan"
              title="Mode Peta 2D Ringan (Tanpa WebGL)"
              className="flex h-11 w-11 items-center justify-center text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-amber-300 md:h-9 md:w-9"
            >
              <Layers className="h-4 w-4" />
            </button>
          </div>

          {/* Monospace Camera Telemetry Readout (Desktop) */}
          <div className="hud-panel hidden rounded-md px-2.5 py-1 font-mono text-[10px] text-slate-400 tabular-nums md:block">
            {cameraViewState.lat.toFixed(2)}° / {cameraViewState.lng.toFixed(2)}° · Z{' '}
            {cameraViewState.zoom.toFixed(1)} · P {Math.round(cameraViewState.pitch)}°
          </div>
        </div>
      )}

      <MapTooltip
        data={tooltip}
        vizMode={vizMode}
        activeYear={activeYear}
        primaryMetricId={primaryMetricId}
        secondaryMetricId={secondaryMetricId}
      />
    </div>
  );
}
