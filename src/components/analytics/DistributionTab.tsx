import { useEffect, useMemo, useRef } from 'react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import { formatMetricValue, getIndicator } from '../../data/indicators';
import { getRecordsByLevel } from '../../data/indonesiaGeo';
import {
  QUADRANT_META,
  classifyQuadrants,
  computeHistogram,
  computeRegionStats,
} from '../../engine/analyticsEngine';
import type { QuadrantCode } from '../../types/telemetry';
import { useEChartsInstance } from '../../hooks/useEChartsInstance';

export function DistributionTab() {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);
  const scatterXMetricId = useTelemetryStore((s) => s.scatterXMetricId);
  const scatterYMetricId = useTelemetryStore((s) => s.scatterYMetricId);
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const activeQuadrantFilter = useTelemetryStore((s) => s.activeQuadrantFilter);
  const activeDistributionBin = useTelemetryStore((s) => s.activeDistributionBin);
  const setActiveQuadrantFilter = useTelemetryStore(
    (s) => s.setActiveQuadrantFilter,
  );
  const setActiveDistributionBin = useTelemetryStore(
    (s) => s.setActiveDistributionBin,
  );

  const histRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useEChartsInstance(histRef);

  const records = useMemo(() => getRecordsByLevel(spatialLevel), [spatialLevel]);
  const primaryInd = getIndicator(primaryMetricId);
  const indX = getIndicator(scatterXMetricId);
  const indY = getIndicator(scatterYMetricId);

  const stats = useMemo(
    () => computeRegionStats(records, primaryMetricId, activeYear),
    [records, primaryMetricId, activeYear],
  );

  const bins = useMemo(
    () => computeHistogram(records, primaryMetricId, activeYear, 10, selectedRegionCode),
    [records, primaryMetricId, activeYear, selectedRegionCode],
  );

  const quadrants = useMemo(
    () =>
      classifyQuadrants(
        records,
        scatterXMetricId,
        scatterYMetricId,
        activeYear,
        indX.polarity,
        indY.polarity,
      ),
    [records, scatterXMetricId, scatterYMetricId, activeYear, indX.polarity, indY.polarity],
  );

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed()) return;

    chart.setOption({
      animationDuration: 260,
      grid: { left: 36, right: 14, top: 18, bottom: 26 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#0B1120',
        borderColor: '#334155',
        textStyle: { color: '#E2E8F0', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      xAxis: {
        type: 'category',
        data: bins.map((b) => b.start.toFixed(0)),
        axisLine: { lineStyle: { color: '#1E293B' } },
        axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'JetBrains Mono' },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#1E293B', type: 'dashed' } },
        axisLabel: { color: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono' },
      },
      series: [
        {
          name: 'Jumlah Wilayah (klik filter peta)',
          type: 'bar',
          barWidth: '72%',
          cursor: 'pointer',
          data: bins.map((b) => {
            const isBinSelected =
              activeDistributionBin &&
              Math.abs(activeDistributionBin.start - b.start) < 1e-6 &&
              Math.abs(activeDistributionBin.end - b.end) < 1e-6;
            return {
              value: b.count,
              itemStyle: {
                color: isBinSelected
                  ? '#10B981'
                  : b.containsSelected
                    ? '#F59E0B'
                    : '#06B6D4',
                borderRadius: [3, 3, 0, 0],
                opacity:
                  activeDistributionBin && !isBinSelected
                    ? 0.35
                    : b.containsSelected || isBinSelected
                      ? 1
                      : 0.82,
              },
            };
          }),
        },
      ],
    }, true);

    chart.off('click');
    chart.on('click', (params) => {
      const idx = params.dataIndex;
      const clickedBin = bins[idx];
      if (!clickedBin) return;
      const isSame =
        activeDistributionBin &&
        Math.abs(activeDistributionBin.start - clickedBin.start) < 1e-6 &&
        Math.abs(activeDistributionBin.end - clickedBin.end) < 1e-6;
      setActiveDistributionBin(
        isSame
          ? null
          : {
              start: clickedBin.start,
              end: clickedBin.end,
              label: clickedBin.label,
            },
      );
    });
  }, [chartRef, bins, activeDistributionBin, setActiveDistributionBin]);

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
      {/* Left: Clickable Histogram -> 2-way Linked to 3D Map */}
      <div className="lg:col-span-7">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-200">
              Distribusi {primaryInd.shortLabel} ({activeYear})
            </span>
            {activeDistributionBin && (
              <button
                type="button"
                onClick={() => setActiveDistributionBin(null)}
                className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300 hover:bg-emerald-500/25"
              >
                Bin {activeDistributionBin.label} ×
              </button>
            )}
          </div>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            Mean {formatMetricValue(stats.mean, primaryInd)} · Med{' '}
            {formatMetricValue(stats.median, primaryInd)} · IQR{' '}
            {formatMetricValue(stats.iqr, primaryInd)}
          </span>
        </div>
        <div
          ref={histRef}
          className="h-[195px] w-full rounded-lg border border-slate-800/80 bg-slate-950/60"
        />
      </div>

      {/* Right: Interactive 4-Quadrant Filter Matrix */}
      <div className="flex flex-col justify-between lg:col-span-5">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-200">
            Matriks Kuadran ({indX.shortLabel} × {indY.shortLabel})
          </span>
          {activeQuadrantFilter && (
            <button
              type="button"
              onClick={() => setActiveQuadrantFilter(null)}
              className="font-mono text-[11px] text-cyan-400 hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(['HH', 'HL', 'LH', 'LL'] as QuadrantCode[]).map((q) => {
            const meta = QUADRANT_META[q];
            const count = quadrants.counts[q];
            const pct =
              records.length > 0 ? Math.round((count / records.length) * 100) : 0;
            const isActive = activeQuadrantFilter === q;

            return (
              <button
                key={q}
                type="button"
                onClick={() => setActiveQuadrantFilter(isActive ? null : q)}
                aria-pressed={isActive}
                style={{
                  borderColor: isActive ? meta.color : 'rgba(30, 41, 59, 0.9)',
                  backgroundColor: isActive ? meta.bgTint : 'rgba(15, 23, 42, 0.7)',
                }}
                className="flex min-h-[86px] flex-col justify-between rounded-lg border p-2.5 text-left transition-colors hover:border-slate-500"
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="text-xs font-semibold"
                    style={{ color: meta.color }}
                  >
                    {meta.name}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {pct}%
                  </span>
                </div>
                <div className="my-1 font-mono text-xl font-semibold text-slate-100 tabular-nums">
                  {count}
                  <span className="ml-1 text-[10px] font-normal text-slate-400">
                    wilayah
                  </span>
                </div>
                <div className="text-[10px] leading-tight text-slate-400">
                  {meta.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
