import { useEffect, useMemo, useState } from 'react';
import { Layers, RotateCcw } from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import {
  getImmediateGeo,
  getRecordsByLevel,
  loadIndonesiaGeo,
  type RegionFeatureCollection,
  type RegionGeometry,
} from '../../data/indonesiaGeo';
import { getIndicator } from '../../data/indicators';
import { CONNECTIVITY_ARCS } from '../../data/connectivityArcs';
import {
  computeRegionStats,
  getMetricValue,
} from '../../engine/analyticsEngine';
import {
  NO_DATA_CSS,
  getBivariateCellRgba,
  rgbaToCss,
  valueToPerceptualRatio,
  valueToRgba,
} from '../../utils/colorScales';
import { computeActiveRegionFilterSets } from '../../utils/regionFilterSets';
import { MapTooltip, type HoverTooltipData } from './MapTooltip';

// Equirectangular projection bounds covering Indonesia (94E..142E, 7N..12S)
const MIN_LNG = 94.0;
const MAX_LNG = 142.2;
const MIN_LAT = -12.0;
const MAX_LAT = 7.0;
const SVG_W = 1200;
const SVG_H = 520;

function project([lng, lat]: [number, number]): [number, number] {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * SVG_W;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * SVG_H;
  return [x, y];
}

function ringToPath(ring: number[][]): string {
  return (
    ring
      .map((coord, i) => {
        const [x, y] = project([coord[0], coord[1]]);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ') + ' Z'
  );
}

function geometryToPath(geom: RegionGeometry): string {
  if (geom.type === 'Polygon') {
    return geom.coordinates.map(ringToPath).join(' ');
  }
  return geom.coordinates
    .map((poly) => poly.map(ringToPath).join(' '))
    .join(' ');
}

interface WebGLFallbackProps {
  reason?: string;
  canRestore3D?: boolean;
  onRestore3D?: () => void;
}

export function WebGLFallback({
  reason,
  canRestore3D = false,
  onRestore3D,
}: WebGLFallbackProps) {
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
  const activeQuadrantFilter = useTelemetryStore((s) => s.activeQuadrantFilter);
  const scatterXMetricId = useTelemetryStore((s) => s.scatterXMetricId);
  const scatterYMetricId = useTelemetryStore((s) => s.scatterYMetricId);
  const arcCategoryFilter = useTelemetryStore((s) => s.arcCategoryFilter);
  const selectRegion = useTelemetryStore((s) => s.selectRegion);
  const setHoveredRegion = useTelemetryStore((s) => s.setHoveredRegion);

  const [tooltip, setTooltip] = useState<HoverTooltipData | null>(null);
  const [zoomScale, setZoomScale] = useState(1);
  const [geo, setGeo] = useState<RegionFeatureCollection>(() =>
    getImmediateGeo(spatialLevel),
  );

  useEffect(() => {
    let active = true;
    void loadIndonesiaGeo(spatialLevel).then((loaded) => {
      if (active) setGeo(loaded);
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

  const primaryInd = getIndicator(primaryMetricId);
  const secondaryInd = getIndicator(secondaryMetricId);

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
        primaryInd,
        secondaryInd,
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
      primaryInd,
      secondaryInd,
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

  const graticuleLines = useMemo(() => {
    const lines: { d: string; isEquator?: boolean }[] = [];
    for (let lng = 95; lng <= 140; lng += 5) {
      const [x1, y1] = project([lng, MAX_LAT]);
      const [x2, y2] = project([lng, MIN_LAT]);
      lines.push({ d: `M${x1},${y1} L${x2},${y2}` });
    }
    for (let lat = -10; lat <= 5; lat += 5) {
      const [x1, y1] = project([MIN_LNG, lat]);
      const [x2, y2] = project([MAX_LNG, lat]);
      lines.push({ d: `M${x1},${y1} L${x2},${y2}`, isEquator: lat === 0 });
    }
    return lines;
  }, []);

  return (
    <div
      data-testid="map-fallback-2d"
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#060A12]"
    >
      {/* Mode indicator banner */}
      <div className="pointer-events-auto fixed bottom-12 right-3 z-30 flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#0B1120]/90 px-3 py-2 text-xs text-slate-300 md:bottom-4 md:right-4">
        <Layers className="h-3.5 w-3.5 text-cyan-400" />
        <span className="font-mono text-[11px]">
          {reason ?? 'Mode Peta Vektor 2D Ringan'}
        </span>
        {canRestore3D && onRestore3D && (
          <button
            type="button"
            onClick={onRestore3D}
            className="ml-2 inline-flex min-h-[36px] items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-300 transition-colors hover:bg-cyan-500/25"
          >
            <RotateCcw className="h-3 w-3" />
            Aktifkan 3D
          </button>
        )}
      </div>

      {/* Zoom controls for 2D SVG */}
      <div className="fixed bottom-28 right-3 z-30 flex flex-col gap-1.5 md:bottom-16 md:right-4">
        <button
          type="button"
          aria-label="Perbesar peta 2D"
          onClick={() => setZoomScale((z) => Math.min(2.4, Number((z + 0.25).toFixed(2))))}
          className="hud-panel flex h-11 w-11 items-center justify-center rounded-lg font-mono text-sm text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 md:h-10 md:w-10"
        >
          +
        </button>
        <button
          type="button"
          aria-label="Perkecil peta 2D"
          onClick={() => setZoomScale((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))))}
          className="hud-panel flex h-11 w-11 items-center justify-center rounded-lg font-mono text-sm text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 md:h-10 md:w-10"
        >
          −
        </button>
      </div>

      <svg
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        className="h-full w-full max-w-[1440px] cursor-crosshair select-none transition-transform duration-200"
        style={{ transform: `scale(${zoomScale})` }}
        role="img"
        aria-label="Peta interaktif 2D Nusantara Pulse"
      >
        <defs>
          <linearGradient id="arcFlowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>

        {/* Cartographic graticule */}
        <g>
          {graticuleLines.map((line, i) => (
            <path
              key={i}
              d={line.d}
              stroke={line.isEquator ? '#334155' : '#131D31'}
              strokeWidth={line.isEquator ? 1 : 0.75}
              strokeDasharray={line.isEquator ? '5 4' : undefined}
              fill="none"
            />
          ))}
        </g>

        {/* Indonesian polygons */}
        <g>
          {geo.features.map((feature) => {
            const code = feature.properties.bpsCode;
            const rec = recordMap.get(code);
            const isSelected = selectedRegionCode === code;
            const isHovered = hoveredRegionCode === code;
            const dimmed =
              (quadrantMatchSet && !quadrantMatchSet.has(code)) ||
              (highlightSet && !highlightSet.has(code)) ||
              (legendMatchSet && !legendMatchSet.has(code)) ||
              (binMatchSet && !binMatchSet.has(code));

            let fill = NO_DATA_CSS;
            if (vizMode === 'flow') {
              fill = dimmed ? '#0B1220' : '#132038';
            } else if (rec && vizMode === 'bivariate') {
              const pVal = getMetricValue(rec, primaryMetricId, activeYear);
              const sVal = getMetricValue(rec, secondaryMetricId, activeYear);
              if (Number.isFinite(pVal) && Number.isFinite(sVal)) {
                const rgba = getBivariateCellRgba(
                  valueToPerceptualRatio(pVal, primaryStats),
                  valueToPerceptualRatio(sVal, secondaryStats),
                  secondaryInd.polarity,
                  dimmed ? 48 : 238,
                );
                fill = rgbaToCss(rgba);
              }
            } else if (rec) {
              const val = getMetricValue(rec, primaryMetricId, activeYear);
              if (Number.isFinite(val)) {
                const rgba = valueToRgba(
                  val,
                  primaryStats.min,
                  primaryStats.max,
                  primaryInd.polarity,
                  dimmed ? 48 : 238,
                  primaryStats,
                  colorScaleMode,
                );
                fill = rgbaToCss(rgba);
              }
            }

            const d = geometryToPath(feature.geometry);
            return (
              <path
                key={code}
                d={d}
                fill={fill}
                stroke={
                  isSelected
                    ? '#22D3EE'
                    : isHovered
                      ? '#F59E0B'
                      : highlightSet?.has(code)
                        ? '#06B6D4'
                        : legendMatchSet?.has(code) || binMatchSet?.has(code)
                          ? '#E0F2FE'
                          : '#1E293B'
                }
                strokeWidth={isSelected || isHovered ? 2 : 0.8}
                className="cursor-pointer transition-colors duration-150"
                onMouseMove={(e) => {
                  setHoveredRegion(code);
                  if (rec) {
                    setTooltip({
                      x: e.clientX,
                      y: e.clientY,
                      kind: 'region',
                      region: rec,
                    });
                  }
                }}
                onMouseLeave={() => {
                  setHoveredRegion(null);
                  setTooltip(null);
                }}
                onClick={() => selectRegion(code, false)}
              />
            );
          })}
        </g>

        {/* Flow arcs in 2D mode */}
        {visibleArcs.length > 0 && (
          <g>
            {visibleArcs.map((arc) => {
              const [x1, y1] = project(arc.originCoords);
              const [x2, y2] = project(arc.destCoords);
              const mx = (x1 + x2) / 2;
              const dist = Math.hypot(x2 - x1, y2 - y1);
              const my = (y1 + y2) / 2 - Math.min(90, dist * 0.28);
              const strokeWidth = Math.max(1.4, (arc.volume / 100) * 4.2);

              return (
                <path
                  key={arc.id}
                  d={`M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`}
                  fill="none"
                  stroke="url(#arcFlowGrad)"
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  opacity={0.86}
                  className="cursor-pointer hover:opacity-100"
                  onMouseMove={(e) =>
                    setTooltip({
                      x: e.clientX,
                      y: e.clientY,
                      kind: 'arc',
                      arc,
                    })
                  }
                  onMouseLeave={() => setTooltip(null)}
                />
              );
            })}
          </g>
        )}
      </svg>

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
