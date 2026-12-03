import { useEffect, useMemo, useRef } from 'react';
import { echarts } from '../../utils/echartsSetup';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import { INDICATORS, formatMetricValue, getIndicator } from '../../data/indicators';
import { getRecordsByLevel } from '../../data/indonesiaGeo';
import {
  QUADRANT_META,
  classifyQuadrants,
  computeCorrelation,
} from '../../engine/analyticsEngine';
import type { QuadrantCode } from '../../types/telemetry';

export function LinkedScatterPlot() {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const scatterXMetricId = useTelemetryStore((s) => s.scatterXMetricId);
  const scatterYMetricId = useTelemetryStore((s) => s.scatterYMetricId);
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const hoveredRegionCode = useTelemetryStore((s) => s.hoveredRegionCode);
  const setScatterXMetricId = useTelemetryStore((s) => s.setScatterXMetricId);
  const setScatterYMetricId = useTelemetryStore((s) => s.setScatterYMetricId);
  const setHoveredRegion = useTelemetryStore((s) => s.setHoveredRegion);
  const selectRegion = useTelemetryStore((s) => s.selectRegion);

  const chartRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<ReturnType<typeof echarts.init> | null>(null);

  const records = useMemo(() => getRecordsByLevel(spatialLevel), [spatialLevel]);
  const indX = getIndicator(scatterXMetricId);
  const indY = getIndicator(scatterYMetricId);

  const correlation = useMemo(
    () => computeCorrelation(records, scatterXMetricId, scatterYMetricId, activeYear),
    [records, scatterXMetricId, scatterYMetricId, activeYear],
  );

  const classification = useMemo(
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
    if (!chartRef.current) return;
    const chart = echarts.init(chartRef.current);
    instanceRef.current = chart;

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = instanceRef.current;
    if (!chart) return;

    const grouped: Record<
      QuadrantCode,
      Array<{
        value: [number, number];
        bpsCode: string;
        name: string;
        provinceName: string;
        symbolSize: number;
      }>
    > = { HH: [], HL: [], LH: [], LL: [] };

    for (const pt of classification.points) {
      const isSelected = pt.record.bpsCode === selectedRegionCode;
      const isHovered = pt.record.bpsCode === hoveredRegionCode;
      grouped[pt.quadrant].push({
        value: [pt.x, pt.y],
        bpsCode: pt.record.bpsCode,
        name: pt.record.name,
        provinceName: pt.record.provinceName,
        symbolSize: isSelected ? 13 : isHovered ? 11 : spatialLevel === 'province' ? 9 : 6,
      });
    }

    const xVals = classification.points.map((p) => p.x);
    const minX = Math.min(...xVals);
    const maxX = Math.max(...xVals);
    const regLineData = [
      [minX, correlation.slope * minX + correlation.intercept],
      [maxX, correlation.slope * maxX + correlation.intercept],
    ];

    const series = (['HH', 'HL', 'LH', 'LL'] as QuadrantCode[]).map((q) => ({
      name: QUADRANT_META[q].name,
      type: 'scatter' as const,
      data: grouped[q],
      itemStyle: {
        color: QUADRANT_META[q].color,
        opacity: 0.85,
        borderColor: '#060A12',
        borderWidth: 0.8,
      },
      emphasis: {
        scale: 1.45,
        itemStyle: { borderColor: '#FFFFFF', borderWidth: 1.5, opacity: 1 },
      },
      markLine:
        q === 'HH'
          ? {
              silent: true,
              symbol: 'none',
              lineStyle: { color: '#475569', type: 'dashed', width: 1 },
              label: {
                color: '#94A3B8',
                fontSize: 10,
                fontFamily: 'JetBrains Mono',
                formatter: (p: { name?: string }) => p.name ?? '',
              },
              data: [
                { xAxis: classification.medianX, name: 'Med X' },
                { yAxis: classification.medianY, name: 'Med Y' },
              ],
            }
          : undefined,
    }));

    chart.setOption(
      {
        animationDuration: 280,
        grid: { left: 50, right: 20, top: 18, bottom: 32 },
        tooltip: {
          trigger: 'item',
          backgroundColor: '#0B1120',
          borderColor: '#334155',
          textStyle: { color: '#E2E8F0', fontSize: 11, fontFamily: 'Inter' },
          formatter: (params: {
            data?: { bpsCode?: string; name?: string; value?: [number, number] };
            seriesName?: string;
          }) => {
            const d = params.data;
            if (!d?.name || !d.value) return '';
            return `
              <div style="font-family:JetBrains Mono,monospace;font-size:10px;color:#22D3EE">BPS ${d.bpsCode} · ${params.seriesName}</div>
              <div style="font-weight:600;margin:2px 0 4px;color:#F8FAFC">${d.name}</div>
              <div style="font-family:JetBrains Mono,monospace;font-size:11px;color:#CBD5E1">
                ${indX.shortLabel}: ${formatMetricValue(d.value[0], indX)} ${indX.unit}<br/>
                ${indY.shortLabel}: ${formatMetricValue(d.value[1], indY)} ${indY.unit}
              </div>
            `;
          },
        },
        xAxis: {
          type: 'value',
          name: `${indX.shortLabel} (${indX.unit})`,
          nameLocation: 'middle',
          nameGap: 20,
          nameTextStyle: { color: '#94A3B8', fontSize: 10 },
          scale: true,
          splitLine: { lineStyle: { color: '#1E293B', type: 'dotted' } },
          axisLabel: { color: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono' },
        },
        yAxis: {
          type: 'value',
          name: indY.shortLabel,
          nameTextStyle: { color: '#94A3B8', fontSize: 10 },
          scale: true,
          splitLine: { lineStyle: { color: '#1E293B', type: 'dotted' } },
          axisLabel: { color: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono' },
        },
        series: [
          ...series,
          {
            name: 'Regresi Linear',
            type: 'line',
            data: regLineData,
            symbol: 'none',
            silent: true,
            lineStyle: { color: 'rgba(148, 163, 184, 0.45)', width: 1.4 },
          },
        ],
      },
      true,
    );

    chart.off('mouseover');
    chart.off('mouseout');
    chart.off('click');

    chart.on('mouseover', (params: { data?: unknown }) => {
      const d = params.data as { bpsCode?: string } | undefined;
      if (d?.bpsCode) setHoveredRegion(d.bpsCode);
    });
    chart.on('mouseout', () => {
      setHoveredRegion(null);
    });
    chart.on('click', (params: { data?: unknown }) => {
      const d = params.data as { bpsCode?: string } | undefined;
      if (d?.bpsCode) selectRegion(d.bpsCode, true);
    });
  }, [
    classification,
    correlation,
    indX,
    indY,
    selectedRegionCode,
    hoveredRegionCode,
    spatialLevel,
    setHoveredRegion,
    selectRegion,
  ]);

  return (
    <div className="flex h-full flex-col gap-2.5">
      {/* Controls & Correlation Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-400">
            <span className="font-mono text-[11px] text-slate-500">X</span>
            <select
              aria-label="Pilih metrik sumbu X"
              value={scatterXMetricId}
              onChange={(e) => setScatterXMetricId(e.target.value)}
              className="h-8 rounded-md border border-slate-700 bg-slate-900 px-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              {INDICATORS.map((ind) => (
                <option key={ind.id} value={ind.id} className="bg-slate-950">
                  {ind.shortLabel}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-xs text-slate-400">
            <span className="font-mono text-[11px] text-slate-500">Y</span>
            <select
              aria-label="Pilih metrik sumbu Y"
              value={scatterYMetricId}
              onChange={(e) => setScatterYMetricId(e.target.value)}
              className="h-8 rounded-md border border-slate-700 bg-slate-900 px-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              {INDICATORS.map((ind) => (
                <option key={ind.id} value={ind.id} className="bg-slate-950">
                  {ind.shortLabel}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Pearson & Spearman Statistical Readout */}
        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
          <span className="text-slate-300">
            Pearson r ={' '}
            <strong className="text-cyan-300">
              {correlation.pearsonR >= 0 ? '+' : ''}
              {correlation.pearsonR.toFixed(3)}
            </strong>
          </span>
          <span className="text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-300">
            Spearman ρ ={' '}
            <strong className="text-amber-300">
              {correlation.spearmanRho >= 0 ? '+' : ''}
              {correlation.spearmanRho.toFixed(3)}
            </strong>
          </span>
          <span className="hidden text-slate-400 sm:inline">
            ({correlation.strengthLabel})
          </span>
        </div>
      </div>

      {/* ECharts Canvas */}
      <div
        ref={chartRef}
        className="h-[195px] w-full rounded-lg border border-slate-800/80 bg-slate-950/60"
      />
    </div>
  );
}
