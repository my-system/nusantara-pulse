import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ListFilter,
  RotateCcw,
  X,
} from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import {
  formatMetricValue,
  getIndicator,
  isProjectedYear,
} from '../../data/indicators';
import { findRecordByCode, getRecordsByLevel } from '../../data/indonesiaGeo';
import { CONNECTIVITY_ARCS } from '../../data/connectivityArcs';
import { computeRegionStats } from '../../engine/analyticsEngine';
import { getLegendGradientCss } from '../../utils/colorScales';
import {
  buildLegendScale,
  getMedianPercent,
  getRegionLegendMarker,
} from '../../utils/legendHelpers';
import type { ArcCategory } from '../../types/telemetry';

const FLOW_CATEGORY_MARKERS: {
  id: ArcCategory | 'all';
  label: string;
  swatch: string;
}[] = [
  { id: 'all', label: 'Semua Koridor', swatch: 'linear-gradient(90deg, #F59E0B, #10B981)' },
  { id: 'maritim', label: 'Tol Laut & Maritim', swatch: '#06B6D4' },
  { id: 'logistik', label: 'Logistik Nasional', swatch: '#10B981' },
  { id: 'energi', label: 'Distribusi Energi', swatch: '#F59E0B' },
];

export function InteractiveMapLegend() {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const vizMode = useTelemetryStore((s) => s.vizMode);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);
  const secondaryMetricId = useTelemetryStore((s) => s.secondaryMetricId);
  const hoveredRegionCode = useTelemetryStore((s) => s.hoveredRegionCode);
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const activeLegendTiers = useTelemetryStore((s) => s.activeLegendTiers);
  const hoveredLegendTier = useTelemetryStore((s) => s.hoveredLegendTier);
  const arcCategoryFilter = useTelemetryStore((s) => s.arcCategoryFilter);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);

  const toggleLegendTier = useTelemetryStore((s) => s.toggleLegendTier);
  const clearLegendTiers = useTelemetryStore((s) => s.clearLegendTiers);
  const setHoveredLegendTier = useTelemetryStore((s) => s.setHoveredLegendTier);
  const setArcCategoryFilter = useTelemetryStore((s) => s.setArcCategoryFilter);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const records = useMemo(() => getRecordsByLevel(spatialLevel), [spatialLevel]);
  const primaryInd = getIndicator(primaryMetricId);
  const secondaryInd = getIndicator(secondaryMetricId);
  const colorInd = vizMode === 'bivariate' ? secondaryInd : primaryInd;

  const primaryStats = useMemo(
    () => computeRegionStats(records, primaryMetricId, activeYear),
    [records, primaryMetricId, activeYear],
  );
  const colorStats = useMemo(
    () => computeRegionStats(records, colorInd.id, activeYear),
    [records, colorInd.id, activeYear],
  );

  const tiers = useMemo(
    () =>
      buildLegendScale(
        records,
        colorInd.id,
        activeYear,
        colorInd.polarity,
        colorStats,
      ),
    [records, colorInd.id, activeYear, colorInd.polarity, colorStats],
  );

  // Display top tier first (standard vertical cartographic reading order)
  const displayTiers = useMemo(() => [...tiers].reverse(), [tiers]);

  const medianPct = useMemo(() => getMedianPercent(colorStats), [colorStats]);

  // Live needle tracks hovered region first, falling back to selected region
  const activeRegionCode = hoveredRegionCode ?? selectedRegionCode;
  const activeRegionRecord = useMemo(
    () =>
      activeRegionCode
        ? findRecordByCode(activeRegionCode, spatialLevel) ?? null
        : null,
    [activeRegionCode, spatialLevel],
  );

  const regionMarker = useMemo(
    () =>
      vizMode === 'flow'
        ? null
        : getRegionLegendMarker(
            activeRegionRecord,
            colorInd.id,
            activeYear,
            colorInd.polarity,
            colorStats,
          ),
    [vizMode, activeRegionRecord, colorInd.id, activeYear, colorInd.polarity, colorStats],
  );

  const arcCounts = useMemo(() => {
    const counts: Record<ArcCategory | 'all', number> = {
      all: CONNECTIVITY_ARCS.length,
      maritim: 0,
      logistik: 0,
      energi: 0,
    };
    for (const arc of CONNECTIVITY_ARCS) {
      counts[arc.category] += 1;
    }
    return counts;
  }, []);

  if (isStoryMode || isShowcaseMode) return null;

  const projected = isProjectedYear(activeYear);
  const hasTierFilter = activeLegendTiers.length > 0;
  const hasFlowFilter = vizMode === 'flow' && arcCategoryFilter !== 'all';
  const activeFilteredCount = hasTierFilter
    ? tiers
        .filter((t) => activeLegendTiers.includes(t.index))
        .reduce((acc, t) => acc + t.count, 0)
    : records.length;

  const legendBody = (
    <div className="space-y-2.5">
      {/* Header: Active Layer & Scale Metadata */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-xs font-semibold text-slate-100">
              {vizMode === 'flow'
                ? 'Legenda Koridor Aliran'
                : vizMode === 'bivariate'
                  ? `Warna: ${colorInd.shortLabel}`
                  : `Skala ${colorInd.shortLabel}`}
            </h2>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 overflow-hidden font-mono text-[10px] text-slate-400 tabular-nums">
            {vizMode === 'flow' ? (
              <span className="truncate">{arcCounts[arcCategoryFilter]} koridor aktif</span>
            ) : (
              <>
                <span className="whitespace-nowrap">{colorInd.unit}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={`truncate whitespace-nowrap ${
                    projected ? 'text-amber-300' : 'text-cyan-300'
                  }`}
                >
                  {activeYear} {projected ? 'Proyeksi' : 'Historis'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {(hasTierFilter || hasFlowFilter) && (
            <button
              type="button"
              onClick={() => {
                if (vizMode === 'flow') {
                  setArcCategoryFilter('all');
                } else {
                  clearLegendTiers();
                }
              }}
              aria-label="Reset filter legenda"
              title="Reset filter indeks"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2 font-mono text-[10px] font-medium text-cyan-200 transition-colors hover:bg-cyan-500/25"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Perluas indeks legenda peta' : 'Ringkas legenda peta'}
            title={collapsed ? 'Perluas Indeks' : 'Ringkas Legenda'}
            className="hidden h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/80 hover:text-slate-100 md:inline-flex"
          >
            {collapsed ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Flow Arc Mode Interactive Legend */}
      {vizMode === 'flow' ? (
        <div className="space-y-2.5">
          <div>
            <div className="h-2.5 w-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#10B981]" />
            <div className="mt-1 flex items-center justify-between font-mono text-[10px]">
              <span className="text-amber-300">Asal (Origin)</span>
              <span className="text-slate-500">Volume Muatan</span>
              <span className="text-emerald-300">Tujuan (Dest)</span>
            </div>
          </div>

          {!collapsed && (
            <div
              role="group"
              aria-label="Penanda kategori koridor aliran"
              className="space-y-1 border-t border-slate-800/80 pt-2"
            >
              {FLOW_CATEGORY_MARKERS.map((cat) => {
                const active = arcCategoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setArcCategoryFilter(cat.id)}
                    aria-pressed={active}
                    className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                      active
                        ? 'bg-slate-800/90 text-slate-100 ring-1 ring-cyan-500/40'
                        : 'text-slate-300 hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-3.5 shrink-0 rounded-[3px] border border-white/15"
                        style={{ background: cat.swatch }}
                      />
                      <span className="truncate">{cat.label}</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {arcCounts[cat.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Quantitative Choropleth / 3D Extrusion / Bivariate Scale */
        <div className="space-y-2">
          {/* Calibrated Continuous Ramp + Median Tick + Live Region Pointer */}
          <div className="pt-1">
            <div className="relative">
              {/* Live Hovered/Selected Region Pointer Triangle */}
              {regionMarker && (
                <div
                  data-testid="legend-region-needle"
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 z-20 -translate-x-1/2 transition-transform duration-150"
                  style={{ left: `${regionMarker.perceptualPercent}%` }}
                >
                  <div className="h-0 w-0 border-x-[4.5px] border-t-[6px] border-x-transparent border-t-white drop-shadow-[0_0_4px_rgba(34,211,238,0.9)]" />
                </div>
              )}

              {/* Gradient Bar with 5 Interactive Hover/Click Segments */}
              <div
                className="relative h-3 w-full overflow-hidden rounded-full border border-slate-700/70"
                style={{ background: getLegendGradientCss(colorInd.polarity) }}
              >
                {/* Calibrated 5-band segment separators + active highlight overlay */}
                <div className="absolute inset-0 grid grid-cols-5">
                  {tiers.map((tier) => {
                    const isLocked = activeLegendTiers.includes(tier.index);
                    const isHovered = hoveredLegendTier === tier.index;
                    const isFocused = isLocked || isHovered;
                    const isDimmed =
                      (hasTierFilter || hoveredLegendTier !== null) && !isFocused;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => toggleLegendTier(tier.index)}
                        onMouseEnter={() => setHoveredLegendTier(tier.index)}
                        onMouseLeave={() => setHoveredLegendTier(null)}
                        aria-label={`Filter rentang ${tier.label}: ${formatMetricValue(tier.minVal, colorInd)} hingga ${formatMetricValue(tier.maxVal, colorInd)} ${colorInd.unit}`}
                        aria-pressed={isLocked}
                        className={`h-full border-r border-slate-950/55 last:border-r-0 transition-opacity focus-visible:outline-none ${
                          isDimmed
                            ? 'bg-slate-950/70'
                            : isHovered || isLocked
                              ? 'ring-1 ring-inset ring-white/80'
                              : 'bg-transparent'
                        }`}
                      />
                    );
                  })}
                </div>

                {/* National Median Hairline Tick */}
                <div
                  title={`Median Nasional: ${formatMetricValue(colorStats.median, colorInd)} ${colorInd.unit}`}
                  className="pointer-events-none absolute bottom-0 top-0 z-10 w-[2px] -translate-x-1/2 bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.9)]"
                  style={{ left: `${medianPct}%` }}
                />
              </div>

              {/* Scale Numeric Endpoints & Median Readout */}
              <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                <span>{formatMetricValue(colorStats.min, colorInd)}</span>
                <span className="text-slate-300">
                  Med {formatMetricValue(colorStats.median, colorInd)}
                </span>
                <span>{formatMetricValue(colorStats.max, colorInd)}</span>
              </div>
            </div>

            {/* Live Active Region Marker Telemetry Line */}
            {regionMarker && (
              <div
                data-testid="legend-active-region-readout"
                className="mt-1.5 flex items-center justify-between gap-2 rounded-md border border-slate-800/90 bg-slate-900/75 px-2 py-1 text-[10px]"
              >
                <span className="flex min-w-0 items-center gap-1.5 text-slate-200">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-[2px] border border-white/30"
                    style={{ backgroundColor: regionMarker.swatchCss }}
                  />
                  <span className="truncate font-medium">
                    {regionMarker.regionName}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-cyan-300 tabular-nums">
                  {formatMetricValue(regionMarker.value, colorInd)} ·{' '}
                  <span className="text-slate-400">{regionMarker.tierLabel}</span>
                </span>
              </div>
            )}
          </div>

          {/* Interactive Color-Coded Index Markers (5 Calibrated Tiers) */}
          {!collapsed && (
            <div className="border-t border-slate-800/80 pt-2">
              <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
                <span>
                  {hasTierFilter ? (
                    <span className="font-mono text-cyan-300 tabular-nums">
                      Filter aktif: {activeFilteredCount}/{records.length} wil.
                    </span>
                  ) : (
                    'Indeks Kelas (klik untuk filter)'
                  )}
                </span>
                <span className="font-mono text-slate-500">
                  {spatialLevel === 'province' ? 'Prov' : 'Kab/Kota'}
                </span>
              </div>

              <div
                role="group"
                aria-label={`Penanda indeks warna untuk ${colorInd.label}`}
                className="space-y-0.5"
              >
                {displayTiers.map((tier) => {
                  const isLocked = activeLegendTiers.includes(tier.index);
                  const isHovered = hoveredLegendTier === tier.index;
                  const isFocused = isLocked || isHovered;
                  const isRegionTier = regionMarker?.tierIndex === tier.index;
                  const isDimmed =
                    (hasTierFilter || hoveredLegendTier !== null) && !isFocused;

                  return (
                    <button
                      key={tier.id}
                      type="button"
                      data-testid={`legend-tier-${tier.index}`}
                      onClick={() => toggleLegendTier(tier.index)}
                      onMouseEnter={() => setHoveredLegendTier(tier.index)}
                      onMouseLeave={() => setHoveredLegendTier(null)}
                      aria-pressed={isLocked}
                      aria-label={`${tier.label}: ${formatMetricValue(tier.minVal, colorInd)} sampai ${formatMetricValue(tier.maxVal, colorInd)} ${colorInd.unit}, ${tier.count} wilayah`}
                      className={`group flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                        isLocked
                          ? 'bg-cyan-500/15 text-slate-100 ring-1 ring-cyan-500/45'
                          : isHovered
                            ? 'bg-slate-800/85 text-slate-100'
                            : isRegionTier
                              ? 'bg-slate-800/50 text-slate-100'
                              : isDimmed
                                ? 'text-slate-500 opacity-55 hover:opacity-100'
                                : 'text-slate-300 hover:bg-slate-800/55 hover:text-slate-100'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`h-3 w-3 shrink-0 rounded-[3px] border transition-transform ${
                            isLocked || isHovered
                              ? 'scale-110 border-white/80'
                              : 'border-white/20'
                          }`}
                          style={{ backgroundColor: tier.swatchCss }}
                        />
                        <span className="truncate text-[11px] font-medium">
                          {tier.label}
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-2 font-mono text-[10px] tabular-nums">
                        <span className="text-slate-400">
                          {formatMetricValue(tier.minVal, colorInd)}–
                          {formatMetricValue(tier.maxVal, colorInd)}
                        </span>
                        <span
                          className={`min-w-[20px] text-right font-semibold ${
                            isLocked || isHovered
                              ? 'text-cyan-300'
                              : 'text-slate-300'
                          }`}
                        >
                          {tier.count}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bivariate 3D Elevation Key */}
              {vizMode === 'bivariate' && (
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[10px]">
                  <span className="flex items-center gap-1.5 truncate text-slate-400">
                    <span
                      aria-hidden="true"
                      className="inline-flex items-end gap-[2px]"
                    >
                      <span className="h-1.5 w-1 rounded-t-[1px] bg-slate-500" />
                      <span className="h-2.5 w-1 rounded-t-[1px] bg-cyan-400/80" />
                      <span className="h-3.5 w-1 rounded-t-[1px] bg-amber-400" />
                    </span>
                    <span className="truncate">
                      Tinggi: {primaryInd.shortLabel}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-slate-300 tabular-nums">
                    {formatMetricValue(primaryStats.min, primaryInd)}–
                    {formatMetricValue(primaryStats.max, primaryInd)}{' '}
                    {primaryInd.unit}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Floating Bottom-Left Interactive Map Legend */}
      <section
        aria-label="Legenda Interaktif Peta"
        data-testid="interactive-map-legend"
        data-metric-id={colorInd.id}
        data-active-tiers={activeLegendTiers.join(',')}
        className="hud-panel fixed bottom-3 left-3 z-20 hidden w-[284px] rounded-xl p-3 shadow-2xl md:block"
      >
        {legendBody}
      </section>

      {/* Mobile Compact Legend Toggle Button */}
      <div className="fixed right-2.5 top-[68px] z-20 md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
          aria-label="Buka legenda skala peta"
          className={`hud-panel inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
            hasTierFilter
              ? 'border-cyan-500/60 text-cyan-200'
              : 'text-slate-100'
          }`}
        >
          <ListFilter className="h-3.5 w-3.5 text-cyan-400" />
          <span>Legenda</span>
          {hasTierFilter && (
            <span className="font-mono text-[10px] text-cyan-300">
              ({activeLegendTiers.length})
            </span>
          )}
        </button>
      </div>

      {/* Mobile Collapsible Legend Popover */}
      {mobileOpen && (
        <div className="fixed inset-x-2.5 top-[118px] z-30 max-h-[68dvh] overflow-y-auto md:hidden">
          <div className="hud-panel rounded-xl p-3.5 shadow-2xl">
            <div className="mb-2 flex items-center justify-between border-b border-slate-800/80 pb-2">
              <span className="text-xs font-semibold text-slate-100">
                Legenda & Indeks Warna
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup legenda peta"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {legendBody}
          </div>
        </div>
      )}
    </>
  );
}
