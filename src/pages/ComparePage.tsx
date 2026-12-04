import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  Check,
  Copy,
  GitCompareArrows,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BASELINE_HISTORICAL_YEAR,
  INDICATORS,
  formatMetricValue,
  getIndicator,
} from '../data/indicators';
import { findRecordByCode, getRecordsByLevel } from '../data/indonesiaGeo';
import { PROVINCES_DATA } from '../data/provincesSeed';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { computeRegionStats, getMetricValue } from '../engine/analyticsEngine';
import { useEChartsInstance } from '../hooks/useEChartsInstance';
import type { RegionRecord } from '../types/telemetry';
import { parseCompareCodes } from '../utils/urlState';

const REGION_PALETTE = [
  '#22D3EE',
  '#F59E0B',
  '#10B981',
  '#A78BFA',
  '#FB7185',
  '#38BDF8',
];

const COHORT_PRESETS = [
  {
    id: 'extractive',
    label: 'Paradoks Ekstraktif',
    desc: 'Morowali, Jakarta Pusat, Mimika, Halmahera Tengah',
    codes: ['7206', '3171', '9409', '8202'],
  },
  {
    id: 'metro',
    label: '5 Metropolitan Utama',
    desc: 'Jakarta Pusat, Surabaya, Bandung, Makassar, Medan',
    codes: ['3171', '3578', '3273', '7371', '1271'],
  },
  {
    id: 'ikn',
    label: 'Koridor IKN & Kaltim',
    desc: 'Balikpapan, Samarinda, Bontang, Kutai Timur',
    codes: ['6471', '6472', '6474', '6408'],
  },
  {
    id: 'papua',
    label: '4 DOB Papua',
    desc: 'Merauke, Mimika, Jayawijaya, Nduga',
    codes: ['9301', '9409', '9502', '9524'],
  },
];

const RADAR_METRIC_IDS = [
  'pdrb_per_kapita',
  'ipm',
  'kemiskinan',
  'konektivitas',
  'internet_listrik',
  'pdrb_non_migas',
];

