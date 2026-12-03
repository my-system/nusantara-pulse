import { useEffect, useMemo, useRef } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Crosshair,
  GitCompareArrows,
  X,
} from 'lucide-react';
import { useEChartsInstance } from '../../hooks/useEChartsInstance';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import {
  AVAILABLE_YEARS,
  BASELINE_HISTORICAL_YEAR,
  formatMetricValue,
  getIndicator,
  isProjectedYear,
} from '../../data/indicators';
import { findRecordByCode, getRecordsByLevel } from '../../data/indonesiaGeo';
import {
  computeRegionStats,
  generateAutoInsight,
  getMetricValue,
  getRegionRanking,
} from '../../engine/analyticsEngine';

const COMPARISON_METRIC_IDS = [
  'pdrb_per_kapita',
  'ipm',
  'konektivitas',
  'kemiskinan',
  'internet_listrik',
];

export function RegionalIntelligenceDrawer() {
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);
  const compareRegionCodes = useTelemetryStore((s) => s.compareRegionCodes);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);

  const selectRegion = useTelemetryStore((s) => s.selectRegion);
  const flyToCamera = useTelemetryStore((s) => s.flyToCamera);
  const toggleCompareRegion = useTelemetryStore((s) => s.toggleCompareRegion);
  const setAnalyticsLabOpen = useTelemetryStore((s) => s.setAnalyticsLabOpen);
  const setActiveAnalyticsTab = useTelemetryStore((s) => s.setActiveAnalyticsTab);

  const sparklineRef = useRef<HTMLDivElement | null>(null);
  const sparklineInstanceRef = useEChartsInstance(sparklineRef);

  const record = useMemo(
    () =>
      selectedRegionCode
        ? findRecordByCode(selectedRegionCode, spatialLevel) ?? null
        : null,
    [selectedRegionCode, spatialLevel],
  );

  const levelRecords = useMemo(
    () => getRecordsByLevel(record?.level ?? spatialLevel),
    [record?.level, spatialLevel],
  );

  const primaryInd = getIndicator(primaryMetricId);

  const primaryStats = useMemo(
    () => computeRegionStats(levelRecords, primaryMetricId, activeYear),
    [levelRecords, primaryMetricId, activeYear],
  );

  const ranking = useMemo(() => {
    if (!record) return null;
    return getRegionRanking(
      levelRecords,
      record.bpsCode,
      primaryMetricId,
      activeYear,
      primaryInd.polarity,
    );
  }, [record, levelRecords, primaryMetricId, activeYear, primaryInd.polarity]);

  const insightText = useMemo(() => {
    if (!record || !ranking) return '';
    return generateAutoInsight(
      record,
      primaryStats,
      ranking,
      primaryInd,
      levelRecords,
      activeYear,
    );
  }, [record, primaryStats, ranking, primaryInd, levelRecords, activeYear]);

  const secondaryComparisons = useMemo(() => {
    if (!record) return [];
    const targetIds = COMPARISON_METRIC_IDS.filter((id) => id !== primaryMetricId).slice(
      0,
      4,
    );
    return targetIds.map((id) => {
      const ind = getIndicator(id);
      const st = computeRegionStats(levelRecords, id, activeYear);
      const val = getMetricValue(record, id, activeYear);
      const diffPct =
        Math.abs(st.median) > 1e-9 ? ((val - st.median) / st.median) * 100 : 0;
      const ratio =
        st.max - st.min > 1e-9
          ? Math.min(100, Math.max(4, ((val - st.min) / (st.max - st.min)) * 100))
          : 50;
      const medianPos =
        st.max - st.min > 1e-9
          ? Math.min(96, Math.max(4, ((st.median - st.min) / (st.max - st.min)) * 100))
          : 50;
      const isFavorable =
        ind.polarity === 'higher-is-better' ? val >= st.median : val <= st.median;
      return { ind, val, median: st.median, diffPct, ratio, medianPos, isFavorable };
    });
  }, [record, levelRecords, primaryMetricId, activeYear]);

  // Render ECharts 2022-2030 historical + projected sparkline
  useEffect(() => {
    const chart = sparklineInstanceRef.current;
    if (!record || !chart) return;

    const historicalSeries = AVAILABLE_YEARS.map((yr) => {
      if (yr > BASELINE_HISTORICAL_YEAR) return null;
      const v = getMetricValue(record, primaryMetricId, yr);
      return Number.isFinite(v) ? v : null;
    });
    const projectedSeries = AVAILABLE_YEARS.map((yr) => {
      if (yr < BASELINE_HISTORICAL_YEAR) return null;
      const v = getMetricValue(record, primaryMetricId, yr);
      return Number.isFinite(v) ? v : null;
    });
    const medianData = AVAILABLE_YEARS.map(
      (yr) => computeRegionStats(levelRecords, primaryMetricId, yr).median,
    );

    chart.setOption(
      {
        animationDuration: 320,
        grid: { left: 40, right: 12, top: 14, bottom: 22 },
        tooltip: {
          trigger: 'axis',
          backgroundColor: '#0B1120',
          borderColor: '#334155',
          textStyle: { color: '#E2E8F0', fontSize: 11, fontFamily: 'JetBrains Mono' },
        },
        xAxis: {
          type: 'category',
          data: AVAILABLE_YEARS.map(String),
          axisLine: { lineStyle: { color: '#1E293B' } },
          axisLabel: {
            color: '#94A3B8',
            fontSize: 9,
            fontFamily: 'JetBrains Mono',
            interval: 1,
          },
        },
        yAxis: {
          type: 'value',
          scale: true,
          splitNumber: 3,
          splitLine: { lineStyle: { color: '#1E293B', type: 'dashed' } },
          axisLabel: { color: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono' },
        },
        series: [
          {
            name: 'Historis',
            type: 'line',
            data: historicalSeries,
            smooth: 0.25,
            symbol: 'circle',
            symbolSize: 5,
            lineStyle: { color: '#06B6D4', width: 2.2 },
            itemStyle: { color: '#22D3EE', borderColor: '#060A12', borderWidth: 1.5 },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(6, 182, 212, 0.24)' },
                  { offset: 1, color: 'rgba(6, 182, 212, 0.01)' },
                ],
              },
            },
          },
          {
            name: 'Proyeksi',
            type: 'line',
            data: projectedSeries,
            smooth: 0.25,
            symbol: 'circle',
            symbolSize: 5,
            lineStyle: { color: '#F59E0B', width: 2.2, type: 'dashed' },
            itemStyle: { color: '#FBBF24', borderColor: '#060A12', borderWidth: 1.5 },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(245, 158, 11, 0.18)' },
                  { offset: 1, color: 'rgba(245, 158, 11, 0.01)' },
                ],
              },
            },
          },
          {
            name: 'Median Nasional',
            type: 'line',
            data: medianData,
            symbol: 'none',
            lineStyle: { color: '#64748B', width: 1.1, type: 'dotted' },
          },
        ],
      },
      true,
    );
  }, [sparklineInstanceRef, record, primaryMetricId, levelRecords]);

  if (!record || !ranking || isStoryMode) return null;

  const isInCompare = compareRegionCodes.includes(record.bpsCode);
  const yoyPositive =
    ranking.yoyDelta !== null
      ? primaryInd.polarity === 'higher-is-better'
        ? ranking.yoyDelta >= 0
        : ranking.yoyDelta <= 0
      : true;

  const handleAddAndCompare = () => {
    if (!isInCompare) {
      toggleCompareRegion(record.bpsCode);
    }
    setActiveAnalyticsTab('compare');
    setAnalyticsLabOpen(true);
  };

  return (
    <aside
      aria-label={`Profil Regional ${record.name}`}
      data-testid="regional-drawer"
      className={`hud-panel safe-bottom fixed inset-x-0 bottom-0 z-30 flex max-h-[70dvh] flex-col overflow-hidden rounded-t-2xl shadow-2xl md:inset-x-auto md:bottom-auto md:right-3 md:w-[388px] md:rounded-xl ${
        isShowcaseMode
          ? 'md:top-[72px] md:max-h-[calc(100dvh-218px)]'
          : 'md:top-[74px] md:max-h-[calc(100dvh-96px)]'
      }`}
    >
      {/* Mobile drag handle indicator */}
      <div className="flex justify-center pt-2 md:hidden">
        <div className="h-1 w-10 rounded-full bg-slate-600/80" />
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-slate-400">
            <span className="font-semibold text-cyan-400">BPS {record.bpsCode}</span>
            {record.kemendagriCode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-300">Kem {record.kemendagriCode}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{record.islandGroup}</span>
            {record.level === 'regency' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{record.provinceName}</span>
              </>
            )}
          </div>
          <h2 className="mt-1 truncate text-base font-semibold text-slate-100">
            {record.name}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => selectRegion(null)}
          aria-label="Tutup panel profil wilayah"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800/80 hover:text-slate-100 md:h-9 md:w-9"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain touch-pan-y px-4 py-4">
        {/* Primary KPI & Rankings */}
        <div className="rounded-lg border border-slate-800/90 bg-slate-900/60 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{primaryInd.label}</span>
            <span
              className={`font-mono ${
                isProjectedYear(activeYear)
                  ? 'text-amber-300'
                  : 'text-slate-400'
              }`}
            >
              {activeYear} · {isProjectedYear(activeYear) ? 'Proyeksi' : 'Historis'}
            </span>
          </div>

          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <div className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {Number.isFinite(ranking.value) ? (
                <>
                  {formatMetricValue(ranking.value, primaryInd)}
                  <span className="ml-1.5 text-xs font-normal text-slate-400">
                    {primaryInd.unit}
                  </span>
                </>
              ) : (
                <span className="text-base text-slate-400">Data Tidak Tersedia</span>
              )}
            </div>

            {ranking.yoyPercent !== null && Number.isFinite(ranking.yoyPercent) && (
              <div
                className={`flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums ${
                  yoyPositive ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {ranking.yoyDelta !== null && ranking.yoyDelta >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {ranking.yoyPercent >= 0 ? '+' : ''}
                {ranking.yoyPercent.toFixed(1)}% YoY
              </div>
            )}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-800 pt-2.5">
            <div>
              <div className="text-[10px] text-slate-400">Peringkat Nasional</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-cyan-300 tabular-nums">
                #{ranking.nationalRank}
                <span className="text-[11px] font-normal text-slate-500">
                  /{ranking.nationalTotal}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">
                {record.level === 'regency' ? 'Di Provinsi' : `Di ${record.islandGroup}`}
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {record.level === 'regency' ? (
                  <>
                    #{ranking.provinceRank}
                    <span className="text-[11px] font-normal text-slate-500">
                      /{ranking.provinceTotal}
                    </span>
                  </>
                ) : (
                  <>
                    #{ranking.islandRank}
                    <span className="text-[11px] font-normal text-slate-500">
                      /{ranking.islandTotal}
                    </span>
                  </>
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Z-Score</div>
              <div
                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                  ranking.zScore >= 1
                    ? 'text-amber-300'
                    : ranking.zScore <= -1
                      ? 'text-rose-400'
                      : 'text-slate-200'
                }`}
              >
                {ranking.zScore >= 0 ? '+' : ''}
                {ranking.zScore.toFixed(2)} SD
              </div>
            </div>
          </div>
        </div>

        {/* ECharts Sparkline 2022-2030 (Historis + Proyeksi) */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-200">
              Tren Historis & Proyeksi (2022–2030)
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              <span className="text-cyan-400">━</span> Hist ·{' '}
              <span className="text-amber-400">┄</span> Proy
            </span>
          </div>
          <div
            ref={sparklineRef}
            className="h-[132px] w-full rounded-lg border border-slate-800/80 bg-slate-950/60"
          />
        </div>

        {/* 4-Indicator Comparison vs National Median */}
        <div>
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-200">
              Posisi vs Median Nasional
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              Garis vertikal = Median
            </span>
          </div>
          <div className="space-y-2.5">
            {secondaryComparisons.map((item) => (
              <div key={item.ind.id} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate text-slate-300">
                    {item.ind.shortLabel}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums">
                    <span className="font-semibold text-slate-100">
                      {formatMetricValue(item.val, item.ind)} {item.ind.unit}
                    </span>{' '}
                    <span
                      className={
                        item.isFavorable ? 'text-emerald-400' : 'text-amber-400'
                      }
                    >
                      ({item.diffPct >= 0 ? '+' : ''}
                      {item.diffPct.toFixed(1)}%)
                    </span>
                  </span>
                </div>
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className={`h-full rounded-full ${
                      item.isFavorable ? 'bg-cyan-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${item.ratio}%` }}
                  />
                  <div
                    title={`Median: ${formatMetricValue(item.median, item.ind)}`}
                    className="absolute bottom-0 top-0 w-0.5 bg-slate-200/80"
                    style={{ left: `${item.medianPos}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Telemetry Auto-Insight */}
        <div className="rounded-lg border border-slate-700/70 bg-slate-900/80 p-3.5">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-cyan-300">
            <span>Analisis Statistik Otomatis</span>
            <span className="font-mono text-[10px] text-slate-400">
              {ranking.outlierStatus === 'high-outlier'
                ? 'High Outlier'
                : ranking.outlierStatus === 'low-outlier'
                  ? 'Low Outlier'
                  : 'Distribusi Normal'}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">{insightText}</p>
        </div>
      </div>

      {/* Action Footer */}
      <div className="grid grid-cols-2 gap-2 border-t border-slate-800/90 p-3">
        <button
          type="button"
          onClick={() =>
            flyToCamera({
              lng: record.centroid[0],
              lat: record.centroid[1],
              zoom: record.level === 'regency' ? 7.8 : 6.2,
              pitch: 50,
            })
          }
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Fokus Kamera
        </button>

        <button
          type="button"
          onClick={handleAddAndCompare}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
            isInCompare
              ? 'border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
          }`}
        >
          <GitCompareArrows className="h-3.5 w-3.5" />
          {isInCompare ? 'Lihat Perbandingan' : 'Bandingkan'}
        </button>
      </div>
    </aside>
  );
}
