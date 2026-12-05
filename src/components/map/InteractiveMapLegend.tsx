import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Filter,
  GitBranch,
  Layers,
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
import { computeRegionStats, getMetricValue } from '../../engine/analyticsEngine';
import { getLegendGradientCss, NO_DATA_CSS } from '../../utils/colorScales';
import {
  buildBivariateMatrix,
  buildLegendScale,
  getMedianPercent,
  getRegionLegendMarker,
} from '../../utils/legendHelpers';
import { BivariateMatrixLegend } from './BivariateMatrixLegend';

const FLOW_CORRIDOR_KEYS = [
  { id: 'maritim', label: 'Tol Laut & Maritim', swatch: '#06B6D4' },
  { id: 'logistik', label: 'Logistik & Kontainer', swatch: '#10B981' },
  { id: 'energi', label: 'Energi & Mineral', swatch: '#F59E0B' },
] as const;

export function InteractiveMapLegend() {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const vizMode = useTelemetryStore((s) => s.vizMode);
  const colorScaleMode = useTelemetryStore((s) => s.colorScaleMode);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);
  const secondaryMetricId = useTelemetryStore((s) => s.secondaryMetricId);
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const hoveredRegionCode = useTelemetryStore((s) => s.hoveredRegionCode);
  const activeLegendTiers = useTelemetryStore((s) => s.activeLegendTiers);
  const hoveredLegendTier = useTelemetryStore((s) => s.hoveredLegendTier);
  const activeBivariateCells = useTelemetryStore((s) => s.activeBivariateCells);
  const hoveredBivariateCell = useTelemetryStore((s) => s.hoveredBivariateCell);
  const arcCategoryFilter = useTelemetryStore((s) => s.arcCategoryFilter);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);

  const toggleLegendTier = useTelemetryStore((s) => s.toggleLegendTier);
  const clearLegendTiers = useTelemetryStore((s) => s.clearLegendTiers);
  const setHoveredLegendTier = useTelemetryStore((s) => s.setHoveredLegendTier);
  const toggleBivariateCell = useTelemetryStore((s) => s.toggleBivariateCell);
  const setHoveredBivariateCell = useTelemetryStore((s) => s.setHoveredBivariateCell);
  const setArcCategoryFilter = useTelemetryStore((s) => s.setArcCategoryFilter);

  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const records = useMemo(() => getRecordsByLevel(spatialLevel), [spatialLevel]);
  const primaryInd = getIndicator(primaryMetricId);
  const secondaryInd = getIndicator(secondaryMetricId);
  const isBivariate = vizMode === 'bivariate';
  const isFlow = vizMode === 'flow';
  const isProjected = isProjectedYear(activeYear);

  const primaryStats = useMemo(
    () => computeRegionStats(records, primaryMetricId, activeYear),
    [records, primaryMetricId, activeYear],
  );
  const secondaryStats = useMemo(
    () => computeRegionStats(records, secondaryMetricId, activeYear),
    [records, secondaryMetricId, activeYear],
  );

  const noDataCount = useMemo(() => {
    let missing = 0;
    for (const rec of records) {
      if (!Number.isFinite(getMetricValue(rec, primaryMetricId, activeYear))) {
        missing += 1;
      }
    }
    return missing;
  }, [records, primaryMetricId, activeYear]);

  const tiers = useMemo(
    () =>
      buildLegendScale(
        records,
        primaryMetricId,
        activeYear,
        primaryInd.polarity,
        primaryStats,
        colorScaleMode,
      ),
    [records, primaryMetricId, activeYear, primaryInd.polarity, primaryStats, colorScaleMode],
  );

  const bivariateCells = useMemo(
    () =>
      isBivariate
        ? buildBivariateMatrix(
            records,
            primaryMetricId,
            secondaryMetricId,
            activeYear,
            primaryStats,
            secondaryStats,
            secondaryInd.polarity,
          )
        : [],
    [
      isBivariate,
      records,
      primaryMetricId,
      secondaryMetricId,
      activeYear,
      primaryStats,
      secondaryStats,
      secondaryInd.polarity,
    ],
  );

  const medianPct = useMemo(
    () => getMedianPercent(primaryStats, colorScaleMode),
    [primaryStats, colorScaleMode],
  );

  const gradientCss = getLegendGradientCss(primaryInd.polarity, colorScaleMode);

  const activeRegionRecord = useMemo(() => {
    const code = hoveredRegionCode ?? selectedRegionCode;
    if (!code) return null;
    return findRecordByCode(code, spatialLevel);
  }, [hoveredRegionCode, selectedRegionCode, spatialLevel]);

  const regionMarker = useMemo(
    () =>
      getRegionLegendMarker(
        activeRegionRecord,
        primaryMetricId,
        activeYear,
        primaryInd.polarity,
        primaryStats,
        colorScaleMode,
      ),
    [activeRegionRecord, primaryMetricId, activeYear, primaryInd.polarity, primaryStats, colorScaleMode],
  );

  const hasActiveFilter =
    activeLegendTiers.length > 0 || activeBivariateCells.length > 0;

  // Compact Read-Only Telemetry Legend during Showcase Mode & Story Mode (instant 3-second readability!)
  if (isShowcaseMode || isStoryMode) {
    return (
      <aside
        aria-label="Legenda Aktif Presentasi"
        data-testid="showcase-compact-legend"
        data-showcase-id="explorer-bivariate-legend"
        className="hud-panel pointer-events-none fixed right-3 top-[62px] z-20 hidden w-[244px] rounded-xl border border-[#D4D1C9] bg-white/95 p-2.5 text-[#111111] shadow-2xl transition-opacity duration-300 sm:block"
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[10px] font-bold uppercase tracking-wider text-[#B8652B]">
            {isBivariate
              ? 'Matriks Bivariate 3D'
              : isFlow
                ? 'Koridor Aliran'
                : primaryInd.shortLabel}
          </span>
          <span
            className={`shrink-0 font-mono text-[9px] font-semibold tabular-nums ${
              isProjected ? 'text-[#9A4E1C]' : 'text-[#52525B]'
            }`}
          >
            {activeYear} · {isProjected ? 'Proyeksi' : 'Historis'}
          </span>
        </div>

        {isBivariate ? (
          <BivariateMatrixLegend
            cells={bivariateCells}
            primaryInd={primaryInd}
            secondaryInd={secondaryInd}
            activeCells={[]}
            hoveredCell={null}
            compact
          />
        ) : (
          <div className="space-y-1.5">
            <div className="relative h-2.5 w-full overflow-hidden rounded-full border border-[#E5E4DF]">
              <div
                className="h-full w-full"
                style={{ background: gradientCss }}
              />
              <div
                className="absolute inset-y-0 w-0.5 bg-[#111111] ring-1 ring-white"
                style={{ left: `${medianPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between font-mono text-[9px] tabular-nums text-[#52525B]">
              <span>{formatMetricValue(primaryStats.min, primaryInd)}</span>
              <span className="text-[#111111]">
                Med {formatMetricValue(primaryStats.median, primaryInd)}
              </span>
              <span>{formatMetricValue(primaryStats.max, primaryInd)}</span>
            </div>
            {isFlow && (
              <div className="flex flex-wrap gap-1.5 border-t border-[#E5E4DF] pt-1.5">
                {FLOW_CORRIDOR_KEYS.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1 font-mono text-[9px] font-medium text-[#3F3F46]"
                  >
                    <span
                      className="h-1.5 w-2.5 rounded-full"
                      style={{ backgroundColor: c.swatch }}
                    />
                    {c.label.split(' ')[0]}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>
    );
  }

  const legendBody = (
    <div className="space-y-2">
      {/* Bivariate 3x3 Interactive Matrix OR 1D Continuous Ramp + 5-Tier Markers */}
      {isBivariate ? (
        <BivariateMatrixLegend
          cells={bivariateCells}
          primaryInd={primaryInd}
          secondaryInd={secondaryInd}
          activeCells={activeBivariateCells}
          hoveredCell={hoveredBivariateCell}
          onToggleCell={toggleBivariateCell}
          onHoverCell={setHoveredBivariateCell}
        />
      ) : (
        <>
          <div className="space-y-1">
            {colorScaleMode !== 'standard' && (
              <div className="flex items-center justify-between rounded border border-[#E5E4DF] bg-[#F7F6F3] px-2 py-0.5 font-mono text-[9px] font-medium text-[#9A4E1C]">
                <span>
                  {colorScaleMode === 'diverging'
                    ? 'Skala Diverging (Δ vs Median Nasional)'
                    : 'Palet Okabe-Ito (Ramah Buta Warna)'}
                </span>
              </div>
            )}

            <div className="relative pt-1">
              {regionMarker && (
                <div
                  data-testid="legend-active-marker"
                  className="pointer-events-none absolute -top-0.5 z-20 -translate-x-1/2 transition-all duration-150"
                  style={{ left: `${regionMarker.perceptualPercent}%` }}
                >
                  <div className="h-2 w-2 rotate-45 border border-white bg-[#111111] shadow-sm" />
                </div>
              )}

              <div className="relative h-3 w-full overflow-hidden rounded-full border border-[#D6D3CB]">
                <div
                  className="h-full w-full"
                  style={{ background: gradientCss }}
                />
                <div className="absolute inset-0 grid grid-cols-5">
                  {tiers.map((tier) => {
                    const isSelected = activeLegendTiers.includes(tier.index);
                    const isHovered = hoveredLegendTier === tier.index;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => toggleLegendTier(tier.index)}
                        onMouseEnter={() => setHoveredLegendTier(tier.index)}
                        onMouseLeave={() => setHoveredLegendTier(null)}
                        aria-pressed={isSelected}
                        aria-label={`Filter rentang ${tier.label}: ${formatMetricValue(
                          tier.minVal,
                          primaryInd,
                        )} hingga ${formatMetricValue(tier.maxVal, primaryInd)} ${primaryInd.unit}`}
                        className={`h-full border-r border-white/40 last:border-r-0 transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#111111] ${
                          isSelected
                            ? 'bg-[#111111]/15 ring-1 ring-inset ring-[#111111]'
                            : isHovered
                              ? 'bg-white/25'
                              : 'hover:bg-white/15'
                        }`}
                      />
                    );
                  })}
                </div>
                <div
                  title={`Median Nasional: ${formatMetricValue(primaryStats.median, primaryInd)} ${primaryInd.unit}`}
                  className="pointer-events-none absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-[#111111] ring-1 ring-white/90"
                  style={{ left: `${medianPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-[#6B6B73]">
              <span>{formatMetricValue(primaryStats.min, primaryInd)}</span>
              <span className="text-[9px] font-semibold text-[#111111]">
                Med {formatMetricValue(primaryStats.median, primaryInd)}
              </span>
              <span>{formatMetricValue(primaryStats.max, primaryInd)}</span>
            </div>
          </div>

          {/* Interactive 5-Tier Index Markers */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] text-[#6B6B73]">
              <span>Indeks Kelas (klik untuk filter)</span>
              <span className="font-mono text-[9px] text-[#71717A]">
                {spatialLevel === 'province' ? 'Prov' : 'Kab/Kota'}
              </span>
            </div>

            <div
              role="group"
              aria-label={`Penanda indeks warna untuk ${primaryInd.label}`}
              className="space-y-0.5"
            >
              {[...tiers].reverse().map((tier) => {
                const isSelected = activeLegendTiers.includes(tier.index);
                const isHovered = hoveredLegendTier === tier.index;
                const isDimmed =
                  activeLegendTiers.length > 0 && !isSelected && !isHovered;

                return (
                  <button
                    key={tier.id}
                    type="button"
                    data-testid={`legend-tier-${tier.index}`}
                    onClick={() => toggleLegendTier(tier.index)}
                    onMouseEnter={() => setHoveredLegendTier(tier.index)}
                    onMouseLeave={() => setHoveredLegendTier(null)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border px-2 py-0.5 text-left transition-all md:min-h-[24px] ${
                      isSelected
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : isHovered
                          ? 'border-[#D6D3CB] bg-[#F2F0EB] text-[#111111]'
                          : 'border-transparent bg-[#F7F6F3]/80 text-[#27272A] hover:border-[#E5E4DF] hover:bg-[#F2F0EB]'
                    } ${isDimmed ? 'opacity-45' : 'opacity-100'}`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[3px] border border-black/15"
                        style={{ backgroundColor: tier.swatchCss }}
                      />
                      <span className="truncate text-[11px] font-medium">
                        {tier.label}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 font-mono text-[10px] tabular-nums">
                      <span className={isSelected ? 'text-white/75' : 'text-[#6B6B73]'}>
                        {formatMetricValue(tier.minVal, primaryInd)}–
                        {formatMetricValue(tier.maxVal, primaryInd)}
                      </span>
                      <span
                        className={`min-w-[20px] rounded px-1 text-right text-[10px] font-semibold ${
                          isSelected
                            ? 'bg-white/15 text-white'
                            : 'text-[#111111]'
                        }`}
                      >
                        {tier.count}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {noDataCount > 0 && (
              <div className="flex items-center justify-between rounded-md border border-slate-800/80 bg-slate-950/60 px-2 py-1 text-[10px] text-slate-400">
                <span className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-[3px] border border-slate-600"
                    style={{ backgroundColor: NO_DATA_CSS }}
                  />
                  <span>Data Tidak Tersedia (N/A)</span>
                </span>
                <span className="font-mono tabular-nums">{noDataCount}</span>
              </div>
            )}
          </div>
        </>
      )}

      {/* Flow Corridor Category Legend */}
      {isFlow && (
        <div className="space-y-1.5 border-t border-slate-800/80 pt-2">
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-300">
            <GitBranch className="h-3 w-3 text-amber-400" />
            <span>Koridor Aliran (klik filter)</span>
          </div>
          <div className="grid grid-cols-1 gap-1">
            {FLOW_CORRIDOR_KEYS.map((item) => {
              const active = arcCategoryFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setArcCategoryFilter(active ? 'all' : item.id)}
                  aria-pressed={active}
                  className={`flex min-h-[44px] items-center justify-between rounded-md border px-2 py-1 text-[10px] transition-colors md:min-h-[26px] ${
                    active
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800/80 bg-slate-900/50 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-1.5 w-4 rounded-full"
                      style={{ backgroundColor: item.swatch }}
                    />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono text-[9px] text-slate-400">
                    {active ? 'Aktif' : 'Filter'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Hovered / Selected Region Readout */}
      {regionMarker && !isBivariate && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] px-2.5 py-1">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white"
              style={{ backgroundColor: regionMarker.swatchCss }}
            />
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-[#111111]">
                {regionMarker.regionName}
              </div>
              <div className="font-mono text-[9px] text-[#6B6B73]">
                Kelas: {regionMarker.tierLabel}
              </div>
            </div>
          </div>
          <div className="shrink-0 text-right font-mono text-[11px] font-bold tabular-nums text-[#B8652B]">
            {formatMetricValue(regionMarker.value, primaryInd)}{' '}
            <span className="text-[9px] font-normal text-[#6B6B73]">
              {primaryInd.unit}
            </span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Floating Interactive Map Legend */}
      <section
        aria-label="Legenda Interaktif Peta"
        data-testid="interactive-map-legend"
        className="hud-panel fixed bottom-3 z-20 hidden w-[284px] rounded-xl md:left-[calc(var(--rail-offset,0px)+12px)] md:block"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 shrink-0 text-[#B8652B]" />
              <h2 className="font-display truncate text-xs font-bold text-[#111111]">
                {isBivariate
                  ? 'Matriks Bivariate 3×3'
                  : `Skala ${primaryInd.shortLabel}`}
              </h2>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-[#6B6B73]">
              <span>{isBivariate ? 'Elevasi × Warna' : primaryInd.unit}</span>
              <span aria-hidden="true">·</span>
              <span className={isProjected ? 'font-semibold text-[#9A4E1C]' : 'font-semibold text-[#111111]'}>
                {activeYear} {isProjected ? 'Proyeksi' : 'Historis'}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearLegendTiers}
                aria-label="Reset filter legenda"
                title="Reset filter legenda"
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[#B8652B]/50 bg-[#B8652B]/10 px-1.5 font-mono text-[10px] font-semibold text-[#9A4E1C] transition-colors hover:bg-[#B8652B]/20"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDesktopCollapsed((c) => !c)}
              aria-expanded={!desktopCollapsed}
              aria-label={
                desktopCollapsed
                  ? 'Bentangkan legenda peta'
                  : 'Ringkas legenda peta'
              }
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#6B6B73] transition-colors hover:bg-[#F2F0EB] hover:text-[#111111]"
            >
              {desktopCollapsed ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {!desktopCollapsed && (
          <div className="border-t border-[#E5E4DF] px-3 pb-2.5 pt-2">
            {legendBody}
          </div>
        )}
      </section>

      {/* Mobile Compact Legend Toggle Button */}
      <div className="fixed right-2.5 top-[68px] z-20 md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
          aria-label="Buka legenda peta interaktif"
          className={`hud-panel inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-xs font-medium transition-colors ${
            hasActiveFilter
              ? 'border-cyan-500/60 text-cyan-200'
              : 'text-slate-100'
          }`}
        >
          <Filter className="h-3.5 w-3.5 text-cyan-400" />
          <span>Legenda</span>
          {hasActiveFilter && (
            <span className="rounded bg-cyan-500/25 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
              {activeLegendTiers.length + activeBivariateCells.length}
            </span>
          )}
        </button>
      </div>

      {/* Mobile Legend Popover with backdrop & scroll isolation */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Tutup legenda peta"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px]"
          />
          <section
            aria-label="Legenda Interaktif Peta Mobile"
            className="hud-panel safe-bottom absolute inset-x-2.5 top-[68px] max-h-[calc(100dvh-84px)] overflow-y-auto overscroll-contain touch-pan-y rounded-xl p-3.5 shadow-2xl"
          >
            <div className="mb-2.5 flex items-center justify-between border-b border-slate-800/80 pb-2">
              <div className="min-w-0">
                <div className="font-display truncate text-xs font-semibold text-slate-100">
                  {isBivariate
                    ? 'Matriks Bivariate 3×3'
                    : `Skala ${primaryInd.shortLabel}`}
                </div>
                <div className="font-mono text-[10px] text-slate-400">
                  {primaryInd.unit} · {activeYear}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={clearLegendTiers}
                    className="inline-flex min-h-[44px] items-center rounded-md border border-cyan-500/40 bg-cyan-500/15 px-3 font-mono text-[11px] text-cyan-200"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Tutup legenda"
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {legendBody}
          </section>
        </div>
      )}
    </>
  );
}
