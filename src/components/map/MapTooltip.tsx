import { useMemo } from 'react';
import { ArrowDownRight, ArrowUpRight, Sparkles } from 'lucide-react';
import type {
  ColorScaleMode,
  ConnectivityArc,
  RegionRecord,
  RegionStats,
  VizMode,
} from '../../types/telemetry';
import { isProjectedYear } from '../../data/indicators';
import {
  buildRegionTooltipTelemetry,
  computeTooltipPosition,
} from '../../utils/tooltipHelpers';

export interface HoverTooltipData {
  x: number;
  y: number;
  kind: 'region' | 'arc';
  region?: RegionRecord;
  arc?: ConnectivityArc;
}

interface MapTooltipProps {
  data: HoverTooltipData | null;
  records: RegionRecord[];
  vizMode: VizMode;
  colorScaleMode: ColorScaleMode;
  activeYear: number;
  primaryMetricId: string;
  secondaryMetricId: string;
  primaryStats?: RegionStats;
  secondaryStats?: RegionStats;
}

export function MapTooltip({
  data,
  records,
  vizMode,
  colorScaleMode,
  activeYear,
  primaryMetricId,
  secondaryMetricId,
  primaryStats,
  secondaryStats,
}: MapTooltipProps) {
  const region = data?.kind === 'region' ? data.region ?? null : null;

  // Memoize per-region statistical telemetry so pointer movement inside the same polygon costs ~0ms
  const telemetry = useMemo(() => {
    if (!region) return null;
    return buildRegionTooltipTelemetry(
      region,
      records,
      activeYear,
      primaryMetricId,
      secondaryMetricId,
      vizMode,
      colorScaleMode,
      primaryStats,
      secondaryStats,
    );
  }, [
    region,
    records,
    activeYear,
    primaryMetricId,
    secondaryMetricId,
    vizMode,
    colorScaleMode,
    primaryStats,
    secondaryStats,
  ]);

  if (!data) return null;

  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 900;

  if (data.kind === 'arc' && data.arc) {
    const { arc } = data;
    const pos = computeTooltipPosition(data.x, data.y, viewportW, viewportH, 280, 128);
    const categoryLabel =
      arc.category === 'maritim'
        ? 'Koridor Maritim / Tol Laut'
        : arc.category === 'logistik'
          ? 'Koridor Logistik & Distribusi'
          : 'Koridor Energi & Hilirisasi';

    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="map-floating-tooltip"
        data-tooltip-kind="arc"
        style={{ transform: `translate3d(${pos.left}px, ${pos.top}px, 0)` }}
        className="pointer-events-none fixed left-0 top-0 z-50 w-[280px] overflow-hidden rounded-xl border border-[#E5E4DF] bg-white/95 p-3 shadow-[0_14px_38px_rgba(17,17,17,0.14)] backdrop-blur-md"
      >
        <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[10px] text-[#6B6B73]">
          <span className="truncate">{categoryLabel}</span>
          <span className="shrink-0 font-semibold text-[#B8652B] tabular-nums">
            VOL {arc.volume}
          </span>
        </div>
        <div className="text-xs font-semibold text-[#111111]">
          <span className="text-[#B8652B]">{arc.originName}</span>
          <span className="mx-1.5 text-[#8A8A94]">→</span>
          <span className="text-emerald-700">{arc.destName}</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-[#52525B]">
          {arc.label}
        </p>
      </div>
    );
  }

  if (data.kind === 'region' && region && telemetry) {
    const estimatedHeight = vizMode === 'bivariate' ? 248 : 222;
    const pos = computeTooltipPosition(
      data.x,
      data.y,
      viewportW,
      viewportH,
      292,
      estimatedHeight,
    );
    const projected = isProjectedYear(activeYear);

    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="map-floating-tooltip"
        data-tooltip-kind="region"
        data-region-code={region.bpsCode}
        style={{ transform: `translate3d(${pos.left}px, ${pos.top}px, 0)` }}
        className="pointer-events-none fixed left-0 top-0 z-50 w-[292px] overflow-hidden rounded-xl border border-[#E5E4DF] bg-white/96 shadow-[0_16px_42px_rgba(17,17,17,0.16)] backdrop-blur-md will-change-transform"
      >
        {/* Dynamic left telemetry color stripe synchronized with polygon fill */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 top-0 w-[3px]"
          style={{ backgroundColor: telemetry.accentCss }}
        />

        <div className="py-3 pl-3.5 pr-3">
          {/* Header: BPS/Kemendagri Code + Island + Year Horizon */}
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#6B6B73]">
            <span className="truncate font-semibold text-[#B8652B]">
              BPS {region.bpsCode}
              {region.kemendagriCode ? ` · ${region.kemendagriCode}` : ''}
            </span>
            <span className="shrink-0 tabular-nums">
              {region.islandGroup} ·{' '}
              <span className={projected ? 'font-semibold text-[#9A4E1C]' : 'font-semibold text-[#111111]'}>
                {activeYear}
                {projected ? ' Proy' : ''}
              </span>
            </span>
          </div>

          {/* Region Title + National Rank Badge */}
          <div className="mt-1 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display truncate text-sm font-bold text-[#111111]">
                {region.name}
              </div>
              {region.level === 'regency' && (
                <div className="truncate text-[10px] text-[#6B6B73]">
                  {region.provinceName}
                </div>
              )}
            </div>

            {telemetry.nationalRank !== null && (
              <span className="shrink-0 rounded-md border border-[#E5E4DF] bg-[#F7F6F3] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#111111] tabular-nums">
                #{telemetry.nationalRank}
                <span className="font-normal text-[#6B6B73]">
                  /{telemetry.nationalTotal}
                </span>
              </span>
            )}
          </div>

          {/* Primary Active Metric Hero + Gauge vs National Median */}
          <div className="mt-2.5 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-2.5">
            <div className="flex items-center justify-between gap-2 text-[10px] text-[#6B6B73]">
              <span className="truncate font-semibold text-[#27272A]">
                {vizMode === 'bivariate'
                  ? `Tinggi 3D · ${telemetry.primaryInd.shortLabel}`
                  : telemetry.primaryInd.shortLabel}
              </span>
              {telemetry.yoyPercent !== null && (
                <span
                  className={`inline-flex shrink-0 items-center gap-0.5 font-mono font-semibold tabular-nums ${
                    telemetry.yoyPositive ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {telemetry.yoyPercent >= 0 ? (
                    <ArrowUpRight className="h-3 w-3" />
                  ) : (
                    <ArrowDownRight className="h-3 w-3" />
                  )}
                  {telemetry.yoyPercent >= 0 ? '+' : ''}
                  {telemetry.yoyPercent.toFixed(1)}% YoY
                </span>
              )}
            </div>

            <div className="mt-1 flex items-baseline justify-between gap-2">
              <div className="font-mono text-base font-bold text-[#111111] tabular-nums">
                {telemetry.primaryFormatted}
                {telemetry.primaryAvailable && (
                  <span className="ml-1 text-[10px] font-normal text-[#6B6B73]">
                    {telemetry.primaryInd.unit}
                  </span>
                )}
              </div>

              {telemetry.diffVsMedianPct !== null && (
                <span
                  className={`font-mono text-[10px] font-semibold tabular-nums ${
                    telemetry.isFavorableVsMedian
                      ? 'text-emerald-700'
                      : 'text-[#9A4E1C]'
                  }`}
                >
                  {telemetry.diffVsMedianPct >= 0 ? '+' : ''}
                  {telemetry.diffVsMedianPct.toFixed(0)}% vs Med
                </span>
              )}
            </div>

            {/* Calibrated Perceptual Bar with National Median Tick */}
            {telemetry.primaryAvailable && (
              <div className="mt-2">
                <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[#E5E4DF]">
                  <div
                    className="h-full rounded-full transition-[width] duration-150"
                    style={{
                      width: `${telemetry.barPercent}%`,
                      backgroundColor: telemetry.accentCss,
                    }}
                  />
                  <div
                    className="absolute bottom-0 top-0 w-[1.5px] bg-[#111111]"
                    style={{ left: `${telemetry.medianBarPercent}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-[#71717A] tabular-nums">
                  <span>Skala Nasional</span>
                  <span>Med: {telemetry.medianFormatted}</span>
                </div>
              </div>
            )}

            {/* Bivariate Color Metric Row */}
            {vizMode === 'bivariate' && telemetry.secondaryInd && (
              <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-[#E5E4DF] pt-1.5">
                <span className="truncate text-[10px] text-[#6B6B73]">
                  Warna · {telemetry.secondaryInd.shortLabel}
                </span>
                <span className="shrink-0 font-mono text-xs font-semibold text-[#B8652B] tabular-nums">
                  {telemetry.secondaryFormatted}
                  {telemetry.secondaryAvailable && (
                    <span className="ml-1 text-[9px] font-normal text-[#6B6B73]">
                      {telemetry.secondaryInd.unit}
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>

          {/* Complementary Flagship Region Metrics (Always Surfaces PDRB / IPM Snapshot) */}
          {telemetry.snapshotMetrics.length > 0 && (
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {telemetry.snapshotMetrics.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-[#E5E4DF] bg-white px-2 py-1.5"
                >
                  <div className="truncate text-[9px] font-medium text-[#6B6B73]">
                    {item.label}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-xs font-semibold text-[#111111] tabular-nums">
                    {item.formattedValue}
                    {item.isAvailable && (
                      <span className="ml-0.5 text-[9px] font-normal text-[#71717A]">
                        {item.unit}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Footer Hint */}
          <div className="mt-2 flex items-center justify-between text-[10px] text-[#71717A]">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-2.5 w-2.5 text-[#B8652B]" />
              Klik untuk profil & grafik tren
            </span>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
