import { useEffect, useMemo, useState } from 'react';
import { History, Pause, Play, TrendingUp } from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import {
  AVAILABLE_YEARS,
  BASELINE_HISTORICAL_YEAR,
  formatMetricValue,
  getIndicator,
  isProjectedYear,
} from '../../data/indicators';
import { getRecordsByLevel } from '../../data/indonesiaGeo';
import {
  TIMELINE_MAX_YEAR,
  TIMELINE_MIN_YEAR,
  computeTimelineDelta,
  getNextTimelineYear,
  getYearTrackPercent,
} from '../../utils/timelineHelpers';

const KEY_INDICATOR_SHORTCUTS = [
  { id: 'pdrb_per_kapita', label: 'PDRB' },
  { id: 'ipm', label: 'IPM' },
  { id: 'konektivitas', label: 'Logistik' },
] as const;

const ANCHOR_YEARS = [2022, 2024, 2026, 2028, 2030] as const;

export function TimelineSlider() {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const timelineHorizon = useTelemetryStore((s) => s.timelineHorizon);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);

  const setActiveYear = useTelemetryStore((s) => s.setActiveYear);
  const setTimelineHorizon = useTelemetryStore((s) => s.setTimelineHorizon);
  const setPrimaryMetricId = useTelemetryStore((s) => s.setPrimaryMetricId);

  const [isPlaying, setIsPlaying] = useState(false);

  const isProjected = isProjectedYear(activeYear);
  const records = useMemo(() => getRecordsByLevel(spatialLevel), [spatialLevel]);
  const primaryInd = getIndicator(primaryMetricId);

  const deltaSummary = useMemo(
    () => computeTimelineDelta(records, primaryMetricId, activeYear),
    [records, primaryMetricId, activeYear],
  );

  // Smooth auto-playback across 2022-2030 timeline
  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setInterval(() => {
      const current = useTelemetryStore.getState().activeYear;
      setActiveYear(getNextTimelineYear(current));
    }, 900);
    return () => window.clearInterval(timer);
  }, [isPlaying, setActiveYear]);

  const activePercent = getYearTrackPercent(activeYear);
  const historicalSplitPercent = getYearTrackPercent(BASELINE_HISTORICAL_YEAR);
  const projectedStartPercent = getYearTrackPercent(BASELINE_HISTORICAL_YEAR + 1);
  const boundaryDividerPercent =
    (historicalSplitPercent + projectedStartPercent) / 2;

  const deltaIsFavorable =
    primaryInd.polarity === 'higher-is-better'
      ? deltaSummary.absoluteDelta >= 0
      : deltaSummary.absoluteDelta <= 0;

  const handleSelectHorizon = (horizon: 'historical' | 'projected') => {
    setIsPlaying(false);
    setTimelineHorizon(horizon);
  };

  const handleRangeChange = (nextYear: number) => {
    setIsPlaying(false);
    setActiveYear(nextYear);
  };

  return (
    <section
      aria-label="Timeline Data Historis dan Proyeksi"
      data-testid="control-dock-timeline"
      data-horizon={timelineHorizon}
      data-year={activeYear}
      className="space-y-2.5 border-t border-slate-800/80 pt-3"
    >
      {/* Header Row: Title + Active Year + Play/Pause */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-300">
            Timeline Layer
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide ${
              isProjected
                ? 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
            }`}
          >
            {activeYear} · {isProjected ? 'PROYEKSI' : 'HISTORIS'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          aria-pressed={isPlaying}
          aria-label={isPlaying ? 'Jeda animasi timeline' : 'Putar animasi timeline'}
          title={isPlaying ? 'Jeda animasi timeline' : 'Putar 2022–2030'}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md border transition-colors md:h-7 md:w-7 ${
            isPlaying
              ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
              : 'border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300'
          }`}
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5 md:h-3 md:w-3" />
          ) : (
            <Play className="h-3.5 w-3.5 fill-current md:h-3 md:w-3" />
          )}
        </button>
      </div>

      {/* Historical vs Projected Layer Toggle */}
      <div
        role="group"
        aria-label="Pilih lapisan data historis atau proyeksi"
        className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950/75 p-0.5"
      >
        <button
          type="button"
          onClick={() => handleSelectHorizon('historical')}
          aria-pressed={timelineHorizon === 'historical'}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition-colors md:min-h-[34px] ${
            timelineHorizon === 'historical'
              ? 'bg-cyan-500/20 text-cyan-200 shadow-inner'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <History className="h-3.5 w-3.5 shrink-0" />
          <span>Historis</span>
          <span className="font-mono text-[9px] opacity-75">22–25</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectHorizon('projected')}
          aria-pressed={timelineHorizon === 'projected'}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition-colors md:min-h-[34px] ${
            timelineHorizon === 'projected'
              ? 'bg-amber-500/20 text-amber-200 shadow-inner'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5 shrink-0" />
          <span>Proyeksi</span>
          <span className="font-mono text-[9px] opacity-75">26–30</span>
        </button>
      </div>

      {/* Key Indicator Quick Selector (PDRB, IPM, Logistik) */}
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[10px] font-medium text-slate-400">
          Indikator Cepat
        </span>
        <div
          role="group"
          aria-label="Pilih cepat indikator utama"
          className="flex items-center gap-1"
        >
          {KEY_INDICATOR_SHORTCUTS.map((item) => {
            const active = primaryMetricId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPrimaryMetricId(item.id)}
                aria-pressed={active}
                className={`min-h-[44px] rounded border px-2.5 font-mono text-[10px] font-medium transition-colors md:min-h-[24px] md:px-2 md:py-0.5 ${
                  active
                    ? isProjected
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                      : 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dual-Zone Interactive Range Slider (2022 - 2030) */}
      <div className="pt-1">
        <div className="relative flex h-6 w-full items-center">
          {/* Background track split into Historical (cyan tint) & Projected (amber tint) */}
          <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="absolute inset-y-0 left-0 bg-cyan-500/25"
              style={{ width: `${boundaryDividerPercent}%` }}
            />
            <div
              className="absolute inset-y-0 right-0 bg-amber-500/25"
              style={{ left: `${boundaryDividerPercent}%` }}
            />
            {/* Active fill progress */}
            <div
              className={`absolute inset-y-0 left-0 transition-all duration-150 ${
                isProjected ? 'bg-amber-400/80' : 'bg-cyan-400/85'
              }`}
              style={{ width: `${activePercent}%` }}
            />
          </div>

          {/* 2025 | 2026 Historical-to-Projected Divider Line */}
          <div
            aria-hidden="true"
            title="Batas Historis (2025) → Proyeksi (2026)"
            className="pointer-events-none absolute top-1 h-4 w-0.5 -translate-x-1/2 bg-slate-300/80"
            style={{ left: `${boundaryDividerPercent}%` }}
          />

          {/* Year tick dots aligned precisely to track percentages */}
          <div className="pointer-events-none absolute inset-x-[6px] top-1/2 flex -translate-y-1/2 items-center justify-between">
            {AVAILABLE_YEARS.map((yr) => {
              const projectedTick = isProjectedYear(yr);
              const isSelected = yr === activeYear;
              return (
                <span
                  key={yr}
                  className={`h-1.5 w-1.5 rounded-full transition-colors ${
                    isSelected
                      ? 'opacity-0'
                      : projectedTick
                        ? 'bg-amber-300/55'
                        : 'bg-cyan-300/55'
                  }`}
                />
              );
            })}
          </div>

          {/* Native accessible range slider overlaid across full 100% width */}
          <input
            type="range"
            min={TIMELINE_MIN_YEAR}
            max={TIMELINE_MAX_YEAR}
            step={1}
            value={activeYear}
            onChange={(e) => handleRangeChange(Number(e.target.value))}
            aria-label="Slider tahun timeline historis dan proyeksi"
            aria-valuetext={`${activeYear} (${isProjected ? 'Proyeksi' : 'Historis'})`}
            className={`relative z-10 h-6 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-slate-950 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-slate-950 ${
              isProjected
                ? '[&::-moz-range-thumb]:bg-amber-400 [&::-webkit-slider-thumb]:bg-amber-400 [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(245,158,11,0.7)]'
                : '[&::-moz-range-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(6,182,212,0.7)]'
            }`}
          />
        </div>

        {/* Clickable Anchor Year Labels */}
        <div className="mt-1 flex items-center justify-between font-mono text-[10px] tabular-nums">
          {ANCHOR_YEARS.map((yr) => {
            const active = activeYear === yr;
            const projectedAnchor = isProjectedYear(yr);
            return (
              <button
                key={yr}
                type="button"
                onClick={() => handleRangeChange(yr)}
                className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded px-1 transition-colors md:min-h-[20px] md:min-w-0 md:py-0.5 ${
                  active
                    ? projectedAnchor
                      ? 'bg-amber-500/20 font-semibold text-amber-300'
                      : 'bg-cyan-500/20 font-semibold text-cyan-300'
                    : projectedAnchor
                      ? 'text-amber-400/65 hover:text-amber-300'
                      : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {yr}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Median Trajectory Readout */}
      <div className="flex items-center justify-between gap-2 rounded-md border border-slate-800/90 bg-slate-950/60 px-2 py-1.5 font-mono text-[10px] tabular-nums">
        <span className="truncate text-slate-400">
          Med {primaryInd.shortLabel}
        </span>
        <span
          className={`shrink-0 font-medium ${
            activeYear === deltaSummary.referenceYear
              ? 'text-slate-300'
              : deltaIsFavorable
                ? isProjected
                  ? 'text-amber-300'
                  : 'text-emerald-400'
                : 'text-rose-400'
          }`}
        >
          {activeYear === deltaSummary.referenceYear
            ? `${formatMetricValue(deltaSummary.currentMedian, primaryInd)} ${primaryInd.unit}`
            : `${deltaSummary.percentDelta >= 0 ? '+' : ''}${deltaSummary.percentDelta.toFixed(1)}% vs ${deltaSummary.referenceYear}`}
        </span>
      </div>
    </section>
  );
}
