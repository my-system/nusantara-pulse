import { useMemo, useState } from 'react';
import {
  Box,
  Compass,
  GitBranch,
  Layers,
  Map as MapIcon,
  Mountain,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import { INDICATORS } from '../../data/indicators';
import { getRecordsByLevel } from '../../data/indonesiaGeo';
import type { ArcCategory, MapSurfaceMode, VizMode } from '../../types/telemetry';
import { TimelineSlider } from './TimelineSlider';

const VIZ_MODES: {
  id: VizMode;
  label: string;
  shortDesc: string;
  icon: typeof MapIcon;
}[] = [
  { id: 'choropleth', label: '2D Choropleth', shortDesc: 'Peta warna datar', icon: MapIcon },
  { id: 'extrusion', label: '3D Extrusion', shortDesc: 'Elevasi 1 metrik', icon: Box },
  { id: 'bivariate', label: 'Bivariate 3D', shortDesc: 'Tinggi × Warna', icon: Layers },
  { id: 'flow', label: 'Flow Arc', shortDesc: 'Koridor antarpulau', icon: GitBranch },
];

const ARC_FILTERS: { id: ArcCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'maritim', label: 'Maritim' },
  { id: 'logistik', label: 'Logistik' },
  { id: 'energi', label: 'Energi' },
];

const SCALE_MODES: {
  id: 'standard' | 'diverging' | 'colorblind';
  label: string;
  hint: string;
}[] = [
  { id: 'standard', label: 'Standar', hint: 'Skala perseptual' },
  { id: 'diverging', label: 'Diverging Δ', hint: 'Berpusat median' },
  { id: 'colorblind', label: 'Okabe-Ito', hint: 'Ramah buta warna' },
];

const SURFACE_MODES: {
  id: MapSurfaceMode;
  label: string;
  shortLabel: string;
  tooltip: string;
  icon: typeof Compass;
}[] = [
  {
    id: 'auto',
    label: 'Auto Geografi',
    shortLabel: 'Auto Geo',
    tooltip: 'Jauh: balok 3D makro · Dekat: sungai, jalan & batas daerah',
    icon: Compass,
  },
  {
    id: 'terrain',
    label: 'Topografi 3D',
    shortLabel: 'Topografi',
    tooltip: 'Aktifkan relief pegunungan 3D nyata & hillshade DEM',
    icon: Mountain,
  },
  {
    id: 'minimal',
    label: 'Atlas Minimalis',
    shortLabel: 'Minimalis',
    tooltip: 'Kanvas polos bersih tanpa basemap detail',
    icon: Layers,
  },
];

