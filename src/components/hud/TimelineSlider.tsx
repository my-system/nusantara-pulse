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
      className="space-y-2 border-t border-[#E5E4DF] pt-2"
    >
      {/* Header Row: Title + Active Year + Play/Pause */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[#111111]">
            Timeline Layer
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tracking-wide ${
              isProjected
                ? 'border border-[#B8652B]/40 bg-[#B8652B]/12 text-[#9A4E1C]'
                : 'border border-[#E5E4DF] bg-[#F7F6F3] text-[#111111]'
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
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md border transition-colors md:h-6 md:w-6 ${
            isPlaying
              ? 'border-[#B8652B] bg-[#B8652B] text-white'
              : 'border-[#E5E4DF] bg-white text-[#111111] hover:border-[#111111]'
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
        className="grid grid-cols-2 gap-1 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-0.5"
      >
        <button
          type="button"
          onClick={() => handleSelectHorizon('historical')}
          aria-pressed={timelineHorizon === 'historical'}
          className={`flex min-h-[44px] items-center justify-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors md:min-h-[28px] ${
            timelineHorizon === 'historical'
              ? 'bg-[#111111] text-white shadow-sm'
              : 'text-[#6B6B73] hover:text-[#111111]'
          }`}
        >
          <History className="h-3 w-3 shrink-0" />
          <span>Historis</span>
          <span className="font-mono text-[9px] opacity-75">22–25</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectHorizon('projected')}
          aria-pressed={timelineHorizon === 'projected'}
          className={`flex min-h-[44px] items-center justify-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors md:min-h-[28px] ${
            timelineHorizon === 'projected'
              ? 'bg-[#B8652B] text-white shadow-sm'
              : 'text-[#6B6B73] hover:text-[#111111]'
          }`}
        >
          <TrendingUp className="h-3 w-3 shrink-0" />
          <span>Proyeksi</span>
          <span className="font-mono text-[9px] opacity-75">26–30</span>
        </button>
      </div>

      {/* Key Indicator Quick Selector (PDRB, IPM, Logistik) */}
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[10px] font-medium text-[#6B6B73]">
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
                className={`min-h-[44px] rounded border px-2 font-mono text-[10px] font-semibold transition-colors md:min-h-[22px] md:px-1.5 md:py-0.5 ${
                  active
                    ? isProjected
                      ? 'border-[#B8652B] bg-[#B8652B] text-white'
                      : 'border-[#111111] bg-[#111111] text-white'
                    : 'border-[#E5E4DF] bg-white text-[#52525B] hover:border-[#111111]/40 hover:text-[#111111]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dual-Zone Interactive Range Slider (2022 - 2030) */}
      <div className="pt-0.5">
        <div className="relative flex h-5 w-full items-center">
          {/* Background track split into Historical & Projected zones */}
          <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-[#E5E4DF]">
            <div
              className="absolute inset-y-0 left-0 bg-[#111111]/15"
              style={{ width: `${boundaryDividerPercent}%` }}
            />
            <div
              className="absolute inset-y-0 right-0 bg-[#B8652B]/20"
              style={{ left: `${boundaryDividerPercent}%` }}
            />
            {/* Active fill progress */}
            <div
              className={`absolute inset-y-0 left-0 transition-all duration-150 ${
                isProjected ? 'bg-[#B8652B]' : 'bg-[#111111]'
              }`}
              style={{ width: `${activePercent}%` }}
            />
          </div>

          {/* 2025 | 2026 Historical-to-Projected Divider Line */}
          <div
            aria-hidden="true"
            title="Batas Historis (2025) → Proyeksi (2026)"
            className="pointer-events-none absolute top-0.5 h-4 w-0.5 -translate-x-1/2 bg-[#71717A]"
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
                  className={`h-1 w-1 rounded-full transition-colors ${
                    isSelected
                      ? 'opacity-0'
                      : projectedTick
                        ? 'bg-[#B8652B]/60'
                        : 'bg-[#52525B]/50'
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
            className={`relative z-10 h-5 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white ${
              isProjected
                ? '[&::-moz-range-thumb]:bg-[#B8652B] [&::-webkit-slider-thumb]:bg-[#B8652B] [&::-webkit-slider-thumb]:shadow-sm'
                : '[&::-moz-range-thumb]:bg-[#111111] [&::-webkit-slider-thumb]:bg-[#111111] [&::-webkit-slider-thumb]:shadow-sm'
            }`}
          />
        </div>

        {/* Clickable Anchor Year Labels */}
        <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] tabular-nums">
          {ANCHOR_YEARS.map((yr) => {
            const active = activeYear === yr;
            const projectedAnchor = isProjectedYear(yr);
            return (
              <button
                key={yr}
                type="button"
                onClick={() => handleRangeChange(yr)}
                className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded px-1 transition-colors md:min-h-[18px] md:min-w-0 md:py-0.5 ${
                  active
                    ? projectedAnchor
                      ? 'bg-[#B8652B]/15 font-bold text-[#9A4E1C]'
                      : 'bg-[#111111]/10 font-bold text-[#111111]'
                    : projectedAnchor
                      ? 'text-[#B8652B]/75 hover:text-[#9A4E1C]'
                      : 'text-[#6B6B73] hover:text-[#111111]'
                }`}
              >
                {yr}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Median Trajectory Readout */}
      <div className="flex items-center justify-between gap-2 rounded-md border border-[#E5E4DF] bg-[#F7F6F3] px-2 py-1 font-mono text-[10px] tabular-nums">
        <span className="truncate text-[#6B6B73]">
          Med {primaryInd.shortLabel}
        </span>
        <span
          className={`shrink-0 font-semibold ${
            activeYear === deltaSummary.referenceYear
              ? 'text-[#111111]'
              : deltaIsFavorable
                ? isProjected
                  ? 'text-[#9A4E1C]'
                  : 'text-emerald-700'
                : 'text-rose-700'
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
