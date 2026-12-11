import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUpRight, Download, Globe2 } from 'lucide-react';
import type { EChartsCoreOption } from 'echarts/core';
import { PROVINCES_DATA } from '../../data/provincesSeed';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import {
  AVAILABLE_YEARS,
  formatMetricValue,
  getIndicator,
} from '../../data/indicators';
import type { SpatialLevel } from '../../types/telemetry';
import {
  LISA_CLUSTER_META,
  computeInequalityTrajectory,
  computeSpatialSpilloverAnalysis,
  type LisaClusterCode,
  type LisaRegionNode,
} from '../../engine/spatialSpilloverEngine';
import { escapeCsvCell } from '../../utils/bpsCsvExport';
import { EChartsPanel } from './EChartsPanel';

const SPILLOVER_METRICS = [
  'pdrb_per_kapita',
  'ipm',
  'kemiskinan',
  'konektivitas',
  'pengeluaran_kapita',
] as const;

const CLUSTER_ORDER: LisaClusterCode[] = ['HH', 'HL', 'LH', 'LL'];

export function SpatialSpilloverLab() {
  const navigate = useNavigate();
  const [spatialLevel, setSpatialLevel] = useState<SpatialLevel>('regency');
  const [metricId, setMetricId] = useState<string>('pdrb_per_kapita');
  const [year, setYear] = useState<number>(2025);
  const [clusterFilter, setClusterFilter] = useState<LisaClusterCode | 'all'>('all');
  const [rightChartMode, setRightChartMode] = useState<'lorenz' | 'trajectory'>('lorenz');
  const [tableTab, setTableTab] = useState<'enclave' | 'lagging'>('enclave');

  const records = spatialLevel === 'province' ? PROVINCES_DATA : REGENCIES_DATA;
  const indicator = getIndicator(metricId);

  const analysis = useMemo(
    () => computeSpatialSpilloverAnalysis(records, metricId, year, { kNeighbors: 6 }),
    [records, metricId, year],
  );

  // Compute Gini & Moran trajectory across 2022-2030 (uses province records when regency for instant <15ms responsiveness, or full 514 every 2 years)
  const trajectoryYears = useMemo(
    () => (spatialLevel === 'regency' ? [2022, 2024, 2025, 2027, 2030] : AVAILABLE_YEARS),
    [spatialLevel],
  );
  const trajectory = useMemo(
    () => computeInequalityTrajectory(records, metricId, trajectoryYears),
    [records, metricId, trajectoryYears],
  );

  // ECharts LISA Archipelago Coordinate Map
  const lisaMapOption = useMemo<EChartsCoreOption>(() => {
    const activeClusters =
      clusterFilter === 'all' ? CLUSTER_ORDER : [clusterFilter];

    const series = activeClusters.map((code) => {
      const meta = LISA_CLUSTER_META[code];
      const clusterNodes = analysis.nodes.filter((n) => n.cluster === code);
      return {
        name: meta.shortLabel,
        type: 'scatter',
        symbolSize: (val: number[]) => {
          const zAbs = Math.min(3.5, Math.abs(val[2] ?? 0));
          return spatialLevel === 'province'
            ? 10 + zAbs * 4.5
            : 5.5 + zAbs * 2.8;
        },
        itemStyle: {
          color: meta.color,
          opacity: 0.86,
          borderColor: '#FFFFFF',
          borderWidth: spatialLevel === 'province' ? 1.2 : 0.6,
        },
        emphasis: {
          scale: 1.5,
          itemStyle: {
            borderColor: '#111111',
            borderWidth: 1.5,
          },
        },
        data: clusterNodes.map((n) => ({
          value: [n.lng, n.lat, n.zScore, n.value, n.spatialLagValue, n.localMoranI],
          node: n,
        })),
      };
    });

    return {
      animationDuration: 420,
      grid: { left: 42, right: 20, top: 24, bottom: 34 },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E4DF',
        borderWidth: 1,
        textStyle: { color: '#111111', fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { data?: { node?: LisaRegionNode } };
          const n = p.data?.node;
          if (!n) return '';
          const meta = LISA_CLUSTER_META[n.cluster];
          return `
            <div style="font-family:Plus Jakarta Sans,sans-serif;min-width:210px;">
              <div style="font-weight:700;color:#111111;">${n.name}</div>
              <div style="font-size:11px;color:#71717A;margin-bottom:6px;">${n.provinceName} · ${n.islandGroup}</div>
              <div style="font-size:11px;font-weight:600;color:${meta.color};margin-bottom:4px;">${meta.label}</div>
              <div style="display:flex;justify-content:space-between;font-family:JetBrains Mono,monospace;font-size:11px;">
                <span>Nilai Daerah:</span><b>${formatMetricValue(n.value, indicator)} ${indicator.unit}</b>
              </div>
              <div style="display:flex;justify-content:space-between;font-family:JetBrains Mono,monospace;font-size:11px;">
                <span>Rata-rata Tetangga:</span><b>${formatMetricValue(n.spatialLagValue, indicator)} ${indicator.unit}</b>
              </div>
              <div style="display:flex;justify-content:space-between;font-family:JetBrains Mono,monospace;font-size:11px;">
                <span>Local Moran's I:</span><b>${n.localMoranI >= 0 ? '+' : ''}${n.localMoranI.toFixed(2)}</b>
              </div>
              <div style="margin-top:6px;font-size:10px;color:#71717A;">Klik titik untuk buka Dossier Wilayah</div>
            </div>
          `;
        },
      },
      xAxis: {
        type: 'value',
        name: 'Bujur (°BT)',
        nameLocation: 'middle',
        nameGap: 20,
        min: 94.5,
        max: 141.5,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4', type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: 'Lintang',
        min: -11.5,
        max: 6.5,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4', type: 'dashed' } },
      },
      series,
    };
  }, [analysis.nodes, clusterFilter, indicator, spatialLevel]);

  // Lorenz Curve or Gini/Moran Trajectory Chart
  const inequalityChartOption = useMemo<EChartsCoreOption>(() => {
    if (rightChartMode === 'lorenz') {
      return {
        animationDuration: 400,
        grid: { left: 46, right: 20, top: 24, bottom: 38 },
        tooltip: {
          trigger: 'axis',
          backgroundColor: '#FFFFFF',
          borderColor: '#E5E4DF',
          borderWidth: 1,
          textStyle: { color: '#111111', fontSize: 11 },
        },
        xAxis: {
          type: 'value',
          min: 0,
          max: 100,
          name: 'Kumulatif Wilayah (%)',
          nameLocation: 'middle',
          nameGap: 22,
          axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
          splitLine: { lineStyle: { color: '#ECEAE4' } },
        },
        yAxis: {
          type: 'value',
          min: 0,
          max: 100,
          name: 'Porsi (%)',
          axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
          splitLine: { lineStyle: { color: '#ECEAE4' } },
        },
        series: [
          {
            name: 'Pemerataan Ideal',
            type: 'line',
            showSymbol: false,
            lineStyle: { color: '#A1A1AA', width: 1.4, type: 'dashed' },
            data: analysis.lorenzCurve.map((p) => [p.populationSharePct, p.equalityPct]),
          },
          {
            name: `Kurva Lorenz ${year}`,
            type: 'line',
            smooth: true,
            showSymbol: false,
            lineStyle: { color: '#B8652B', width: 2.4 },
            areaStyle: { color: 'rgba(184, 101, 43, 0.14)' },
            data: analysis.lorenzCurve.map((p) => [p.populationSharePct, p.valueSharePct]),
          },
        ],
      };
    }

    return {
      animationDuration: 400,
      grid: { left: 46, right: 46, top: 28, bottom: 36 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E4DF',
        borderWidth: 1,
        textStyle: { color: '#111111', fontSize: 11 },
      },
      legend: {
        top: 0,
        textStyle: { fontSize: 11, color: '#52525B' },
      },
      xAxis: {
        type: 'category',
        data: trajectory.map((t) => String(t.year)),
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
      },
      yAxis: [
        {
          type: 'value',
          name: 'Gini',
          min: 0,
          max: (val: { max: number }) => Math.min(1, Number((val.max * 1.25).toFixed(2))),
          axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#B8652B' },
          splitLine: { lineStyle: { color: '#ECEAE4' } },
        },
        {
          type: 'value',
          name: "Moran's I",
          min: -0.2,
          max: 1,
          axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#0D9488' },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Koefisien Gini',
          type: 'line',
          smooth: true,
          yAxisIndex: 0,
          lineStyle: { color: '#B8652B', width: 2.4 },
          itemStyle: { color: '#B8652B' },
          data: trajectory.map((t) => t.gini),
        },
        {
          name: "Global Moran's I",
          type: 'line',
          smooth: true,
          yAxisIndex: 1,
          lineStyle: { color: '#0D9488', width: 2.2 },
          itemStyle: { color: '#0D9488' },
          data: trajectory.map((t) => t.moransI),
        },
      ],
    };
  }, [analysis.lorenzCurve, rightChartMode, trajectory, year]);

  // Spillover Decay Radial Bar Chart
  const spilloverDecayOption = useMemo<EChartsCoreOption>(() => {
    return {
      animationDuration: 400,
      grid: { left: 48, right: 20, top: 24, bottom: 38 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E4DF',
        borderWidth: 1,
        textStyle: { color: '#111111', fontSize: 11 },
      },
      xAxis: {
        type: 'category',
        data: analysis.spilloverRings.map((r) => r.ringLabel),
        axisLabel: { fontSize: 10, color: '#52525B' },
      },
      yAxis: {
        type: 'value',
        name: indicator.unit,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4' } },
      },
      series: [
        {
          name: `Rata-rata ${indicator.shortLabel}`,
          type: 'bar',
          barMaxWidth: 42,
          data: analysis.spilloverRings.map((r, idx) => ({
            value: Number(r.meanValue.toFixed(indicator.decimals)),
            itemStyle: {
              color: idx === 0 ? '#111111' : idx === 1 ? '#0D9488' : '#B8652B',
              borderRadius: [4, 4, 0, 0],
            },
          })),
        },
      ],
    };
  }, [analysis.spilloverRings, indicator]);

  const handleDownloadCsv = () => {
    const header = [
      'Kode BPS',
      'Wilayah',
      'Provinsi',
      'Kepulauan',
      `${indicator.label} (${year})`,
      'Rata-rata Tetangga (Spatial Lag)',
      'Z-Score',
      'Local Moran I',
      'Klaster LISA',
    ];
    const rows = analysis.nodes.map((n) => [
      n.bpsCode,
      n.name,
      n.provinceName,
      n.islandGroup,
      n.value.toFixed(indicator.decimals),
      n.spatialLagValue.toFixed(indicator.decimals),
      n.zScore.toFixed(2),
      n.localMoranI.toFixed(3),
      LISA_CLUSTER_META[n.cluster].label,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => escapeCsvCell(c)).join(','))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nusantara-lisa-spillover-${metricId}-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeRows =
    tableTab === 'enclave' ? analysis.enclaveHighlights : analysis.laggingHotspots;

  return (
    <div data-testid="lab-spillover-view" className="space-y-6">
      {/* Parameter Controls Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E4DF] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Metric Select */}
          <label className="flex items-center gap-2 text-xs font-medium text-[#52525B]">
            <span>Indikator</span>
            <select
              aria-label="Pilih indikator analisis spillover"
              value={metricId}
              onChange={(e) => setMetricId(e.target.value)}
              className="rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] px-2.5 py-1.5 text-xs font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              {SPILLOVER_METRICS.map((id) => {
                const ind = getIndicator(id);
                return (
                  <option key={id} value={id}>
                    {ind.label}
                  </option>
                );
              })}
            </select>
          </label>

          {/* Year Select */}
          <label className="flex items-center gap-2 text-xs font-medium text-[#52525B]">
            <span>Tahun</span>
            <select
              aria-label="Pilih tahun analisis spillover"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] px-2.5 py-1.5 font-mono text-xs font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              {AVAILABLE_YEARS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr} {yr > 2025 ? '(Proyeksi)' : '(Historis)'}
                </option>
              ))}
            </select>
          </label>

          {/* Spatial Level Toggle */}
          <div className="inline-flex rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] p-0.5">
            {(['regency', 'province'] as SpatialLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSpatialLevel(lvl)}
                className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  spatialLevel === lvl
                    ? 'bg-[#111111] text-white'
                    : 'text-[#52525B] hover:text-[#111111]'
                }`}
              >
                {lvl === 'regency' ? '514 Kab/Kota' : '38 Provinsi'}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#111111] bg-[#111111] px-3.5 py-1.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#27272A]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Unduh CSV LISA</span>
        </button>
      </section>

      {/* 4-Column Econometric KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Global Moran&apos;s I · k=6 Tetangga</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#111111]">
            {analysis.globalMoransI >= 0 ? '+' : ''}
            {analysis.globalMoransI.toFixed(3)}
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            {analysis.spatialVerdict} · z = {analysis.moransZScore.toFixed(1)}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Koefisien Gini Antar-Wilayah</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#B8652B]">
            {analysis.giniCoefficient.toFixed(3)}
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            Rasio P90/P10 {analysis.p90ToP10Ratio.toFixed(1)}× · Palma {analysis.palmaRatio.toFixed(2)}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Dekomposisi Theil T</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#111111]">
            {analysis.theil.betweenSharePct.toFixed(1)}%{' '}
            <span className="text-sm font-normal text-[#71717A]">Antar-Pulau</span>
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            {analysis.theil.withinSharePct.toFixed(1)}% ketimpangan terjadi di dalam pulau sendiri
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Enklave vs Kantong Tertinggal</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#111111]">
            {analysis.clusterCounts.HL}{' '}
            <span className="text-sm font-normal text-[#D97706]">HL</span>{' '}
            <span className="text-[#DCDAD3]">/</span>{' '}
            {analysis.clusterCounts.LL}{' '}
            <span className="text-sm font-normal text-[#DC2626]">LL</span>
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            {analysis.clusterCounts.HH} Hotspot HH · {analysis.clusterCounts.LH} Bayangan LH
          </div>
        </div>
      </section>

      {/* Primary Visual Row: LISA Map + Lorenz / Trajectory */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#111111]">
                Peta Klaster Autokorelasi Spasial (LISA) · {analysis.regionCount} Wilayah
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Membandingkan {indicator.shortLabel} tiap daerah terhadap rata-rata 6 tetangga geografis terdekatnya ({year}).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setClusterFilter('all')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  clusterFilter === 'all'
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#F7F6F3] text-[#52525B] hover:text-[#111111]'
                }`}
              >
                Semua
              </button>
              {CLUSTER_ORDER.map((c) => {
                const meta = LISA_CLUSTER_META[c];
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setClusterFilter(c)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      clusterFilter === c
                        ? 'bg-[#111111] text-white'
                        : 'bg-[#F7F6F3] text-[#52525B] hover:text-[#111111]'
                    }`}
                  >
                    {meta.shortLabel} ({analysis.clusterCounts[c]})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3">
            <EChartsPanel
              option={lisaMapOption}
              height={340}
              ariaLabel="Peta klaster LISA 514 Kabupaten Kota Indonesia"
              testId="lisa-cluster-chart"
              onPointClick={(params) => {
                const data = params.data as { node?: LisaRegionNode } | undefined;
                if (data?.node?.bpsCode) {
                  navigate(`/region/${data.node.bpsCode}`);
                }
              }}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#ECEAE4] pt-3 sm:grid-cols-4">
            {CLUSTER_ORDER.map((c) => {
              const meta = LISA_CLUSTER_META[c];
              return (
                <div key={c} className="text-[11px]">
                  <div className="flex items-center gap-1.5 font-semibold text-[#111111]">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: meta.color }}
                    />
                    <span>{meta.shortLabel}</span>
                  </div>
                  <p className="mt-0.5 leading-snug text-[#71717A]">{meta.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[#111111]">
                  {rightChartMode === 'lorenz'
                    ? 'Kurva Lorenz & Kesenjangan'
                    : 'Lintasan Gini & Moran 2022–2030'}
                </h2>
                <p className="mt-0.5 text-xs text-[#71717A]">
                  {rightChartMode === 'lorenz'
                    ? 'Semakin melengkung menjauhi garis diagonal, semakin terpusat distribusi antarwilayah.'
                    : 'Evolusi ketimpangan (Gini) vs pengelompokan spasial (Moran I) lintas tahun.'}
                </p>
              </div>
              <div className="inline-flex shrink-0 rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] p-0.5">
                <button
                  type="button"
                  onClick={() => setRightChartMode('lorenz')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                    rightChartMode === 'lorenz'
                      ? 'bg-[#111111] text-white'
                      : 'text-[#52525B]'
                  }`}
                >
                  Lorenz
                </button>
                <button
                  type="button"
                  onClick={() => setRightChartMode('trajectory')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                    rightChartMode === 'trajectory'
                      ? 'bg-[#111111] text-white'
                      : 'text-[#52525B]'
                  }`}
                >
                  2022–2030
                </button>
              </div>
            </div>

            <div className="mt-3">
              <EChartsPanel
                option={inequalityChartOption}
                height={300}
                ariaLabel="Grafik kurva Lorenz dan lintasan ketimpangan"
                testId="lorenz-inequality-chart"
              />
            </div>
          </div>

          {/* Theil Island Decomposition Bar */}
          <div className="mt-4 border-t border-[#ECEAE4] pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#111111]">
                Sumber Ketimpangan Theil (T = {analysis.theil.totalTheil.toFixed(3)})
              </span>
              <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                Antar-Pulau {analysis.theil.betweenSharePct.toFixed(0)}% · Dalam-Pulau{' '}
                {analysis.theil.withinSharePct.toFixed(0)}%
              </span>
            </div>
            <div className="mt-2 flex h-3 w-full overflow-hidden rounded-md bg-[#ECEAE4]">
              <div
                style={{ width: `${analysis.theil.betweenSharePct}%` }}
                className="bg-[#111111] transition-all duration-300"
              />
              <div
                style={{ width: `${analysis.theil.withinSharePct}%` }}
                className="bg-[#B8652B] transition-all duration-300"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#71717A]">
              {analysis.theil.withinSharePct > analysis.theil.betweenSharePct
                ? 'Menarik: mayoritas ketimpangan justru terjadi di dalam pulau yang sama (misal antara kota tambang/metropolitan vs kabupaten tetangganya).'
                : 'Ketimpangan antar-gugus pulau masih menjadi pendorong dominan kesenjangan nasional pada indikator ini.'}
            </p>
          </div>
        </div>
      </section>

      {/* Secondary Row: Spillover Decay + Actionable Enclave / Lagging Table */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#111111]">
            Radius Efek Limpahan (Spillover Decay)
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Seberapa cepat rata-rata {indicator.shortLabel} menurun saat bergerak menjauh dari pusat pertumbuhan utama (Top Hubs).
          </p>
          <div className="mt-3">
            <EChartsPanel
              option={spilloverDecayOption}
              height={260}
              ariaLabel="Grafik peluruhan limpahan spasial berdasarkan jarak radius"
            />
          </div>
          <div className="mt-2 divide-y divide-[#ECEAE4] border-t border-[#ECEAE4] text-xs">
            {analysis.spilloverRings.map((ring) => (
              <div key={ring.ringLabel} className="flex items-center justify-between py-1.5">
                <span className="text-[#52525B]">
                  {ring.ringLabel}{' '}
                  <span className="text-[#A1A1AA]">({ring.regionCount} wilayah)</span>
                </span>
                <span className="font-mono font-semibold text-[#111111] tabular-nums">
                  {formatMetricValue(ring.meanValue, indicator)} {indicator.unit}{' '}
                  <span className="font-normal text-[#71717A]">
                    ({ring.relativeToCorePct.toFixed(0)}%)
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#111111]">
                Deteksi Enklave &amp; Kantong Ketertinggalan
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Wilayah dengan kontras spasial paling ekstrem terhadap tetangga geografisnya.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] p-0.5">
              <button
                type="button"
                onClick={() => setTableTab('enclave')}
                className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap ${
                  tableTab === 'enclave'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#52525B]'
                }`}
              >
                Enklave HL ({analysis.enclaveHighlights.length})
              </button>
              <button
                type="button"
                onClick={() => setTableTab('lagging')}
                className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap ${
                  tableTab === 'lagging'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#52525B]'
                }`}
              >
                Kantong LL ({analysis.laggingHotspots.length})
              </button>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E4DF] text-[11px] text-[#71717A]">
                  <th className="py-2 pr-3 font-medium">Wilayah</th>
                  <th className="px-2 py-2 text-right font-medium">Nilai Daerah</th>
                  <th className="px-2 py-2 text-right font-medium">Rata² Tetangga</th>
                  <th className="px-2 py-2 text-right font-medium">Selisih Z</th>
                  <th className="py-2 pl-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE4]">
                {activeRows.slice(0, 8).map((row) => (
                  <tr key={row.bpsCode} className="hover:bg-[#FAF9F6]">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#111111]">{row.name}</div>
                      <div className="text-[11px] text-[#71717A]">
                        {row.provinceName} · {row.islandGroup}
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono font-semibold tabular-nums text-[#111111]">
                      {formatMetricValue(row.value, indicator)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums text-[#52525B]">
                      {formatMetricValue(row.spatialLagValue, indicator)}
                    </td>
                    <td
                      className={`px-2 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        tableTab === 'enclave' ? 'text-[#D97706]' : 'text-[#DC2626]'
                      }`}
                    >
                      {row.zScore - row.spatialLagZ >= 0 ? '+' : ''}
                      {(row.zScore - row.spatialLagZ).toFixed(2)}σ
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/explorer?focus=${row.bpsCode}&level=${spatialLevel}`,
                          )
                        }
                        title="Lihat di Peta 3D"
                        className="mr-1.5 inline-flex items-center gap-1 rounded-md border border-[#DCDAD3] px-2 py-1 text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                      >
                        <Globe2 className="h-3 w-3" />
                        <span>3D</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/region/${row.bpsCode}`)}
                        title="Buka Dossier Wilayah"
                        className="inline-flex items-center gap-0.5 rounded-md bg-[#F2F0EB] px-2 py-1 text-[11px] font-medium text-[#111111] hover:bg-[#E5E4DF]"
                      >
                        <span>Dossier</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
