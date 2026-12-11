import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUpRight, Download, Globe2 } from 'lucide-react';
import type { EChartsCoreOption } from 'echarts/core';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import type { IslandGroup } from '../../types/telemetry';
import {
  ALLOCATOR_PRESETS,
  buildAllocatorPlanCsv,
  runCapitalAllocator,
  type AllocatorPresetId,
  type AllocatorWeights,
  type ParetoFrontierPoint,
} from '../../engine/capitalAllocatorEngine';
import { EChartsPanel } from './EChartsPanel';

const ISLAND_OPTIONS: Array<IslandGroup | 'all'> = [
  'all',
  'Sumatera',
  'Jawa',
  'Bali-Nusra',
  'Kalimantan',
  'Sulawesi',
  'Maluku-Papua',
];

export function CapitalAllocatorLab() {
  const navigate = useNavigate();
  const [presetId, setPresetId] = useState<AllocatorPresetId>('balanced-impact');
  const [budgetTrillionRp, setBudgetTrillionRp] = useState<number>(50);
  const [maxRegions, setMaxRegions] = useState<number>(15);
  const [islandFilter, setIslandFilter] = useState<IslandGroup | 'all'>('all');
  const [weights, setWeights] = useState<AllocatorWeights>(
    ALLOCATOR_PRESETS[0].weights,
  );

  const handleSelectPreset = (id: AllocatorPresetId) => {
    setPresetId(id);
    const found = ALLOCATOR_PRESETS.find((p) => p.id === id);
    if (found) setWeights({ ...found.weights });
  };

  const result = useMemo(
    () =>
      runCapitalAllocator(REGENCIES_DATA, {
        budgetTrillionRp,
        maxRegions,
        islandFilter,
        weights,
        year: 2025,
      }),
    [budgetTrillionRp, maxRegions, islandFilter, weights],
  );

  const paretoOption = useMemo<EChartsCoreOption>(() => {
    const activePt = result.paretoFrontier.find((p) => p.isCurrentMix);
    return {
      animationDuration: 380,
      grid: { left: 52, right: 24, top: 24, bottom: 40 },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E4DF',
        borderWidth: 1,
        textStyle: { color: '#111111', fontSize: 11 },
        formatter: (params: unknown) => {
          const p = params as { data?: { pt?: ParetoFrontierPoint } };
          const pt = p.data?.pt;
          if (!pt) return '';
          return `
            <div style="min-width:190px;">
              <div style="font-weight:700;">${pt.label}</div>
              <div style="font-family:JetBrains Mono,monospace;font-size:11px;margin-top:4px;">
                Indeks Return Ekonomi: <b>${pt.economicReturnIndex.toFixed(1)}</b>
              </div>
              <div style="font-family:JetBrains Mono,monospace;font-size:11px;">
                Indeks Pemerataan &amp; SDM: <b>${pt.equityImpactIndex.toFixed(1)}</b>
              </div>
              <div style="font-family:JetBrains Mono,monospace;font-size:11px;">
                Porsi Kawasan Timur: <b>${pt.easternBudgetSharePct.toFixed(1)}%</b>
              </div>
            </div>
          `;
        },
      },
      xAxis: {
        type: 'value',
        name: 'Indeks Return Ekonomi (PDRB)',
        nameLocation: 'middle',
        nameGap: 24,
        scale: true,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4' } },
      },
      yAxis: {
        type: 'value',
        name: 'Dampak Pemerataan',
        scale: true,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4' } },
      },
      series: [
        {
          name: 'Kurva Pareto Frontier',
          type: 'line',
          smooth: true,
          symbolSize: 8,
          lineStyle: { color: '#111111', width: 2 },
          itemStyle: { color: '#52525B', borderColor: '#FFFFFF', borderWidth: 1.5 },
          data: result.paretoFrontier.map((pt) => ({
            value: [pt.economicReturnIndex, pt.equityImpactIndex],
            pt,
          })),
        },
        ...(activePt
          ? [
              {
                name: 'Komposisi Aktif',
                type: 'scatter',
                symbolSize: 16,
                z: 10,
                itemStyle: {
                  color: '#B8652B',
                  borderColor: '#FFFFFF',
                  borderWidth: 2.5,
                },
                data: [
                  {
                    value: [activePt.economicReturnIndex, activePt.equityImpactIndex],
                    pt: activePt,
                  },
                ],
              },
            ]
          : []),
      ],
    };
  }, [result.paretoFrontier]);

  const islandChartOption = useMemo<EChartsCoreOption>(() => {
    return {
      animationDuration: 360,
      grid: { left: 96, right: 24, top: 16, bottom: 32 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E4DF',
        borderWidth: 1,
        textStyle: { color: '#111111', fontSize: 11 },
      },
      xAxis: {
        type: 'value',
        name: 'Alokasi (Rp Triliun)',
        nameLocation: 'middle',
        nameGap: 20,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4' } },
      },
      yAxis: {
        type: 'category',
        data: result.islandBreakdown.map((i) => i.islandGroup),
        axisLabel: { fontSize: 11, color: '#111111', fontWeight: 500 },
      },
      series: [
        {
          name: 'Alokasi (Rp T)',
          type: 'bar',
          barMaxWidth: 20,
          data: result.islandBreakdown.map((i) => ({
            value: i.trillionRp,
            itemStyle: {
              color:
                i.islandGroup === 'Maluku-Papua' ||
                i.islandGroup === 'Sulawesi' ||
                i.islandGroup === 'Bali-Nusra'
                  ? '#B8652B'
                  : '#111111',
              borderRadius: [0, 4, 4, 0],
            },
          })),
        },
      ],
    };
  }, [result.islandBreakdown]);

  const handleDownloadCsv = () => {
    const csv = buildAllocatorPlanCsv(result);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nusantara-alokasi-anggaran-${budgetTrillionRp}T-${presetId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div data-testid="lab-allocator-view" className="space-y-6">
      {/* Control Studio: Presets, Budget, Max Regions, Island Scope & Fine Weights */}
      <section className="space-y-4 rounded-xl border border-[#E5E4DF] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {ALLOCATOR_PRESETS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                data-testid={`allocator-preset-${pr.id}`}
                onClick={() => handleSelectPreset(pr.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  presetId === pr.id
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : 'border-[#E5E4DF] bg-[#F7F6F3] text-[#27272A] hover:border-[#111111]/40'
                }`}
              >
                {pr.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#111111] bg-[#111111] px-3.5 py-1.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#27272A]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh CSV Alokasi</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-[#ECEAE4] pt-4 md:grid-cols-3">
          <label className="block text-xs">
            <div className="flex items-center justify-between text-[#52525B]">
              <span>Plafon Anggaran Nasional</span>
              <span className="font-mono font-bold tabular-nums text-[#111111]">
                Rp {budgetTrillionRp} Triliun
              </span>
            </div>
            <input
              type="range"
              aria-label="Plafon anggaran nasional dalam triliun rupiah"
              min={10}
              max={150}
              step={5}
              value={budgetTrillionRp}
              onChange={(e) => setBudgetTrillionRp(Number(e.target.value))}
              className="mt-2 w-full accent-[#B8652B]"
            />
          </label>

          <label className="block text-xs">
            <div className="flex items-center justify-between text-[#52525B]">
              <span>Jumlah Daerah Prioritas</span>
              <span className="font-mono font-bold tabular-nums text-[#111111]">
                Top {maxRegions} Kab/Kota
              </span>
            </div>
            <input
              type="range"
              aria-label="Jumlah kabupaten kota prioritas"
              min={8}
              max={30}
              step={1}
              value={maxRegions}
              onChange={(e) => setMaxRegions(Number(e.target.value))}
              className="mt-2 w-full accent-[#111111]"
            />
          </label>

          <label className="block text-xs">
            <span className="block text-[#52525B]">Cakupan Kepulauan</span>
            <select
              aria-label="Filter gugus kepulauan alokasi anggaran"
              value={islandFilter}
              onChange={(e) => setIslandFilter(e.target.value as IslandGroup | 'all')}
              className="mt-1.5 w-full rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] px-3 py-1.5 text-xs font-semibold text-[#111111]"
            >
              {ISLAND_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'all' ? 'Seluruh Nusantara (514 Kab/Kota)' : `Fokus ${opt}`}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Fine-Tuning Objective Weights */}
        <div className="grid grid-cols-2 gap-3 border-t border-[#ECEAE4] pt-3 sm:grid-cols-4">
          {(
            [
              ['poverty', 'Bobot Pengentasan Kemiskinan'],
              ['ipm', 'Bobot Lonjakan IPM'],
              ['easternEquity', 'Bobot Pemerataan Timur'],
              ['economicRoi', 'Bobot Return Industri'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block text-[11px] text-[#52525B]">
              <div className="flex items-center justify-between">
                <span className="truncate">{label}</span>
                <span className="font-mono font-semibold tabular-nums text-[#111111]">
                  {weights[key]}%
                </span>
              </div>
              <input
                type="range"
                aria-label={label}
                min={0}
                max={100}
                step={5}
                value={weights[key]}
                onChange={(e) =>
                  setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                }
                className="mt-1 w-full accent-[#111111]"
              />
            </label>
          ))}
        </div>
      </section>

      {/* 4-Column Optimization KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Efisiensi vs Bagi-Rata Nasional</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0D9488]">
            +{result.comparison.efficiencyGainPct.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            Dampak marginal lebih tinggi per Rp 1 Triliun
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Estimasi Penduduk Terangkat</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#111111]">
            {result.totalEstimatedPeopleLifted.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            Rata-rata ΔKemiskinan −{result.avgProjectedPovertyDropPp.toFixed(2)} pp
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Proyeksi Akselerasi SDM &amp; PDRB</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#111111]">
            +{result.avgProjectedIpmGain.toFixed(2)}{' '}
            <span className="text-sm font-normal text-[#71717A]">IPM</span>
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            Tambahan output rata-rata +{result.avgProjectedPdrbGainPct.toFixed(1)}% PDRB
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Alokasi Kawasan Timur Indonesia</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#B8652B]">
            {result.easternBudgetSharePct.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            Total Rp {result.totalAllocatedTrillionRp.toFixed(1)}T ke {result.allocations.length} kab/kota
          </div>
        </div>
      </section>

      {/* Primary Visual Row: Pareto Frontier + Island Allocation */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-[#111111]">
            Kurva Pareto Frontier · Return Ekonomi vs Pemerataan
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Titik terakota menandai posisi komposisi bobot Anda saat ini di sepanjang batas optimal matematis.
          </p>
          <div className="mt-2">
            <EChartsPanel
              option={paretoOption}
              height={310}
              ariaLabel="Grafik kurva Pareto Frontier alokasi anggaran"
              testId="allocator-pareto-chart"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#111111]">
            Distribusi Plafon Rp {budgetTrillionRp}T per Kepulauan
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Batang terakota menandai alokasi ke Kawasan Timur (Sulawesi, Bali-Nusra, Maluku-Papua).
          </p>
          <div className="mt-2">
            <EChartsPanel
              option={islandChartOption}
              height={310}
              ariaLabel="Grafik distribusi alokasi anggaran per kepulauan"
            />
          </div>
        </div>
      </section>

      {/* Ranked Optimal Allocation Table */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#111111]">
              Rekomendasi Alokasi Prioritas Optimal ({result.allocations.length} Kabupaten/Kota)
            </h2>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Dioptimalkan dengan kurva utilitas marginal cekung (<em>diminishing returns</em>) sehingga setiap Rp 0,25 Triliun diarahkan ke dampak tertinggi.
            </p>
          </div>
          <span className="font-mono text-xs text-[#71717A] tabular-nums">
            Total Terdistribusi: Rp {result.totalAllocatedTrillionRp.toFixed(2)} Triliun
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E4DF] text-[11px] text-[#71717A]">
                <th className="py-2 pr-2 font-medium">#</th>
                <th className="px-2 py-2 font-medium">Wilayah</th>
                <th className="px-2 py-2 text-right font-medium">Alokasi</th>
                <th className="px-2 py-2 text-right font-medium">ΔKemiskinan</th>
                <th className="px-2 py-2 text-right font-medium">ΔIPM</th>
                <th className="px-2 py-2 text-right font-medium">ΔPDRB</th>
                <th className="px-2 py-2 font-medium">Paket Intervensi Disarankan</th>
                <th className="py-2 pl-2 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE4]">
              {result.allocations.map((row) => (
                <tr key={row.bpsCode} className="hover:bg-[#FAF9F6]">
                  <td className="py-2.5 pr-2 font-mono text-[11px] font-semibold text-[#71717A] tabular-nums">
                    {String(row.rank).padStart(2, '0')}
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="font-semibold text-[#111111]">{row.name}</div>
                    <div className="text-[11px] text-[#71717A]">
                      {row.provinceName} · {row.islandGroup}
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono font-bold tabular-nums text-[#B8652B]">
                    Rp {row.allocationTrillionRp.toFixed(2)}T
                    <div className="text-[10px] font-normal text-[#71717A]">
                      {row.budgetSharePct}% plafon
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0D9488]">
                    −{row.projectedPovertyDropPp.toFixed(2)} pp
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono font-semibold tabular-nums text-[#111111]">
                    +{row.projectedIpmGain.toFixed(2)}
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums text-[#52525B]">
                    +{row.projectedPdrbGainPct.toFixed(1)}%
                  </td>
                  <td className="max-w-[260px] px-2 py-2.5 text-[11px] text-[#52525B]">
                    {row.recommendedIntervention}
                  </td>
                  <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/explorer?focus=${row.bpsCode}&level=regency`)
                      }
                      className="mr-1.5 inline-flex items-center gap-1 rounded-md border border-[#DCDAD3] px-2 py-1 text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                    >
                      <Globe2 className="h-3 w-3" />
                      <span>3D</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/region/${row.bpsCode}`)}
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
      </section>
    </div>
  );
}
