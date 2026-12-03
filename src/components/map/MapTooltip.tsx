import type { ConnectivityArc, RegionRecord, VizMode } from '../../types/telemetry';
import {
  formatMetricValue,
  getIndicator,
  isProjectedYear,
} from '../../data/indicators';

export interface HoverTooltipData {
  x: number;
  y: number;
  kind: 'region' | 'arc';
  region?: RegionRecord;
  arc?: ConnectivityArc;
}

interface MapTooltipProps {
  data: HoverTooltipData | null;
  vizMode: VizMode;
  activeYear: number;
  primaryMetricId: string;
  secondaryMetricId: string;
}

export function MapTooltip({
  data,
  vizMode,
  activeYear,
  primaryMetricId,
  secondaryMetricId,
}: MapTooltipProps) {
  if (!data) return null;

  const primaryInd = getIndicator(primaryMetricId);
  const secondaryInd = getIndicator(secondaryMetricId);

  // Keep tooltip inside viewport bounds
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 900;
  const tooltipWidth = 264;
  const tooltipHeight = 148;
  const left =
    data.x + 16 + tooltipWidth > viewportW
      ? Math.max(12, data.x - tooltipWidth - 16)
      : data.x + 16;
  const top =
    data.y + 16 + tooltipHeight > viewportH
      ? Math.max(12, data.y - tooltipHeight - 16)
      : data.y + 16;

  if (data.kind === 'arc' && data.arc) {
    const { arc } = data;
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
        style={{ transform: `translate3d(${left}px, ${top}px, 0)` }}
        className="pointer-events-none fixed left-0 top-0 z-50 w-[272px] rounded-lg border border-slate-700/80 bg-[#0B1120]/95 p-3 shadow-2xl"
      >
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
          <span>{categoryLabel}</span>
          <span className="text-amber-400">VOL {arc.volume}</span>
        </div>
        <div className="text-xs font-semibold text-slate-100">
          <span className="text-amber-400">{arc.originName}</span>
          <span className="mx-1.5 text-slate-500">→</span>
          <span className="text-emerald-400">{arc.destName}</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
          {arc.label}
        </p>
      </div>
    );
  }

  if (data.kind === 'region' && data.region) {
    const { region } = data;
    const primaryVal = region.metricsByYear[activeYear]?.[primaryMetricId] ?? NaN;
    const secondaryVal =
      region.metricsByYear[activeYear]?.[secondaryMetricId] ?? NaN;

    return (
      <div
        role="status"
        aria-live="polite"
        style={{ transform: `translate3d(${left}px, ${top}px, 0)` }}
        className="pointer-events-none fixed left-0 top-0 z-50 w-[264px] rounded-lg border border-slate-700/80 bg-[#0B1120]/95 p-3 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
          <span className="text-cyan-400">BPS {region.bpsCode}</span>
          <span>
            {region.islandGroup} ·{' '}
            <span className={isProjectedYear(activeYear) ? 'text-amber-300' : ''}>
              {activeYear}
              {isProjectedYear(activeYear) ? ' (Proyeksi)' : ''}
            </span>
          </span>
        </div>
        <div className="mt-1 text-sm font-semibold text-slate-100">
          {region.name}
        </div>
        {region.level === 'regency' && (
          <div className="text-[11px] text-slate-400">{region.provinceName}</div>
        )}

        <div className="mt-2.5 space-y-1.5 border-t border-slate-800 pt-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              {vizMode === 'bivariate'
                ? `Tinggi · ${primaryInd.shortLabel}`
                : primaryInd.shortLabel}
            </span>
            <span className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
              {formatMetricValue(primaryVal, primaryInd)}{' '}
              <span className="text-[10px] font-normal text-slate-400">
                {primaryInd.unit}
              </span>
            </span>
          </div>

          {vizMode === 'bivariate' && (
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                Warna · {secondaryInd.shortLabel}
              </span>
              <span className="font-mono text-sm font-semibold text-cyan-300 tabular-nums">
                {formatMetricValue(secondaryVal, secondaryInd)}{' '}
                <span className="text-[10px] font-normal text-slate-400">
                  {secondaryInd.unit}
                </span>
              </span>
            </div>
          )}
        </div>

        <div className="mt-2 text-[10px] text-slate-500">
          Klik wilayah untuk membuka profil lengkap
        </div>
      </div>
    );
  }

  return null;
}
