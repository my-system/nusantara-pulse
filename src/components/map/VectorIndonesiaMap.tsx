import { useEffect, useId, useMemo, useState } from 'react';
import {
  getImmediateGeo,
  loadIndonesiaGeo,
  type RegionFeatureCollection,
} from '../../data/indonesiaGeo';
import { CONNECTIVITY_ARCS } from '../../data/connectivityArcs';

export interface VectorMapBeacon {
  code: string;
  label: string;
  sublabel?: string;
  coords: [number, number]; // [lng, lat]
  tone?: 'cyan' | 'amber' | 'rose' | 'emerald' | 'violet';
  labelDir?: 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

export interface VectorProvinceTooltipMeta {
  formatted: string;
  rank?: number;
  total?: number;
}

interface VectorIndonesiaMapProps {
  /** Map of province bpsCode -> hex/rgba fill color (optional choropleth coloring) */
  fillByProvinceCode?: Record<string, string>;
  /** Optional tooltip telemetry readout per province bpsCode */
  metricByProvinceCode?: Record<string, VectorProvinceTooltipMeta>;
  /** Label of the active metric for hover tooltip (e.g. "IPM", "PDRB") */
  metricLabel?: string;
  /** Highlighted province bpsCodes */
  highlightedCodes?: string[];
  /** Interactive beacons */
  beacons?: VectorMapBeacon[];
  /** Render maritime & energy corridors */
  showCorridors?: boolean;
  /** Visual theme (default: 'light' Monolith Editorial) */
  theme?: 'light' | 'dark';
  /** Optional focused region marker [lng, lat] */
  focusCoords?: [number, number];
  /** Optional focus label */
  focusLabel?: string;
  /** Optional click handler on province polygon */
  onProvinceClick?: (provinceCode: string) => void;
  /** Optional click handler on beacon */
  onBeaconClick?: (code: string) => void;
  /** Optional zoom viewBox around a focal island or full Indonesia */
  focusBounds?: { minLng: number; maxLng: number; minLat: number; maxLat: number };
  /** Show subtle sea labels and coordinate graticule ticks (default true) */
  showCartographyLabels?: boolean;
  className?: string;
  ariaLabel?: string;
}

const DEFAULT_BOUNDS = {
  minLng: 94.3,
  maxLng: 141.7,
  minLat: -11.5,
  maxLat: 6.6,
};

const SVG_W = 920;
const SVG_H = 380;

const LIGHT_TONES: Record<string, { core: string; halo: string; border: string; text: string }> = {
  cyan: {
    core: '#0072B2',
    halo: 'rgba(0,114,178,0.16)',
    border: 'rgba(0,114,178,0.45)',
    text: '#0072B2',
  },
  amber: {
    core: '#B8652B',
    halo: 'rgba(184,101,43,0.18)',
    border: 'rgba(184,101,43,0.52)',
    text: '#9A4E1C',
  },
  rose: {
    core: '#B91C1C',
    halo: 'rgba(185,28,28,0.16)',
    border: 'rgba(185,28,28,0.48)',
    text: '#991B1B',
  },
  emerald: {
    core: '#15803D',
    halo: 'rgba(21,128,61,0.16)',
    border: 'rgba(21,128,61,0.48)',
    text: '#166534',
  },
  violet: {
    core: '#6D28D9',
    halo: 'rgba(109,40,217,0.16)',
    border: 'rgba(109,40,217,0.48)',
    text: '#5B21B6',
  },
};

const DARK_TONES: Record<string, { core: string; halo: string; border: string; text: string }> = {
  cyan: {
    core: '#22D3EE',
    halo: 'rgba(34,211,238,0.28)',
    border: 'rgba(34,211,238,0.58)',
    text: '#CFFAFE',
  },
  amber: {
    core: '#F59E0B',
    halo: 'rgba(245,158,11,0.30)',
    border: 'rgba(245,158,11,0.62)',
    text: '#FEF3C7',
  },
  rose: {
    core: '#FB7185',
    halo: 'rgba(251,113,133,0.32)',
    border: 'rgba(251,113,133,0.62)',
    text: '#FFE4E6',
  },
  emerald: {
    core: '#10B981',
    halo: 'rgba(16,185,129,0.28)',
    border: 'rgba(16,185,129,0.58)',
    text: '#D1FAE5',
  },
  violet: {
    core: '#A78BFA',
    halo: 'rgba(167,139,250,0.30)',
    border: 'rgba(167,139,250,0.58)',
    text: '#EDE9FE',
  },
};

const FEATURED_CORRIDOR_IDS = new Set([
  'arc-jkt-blw',
  'arc-jkt-sby',
  'arc-sby-bpn',
  'arc-sby-mks',
  'arc-mrw-sby',
  'arc-mks-btg',
  'arc-mks-srg',
  'arc-srg-jyp',
]);

const SEA_LABELS: { label: string; coords: [number, number] }[] = [
  { label: 'LAUT NATUNA', coords: [106.5, 3.3] },
  { label: 'SAMUDRA HINDIA', coords: [101.2, -9.2] },
  { label: 'LAUT JAWA', coords: [111.0, -5.2] },
  { label: 'LAUT SULAWESI', coords: [122.0, 3.5] },
  { label: 'LAUT BANDA', coords: [127.0, -6.2] },
  { label: 'LAUT ARAFURA', coords: [135.2, -9.3] },
];

let cachedHighResProvinces: RegionFeatureCollection | null = null;

function projectPoint(
  lng: number,
  lat: number,
  bounds: typeof DEFAULT_BOUNDS,
): [number, number] {
  const x = ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * SVG_W;
  const y = ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat)) * SVG_H;
  return [x, y];
}

