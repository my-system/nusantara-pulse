import { useMemo, useState } from 'react';
import {
  Box,
  GitBranch,
  Layers,
  Map as MapIcon,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import { INDICATORS } from '../../data/indicators';
import { getRecordsByLevel } from '../../data/indonesiaGeo';
import type { ArcCategory, VizMode } from '../../types/telemetry';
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

export function ControlDock() {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const vizMode = useTelemetryStore((s) => s.vizMode);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);
  const secondaryMetricId = useTelemetryStore((s) => s.secondaryMetricId);
  const arcCategoryFilter = useTelemetryStore((s) => s.arcCategoryFilter);
  const activeQuadrantFilter = useTelemetryStore((s) => s.activeQuadrantFilter);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const showcaseShowDock = useTelemetryStore((s) => s.showcaseShowDock);

  const setSpatialLevel = useTelemetryStore((s) => s.setSpatialLevel);
  const setVizMode = useTelemetryStore((s) => s.setVizMode);
  const setPrimaryMetricId = useTelemetryStore((s) => s.setPrimaryMetricId);
  const setSecondaryMetricId = useTelemetryStore((s) => s.setSecondaryMetricId);
  const setArcCategoryFilter = useTelemetryStore((s) => s.setArcCategoryFilter);
  const setActiveQuadrantFilter = useTelemetryStore((s) => s.setActiveQuadrantFilter);

  const [mobileOpen, setMobileOpen] = useState(false);

  const records = useMemo(() => getRecordsByLevel(spatialLevel), [spatialLevel]);

  if (isStoryMode || (isShowcaseMode && !showcaseShowDock)) return null;

  const dockContent = (
    <div className="space-y-3.5">
      {/* Mobile-only Spatial Level, Metric, and Year controls */}
      <div className="space-y-2.5 border-b border-slate-800/80 pb-3 lg:hidden">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setSpatialLevel('province')}
            className={`min-h-[44px] rounded-lg border font-mono text-xs transition-colors ${
              spatialLevel === 'province'
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-700/80 bg-slate-900/70 text-slate-400'
            }`}
          >
            38 Provinsi
          </button>
          <button
            type="button"
            onClick={() => setSpatialLevel('regency')}
            className={`min-h-[44px] rounded-lg border font-mono text-xs transition-colors ${
              spatialLevel === 'regency'
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-700/80 bg-slate-900/70 text-slate-400'
            }`}
          >
            514 Kab/Kota
          </button>
        </div>

        <label className="block">
          <span className="mb-1 block text-[11px] text-slate-400">
            Indikator Utama
          </span>
          <select
            value={primaryMetricId}
            onChange={(e) => setPrimaryMetricId(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100"
          >
            {INDICATORS.map((ind) => (
              <option key={ind.id} value={ind.id} className="bg-slate-950">
                {ind.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Mode Visualisasi */}
      <div>
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-300">
          <span>Mode Visualisasi</span>
          <span className="font-mono text-[10px] text-slate-500">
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
                className={`flex min-h-[44px] flex-col items-start justify-center rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:bg-slate-800/60'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? 'text-cyan-400' : 'text-slate-400'
                    }`}
                  />
                  {m.label}
                </span>
                <span className="mt-0.5 text-[10px] text-slate-400">
                  {m.shortDesc}
                </span>
              </button>
            );
          })}
        </div>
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
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-900/90 px-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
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
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-900/90 px-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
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
                className={`min-h-[36px] rounded-md border px-2 text-xs font-medium transition-colors ${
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

      {/* Active Quadrant Filter Banner */}
      {activeQuadrantFilter && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-2 text-xs text-emerald-200">
          <span>Filter Kuadran: {activeQuadrantFilter}</span>
          <button
            type="button"
            onClick={() => setActiveQuadrantFilter(null)}
            className="font-mono text-[11px] text-emerald-300 underline hover:text-white"
          >
            Reset
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Floating Left Control Dock (sized to sit cleanly above InteractiveMapLegend) */}
      <aside
        aria-label="Kontrol Visualisasi Peta"
        className={`hud-panel fixed left-3 top-[74px] z-20 hidden w-[284px] overflow-y-auto rounded-xl p-3.5 md:block ${
          isShowcaseMode
            ? 'max-h-[calc(100dvh-224px)]'
            : 'max-h-[calc(100dvh-404px)]'
        }`}
      >
        {dockContent}
      </aside>

      {/* Mobile Compact Control Toggle Button */}
      <div className="fixed left-2.5 top-[68px] z-20 md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
          aria-label="Buka kontrol peta dan mode visualisasi"
          className="hud-panel inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-xs font-medium text-slate-100"
        >
          <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
          <span>Kontrol Peta</span>
        </button>
      </div>

      {/* Mobile Collapsible Control Panel */}
      {mobileOpen && (
        <div className="fixed inset-x-2.5 top-[118px] z-30 max-h-[68dvh] overflow-y-auto md:hidden">
          <div className="hud-panel rounded-xl p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-100">
                Pengaturan Layer & Metrik
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup panel kontrol"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {dockContent}
          </div>
        </div>
      )}
    </>
  );
}
