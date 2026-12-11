import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUpRight, Globe2 } from 'lucide-react';
import type { EChartsCoreOption } from 'echarts/core';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import {
  SHOCK_SCENARIOS,
  runShockStressTest,
  type RegionShockOutcome,
  type ShockScenarioId,
} from '../../engine/shockStressTestEngine';
import { EChartsPanel } from './EChartsPanel';

// Equirectangular Indonesia SVG projection bounds (94.5E..141.5E, 6.2N..11.2S)
const SVG_W = 760;
const SVG_H = 310;
function projectLngLat(lng: number, lat: number): [number, number] {
  const x = ((lng - 94.5) / (141.5 - 94.5)) * (SVG_W - 40) + 20;
  const y = ((6.2 - lat) / (6.2 - -11.2)) * (SVG_H - 36) + 18;
  return [x, y];
}

function getImpactNodeColor(deltaPct: number, isPositive: boolean): string {
  if (isPositive) {
    if (deltaPct >= 11) return '#0F766E';
    if (deltaPct >= 7) return '#14B8A6';
    if (deltaPct >= 4) return '#60A5FA';
    return '#CBD5E1';
  }
  if (deltaPct <= -12) return '#B91C1C';
  if (deltaPct <= -7) return '#EA580C';
  if (deltaPct <= -3.5) return '#F59E0B';
  return '#94A3B8';
}

