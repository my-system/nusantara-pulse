import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  ArrowLeftRight,
  Check,
  Compass,
  ExternalLink,
  Globe2,
  ImageDown,
  Link2,
  Plus,
  Route,
  Trash2,
} from 'lucide-react';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import {
  CORRIDOR_INFRA_META,
  CORRIDOR_PRESETS,
  simulateCustomCorridor,
  type CorridorInfraType,
  type CustomCorridorSpec,
} from '../../engine/corridorSandboxEngine';
import { RegionSearchCombobox } from '../../components/ui/RegionSearchCombobox';
import { exportSvgElementToPng } from '../../utils/chartPngExport';
import {
  buildCorridorShareQuery,
  loadSavedCorridorPortfolio,
  parseCorridorShareParams,
  saveCorridorPortfolio,
} from '../../utils/scenarioShareUtils';

const SVG_W = 760;
const SVG_H = 310;
const MIN_LNG = 94.5;
const MAX_LNG = 141.5;
const MAX_LAT = 6.2;
const MIN_LAT = -11.2;

function projectLngLat(lng: number, lat: number): [number, number] {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * (SVG_W - 36) + 18;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * (SVG_H - 36) + 18;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function buildCurvedPath(p1: [number, number], p2: [number, number]): string {
  const mx = (p1[0] + p2[0]) / 2;
  const my = (p1[1] + p2[1]) / 2;
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const dist = Math.hypot(dx, dy);
  const lift = Math.min(54, Math.max(16, dist * 0.22));
  const cx = mx;
  const cy = Math.max(14, my - lift);
  return `M ${p1[0]} ${p1[1]} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${p2[0]} ${p2[1]}`;
}

const INFRA_ORDER: CorridorInfraType[] = [
  'hilirisasi',
  'tol-laut',
  'serat-optik',
  'jembatan-logistik',
];

const INITIAL_PORTFOLIO: CustomCorridorSpec[] = [
  {
    id: 'init-ev-sulawesi',
    originCode: '7206',
    destCode: '7371',
    infraType: 'hilirisasi',
    label: 'Morowali ↔ Makassar',
  },
];

export function CorridorSandboxView() {
  const [searchParams] = useSearchParams();
  const sortedRegencies = useMemo(
    () => [...REGENCIES_DATA].sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [],
  );
  const validCodes = useMemo(
    () => new Set(REGENCIES_DATA.map((r) => r.bpsCode)),
    [],
  );

  const initialShare = useMemo(
    () => parseCorridorShareParams(searchParams.toString(), validCodes),
    // Hydrate from URL params once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [originCode, setOriginCode] = useState<string>(initialShare.originCode ?? '7206');
  const [destCode, setDestCode] = useState<string>(initialShare.destCode ?? '7371');
  const [infraType, setInfraType] = useState<CorridorInfraType>(
    initialShare.infraType ?? 'hilirisasi',
  );
  const [pickMode, setPickMode] = useState<'origin' | 'dest'>('dest');
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [portfolio, setPortfolio] = useState<CustomCorridorSpec[]>(() =>
    loadSavedCorridorPortfolio(INITIAL_PORTFOLIO),
  );
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    saveCorridorPortfolio(portfolio);
  }, [portfolio]);

  const activeSpec = useMemo<CustomCorridorSpec>(
    () => ({
      id: `draft-${originCode}-${destCode}-${infraType}`,
      originCode,
      destCode,
      infraType,
    }),
    [originCode, destCode, infraType],
  );

  const activeSim = useMemo(
    () => simulateCustomCorridor(REGENCIES_DATA, activeSpec, 2025),
    [activeSpec],
  );

  const portfolioSims = useMemo(
    () =>
      portfolio
        .map((spec) => simulateCustomCorridor(REGENCIES_DATA, spec, 2025))
        .filter((res): res is NonNullable<typeof res> => res !== null),
    [portfolio],
  );

  const totalPortfolioCapex = useMemo(
    () => portfolioSims.reduce((acc, s) => acc + s.estimatedCapexTrillionRp, 0),
    [portfolioSims],
  );

  const avgPortfolioBcr = useMemo(() => {
    if (portfolioSims.length === 0) return 0;
    return (
      portfolioSims.reduce((acc, s) => acc + s.benefitCostRatio, 0) /
      portfolioSims.length
    );
  }, [portfolioSims]);

  const transitCodeSet = useMemo(() => {
    const set = new Set<string>();
    if (!activeSim) return set;
    for (const b of activeSim.beneficiaries) {
      if (b.role === 'transit') set.add(b.bpsCode);
    }
    return set;
  }, [activeSim]);

  const hoveredRegion = useMemo(
    () => (hoveredCode ? REGENCIES_DATA.find((r) => r.bpsCode === hoveredCode) ?? null : null),
    [hoveredCode],
  );

  const handleNodeClick = (code: string) => {
    if (pickMode === 'origin') {
      if (code === destCode) return;
      setOriginCode(code);
      setPickMode('dest');
    } else {
      if (code === originCode) return;
      setDestCode(code);
      setPickMode('origin');
    }
  };

  const handleSwap = () => {
    setOriginCode(destCode);
    setDestCode(originCode);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = CORRIDOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setOriginCode(preset.originCode);
    setDestCode(preset.destCode);
    setInfraType(preset.infraType);
  };

  const handleAddToPortfolio = () => {
    if (!activeSim) return;
    const exists = portfolio.some(
      (p) =>
        ((p.originCode === originCode && p.destCode === destCode) ||
          (p.originCode === destCode && p.destCode === originCode)) &&
        p.infraType === infraType,
    );
    if (exists) return;
    const newItem: CustomCorridorSpec = {
      id: `pf-${Date.now()}-${originCode}-${destCode}`,
      originCode,
      destCode,
      infraType,
      label: `${activeSim.origin.name.replace(/^(Kab\.|Kota)\s+/, '')} ↔ ${activeSim.destination.name.replace(/^(Kab\.|Kota)\s+/, '')}`,
    };
    setPortfolio((prev) => [newItem, ...prev]);
  };

  const handleRemoveFromPortfolio = (id: string) => {
    setPortfolio((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCopyShareLink = async () => {
    const query = buildCorridorShareQuery({ originCode, destCode, infraType });
    const shareUrl = `${window.location.origin}/studio${query}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      window.history.replaceState(null, '', `/studio${query}`);
    } catch {
      window.history.replaceState(null, '', `/studio${query}`);
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleExportMapPng = async () => {
    if (!svgRef.current || !activeSim) return;
    await exportSvgElementToPng(
      svgRef.current,
      `koridor-${originCode}-${destCode}-${infraType}.png`,
      {
        title: `Simulasi Koridor: ${activeSim.origin.name} ↔ ${activeSim.destination.name}`,
        subtitle: `${CORRIDOR_INFRA_META[infraType].shortLabel} · ${activeSim.effectiveRouteKm.toLocaleString('id-ID')} km · Capex Rp ${activeSim.estimatedCapexTrillionRp.toFixed(1)} T · BCR ${activeSim.benefitCostRatio.toFixed(2)}×`,
      },
    );
  };

  const alreadySaved = portfolio.some(
    (p) =>
      ((p.originCode === originCode && p.destCode === destCode) ||
        (p.originCode === destCode && p.destCode === originCode)) &&
      p.infraType === infraType,
  );

  const originPt = activeSim
    ? projectLngLat(activeSim.origin.centroid[0], activeSim.origin.centroid[1])
    : null;
  const destPt = activeSim
    ? projectLngLat(activeSim.destination.centroid[0], activeSim.destination.centroid[1])
    : null;

  return (
    <div data-testid="corridor-sandbox-view" className="space-y-6">
      {/* Controls Bar */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-4">
        <div className="flex flex-col justify-between gap-2.5 border-b border-[#ECEAE4] pb-3.5 xl:flex-row xl:items-center">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#111111]">
              Rancang Koridor &amp; Megaproyek Kustom
            </h2>
            <p className="mt-0.5 text-xs text-[#52525B]">
              Klik dua titik langsung di peta 514 kabupaten/kota atau pilih preset untuk menghitung
              capex, efisiensi logistik, dan BCR.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {CORRIDOR_PRESETS.map((preset) => {
              const isCurrent =
                preset.originCode === originCode &&
                preset.destCode === destCode &&
                preset.infraType === infraType;
              const compactTitle = preset.title.replace(/\s*\([^)]*\)/, '');
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.title}
                  data-testid={`corridor-preset-${preset.id}`}
                  onClick={() => handleApplyPreset(preset.id)}
                  className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                    isCurrent
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#E5E4DF] bg-[#F7F6F3] text-[#3F3F46] hover:border-[#111111]/40 hover:text-[#111111]'
                  }`}
                >
                  {compactTitle}
                </button>
              );
            })}
          </div>
        </div>

        {/* Origin / Swap / Destination + Save */}
        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <label
              htmlFor="corridor-origin-select"
              className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]"
            >
              Simpul Asal (Titik A)
            </label>
            <RegionSearchCombobox
              id="corridor-origin-select"
              testId="corridor-origin-select"
              ariaLabel="Pilih simpul asal koridor"
              value={originCode}
              excludeCode={destCode}
              onChange={setOriginCode}
              regions={sortedRegencies}
            />
          </div>

          <div className="flex items-end justify-center lg:col-span-1">
            <button
              type="button"
              onClick={handleSwap}
              title="Tukar titik asal dan tujuan"
              aria-label="Tukar titik asal dan tujuan"
              className="flex h-10 w-full items-center justify-center rounded-lg border border-[#DCDAD3] bg-white text-[#52525B] transition-colors hover:border-[#111111] hover:text-[#111111] lg:w-10"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor="corridor-dest-select"
              className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]"
            >
              Simpul Tujuan (Titik B)
            </label>
            <RegionSearchCombobox
              id="corridor-dest-select"
              testId="corridor-dest-select"
              ariaLabel="Pilih simpul tujuan koridor"
              value={destCode}
              excludeCode={originCode}
              onChange={setDestCode}
              regions={sortedRegencies}
            />
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              data-testid="corridor-add-portfolio-btn"
              disabled={!activeSim || alreadySaved}
              onClick={handleAddToPortfolio}
              className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors ${
                alreadySaved
                  ? 'cursor-default border border-[#E5E4DF] bg-[#F7F6F3] text-[#71717A]'
                  : 'bg-[#B8652B] text-white hover:bg-[#9F5421]'
              }`}
            >
              <Plus className="h-4 w-4" />
              <span>{alreadySaved ? 'Tersimpan di Portofolio' : 'Ajukan ke Portofolio'}</span>
            </button>
          </div>
        </div>

        {/* Infrastructure Type Selector */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {INFRA_ORDER.map((id) => {
            const meta = CORRIDOR_INFRA_META[id];
            const isSelected = infraType === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`corridor-infra-${id}`}
                onClick={() => setInfraType(id)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-[#111111] bg-[#FAF9F6]'
                    : 'border-[#E5E4DF] bg-white hover:border-[#111111]/35'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.color }}
                    />
                    {meta.shortLabel}
                  </span>
                  <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                    Rp {meta.costPer100KmTrillion.toFixed(2)}T/100km
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#52525B]">
                  {meta.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      {activeSim && (
        <section
          aria-label="Ringkasan Kelayakan Koridor"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Jarak Rute &amp; Estimasi Capex
            </div>
            <div className="mt-1.5 font-display text-2xl font-bold text-[#111111] tabular-nums">
              Rp {activeSim.estimatedCapexTrillionRp.toFixed(1)} T
            </div>
            <div className="mt-1 text-xs text-[#52525B] tabular-nums">
              Rute efektif {activeSim.effectiveRouteKm.toLocaleString('id-ID')} km (garis lurus{' '}
              {activeSim.straightLineKm.toLocaleString('id-ID')} km)
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Pemangkasan Biaya &amp; Waktu
            </div>
            <div className="mt-1.5 font-display text-2xl font-bold text-[#0F766E] tabular-nums">
              −{activeSim.logisticsCostCutPct}% biaya
            </div>
            <div className="mt-1 text-xs text-[#52525B] tabular-nums">
              Waktu tempuh logistik turun −{activeSim.leadTimeCutPct}%
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Dampak PDRB &amp; IPM Ujung
            </div>
            <div className="mt-1.5 font-display text-2xl font-bold text-[#111111] tabular-nums">
              +{activeSim.originPdrbGainPct}% / +{activeSim.destPdrbGainPct}%
            </div>
            <div className="mt-1 text-xs text-[#52525B] tabular-nums">
              Rata-rata akselerasi IPM +{activeSim.avgIpmGain.toFixed(2)} poin
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Benefit-Cost Ratio (BCR)
            </div>
            <div
              className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${
                activeSim.benefitCostRatio >= 1.4
                  ? 'text-[#0F766E]'
                  : activeSim.benefitCostRatio >= 1.0
                    ? 'text-[#B8652B]'
                    : 'text-[#B91C1C]'
              }`}
            >
              {activeSim.benefitCostRatio.toFixed(2)}×
            </div>
            <div className="mt-1 text-xs text-[#52525B] tabular-nums">
              {activeSim.transitRegionCount} kab/kota transit dalam radius ≤125 km
            </div>
          </div>
        </section>
      )}

      {/* Interactive 514-Node Archipelago Corridor Canvas */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5">
        <div className="mb-3 flex flex-col justify-between gap-2.5 lg:flex-row lg:items-center">
          <div className="flex items-center gap-2">
            <Route className="h-4 w-4 text-[#B8652B]" />
            <h3 className="font-display text-sm font-bold text-[#111111]">
              Kanvas Interaktif Koridor 514 Kabupaten/Kota
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#71717A]">Klik peta:</span>
            <button
              type="button"
              onClick={() => setPickMode('origin')}
              className={`rounded-md border px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                pickMode === 'origin'
                  ? 'border-[#111111] bg-[#111111] text-white'
                  : 'border-[#E5E4DF] bg-[#F7F6F3] text-[#52525B]'
              }`}
            >
              Asal (A)
            </button>
            <button
              type="button"
              onClick={() => setPickMode('dest')}
              className={`rounded-md border px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                pickMode === 'dest'
                  ? 'border-[#B8652B] bg-[#B8652B] text-white'
                  : 'border-[#E5E4DF] bg-[#F7F6F3] text-[#52525B]'
              }`}
            >
              Tujuan (B)
            </button>

            <span className="hidden h-4 w-px bg-[#E5E4DF] sm:inline-block" />

            <button
              type="button"
              data-testid="corridor-share-link-btn"
              onClick={handleCopyShareLink}
              className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-[#E5E4DF] bg-[#FAF9F6] px-2 text-[11px] font-semibold text-[#3F3F46] transition-colors hover:border-[#111111] hover:bg-white hover:text-[#111111]"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span className="text-[#0F766E]">Tersalin</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Salin Tautan</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="corridor-export-png-btn"
              onClick={handleExportMapPng}
              className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-[#E5E4DF] bg-[#FAF9F6] px-2 text-[11px] font-semibold text-[#3F3F46] transition-colors hover:border-[#111111] hover:bg-white hover:text-[#111111]"
            >
              <ImageDown className="h-3.5 w-3.5" />
              <span>Unduh PNG</span>
            </button>

            <Link
              to={`/explorer?corridorFrom=${originCode}&corridorTo=${destCode}&corridorInfra=${infraType}&mode=flow`}
              data-testid="corridor-open-3d-btn"
              className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md bg-[#111111] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A]"
            >
              <Globe2 className="h-3.5 w-3.5" />
              <span>Tampilkan di Peta 3D</span>
            </Link>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-[#ECEAE4] bg-[#FAF9F6]">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            role="img"
            aria-label="Peta interaktif koridor infrastruktur 514 kabupaten kota Indonesia"
            className="h-auto w-full select-none"
          >
            {/* Subtle Latitude/Longitude Graticule */}
            {[100, 110, 120, 130, 140].map((lng) => {
              const [gx] = projectLngLat(lng, 0);
              return (
                <g key={lng}>
                  <line
                    x1={gx}
                    y1={12}
                    x2={gx}
                    y2={SVG_H - 18}
                    stroke="#ECEAE4"
                    strokeWidth={0.8}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={gx}
                    y={SVG_H - 5}
                    textAnchor="middle"
                    fill="#9CA3AF"
                    fontSize={9}
                    fontFamily="monospace"
                  >
                    {lng}°BT
                  </text>
                </g>
              );
            })}
            {[0, -6].map((lat) => {
              const [, gy] = projectLngLat(100, lat);
              return (
                <line
                  key={lat}
                  x1={14}
                  y1={gy}
                  x2={SVG_W - 14}
                  y2={gy}
                  stroke="#ECEAE4"
                  strokeWidth={0.8}
                  strokeDasharray="3 3"
                />
              );
            })}

            {/* Saved Portfolio Corridors (Subtle Dashed Arcs) */}
            {portfolioSims.map((pf) => {
              const p1 = projectLngLat(pf.origin.centroid[0], pf.origin.centroid[1]);
              const p2 = projectLngLat(pf.destination.centroid[0], pf.destination.centroid[1]);
              const isSameAsActive =
                activeSim &&
                ((pf.origin.bpsCode === activeSim.origin.bpsCode &&
                  pf.destination.bpsCode === activeSim.destination.bpsCode) ||
                  (pf.origin.bpsCode === activeSim.destination.bpsCode &&
                    pf.destination.bpsCode === activeSim.origin.bpsCode)) &&
                pf.infra.id === activeSim.infra.id;
              if (isSameAsActive) return null;
              return (
                <path
                  key={pf.spec.id}
                  d={buildCurvedPath(p1, p2)}
                  fill="none"
                  stroke={pf.infra.color}
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                  opacity={0.48}
                />
              );
            })}

            {/* All 514 Kab/Kota Clickable Nodes */}
            {REGENCIES_DATA.map((rec) => {
              const [x, y] = projectLngLat(rec.centroid[0], rec.centroid[1]);
              const isOrigin = rec.bpsCode === originCode;
              const isDest = rec.bpsCode === destCode;
              const isTransit = transitCodeSet.has(rec.bpsCode);
              const isHover = hoveredCode === rec.bpsCode;

              let fill = '#C7C5BD';
              let radius = 2.0;
              if (isTransit && activeSim) {
                fill = activeSim.infra.color;
                radius = 3.2;
              }
              if (isHover) {
                fill = '#111111';
                radius = 4.2;
              }
              if (isOrigin) {
                fill = '#111111';
                radius = 5.2;
              }
              if (isDest) {
                fill = '#B8652B';
                radius = 5.2;
              }

              return (
                <circle
                  key={rec.bpsCode}
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={fill}
                  fillOpacity={isOrigin || isDest || isTransit || isHover ? 0.95 : 0.72}
                  stroke={isOrigin || isDest ? '#FFFFFF' : 'none'}
                  strokeWidth={isOrigin || isDest ? 1.5 : 0}
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setHoveredCode(rec.bpsCode)}
                  onMouseLeave={() => setHoveredCode(null)}
                  onClick={() => handleNodeClick(rec.bpsCode)}
                />
              );
            })}

            {/* Active Corridor Curved Arc */}
            {activeSim && originPt && destPt && (
              <g pointerEvents="none">
                <path
                  d={buildCurvedPath(originPt, destPt)}
                  fill="none"
                  stroke={activeSim.infra.color}
                  strokeWidth={6}
                  opacity={0.14}
                  strokeLinecap="round"
                />
                <path
                  d={buildCurvedPath(originPt, destPt)}
                  fill="none"
                  stroke={activeSim.infra.color}
                  strokeWidth={2.6}
                  strokeLinecap="round"
                />
                {/* Origin & Destination Labels */}
                <g transform={`translate(${originPt[0]}, ${Math.max(22, originPt[1] - 12)})`}>
                  <rect
                    x={-58}
                    y={-12}
                    width={116}
                    height={16}
                    rx={4}
                    fill="#111111"
                    fillOpacity={0.9}
                  />
                  <text
                    x={0}
                    y={-1}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={9}
                    fontWeight={600}
                  >
                    A · {activeSim.origin.name.replace(/^(Kab\.|Kota)\s+/, '')}
                  </text>
                </g>
                <g transform={`translate(${destPt[0]}, ${Math.min(SVG_H - 12, destPt[1] + 20)})`}>
                  <rect
                    x={-58}
                    y={-12}
                    width={116}
                    height={16}
                    rx={4}
                    fill="#B8652B"
                    fillOpacity={0.94}
                  />
                  <text
                    x={0}
                    y={-1}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={9}
                    fontWeight={600}
                  >
                    B · {activeSim.destination.name.replace(/^(Kab\.|Kota)\s+/, '')}
                  </text>
                </g>
              </g>
            )}
          </svg>

          {/* Hover Telemetry Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEAE4] bg-white px-4 py-2 text-xs">
            <div className="text-[#52525B]">
              {hoveredRegion ? (
                <span>
                  <strong className="text-[#111111]">{hoveredRegion.name}</strong> ·{' '}
                  {hoveredRegion.provinceName} ({hoveredRegion.islandGroup}) — klik untuk set
                  sebagai {pickMode === 'origin' ? 'Simpul Asal (A)' : 'Simpul Tujuan (B)'}
                </span>
              ) : (
                <span>
                  Arahkan kursor dan klik titik kabupaten/kota mana pun untuk menggambar jalur
                  koridor antarpulau.
                </span>
              )}
            </div>
            {activeSim && (
              <div className="font-mono text-[11px] font-medium text-[#111111]">
                {activeSim.infra.label}
              </div>
            )}
          </div>
        </div>

        {/* Verdict Banner */}
        {activeSim && (
          <div className="mt-3 flex flex-col justify-between gap-2 rounded-lg border border-[#ECEAE4] bg-[#F7F6F3] px-4 py-3 sm:flex-row sm:items-center">
            <div className="text-xs leading-relaxed text-[#27272A]">
              <span className="font-semibold text-[#111111]">Penilaian Kelayakan: </span>
              {activeSim.strategicVerdict}
            </div>
            <Link
              to={`/compare?codes=${activeSim.origin.bpsCode},${activeSim.destination.bpsCode}`}
              className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-semibold text-[#B8652B] hover:underline"
            >
              <span>Bandingkan Simpul A &amp; B</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </section>

      {/* Bottom Grid: Portfolio + Beneficiary Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Saved Portfolio */}
        <section className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-2 border-b border-[#ECEAE4] pb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#111111]">
                Portofolio Koridor Tersimpan ({portfolioSims.length})
              </h3>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Susun beberapa megaproyek sekaligus dan bandingkan total capex &amp; rata-rata BCR.
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-3">
              <div className="font-mono text-[10px] uppercase text-[#71717A]">Total Capex</div>
              <div className="mt-1 font-display text-lg font-bold text-[#111111] tabular-nums">
                Rp {totalPortfolioCapex.toFixed(1)} T
              </div>
            </div>
            <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-3">
              <div className="font-mono text-[10px] uppercase text-[#71717A]">Rata-rata BCR</div>
              <div className="mt-1 font-display text-lg font-bold text-[#0F766E] tabular-nums">
                {avgPortfolioBcr.toFixed(2)}×
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {portfolioSims.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#DCDAD3] p-6 text-center text-xs text-[#71717A]">
                Belum ada koridor tersimpan. Klik &ldquo;Ajukan ke Portofolio&rdquo; untuk
                menambahkan rancangan koridor.
              </div>
            ) : (
              portfolioSims.map((pf) => {
                const isActive =
                  pf.origin.bpsCode === originCode &&
                  pf.destination.bpsCode === destCode &&
                  pf.infra.id === infraType;
                return (
                  <div
                    key={pf.spec.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border p-3 transition-colors ${
                      isActive
                        ? 'border-[#111111] bg-[#FAF9F6]'
                        : 'border-[#ECEAE4] bg-white hover:border-[#DCDAD3]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOriginCode(pf.origin.bpsCode);
                        setDestCode(pf.destination.bpsCode);
                        setInfraType(pf.infra.id);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: pf.infra.color }}
                        />
                        <span className="truncate text-xs font-semibold text-[#111111]">
                          {pf.spec.label ??
                            `${pf.origin.name} ↔ ${pf.destination.name}`}
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-[#71717A] tabular-nums">
                        {pf.infra.shortLabel} · {pf.effectiveRouteKm.toLocaleString('id-ID')} km · Rp{' '}
                        {pf.estimatedCapexTrillionRp.toFixed(1)}T · BCR {pf.benefitCostRatio.toFixed(2)}×
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveFromPortfolio(pf.spec.id)}
                      aria-label={`Hapus koridor ${pf.origin.name} ke ${pf.destination.name}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#71717A] hover:bg-[#F7F6F3] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Beneficiaries Table */}
        <section className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#111111]">
                Penerima Manfaat Simpul &amp; Wilayah Transit
              </h3>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Estimasi dampak 5 tahun terhadap PDRB, IPM, dan konektivitas wilayah di sepanjang
                jalur.
              </p>
            </div>
            <Compass className="h-4 w-4 text-[#71717A]" />
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#ECEAE4] font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                  <th className="py-2 pr-3 font-semibold">Wilayah</th>
                  <th className="py-2 pr-3 font-semibold">Peran</th>
                  <th className="py-2 pr-3 text-right font-semibold">PDRB</th>
                  <th className="py-2 pr-3 text-right font-semibold">IPM</th>
                  <th className="py-2 pr-3 text-right font-semibold">Konekt.</th>
                  <th className="py-2 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F0EB]">
                {(activeSim?.beneficiaries ?? []).map((b) => (
                  <tr key={b.bpsCode} className="hover:bg-[#FAF9F6]">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-[#111111]">{b.name}</div>
                      <div className="text-[11px] text-[#71717A]">
                        {b.provinceName}
                        {b.role === 'transit' ? ` · ${b.distanceToLineKm} km dari garis` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-[#52525B]">
                      {b.role === 'origin'
                        ? 'Simpul A'
                        : b.role === 'destination'
                          ? 'Simpul B'
                          : 'Transit'}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold text-[#0F766E] tabular-nums">
                      +{b.projectedPdrbGainPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#111111] tabular-nums">
                      +{b.projectedIpmGain.toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#52525B] tabular-nums">
                      +{b.projectedConnGain.toFixed(1)}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2 font-mono text-[11px]">
                        <Link
                          to={`/explorer?focus=${b.bpsCode}&level=regency`}
                          className="text-[#B8652B] hover:underline"
                        >
                          3D
                        </Link>
                        <Link
                          to={`/region/${b.bpsCode}`}
                          className="text-[#111111] hover:underline"
                        >
                          Dossier
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