function ringToOptimizedPath(
  ring: number[][],
  bounds: typeof DEFAULT_BOUNDS,
  allowMicroRing: boolean,
): string {
  if (ring.length < 3) return '';

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const projected: [number, number][] = [];
  for (let i = 0; i < ring.length; i++) {
    const [x, y] = projectPoint(ring[i][0], ring[i][1], bounds);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    projected.push([x, y]);
  }

  if (!allowMicroRing && maxX - minX < 2.2 && maxY - minY < 2.2) {
    return '';
  }

  let d = `M${projected[0][0].toFixed(1)},${projected[0][1].toFixed(1)}`;
  let lastX = projected[0][0];
  let lastY = projected[0][1];
  let kept = 1;

  for (let i = 1; i < projected.length - 1; i++) {
    const [x, y] = projected[i];
    const dx = x - lastX;
    const dy = y - lastY;
    if (dx * dx + dy * dy >= 1.6) {
      d += `L${x.toFixed(1)},${y.toFixed(1)}`;
      lastX = x;
      lastY = y;
      kept++;
    }
  }

  if (kept < 3) {
    const mid = projected[Math.floor(projected.length / 2)];
    const last = projected[Math.max(1, projected.length - 2)];
    return `M${projected[0][0].toFixed(1)},${projected[0][1].toFixed(1)}L${mid[0].toFixed(1)},${mid[1].toFixed(1)}L${last[0].toFixed(1)},${last[1].toFixed(1)}Z`;
  }

  return `${d}Z`;
}

function computeFeatureCenter(
  geometry: RegionFeatureCollection['features'][number]['geometry'],
  bounds: typeof DEFAULT_BOUNDS,
): [number, number] {
  const polys =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let bestArea = -1;
  let bestCenter: [number, number] = [SVG_W / 2, SVG_H / 2];

  for (const poly of polys) {
    const ring = poly[0];
    if (!ring || ring.length === 0) continue;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of ring) {
      const [x, y] = projectPoint(pt[0], pt[1], bounds);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const area = (maxX - minX) * (maxY - minY);
    if (area > bestArea) {
      bestArea = area;
      bestCenter = [(minX + maxX) / 2, (minY + maxY) / 2];
    }
  }
  return bestCenter;
}