export function ControlDock() {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const vizMode = useTelemetryStore((s) => s.vizMode);
  const colorScaleMode = useTelemetryStore((s) => s.colorScaleMode);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);
  const secondaryMetricId = useTelemetryStore((s) => s.secondaryMetricId);
  const arcCategoryFilter = useTelemetryStore((s) => s.arcCategoryFilter);
  const activeQuadrantFilter = useTelemetryStore((s) => s.activeQuadrantFilter);
  const activeDistributionBin = useTelemetryStore((s) => s.activeDistributionBin);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const showcaseShowDock = useTelemetryStore((s) => s.showcaseShowDock);
  const mapSurfaceMode = useTelemetryStore((s) => s.mapSurfaceMode);
  const autoRevealRegencies = useTelemetryStore((s) => s.autoRevealRegencies);

  const setSpatialLevel = useTelemetryStore((s) => s.setSpatialLevel);
  const setVizMode = useTelemetryStore((s) => s.setVizMode);
  const setColorScaleMode = useTelemetryStore((s) => s.setColorScaleMode);
  const setPrimaryMetricId = useTelemetryStore((s) => s.setPrimaryMetricId);
  const setSecondaryMetricId = useTelemetryStore((s) => s.setSecondaryMetricId);
  const setArcCategoryFilter = useTelemetryStore((s) => s.setArcCategoryFilter);
  const setActiveQuadrantFilter = useTelemetryStore((s) => s.setActiveQuadrantFilter);
  const setActiveDistributionBin = useTelemetryStore((s) => s.setActiveDistributionBin);
  const setMapSurfaceMode = useTelemetryStore((s) => s.setMapSurfaceMode);
  const setAutoRevealRegencies = useTelemetryStore((s) => s.setAutoRevealRegencies);

  const [mobileOpen, setMobileOpen] = useState(false);

  const records = useMemo(() => getRecordsByLevel(spatialLevel), [spatialLevel]);

  if (isStoryMode || (isShowcaseMode && !showcaseShowDock)) return null;

  const dockContent = (
    <div className="space-y-2.5">
      {/* Mobile-only Spatial Level & Metric controls */}
      <div className="space-y-2 border-b border-[#E5E4DF] pb-2.5 lg:hidden">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setSpatialLevel('province')}
            className={`min-h-[44px] rounded-lg border font-mono text-xs font-semibold transition-colors ${
              spatialLevel === 'province'
                ? 'border-[#111111] bg-[#111111] text-white'
                : 'border-[#E5E4DF] bg-[#F7F6F3] text-[#6B6B73]'
            }`}
          >
            38 Provinsi
          </button>
          <button
            type="button"
            onClick={() => setSpatialLevel('regency')}
            className={`min-h-[44px] rounded-lg border font-mono text-xs font-semibold transition-colors ${
              spatialLevel === 'regency'
                ? 'border-[#111111] bg-[#111111] text-white'
                : 'border-[#E5E4DF] bg-[#F7F6F3] text-[#6B6B73]'
            }`}
          >
            514 Kab/Kota
          </button>
        </div>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-[#6B6B73]">
            Indikator Utama
          </span>
          <select
            value={primaryMetricId}
            onChange={(e) => setPrimaryMetricId(e.target.value)}
            className="h-11 w-full rounded-lg border border-[#E5E4DF] bg-white px-2.5 text-xs text-[#111111]"
          >
            {INDICATORS.map((ind) => (
              <option key={ind.id} value={ind.id} className="bg-white text-[#111111]">
                {ind.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Mode Visualisasi */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#111111]">
          <span>Mode Visualisasi</span>
          <span className="font-mono text-[10px] font-medium text-[#71717A]">
            {records.length} WILAYAH
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {VIZ_MODES.map((m) => {
            const Icon = m.icon;
            const active = vizMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setVizMode(m.id)}
                aria-pressed={active}
                className={`flex min-h-[44px] flex-col items-start justify-center rounded-lg border px-2 py-1.5 text-left transition-colors ${
                  active
                    ? 'border-[#111111] bg-[#111111] text-white shadow-sm'
                    : 'border-[#E5E4DF] bg-[#F7F6F3]/80 text-[#111111] hover:border-[#111111]/35 hover:bg-white'
                }`}
              >
                <span className="flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap">
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? 'text-[#E39A67]' : 'text-[#6B6B73]'
                    }`}
                  />
                  {m.label}
                </span>
                <span
                  className={`mt-0.5 text-[10px] ${
                    active ? 'text-white/75' : 'text-[#6B6B73]'
                  }`}
                >
                  {m.shortDesc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Color Scale Mode Selector (Sequential / Diverging / Colorblind-Safe) */}
      {vizMode !== 'bivariate' && (
        <div className="border-t border-[#E5E4DF] pt-2">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#111111]">
              Skala Warna
            </span>
            <span className="font-mono text-[9px] text-[#71717A]">
              {SCALE_MODES.find((m) => m.id === colorScaleMode)?.hint}
            </span>
          </div>
          <div
            role="group"
            aria-label="Pilih mode skala warna peta"
            className="grid grid-cols-3 gap-1 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-0.5"
          >
            {SCALE_MODES.map((mode) => {
              const active = colorScaleMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setColorScaleMode(mode.id)}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-md px-1.5 font-mono text-[10px] font-semibold transition-colors md:min-h-[26px] ${
                    active
                      ? 'bg-[#111111] text-white shadow-sm'
                      : 'text-[#6B6B73] hover:text-[#111111]'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Permukaan Geografi (Auto Geografi / Topografi 3D / Atlas Minimalis) */}
      <div className="border-t border-[#E5E4DF] pt-2">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#111111]">
            Permukaan Geografi
          </span>
          <span className="font-mono text-[9px] text-[#71717A]">
            {SURFACE_MODES.find((m) => m.id === mapSurfaceMode)?.label}
          </span>
        </div>
        <div
          role="group"
          aria-label="Pilih mode permukaan geografi peta"
          className="grid grid-cols-3 gap-1 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-0.5"
        >
          {SURFACE_MODES.map((mode) => {
            const Icon = mode.icon;
            const active = mapSurfaceMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                data-testid={`surface-mode-${mode.id}`}
                onClick={() => setMapSurfaceMode(mode.id)}
                aria-pressed={active}
                title={mode.tooltip}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 text-[10px] font-semibold transition-colors md:min-h-[34px] ${
                  active
                    ? mode.id === 'terrain'
                      ? 'bg-[#B8652B] text-white shadow-sm'
                      : 'bg-[#111111] text-white shadow-sm'
                    : 'text-[#6B6B73] hover:bg-white hover:text-[#111111]'
                }`}
              >
                <Icon
                  className={`h-3 w-3 shrink-0 ${
                    active ? 'text-white' : 'text-[#6B6B73]'
                  }`}
                />
                <span className="leading-none whitespace-nowrap">{mode.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {mapSurfaceMode !== 'minimal' && (
          <button
            type="button"
            role="switch"
            aria-checked={autoRevealRegencies}
            data-testid="toggle-auto-reveal-regencies"
            onClick={() => setAutoRevealRegencies(!autoRevealRegencies)}
            className="mt-1.5 flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-[#E5E4DF] bg-white px-2.5 py-1.5 text-left transition-colors hover:border-[#111111]/30 md:min-h-[32px]"
          >
            <span className="text-[10.5px] font-medium text-[#27272A]">
              Auto-Reveal Kab/Kota saat Zoom
            </span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                autoRevealRegencies ? 'bg-[#B8652B]' : 'bg-[#D4D4D8]'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                  autoRevealRegencies ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>
        )}
      </div>

      {/* Historical vs Projected Timeline Slider */}
      <TimelineSlider />

      {/* Bivariate 3D Variable Controls */}
      {vizMode === 'bivariate' && (
        <div className="space-y-2 border-t border-slate-800/80 pt-3">
          <div className="text-xs font-medium text-slate-300">
            Pemetaan Bivariat 3D
          </div>
          <label className="block">
            <span className="mb-1 block text-[11px] text-slate-400">
              Tinggi Balok 3D (Elevasi)
            </span>
            <select
              aria-label="Metrik tinggi balok 3D"
              value={primaryMetricId}
              onChange={(e) => setPrimaryMetricId(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-700 bg-slate-900/90 px-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none md:h-9"
            >
              {INDICATORS.map((ind) => (
                <option key={ind.id} value={ind.id} className="bg-slate-950">
                  {ind.shortLabel} ({ind.unit})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] text-slate-400">
              Warna Poligon (Skala)
            </span>
            <select
              aria-label="Metrik warna poligon bivariat"
              value={secondaryMetricId}
              onChange={(e) => setSecondaryMetricId(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-700 bg-slate-900/90 px-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none md:h-9"
            >
              {INDICATORS.map((ind) => (
                <option key={ind.id} value={ind.id} className="bg-slate-950">
                  {ind.shortLabel} ({ind.unit})
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {/* Flow Corridor Filter */}
      {vizMode === 'flow' && (
        <div className="space-y-2 border-t border-slate-800/80 pt-3">
          <div className="text-xs font-medium text-slate-300">
            Filter Koridor Aliran
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {ARC_FILTERS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setArcCategoryFilter(cat.id)}
                aria-pressed={arcCategoryFilter === cat.id}
                className={`min-h-[44px] rounded-md border px-2 text-xs font-medium transition-colors md:min-h-[34px] ${
                  arcCategoryFilter === cat.id
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Active Quadrant or Histogram Bin Filter Banners */}
      {activeQuadrantFilter && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-2 text-xs text-emerald-200">
          <span>Filter Kuadran: {activeQuadrantFilter}</span>
          <button
            type="button"
            onClick={() => setActiveQuadrantFilter(null)}
            className="min-h-[32px] px-1 font-mono text-[11px] text-emerald-300 underline hover:text-white"
          >
            Reset
          </button>
        </div>
      )}
      {activeDistributionBin && (
        <div className="flex items-center justify-between rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-2 text-xs text-cyan-200">
          <span className="truncate font-mono text-[11px]">
            Bin: {activeDistributionBin.label}
          </span>
          <button
            type="button"
            onClick={() => setActiveDistributionBin(null)}
            className="min-h-[32px] shrink-0 px-1 font-mono text-[11px] text-cyan-300 underline hover:text-white"
          >
            Reset
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Floating Left Control Dock */}
      <aside
        aria-label="Kontrol Visualisasi Peta"
        className={`hud-panel fixed top-[70px] z-20 hidden w-[284px] overflow-y-auto overscroll-contain rounded-xl p-2.5 md:left-[calc(var(--rail-offset,0px)+12px)] md:block ${
          isShowcaseMode
            ? 'max-h-[calc(100dvh-224px)]'
            : 'max-h-[calc(100dvh-410px)]'
        }`}
      >
        {dockContent}
      </aside>

      {/* Mobile Compact Control Toggle Button */}
      <div className="fixed left-2.5 top-[68px] z-20 md:hidden">
        <button
          type="button"
          data-testid="mobile-control-dock-toggle"
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
          aria-label="Buka kontrol peta dan mode visualisasi"
          className="hud-panel inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-xs font-semibold text-[#111111]"
        >
          <SlidersHorizontal className="h-4 w-4 text-[#B8652B]" />
          <span>Kontrol Peta</span>
        </button>
      </div>

      {/* Mobile Collapsible Control Sheet with backdrop & scroll isolation */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Tutup panel kontrol"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-[#111111]/45 backdrop-blur-[2px]"
          />
          <aside
            aria-label="Pengaturan Layer dan Metrik Mobile"
            className="hud-panel safe-bottom absolute inset-x-2.5 top-[68px] max-h-[calc(100dvh-84px)] overflow-y-auto overscroll-contain touch-pan-y rounded-xl p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#E5E4DF] pb-2">
              <span className="font-display text-xs font-semibold text-[#111111]">
                Pengaturan Layer &amp; Metrik
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup panel kontrol"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-[#52525B] hover:bg-[#F2F0EB] hover:text-[#111111]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {dockContent}
          </aside>
        </div>
      )}
    </>
  );
}