export function ShockStressTestLab() {
  const navigate = useNavigate();
  const [scenarioId, setScenarioId] = useState<ShockScenarioId>('commodity-crash');
  const [intensity, setIntensity] = useState<number>(1.0);
  const [hoveredRegion, setHoveredRegion] = useState<RegionShockOutcome | null>(null);

  const result = useMemo(
    () => runShockStressTest(REGENCIES_DATA, scenarioId, { year: 2025, intensity }),
    [scenarioId, intensity],
  );

  const isPositive = result.scenario.polarity === 'positive';

  // Resilience vs Vulnerability Matrix (ECharts Scatter)
  const resilienceMatrixOption = useMemo<EChartsCoreOption>(() => {
    const quadGroups = [
      { key: 'kritis-prioritas', label: 'Kritis Prioritas', color: '#DC2626' },
      { key: 'rentan-transisi', label: 'Rentan Transisi', color: '#D97706' },
      { key: 'terdampak-ringan', label: 'Terdampak Ringan', color: '#3B82F6' },
      { key: 'tangguh', label: isPositive ? 'Penerima Manfaat Utama' : 'Tangguh', color: '#0D9488' },
    ] as const;

    return {
      animationDuration: 380,
      grid: { left: 48, right: 18, top: 46, bottom: 38 },
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { fontSize: 10, color: '#52525B' },
      },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E4DF',
        borderWidth: 1,
        textStyle: { color: '#111111', fontSize: 11 },
        formatter: (params: unknown) => {
          const p = params as { data?: { region?: RegionShockOutcome } };
          const r = p.data?.region;
          if (!r) return '';
          return `
            <div style="min-width:210px;">
              <div style="font-weight:700;">${r.name}</div>
              <div style="font-size:11px;color:#71717A;margin-bottom:4px;">${r.provinceName} · ${r.islandGroup}</div>
              <div style="font-family:JetBrains Mono,monospace;font-size:11px;">
                ΔPDRB: <b>${r.totalPdrbDeltaPct >= 0 ? '+' : ''}${r.totalPdrbDeltaPct}%</b> (Langsung ${r.directImpactPct}%, Koridor ${r.corridorRipplePct}%)
              </div>
              <div style="font-family:JetBrains Mono,monospace;font-size:11px;">
                ΔKemiskinan: <b>${r.povertyDeltaPp >= 0 ? '+' : ''}${r.povertyDeltaPp} pp</b>
              </div>
              <div style="font-family:JetBrains Mono,monospace;font-size:11px;">
                Ketahanan: <b>${r.resilienceScore}</b> · Kerentanan: <b>${r.vulnerabilityScore}</b>
              </div>
            </div>
          `;
        },
      },
      xAxis: {
        type: 'value',
        name: 'Skor Ketahanan Struktural (0–100)',
        nameLocation: 'middle',
        nameGap: 22,
        min: 10,
        max: 100,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4' } },
      },
      yAxis: {
        type: 'value',
        name: 'Kerentanan',
        min: 0,
        max: 100,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4' } },
      },
      series: quadGroups.map((g) => ({
        name: g.label,
        type: 'scatter',
        symbolSize: 6.5,
        itemStyle: { color: g.color, opacity: 0.78 },
        data: result.regions
          .filter((r) => r.quadrant === g.key)
          .map((r) => ({
            value: [r.resilienceScore, r.vulnerabilityScore],
            region: r,
          })),
      })),
    };
  }, [result.regions, isPositive]);

  // Island Impact Bar Chart
  const islandImpactOption = useMemo<EChartsCoreOption>(() => {
    return {
      animationDuration: 360,
      grid: { left: 96, right: 24, top: 18, bottom: 32 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E4DF',
        borderWidth: 1,
        textStyle: { color: '#111111', fontSize: 11 },
      },
      xAxis: {
        type: 'value',
        name: 'Rata-rata ΔPDRB (%)',
        nameLocation: 'middle',
        nameGap: 20,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4' } },
      },
      yAxis: {
        type: 'category',
        data: result.islandSummaries.map((i) => i.islandGroup),
        axisLabel: { fontSize: 11, color: '#111111', fontWeight: 500 },
      },
      series: [
        {
          name: 'ΔPDRB (%)',
          type: 'bar',
          barMaxWidth: 22,
          data: result.islandSummaries.map((i) => ({
            value: i.avgPdrbDeltaPct,
            itemStyle: {
              color: i.avgPdrbDeltaPct >= 0 ? '#0D9488' : '#DC2626',
              borderRadius: i.avgPdrbDeltaPct >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4],
            },
          })),
        },
      ],
    };
  }, [result.islandSummaries]);

  return (
    <div data-testid="lab-shock-view" className="space-y-6">
      {/* Scenario Selector + Intensity Control */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-1.5">
            {SHOCK_SCENARIOS.map((sc) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  data-testid={`shock-scenario-${sc.id}`}
                  onClick={() => setScenarioId(sc.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#E5E4DF] bg-[#F7F6F3] text-[#27272A] hover:border-[#111111]/40'
                  }`}
                >
                  {sc.shortLabel}
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-3 text-xs font-medium text-[#52525B]">
            <span className="whitespace-nowrap">Intensitas Guncangan</span>
            <input
              type="range"
              aria-label="Intensitas guncangan skenario"
              min={0.5}
              max={2.0}
              step={0.1}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-32 accent-[#B8652B]"
            />
            <span className="w-10 text-right font-mono font-bold tabular-nums text-[#111111]">
              {intensity.toFixed(1)}×
            </span>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-[#ECEAE4] pt-3">
          <div>
            <h2 className="font-display text-sm font-bold text-[#111111]">
              {result.scenario.title}
            </h2>
            <p className="mt-0.5 text-xs text-[#52525B]">{result.scenario.triggerMechanism}</p>
          </div>
          <span
            className={`font-mono text-xs font-semibold ${
              isPositive ? 'text-[#0D9488]' : 'text-[#DC2626]'
            }`}
          >
            {result.scenario.headlineMetric}
          </span>
        </div>
      </section>

      {/* 4-Column Shock KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Dampak Rata-rata PDRB Nasional</div>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              result.nationalAvgPdrbDeltaPct >= 0 ? 'text-[#0D9488]' : 'text-[#DC2626]'
            }`}
          >
            {result.nationalAvgPdrbDeltaPct >= 0 ? '+' : ''}
            {result.nationalAvgPdrbDeltaPct.toFixed(2)}%
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            Agregat dampak langsung + rambatan 2-hop koridor
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Tekanan Tingkat Kemiskinan</div>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              result.nationalAvgPovertyDeltaPp <= 0 ? 'text-[#0D9488]' : 'text-[#DC2626]'
            }`}
          >
            {result.nationalAvgPovertyDeltaPp >= 0 ? '+' : ''}
            {result.nationalAvgPovertyDeltaPp.toFixed(2)} pp
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            Rata-rata perubahan persentase penduduk miskin
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">
            {isPositive ? 'Wilayah Lonjakan Tertinggi' : 'Wilayah Zona Kritis Prioritas'}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#111111]">
            {isPositive ? result.resilientRegionCount : result.criticalRegionCount}{' '}
            <span className="text-sm font-normal text-[#71717A]">/ 514 Kab/Kota</span>
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            {isPositive
              ? 'Menerima akselerasi pertumbuhan PDRB ≥ +9%'
              : 'Kerentanan tinggi dengan bantalan struktural tipis'}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Skor Ketahanan Struktural</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#111111]">
            {result.avgResilienceScore.toFixed(1)}{' '}
            <span className="text-sm font-normal text-[#71717A]">/ 100</span>
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            Diversifikasi non-migas × IPM × konektivitas × IRBI
          </div>
        </div>
      </section>

      {/* Main Visual Row: SVG Corridor Propagation Map + Resilience Matrix */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#111111]">
                Peta Propagasi Efek Domino &amp; Koridor Maritim Nusantara
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                514 simpul kabupaten/kota dan 24 koridor pelayaran/energi — arahkan kursor ke titik wilayah untuk inspeksi.
              </p>
            </div>
            <div className="font-mono text-[11px] text-[#71717A]">
              {hoveredRegion ? (
                <span className="font-semibold text-[#111111]">
                  {hoveredRegion.name}: {hoveredRegion.totalPdrbDeltaPct >= 0 ? '+' : ''}
                  {hoveredRegion.totalPdrbDeltaPct}% PDRB
                </span>
              ) : (
                <span>Arahkan ke simpul peta</span>
              )}
            </div>
          </div>

          <div className="mt-3 overflow-hidden rounded-lg border border-[#ECEAE4] bg-[#FAF9F6]">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              role="img"
              aria-label="Peta propagasi guncangan ekonomi dan koridor logistik Nusantara"
              data-testid="shock-corridor-svg"
              className="h-auto w-full"
            >
              {/* Subtle graticule lines (Equator + longitudes) */}
              <line
                x1={0}
                y1={projectLngLat(118, 0)[1]}
                x2={SVG_W}
                y2={projectLngLat(118, 0)[1]}
                stroke="#D6D3CB"
                strokeDasharray="4 4"
                strokeWidth={0.9}
              />
              <text
                x={14}
                y={projectLngLat(118, 0)[1] - 4}
                fontSize={9}
                fill="#A1A1AA"
                fontFamily="JetBrains Mono, monospace"
              >
                0° KHATULISTIWA
              </text>

              {/* 514 Regency Impact Nodes */}
              {result.regions.map((reg) => {
                const [cx, cy] = projectLngLat(reg.lng, reg.lat);
                const mag = Math.min(18, Math.abs(reg.totalPdrbDeltaPct));
                const radius = 2.1 + (mag / 18) * 3.1;
                return (
                  <circle
                    key={reg.bpsCode}
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill={getImpactNodeColor(reg.totalPdrbDeltaPct, isPositive)}
                    fillOpacity={0.82}
                    stroke="#FFFFFF"
                    strokeWidth={0.4}
                    className="cursor-pointer transition-opacity hover:opacity-100"
                    onMouseEnter={() => setHoveredRegion(reg)}
                    onClick={() => navigate(`/region/${reg.bpsCode}`)}
                  />
                );
              })}

              {/* Stressed Maritime / Logistics / Energy Corridors */}
              {result.stressedArcs.slice(0, 16).map((item) => {
                const [x1, y1] = projectLngLat(
                  item.arc.originCoords[0],
                  item.arc.originCoords[1],
                );
                const [x2, y2] = projectLngLat(
                  item.arc.destCoords[0],
                  item.arc.destCoords[1],
                );
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2 - Math.min(34, Math.hypot(x2 - x1, y2 - y1) * 0.14);
                const highStress = item.stressIndex >= 55;
                const strokeColor =
                  item.direction === 'uplifted'
                    ? '#0D9488'
                    : highStress
                      ? '#DC2626'
                      : '#B8652B';
                return (
                  <path
                    key={item.arc.id}
                    d={`M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeOpacity={highStress ? 0.65 : 0.28}
                    strokeWidth={highStress ? 1.8 : 1.0}
                    strokeDasharray={highStress ? undefined : '3 3'}
                  />
                );
              })}
            </svg>
          </div>

          {/* Top 4 Stressed Corridors */}
          <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#ECEAE4] pt-3 sm:grid-cols-2">
            {result.stressedArcs.slice(0, 4).map((item) => (
              <div
                key={item.arc.id}
                className="flex items-center justify-between gap-2 text-[11px]"
              >
                <span className="truncate text-[#27272A]">
                  {item.arc.originName.split('(')[0].trim()} →{' '}
                  {item.arc.destName.split('(')[0].trim()}
                </span>
                <span
                  className={`shrink-0 font-mono font-semibold tabular-nums ${
                    item.direction === 'uplifted' ? 'text-[#0D9488]' : 'text-[#DC2626]'
                  }`}
                >
                  {item.estimatedFlowDeltaPct >= 0 ? '+' : ''}
                  {item.estimatedFlowDeltaPct}% arus
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#111111]">
            Matriks Ketahanan vs Kerentanan (514 Wilayah)
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Kuadran kiri-atas menandai daerah paling rapuh yang perlu bantalan kebijakan terlebih dahulu.
          </p>
          <div className="mt-2">
            <EChartsPanel
              option={resilienceMatrixOption}
              height={340}
              ariaLabel="Matriks ketahanan versus kerentanan 514 daerah"
              testId="shock-resilience-chart"
              onPointClick={(params) => {
                const d = params.data as { region?: RegionShockOutcome } | undefined;
                if (d?.region?.bpsCode) {
                  navigate(`/region/${d.region.bpsCode}`);
                }
              }}
            />
          </div>
        </div>
      </section>

      {/* Secondary Row: Island Summary + Top 15 Affected Table */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-4">
          <h2 className="font-display text-base font-bold text-[#111111]">
            Sebaran Dampak per Kepulauan
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Perbandingan rata-rata ΔPDRB lintas 6 gugus pulau besar.
          </p>
          <div className="mt-2">
            <EChartsPanel
              option={islandImpactOption}
              height={270}
              ariaLabel="Grafik dampak guncangan per gugus kepulauan"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-8">
          <h2 className="font-display text-base font-bold text-[#111111]">
            {isPositive
              ? '10 Wilayah Penerima Manfaat Terbesar'
              : '10 Wilayah Paling Rapuh & Rekomendasi Bantalan'}
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Diurutkan berdasarkan magnitudo dampak total PDRB (langsung + rambatan koridor).
          </p>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E4DF] text-[11px] text-[#71717A]">
                  <th className="py-2 pr-3 font-medium">Wilayah</th>
                  <th className="px-2 py-2 text-right font-medium">ΔPDRB</th>
                  <th className="px-2 py-2 text-right font-medium">ΔMiskin</th>
                  <th className="px-2 py-2 font-medium">Pemicu &amp; Bantalan Kebijakan</th>
                  <th className="py-2 pl-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE4]">
                {result.mostAffected.slice(0, 10).map((r) => (
                  <tr key={r.bpsCode} className="hover:bg-[#FAF9F6]">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#111111]">{r.name}</div>
                      <div className="text-[11px] text-[#71717A]">
                        {r.provinceName} · {r.islandGroup}
                      </div>
                    </td>
                    <td
                      className={`px-2 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        r.totalPdrbDeltaPct >= 0 ? 'text-[#0D9488]' : 'text-[#DC2626]'
                      }`}
                    >
                      {r.totalPdrbDeltaPct >= 0 ? '+' : ''}
                      {r.totalPdrbDeltaPct.toFixed(1)}%
                    </td>
                    <td
                      className={`px-2 py-2.5 text-right font-mono tabular-nums ${
                        r.povertyDeltaPp <= 0 ? 'text-[#0D9488]' : 'text-[#DC2626]'
                      }`}
                    >
                      {r.povertyDeltaPp >= 0 ? '+' : ''}
                      {r.povertyDeltaPp.toFixed(2)} pp
                    </td>
                    <td className="max-w-[260px] px-2 py-2.5 text-[11px] text-[#52525B]">
                      <div className="font-medium text-[#111111]">{r.primaryDriver}</div>
                      <div className="text-[#71717A]">{r.policyBuffer}</div>
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/explorer?focus=${r.bpsCode}&level=regency`)
                        }
                        className="mr-1.5 inline-flex items-center gap-1 rounded-md border border-[#DCDAD3] px-2 py-1 text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                      >
                        <Globe2 className="h-3 w-3" />
                        <span>3D</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/region/${r.bpsCode}`)}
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