export function VectorIndonesiaMap({
  fillByProvinceCode,
  metricByProvinceCode,
  metricLabel,
  highlightedCodes = [],
  beacons = [],
  showCorridors = false,
  theme = 'light',
  focusCoords,
  focusLabel,
  onProvinceClick,
  onBeaconClick,
  focusBounds,
  showCartographyLabels = true,
  className = '',
  ariaLabel = 'Peta Vektor Kepulauan Indonesia',
}: VectorIndonesiaMapProps) {
  const uid = useId().replace(/:/g, '');
  const isLight = theme === 'light';
  const tones = isLight ? LIGHT_TONES : DARK_TONES;
  const bounds = focusBounds ?? DEFAULT_BOUNDS;
  const highlightSet = useMemo(() => new Set(highlightedCodes), [highlightedCodes]);

  const [geo, setGeo] = useState<RegionFeatureCollection>(
    () => cachedHighResProvinces ?? getImmediateGeo('province'),
  );
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);

  useEffect(() => {
    if (cachedHighResProvinces) {
      setGeo(cachedHighResProvinces);
      return;
    }
    let alive = true;
    void loadIndonesiaGeo('province').then((loaded) => {
      if (!alive) return;
      cachedHighResProvinces = loaded;
      setGeo(loaded);
    });
    return () => {
      alive = false;
    };
  }, []);

  const provincePaths = useMemo(() => {
    return geo.features.map((f) => {
      const code = f.properties.bpsCode;
      const polys =
        f.geometry.type === 'Polygon'
          ? [f.geometry.coordinates]
          : f.geometry.coordinates;

      const isSingleRing = polys.length === 1;
      const parts: string[] = [];
      for (const poly of polys) {
        const exterior = poly[0];
        if (!exterior) continue;
        const p = ringToOptimizedPath(exterior, bounds, isSingleRing);
        if (p) parts.push(p);
      }
      if (parts.length === 0 && polys[0]?.[0]) {
        const fallback = ringToOptimizedPath(polys[0][0], bounds, true);
        if (fallback) parts.push(fallback);
      }

      return {
        code,
        name: f.properties.name,
        islandGroup: f.properties.islandGroup,
        d: parts.join(' '),
        center: computeFeatureCenter(f.geometry, bounds),
      };
    });
  }, [geo, bounds]);

  const corridorPaths = useMemo(() => {
    if (!showCorridors) return [];
    return CONNECTIVITY_ARCS.filter((a) => FEATURED_CORRIDOR_IDS.has(a.id)).map((arc) => {
      const [x1, y1] = projectPoint(arc.originCoords[0], arc.originCoords[1], bounds);
      const [x2, y2] = projectPoint(arc.destCoords[0], arc.destCoords[1], bounds);
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const lift = Math.min(50, Math.max(14, dist * 0.2));
      return {
        id: arc.id,
        category: arc.category,
        d: `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${(my - lift).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
        x1,
        y1,
        x2,
        y2,
      };
    });
  }, [showCorridors, bounds]);

  const graticuleLons = useMemo(() => {
    const lons = [100, 110, 120, 130, 140];
    return lons
      .filter((lon) => lon > bounds.minLng + 1 && lon < bounds.maxLng - 1)
      .map((lon) => ({ lon, x: projectPoint(lon, 0, bounds)[0] }));
  }, [bounds]);

  const graticuleLats = useMemo(() => {
    const lats = [5, 0, -5, -10];
    return lats
      .filter((lat) => lat > bounds.minLat + 0.8 && lat < bounds.maxLat - 0.8)
      .map((lat) => ({ lat, y: projectPoint(116, lat, bounds)[1] }));
  }, [bounds]);

  const focusPt = focusCoords
    ? projectPoint(focusCoords[0], focusCoords[1], bounds)
    : null;

  const hoveredProvince = useMemo(
    () => (hoveredCode ? provincePaths.find((p) => p.code === hoveredCode) ?? null : null),
    [hoveredCode, provincePaths],
  );

  const elevatedProvinces = useMemo(
    () =>
      provincePaths.filter(
        (p) => highlightSet.has(p.code) || p.code === hoveredCode,
      ),
    [provincePaths, highlightSet, hoveredCode],
  );

  return (
    <svg
      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
      role="img"
      aria-label={ariaLabel}
      className={`h-full w-full select-none ${className}`}
      onMouseLeave={() => setHoveredCode(null)}
    >
      <defs>
        <radialGradient id={`${uid}-ocean`} cx="50%" cy="48%" r="64%">
          {isLight ? (
            <>
              <stop offset="0%" stopColor="#FAF9F6" />
              <stop offset="100%" stopColor="#F2F0EB" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#0C192E" />
              <stop offset="100%" stopColor="#04070F" />
            </>
          )}
        </radialGradient>
      </defs>

      {/* 1. EDITORIAL OCEAN BACKDROP */}
      <rect width={SVG_W} height={SVG_H} fill={`url(#${uid}-ocean)`} />

      {/* 2. HAIRLINE ARCHITECTURAL GRATICULE */}
      <g pointerEvents="none">
        {graticuleLons.map(({ lon, x }) => (
          <g key={`lon-${lon}`}>
            <line
              x1={x}
              y1={0}
              x2={x}
              y2={SVG_H}
              stroke={isLight ? 'rgba(17,17,17,0.055)' : 'rgba(148,163,184,0.07)'}
              strokeWidth={0.8}
            />
            {showCartographyLabels && (
              <text
                x={x + 4}
                y={13}
                fill={isLight ? 'rgba(113,113,122,0.72)' : 'rgba(148,163,184,0.38)'}
                fontSize={8}
                fontFamily="JetBrains Mono, monospace"
              >
                {lon}°E
              </text>
            )}
          </g>
        ))}

        {graticuleLats.map(({ lat, y }) => {
          const isEquator = lat === 0;
          return (
            <g key={`lat-${lat}`}>
              <line
                x1={0}
                y1={y}
                x2={SVG_W}
                y2={y}
                stroke={
                  isEquator
                    ? isLight
                      ? 'rgba(184,101,43,0.34)'
                      : 'rgba(34,211,238,0.24)'
                    : isLight
                      ? 'rgba(17,17,17,0.05)'
                      : 'rgba(148,163,184,0.055)'
                }
                strokeDasharray={isEquator ? '4 4' : undefined}
                strokeWidth={isEquator ? 0.95 : 0.75}
              />
              {showCartographyLabels && (
                <text
                  x={10}
                  y={y - 4}
                  fill={
                    isEquator
                      ? isLight
                        ? 'rgba(184,101,43,0.82)'
                        : 'rgba(34,211,238,0.62)'
                      : isLight
                        ? 'rgba(113,113,122,0.62)'
                        : 'rgba(148,163,184,0.32)'
                  }
                  fontSize={8}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {isEquator ? '0° KHATULISTIWA' : lat > 0 ? `${lat}°N` : `${Math.abs(lat)}°S`}
                </text>
              )}
            </g>
          );
        })}

        {showCartographyLabels &&
          !focusBounds &&
          SEA_LABELS.map((sea) => {
            const [sx, sy] = projectPoint(sea.coords[0], sea.coords[1], bounds);
            return (
              <text
                key={sea.label}
                x={sx}
                y={sy}
                textAnchor="middle"
                fill={isLight ? 'rgba(113,113,122,0.38)' : 'rgba(148,163,184,0.22)'}
                fontSize={7.5}
                letterSpacing="0.22em"
                fontFamily="JetBrains Mono, monospace"
              >
                {sea.label}
              </text>
            );
          })}
      </g>

      {/* 3. SUBTLE RELIEF SHADOW */}
      <g transform="translate(0, 2.2)" pointerEvents="none">
        {provincePaths.map((p) => (
          <path
            key={`sh-${p.code}`}
            d={p.d}
            fill={isLight ? 'rgba(17,17,17,0.08)' : '#020612'}
          />
        ))}
      </g>

      {/* 4. 38 REAL BIG/BPS PROVINCE POLYGONS */}
      <g>
        {provincePaths.map((p) => {
          const isHighlighted = highlightSet.has(p.code);
          const isHovered = hoveredCode === p.code;
          const customFill = fillByProvinceCode?.[p.code];
          const fill =
            customFill ??
            (isLight
              ? isHighlighted
                ? '#C87941'
                : '#DDD8CE'
              : isHighlighted
                ? 'rgba(34,211,238,0.36)'
                : 'rgba(22,38,66,0.92)');

          return (
            <path
              key={p.code}
              d={p.d}
              fill={fill}
              fillOpacity={isHovered ? 1 : 0.94}
              stroke={isLight ? '#FFFFFF' : 'rgba(15,28,48,0.92)'}
              strokeWidth={isLight ? 0.85 : 0.75}
              strokeLinejoin="round"
              onMouseEnter={() => setHoveredCode(p.code)}
              onClick={onProvinceClick ? () => onProvinceClick(p.code) : undefined}
              className={onProvinceClick ? 'cursor-pointer transition-opacity duration-150' : undefined}
            >
              <title>{p.name}</title>
            </path>
          );
        })}
      </g>

      {/* 5. HIGHLIGHTED / HOVERED PROVINCE OUTLINE */}
      <g pointerEvents="none">
        {elevatedProvinces.map((p) => {
          const isHovered = hoveredCode === p.code;
          return (
            <path
              key={`top-${p.code}`}
              d={p.d}
              fill={isHovered ? (isLight ? 'rgba(17,17,17,0.06)' : 'rgba(255,255,255,0.1)') : 'none'}
              stroke={isLight ? '#111111' : '#22D3EE'}
              strokeWidth={isHovered ? 1.85 : 1.5}
              strokeLinejoin="round"
            />
          );
        })}
      </g>

      {/* 6. LOGISTICS & ENERGY CORRIDORS */}
      {corridorPaths.length > 0 && (
        <g pointerEvents="none">
          {corridorPaths.map((arc) => {
            const isEnergy = arc.category === 'energi';
            const strokeColor = isLight
              ? isEnergy
                ? '#B8652B'
                : '#111111'
              : isEnergy
                ? '#F59E0B'
                : '#38BDF8';
            return (
              <g key={arc.id}>
                <path
                  d={arc.d}
                  fill="none"
                  stroke={strokeColor}
                  strokeOpacity={isLight ? 0.42 : 0.45}
                  strokeWidth={1.1}
                  strokeDasharray="4 4"
                  strokeLinecap="round"
                />
                <circle cx={arc.x1} cy={arc.y1} r={2} fill={strokeColor} fillOpacity={0.85} />
                <circle cx={arc.x2} cy={arc.y2} r={2} fill={strokeColor} fillOpacity={0.85} />
              </g>
            );
          })}
        </g>
      )}

      {/* 7. OPTIONAL REGION FOCUS TARGET RETICLE */}
      {focusPt && (
        <g pointerEvents="none">
          <circle
            cx={focusPt[0]}
            cy={focusPt[1]}
            r={16}
            fill={isLight ? 'rgba(184,101,43,0.14)' : 'rgba(34,211,238,0.12)'}
            stroke={isLight ? '#B8652B' : '#22D3EE'}
            strokeWidth={1.2}
            strokeDasharray="3 3"
          />
          <circle
            cx={focusPt[0]}
            cy={focusPt[1]}
            r={4.2}
            fill={isLight ? '#111111' : '#22D3EE'}
            stroke="#FFFFFF"
            strokeWidth={1.2}
          />
          {focusLabel && (
            <g
              transform={`translate(${Math.min(Math.max(focusPt[0], 78), SVG_W - 78)}, ${
                focusPt[1] < 54 ? focusPt[1] + 28 : focusPt[1] - 24
              })`}
            >
              <rect
                x={-Math.max(52, focusLabel.length * 3.5 + 14)}
                y={-11}
                width={Math.max(104, focusLabel.length * 7 + 28)}
                height={20}
                rx={5}
                fill={isLight ? '#FFFFFF' : 'rgba(6,10,18,0.92)'}
                stroke={isLight ? '#111111' : 'rgba(34,211,238,0.55)'}
                strokeWidth={1}
              />
              <text
                x={0}
                y={2.5}
                textAnchor="middle"
                fill={isLight ? '#111111' : '#E2E8F0'}
                fontSize={10}
                fontWeight={600}
                fontFamily="JetBrains Mono, monospace"
              >
                {focusLabel}
              </text>
            </g>
          )}
        </g>
      )}

      {/* 8. EDITORIAL BEACON CALLOUTS */}
      {beacons.map((b) => {
        const [cx, cy] = projectPoint(b.coords[0], b.coords[1], bounds);
        const colors = tones[b.tone ?? 'amber'];

        const dir =
          b.labelDir ??
          (cx > SVG_W * 0.82
            ? 'top-left'
            : cy > SVG_H * 0.72
              ? 'bottom'
              : 'top');

        const dx =
          dir === 'top-left' || dir === 'bottom-left'
            ? -20
            : dir === 'top-right' || dir === 'bottom-right'
              ? 20
              : 0;
        const dy = dir.startsWith('bottom') ? 28 : -28;

        const tagW = Math.max(76, b.label.length * 6.4 + 18);
        const tagH = b.sublabel ? 27 : 18;
        const tx = Math.min(Math.max(cx + dx, tagW / 2 + 8), SVG_W - tagW / 2 - 8);
        const ty = Math.min(Math.max(cy + dy, tagH / 2 + 8), SVG_H - tagH / 2 - 8);
        const leaderEndY = ty < cy ? ty + tagH / 2 : ty - tagH / 2;

        return (
          <g
            key={b.code}
            onClick={onBeaconClick ? () => onBeaconClick(b.code) : undefined}
            className={onBeaconClick ? 'cursor-pointer' : undefined}
            role={onBeaconClick ? 'button' : undefined}
            tabIndex={onBeaconClick ? 0 : undefined}
            aria-label={b.label}
            onKeyDown={
              onBeaconClick
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onBeaconClick(b.code);
                    }
                  }
                : undefined
            }
          >
            <line
              x1={cx}
              y1={cy}
              x2={tx}
              y2={leaderEndY}
              stroke={colors.border}
              strokeWidth={1}
              strokeDasharray="2 2"
            />
            <circle cx={cx} cy={cy} r={10} fill={colors.halo} />
            <circle cx={cx} cy={cy} r={4.2} fill={colors.core} stroke="#FFFFFF" strokeWidth={1.3} />

            <g transform={`translate(${tx}, ${ty})`}>
              <rect
                x={-tagW / 2}
                y={-tagH / 2}
                width={tagW}
                height={tagH}
                rx={5}
                fill={isLight ? 'rgba(255,255,255,0.96)' : 'rgba(6,10,18,0.92)'}
                stroke={colors.border}
                strokeWidth={1}
              />
              <text
                x={0}
                y={b.sublabel ? -2 : 3.5}
                textAnchor="middle"
                fill={isLight ? '#111111' : '#F8FAFC'}
                fontSize={9.5}
                fontWeight={600}
                fontFamily="JetBrains Mono, monospace"
              >
                {b.label}
              </text>
              {b.sublabel && (
                <text
                  x={0}
                  y={8.5}
                  textAnchor="middle"
                  fill={colors.text}
                  fontSize={7.5}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {b.sublabel}
                </text>
              )}
            </g>
          </g>
        );
      })}

      {/* 9. LIVE PROVINCE HOVER TOOLTIP */}
      {hoveredProvince && (() => {
        const meta = metricByProvinceCode?.[hoveredProvince.code];
        const titleText = hoveredProvince.name;
        const subText = meta
          ? `${metricLabel ?? 'Nilai'}: ${meta.formatted}${
              meta.rank && meta.total ? ` · #${meta.rank}/${meta.total}` : ''
            }`
          : `BPS ${hoveredProvince.code} · ${hoveredProvince.islandGroup}`;

        const boxW = Math.max(142, Math.max(titleText.length * 6.5, subText.length * 5.6) + 22);
        const boxH = 38;
        const [hx, hy] = hoveredProvince.center;
        const clampedX = Math.min(Math.max(hx - boxW / 2, 10), SVG_W - boxW - 10);
        const clampedY = hy > 64 ? hy - boxH - 14 : hy + 16;

        return (
          <g pointerEvents="none" transform={`translate(${clampedX}, ${clampedY})`}>
            <rect
              x={0}
              y={0}
              width={boxW}
              height={boxH}
              rx={6}
              fill={isLight ? '#FFFFFF' : 'rgba(6,10,18,0.95)'}
              stroke={isLight ? '#111111' : 'rgba(34,211,238,0.58)'}
              strokeWidth={1}
            />
            <text
              x={10}
              y={15}
              fill={isLight ? '#111111' : '#F8FAFC'}
              fontSize={10}
              fontWeight={600}
              fontFamily="Space Grotesk, Plus Jakarta Sans, sans-serif"
            >
              {titleText}
            </text>
            <text
              x={10}
              y={29}
              fill={isLight ? '#B8652B' : '#67E8F9'}
              fontSize={9}
              fontFamily="JetBrains Mono, monospace"
            >
              {subText}
            </text>
          </g>
        );
      })()}
    </svg>
  );
}