export function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [barMetricId, setBarMetricId] = useState<string>('pdrb_per_kapita');
  const [pickerQuery, setPickerQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const radarRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const radarChartRef = useEChartsInstance(radarRef);
  const barChartRef = useEChartsInstance(barRef);

  const year = BASELINE_HISTORICAL_YEAR;

  const activeCodes = useMemo(() => {
    const parsed = parseCompareCodes(searchParams.toString());
    return parsed.length >= 2 ? parsed : COHORT_PRESETS[0].codes;
  }, [searchParams]);

  const setCodes = (nextCodes: string[]) => {
    const unique = Array.from(new Set(nextCodes)).slice(0, 6);
    setSearchParams({ codes: unique.join(',') }, { replace: true });
  };

  const selectedRecords = useMemo<RegionRecord[]>(() => {
    return activeCodes
      .map((code) => findRecordByCode(code, 'regency') ?? findRecordByCode(code, 'province'))
      .filter((r): r is RegionRecord => Boolean(r));
  }, [activeCodes]);

  const pickerMatches = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return [];
    const pool = [...REGENCIES_DATA, ...PROVINCES_DATA];
    return pool
      .filter(
        (r) =>
          !activeCodes.includes(r.bpsCode) &&
          (r.name.toLowerCase().includes(q) ||
            r.bpsCode.includes(q) ||
            r.provinceName.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [pickerQuery, activeCodes]);

  // Render ECharts Normalized 6-Axis Radar Chart
  useEffect(() => {
    const chart = radarChartRef.current;
    if (!chart || selectedRecords.length === 0) return;

    const cohortRecords = getRecordsByLevel(selectedRecords[0].level);
    const statsByMetric = new Map(
      RADAR_METRIC_IDS.map((id) => [id, computeRegionStats(cohortRecords, id, year)]),
    );

    chart.setOption(
      {
        animationDuration: 340,
        tooltip: {
          trigger: 'item',
          backgroundColor: '#0B1120',
          borderColor: '#334155',
          textStyle: { color: '#E2E8F0', fontSize: 11, fontFamily: 'JetBrains Mono' },
        },
        legend: {
          bottom: 0,
          textStyle: { color: '#CBD5E1', fontSize: 11 },
        },
        radar: {
          radius: '64%',
          center: ['50%', '45%'],
          splitNumber: 4,
          axisName: {
            color: '#94A3B8',
            fontSize: 10,
            fontFamily: 'JetBrains Mono',
          },
          splitLine: { lineStyle: { color: 'rgba(148,163,184,0.16)' } },
          splitArea: { areaStyle: { color: ['rgba(15,23,42,0.4)', 'rgba(11,17,32,0.2)'] } },
          axisLine: { lineStyle: { color: 'rgba(148,163,184,0.2)' } },
          indicator: RADAR_METRIC_IDS.map((id) => {
            const ind = getIndicator(id);
            return {
              name:
                ind.polarity === 'lower-is-better'
                  ? `${ind.shortLabel} (Inv)`
                  : ind.shortLabel,
              max: 100,
            };
          }),
        },
        series: [
          {
            type: 'radar',
            data: selectedRecords.map((rec, idx) => {
              const color = REGION_PALETTE[idx % REGION_PALETTE.length];
              const values = RADAR_METRIC_IDS.map((id) => {
                const ind = getIndicator(id);
                const st = statsByMetric.get(id);
                const val = getMetricValue(rec, id, year);
                const upperBound = Math.max(st?.upperFence ?? 0, st?.max ?? 0);
                if (!st || upperBound - st.min <= 1e-9) return 50;
                const rawNorm = Math.min(
                  1,
                  Math.max(0, (val - st.min) / (upperBound - st.min)),
                );
                const score =
                  ind.polarity === 'higher-is-better' ? rawNorm * 100 : (1 - rawNorm) * 100;
                return Number(score.toFixed(1));
              });
              return {
                name: rec.name,
                value: values,
                lineStyle: { color, width: 2 },
                itemStyle: { color },
                areaStyle: { color, opacity: 0.14 },
              };
            }),
          },
        ],
      },
      true,
    );
  }, [selectedRecords, year, radarChartRef]);

  // Render ECharts Grouped Bar Chart for active barMetricId
  useEffect(() => {
    const chart = barChartRef.current;
    if (!chart || selectedRecords.length === 0) return;

    const ind = getIndicator(barMetricId);
    const values = selectedRecords.map((rec) => getMetricValue(rec, barMetricId, year));

    chart.setOption(
      {
        animationDuration: 300,
        grid: { left: 48, right: 16, top: 28, bottom: 52 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: '#0B1120',
          borderColor: '#334155',
          textStyle: { color: '#E2E8F0', fontSize: 11, fontFamily: 'JetBrains Mono' },
        },
        xAxis: {
          type: 'category',
          data: selectedRecords.map((r) =>
            r.name.replace(/^Kabupaten\s+/i, 'Kab. ').replace(/^Kota\s+/i, ''),
          ),
          axisLine: { lineStyle: { color: '#334155' } },
          axisLabel: { color: '#CBD5E1', fontSize: 10, rotate: 12 },
        },
        yAxis: {
          type: 'value',
          name: ind.unit,
          nameTextStyle: { color: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono' },
          splitLine: { lineStyle: { color: 'rgba(148,163,184,0.1)' } },
          axisLabel: { color: '#94A3B8', fontFamily: 'JetBrains Mono', fontSize: 10 },
        },
        series: [
          {
            type: 'bar',
            barMaxWidth: 42,
            data: values.map((v, idx) => ({
              value: Number(v.toFixed(2)),
              itemStyle: {
                color: REGION_PALETTE[idx % REGION_PALETTE.length],
                borderRadius: [6, 6, 0, 0],
              },
            })),
          },
        ],
      },
      true,
    );
  }, [selectedRecords, barMetricId, year, barChartRef]);

  const handleCopyShareUrl = () => {
    try {
      if (navigator.clipboard) {
        void navigator.clipboard.writeText(window.location.href);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      data-testid="compare-page"
      className="bg-carto-grid min-h-[100dvh] w-full"
    >
      <div className="mx-auto max-w-[1360px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-cyan-400">
              Benchmarking Studio · URL-Synced Cohort Analytics
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-50 sm:text-3xl">
              Studio Perbandingan Multi-Wilayah
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Bandingkan 2 hingga 6 wilayah secara serentak menggunakan radar ternormalisasi,
              grafik batang, dan matriks polaritas sadar arah.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyShareUrl}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/12 px-4 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-300">Tautan Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-cyan-400" />
                <span>Salin Tautan Perbandingan</span>
              </>
            )}
          </button>
        </header>

        {/* Cohort Presets */}
        <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {COHORT_PRESETS.map((preset) => {
            const isActive = preset.codes.join(',') === activeCodes.join(',');
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setCodes(preset.codes)}
                className={`tactical-card rounded-xl p-3.5 text-left transition-colors ${
                  isActive ? 'border-cyan-400/70 bg-cyan-500/10' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-semibold text-slate-100">
                    {preset.label}
                  </span>
                  <Sparkles
                    className={`h-3.5 w-3.5 ${
                      isActive ? 'text-cyan-400' : 'text-slate-600'
                    }`}
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{preset.desc}</p>
              </button>
            );
          })}
        </section>

        {/* Active Region Chips + Add Region Picker */}
        <section className="tactical-card rounded-2xl p-4">
          <div className="flex flex-wrap items-center gap-2">
            {selectedRecords.map((rec, idx) => (
              <span
                key={rec.bpsCode}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-700/90 bg-slate-900/90 px-3 text-xs text-slate-100"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: REGION_PALETTE[idx % REGION_PALETTE.length] }}
                />
                <Link to={`/region/${rec.bpsCode}`} className="font-medium hover:text-cyan-300">
                  {rec.name}
                </Link>
                <span className="font-mono text-[10px] text-slate-400">{rec.bpsCode}</span>
                {selectedRecords.length > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setCodes(activeCodes.filter((c) => c !== rec.bpsCode))
                    }
                    aria-label={`Hapus ${rec.name}`}
                    className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            ))}

            {selectedRecords.length < 6 && (
              <div className="relative min-w-[230px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="Tambah wilayah ke perbandingan (maks 6)..."
                  aria-label="Tambah wilayah ke perbandingan"
                  className="h-10 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                {pickerMatches.length > 0 && (
                  <div className="hud-panel absolute left-0 right-0 top-11 z-30 overflow-hidden rounded-xl shadow-2xl">
                    {pickerMatches.map((m) => (
                      <button
                        key={`${m.level}-${m.bpsCode}`}
                        type="button"
                        onClick={() => {
                          setCodes([...activeCodes, m.bpsCode]);
                          setPickerQuery('');
                        }}
                        className="flex min-h-[40px] w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-800/80"
                      >
                        <span className="truncate text-slate-100">
                          {m.name}{' '}
                          <span className="text-slate-400">· {m.provinceName}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300">
                          <Plus className="h-3 w-3" /> {m.bpsCode}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* CHARTS GRID: Normalized Radar + Grouped Bar */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="tactical-card rounded-2xl p-5 lg:col-span-6">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-100">
                  Profil Multi-Dimensi Ternormalisasi (0–100)
                </h2>
                <p className="text-[11px] text-slate-400">
                  Skor lebih luar selalu berarti kinerja lebih baik (Kemiskinan dibalik)
                </p>
              </div>
              <GitCompareArrows className="h-4 w-4 text-cyan-400" />
            </div>
            <div ref={radarRef} className="h-[320px] w-full" />
          </div>

          <div className="tactical-card rounded-2xl p-5 lg:col-span-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-100">
                  Komparasi Nilai Absolut ({year})
                </h2>
                <p className="text-[11px] text-slate-400">
                  Pilih indikator untuk membandingkan selisih nilai aktual
                </p>
              </div>
              <select
                aria-label="Pilih indikator grafik batang"
                value={barMetricId}
                onChange={(e) => setBarMetricId(e.target.value)}
                className="h-9 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                {INDICATORS.map((ind) => (
                  <option key={ind.id} value={ind.id} className="bg-slate-950">
                    {ind.label}
                  </option>
                ))}
              </select>
            </div>
            <div ref={barRef} className="h-[320px] w-full" />
          </div>
        </section>

        {/* POLARITY-AWARE PRECISION MATRIX TABLE */}
        <section className="tactical-card overflow-hidden rounded-2xl">
          <div className="border-b border-slate-800/80 px-5 py-3.5">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Matriks Presisi Sadar Polaritas (Hijau = Terbaik · Coral = Terlemah)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 font-mono text-[10px] uppercase text-slate-400">
                  <th className="px-4 py-3">Indikator</th>
                  <th className="px-3 py-3">Arah</th>
                  {selectedRecords.map((rec, idx) => (
                    <th key={rec.bpsCode} className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: REGION_PALETTE[idx % REGION_PALETTE.length],
                          }}
                        />
                        <Link
                          to={`/region/${rec.bpsCode}`}
                          className="text-slate-200 hover:text-cyan-300"
                        >
                          {rec.name.replace(/^Kabupaten\s+/i, 'Kab. ')}
                        </Link>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {INDICATORS.map((ind) => {
                  const vals = selectedRecords.map((r) => getMetricValue(r, ind.id, year));
                  const bestVal =
                    ind.polarity === 'higher-is-better'
                      ? Math.max(...vals)
                      : Math.min(...vals);
                  const worstVal =
                    ind.polarity === 'higher-is-better'
                      ? Math.min(...vals)
                      : Math.max(...vals);

                  return (
                    <tr key={ind.id} className="hover:bg-slate-800/35">
                      <td className="px-4 py-3 font-medium text-slate-200">
                        {ind.label}
                        <span className="ml-1.5 font-mono text-[10px] text-slate-500">
                          ({ind.unit})
                        </span>
                      </td>
                      <td className="px-3 py-3 font-mono text-[10px] text-slate-400">
                        {ind.polarity === 'higher-is-better' ? '↑ Tinggi' : '↓ Rendah'}
                      </td>
                      {selectedRecords.map((rec, i) => {
                        const v = vals[i];
                        const isBest = Math.abs(v - bestVal) < 1e-6;
                        const isWorst =
                          selectedRecords.length > 1 && Math.abs(v - worstVal) < 1e-6;
                        return (
                          <td
                            key={rec.bpsCode}
                            className={`px-4 py-3 text-right font-mono tabular-nums ${
                              isBest
                                ? 'bg-emerald-500/10 font-bold text-emerald-300'
                                : isWorst
                                  ? 'bg-rose-500/10 font-semibold text-rose-300'
                                  : 'text-slate-200'
                            }`}
                          >
                            {formatMetricValue(v, ind)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export default ComparePage;
