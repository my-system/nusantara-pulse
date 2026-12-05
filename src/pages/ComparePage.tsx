import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  ArrowUpRight,
  BarChart3,
  Camera,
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
import { ExportStudioModal } from '../components/ui/ExportStudioModal';
import { useShowcaseAction } from '../utils/showcaseBridge';

/**
 * Curated Monolith Swiss Editorial Light palette:
 * high contrast on white paper, visually harmonious, and colorblind-distinguishable.
 */
const REGION_PALETTE = [
  '#111111', // Obsidian Ink
  '#B8652B', // Monolith Terracotta
  '#2A6B5D', // Deep Editorial Sage
  '#52607A', // Architectural Slate
  '#9E473D', // Madder Rust
  '#8C7352', // Warm Bronze Ochre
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

function shortenRegionLabel(name: string): string {
  return name.replace(/^Kabupaten\s+/i, 'Kab. ').replace(/^Kota\s+/i, '');
}

export function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [barMetricId, setBarMetricId] = useState<string>('pdrb_per_kapita');
  const [pickerQuery, setPickerQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [exportState, setExportState] = useState<{
    open: boolean;
    sourceDataUrl: string;
    title: string;
    subtitle: string;
    sourceLabel: string;
    filenamePrefix: string;
  }>({
    open: false,
    sourceDataUrl: '',
    title: '',
    subtitle: '',
    sourceLabel: '',
    filenamePrefix: 'perbandingan-nusantara',
  });

  const radarRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const radarChartRef = useEChartsInstance(radarRef);
  const barChartRef = useEChartsInstance(barRef);

  useShowcaseAction((event) => {
    if (event.type === 'compare:set-bar-metric') {
      setBarMetricId(event.metricId);
    } else if (event.type === 'compare:sweep-radar') {
      const chart = radarChartRef.current;
      if (!chart || chart.isDisposed()) return;
      chart.dispatchAction({
        type: 'highlight',
        seriesIndex: 0,
        dataIndex: event.seriesIndex,
      });
      chart.dispatchAction({
        type: 'showTip',
        seriesIndex: 0,
        dataIndex: event.seriesIndex,
      });
    }
  });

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

  const cohortUniverse = useMemo(() => {
    const level = selectedRecords[0]?.level ?? 'regency';
    return getRecordsByLevel(level);
  }, [selectedRecords]);

  const statsByIndicator = useMemo(() => {
    return new Map(
      INDICATORS.map((ind) => [ind.id, computeRegionStats(cohortUniverse, ind.id, year)]),
    );
  }, [cohortUniverse, year]);

  const activeBarIndicator = getIndicator(barMetricId);
  const activeBarStats = statsByIndicator.get(barMetricId);

  const barSummary = useMemo(() => {
    if (selectedRecords.length === 0) return null;
    const rows = selectedRecords.map((rec, idx) => ({
      rec,
      color: REGION_PALETTE[idx % REGION_PALETTE.length],
      value: getMetricValue(rec, barMetricId, year),
    }));
    const sorted = [...rows].sort((a, b) =>
      activeBarIndicator.polarity === 'higher-is-better'
        ? b.value - a.value
        : a.value - b.value,
    );
    const top = sorted[0];
    const bottom = sorted[sorted.length - 1];
    const maxVal = Math.max(...rows.map((r) => r.value));
    const minVal = Math.min(...rows.map((r) => r.value));
    const gapRatio = minVal > 0 ? maxVal / minVal : null;
    return {
      rows,
      top,
      bottom,
      gapRatio,
      median: activeBarStats?.median ?? null,
    };
  }, [selectedRecords, barMetricId, year, activeBarIndicator.polarity, activeBarStats]);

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

  // Render ECharts Normalized 6-Axis Radar Chart (Monolith Light Editorial)
  useEffect(() => {
    const chart = radarChartRef.current;
    if (!chart || selectedRecords.length === 0) return;

    chart.setOption(
      {
        animationDuration: 340,
        tooltip: {
          trigger: 'item',
          backgroundColor: '#FFFFFF',
          borderColor: '#E5E4DF',
          borderWidth: 1,
          textStyle: { color: '#111111', fontSize: 11, fontFamily: 'JetBrains Mono' },
          extraCssText: 'box-shadow: 0 10px 28px rgba(17,17,17,0.12); border-radius: 10px;',
        },
        legend: {
          bottom: 2,
          itemWidth: 10,
          itemHeight: 10,
          itemGap: 14,
          textStyle: { color: '#27272A', fontSize: 11, fontFamily: 'Plus Jakarta Sans' },
        },
        radar: {
          radius: '62%',
          center: ['50%', '45%'],
          splitNumber: 4,
          axisName: {
            color: '#27272A',
            fontSize: 10,
            fontWeight: 600,
            fontFamily: 'JetBrains Mono',
          },
          splitLine: { lineStyle: { color: '#E5E4DF' } },
          splitArea: { areaStyle: { color: ['#FFFFFF', '#FAF9F6'] } },
          axisLine: { lineStyle: { color: '#DDD9D0' } },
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
                const st = statsByIndicator.get(id);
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
                name: shortenRegionLabel(rec.name),
                value: values,
                symbol: 'circle',
                symbolSize: 5,
                lineStyle: { color, width: 2 },
                itemStyle: { color, borderColor: '#FFFFFF', borderWidth: 1 },
                areaStyle: { color, opacity: 0.09 },
              };
            }),
          },
        ],
      },
      true,
    );
  }, [selectedRecords, statsByIndicator, year, radarChartRef]);

  // Render ECharts Horizontal Comparison Bar Chart with Direct Labels & National Median Reference Line
  useEffect(() => {
    const chart = barChartRef.current;
    if (!chart || !barSummary) return;

    const ind = activeBarIndicator;
    const medianVal = barSummary.median;
    const maxDataVal = Math.max(
      ...barSummary.rows.map((r) => r.value),
      medianVal ?? 0,
    );
    const computeNiceMax = (raw: number): number => {
      if (raw <= 0) return 100;
      const isBounded100 = ind.unit === '%' || ind.unit === 'Poin' || ind.unit === 'Indeks';
      if (isBounded100 && raw >= 75 && raw <= 100) return 100;
      const padded = raw * 1.04;
      const magnitude = Math.pow(10, Math.floor(Math.log10(padded)));
      const norm = padded / magnitude;
      const nice =
        norm <= 1 ? 1 :
        norm <= 1.2 ? 1.2 :
        norm <= 1.5 ? 1.5 :
        norm <= 2 ? 2 :
        norm <= 2.5 ? 2.5 :
        norm <= 3 ? 3 :
        norm <= 4 ? 4 :
        norm <= 5 ? 5 :
        norm <= 6 ? 6 :
        norm <= 7 ? 7 :
        norm <= 8 ? 8 : 10;
      return Number((nice * magnitude).toPrecision(6));
    };
    const xAxisMax = computeNiceMax(maxDataVal);

    // Reverse order so the first region sits at the top of the horizontal chart
    const orderedRows = [...barSummary.rows].reverse();

    chart.setOption(
      {
        animationDuration: 300,
        grid: { left: 132, right: 72, top: 28, bottom: 28 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: '#FFFFFF',
          borderColor: '#E5E4DF',
          borderWidth: 1,
          textStyle: { color: '#111111', fontSize: 11, fontFamily: 'JetBrains Mono' },
          extraCssText: 'box-shadow: 0 10px 28px rgba(17,17,17,0.12); border-radius: 10px;',
          formatter: (params: unknown) => {
            const list = Array.isArray(params) ? params : [params];
            const item = list[0] as { name?: string; value?: number } | undefined;
            if (!item || typeof item.value !== 'number') return '';
            const medLine =
              medianVal !== null
                ? `<div style="margin-top:3px;color:#6B6B73;font-size:10px;">Median Nas: ${formatMetricValue(medianVal, ind)} ${ind.unit}</div>`
                : '';
            return `<div style="font-weight:700;color:#111111;margin-bottom:2px;">${item.name ?? ''}</div><div>${formatMetricValue(item.value, ind)} <span style="color:#6B6B73;">${ind.unit}</span></div>${medLine}`;
          },
        },
        xAxis: {
          type: 'value',
          max: xAxisMax,
          splitLine: { lineStyle: { color: '#ECEAE4', type: 'dashed' } },
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { color: '#71717A', fontFamily: 'JetBrains Mono', fontSize: 10 },
        },
        yAxis: {
          type: 'category',
          data: orderedRows.map((r) => shortenRegionLabel(r.rec.name)),
          axisLine: { lineStyle: { color: '#D6D3CB' } },
          axisTick: { show: false },
          axisLabel: {
            color: '#111111',
            fontWeight: 600,
            fontSize: 11,
            fontFamily: 'Plus Jakarta Sans',
            width: 120,
            overflow: 'truncate',
          },
        },
        series: [
          {
            type: 'bar',
            barMaxWidth: 22,
            label: {
              show: true,
              position: 'right',
              distance: 8,
              color: '#111111',
              fontWeight: 700,
              fontFamily: 'JetBrains Mono',
              fontSize: 11,
              formatter: (p: { value: unknown }) =>
                typeof p.value === 'number' ? formatMetricValue(p.value, ind) : '',
            },
            data: orderedRows.map((row) => ({
              value: Number(row.value.toFixed(2)),
              itemStyle: {
                color: row.color,
                borderRadius: [0, 5, 5, 0],
              },
            })),
            markLine:
              medianVal !== null
                ? {
                    symbol: ['none', 'none'],
                    silent: true,
                    lineStyle: { color: '#B8652B', type: 'dashed', width: 1.5 },
                    label: {
                      show: true,
                      position: 'end',
                      formatter: `Med ${formatMetricValue(medianVal, ind)}`,
                      color: '#9A4E1C',
                      backgroundColor: '#FAF5F0',
                      borderColor: '#E8D1BE',
                      borderWidth: 1,
                      borderRadius: 4,
                      padding: [2, 6],
                      fontFamily: 'JetBrains Mono',
                      fontSize: 9.5,
                      fontWeight: 600,
                    },
                    data: [{ xAxis: Number(medianVal.toFixed(2)) }],
                  }
                : undefined,
          },
        ],
      },
      true,
    );
  }, [barSummary, activeBarIndicator, barChartRef]);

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
      className="min-h-[100dvh] w-full bg-[#F7F6F3] text-[#111111]"
    >
      <div className="mx-auto max-w-[1360px] space-y-5 px-4 pb-10 pt-6 sm:px-6 sm:pt-7 lg:px-8">
        {/* Monolith Editorial Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E4DF] pb-5">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B8652B]">
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>BENCHMARKING // COHORT COMPARISON ({year})</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#111111] sm:text-3xl">
              Studio Perbandingan Multi-Wilayah
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#6B6B73]">
              Bandingkan 2 hingga 6 wilayah secara serentak menggunakan profil radar ternormalisasi,
              grafik batang terhadap median nasional, dan matriks presisi sadar polaritas.
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopyShareUrl}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#111111] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Tautan Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#E39A67]" />
                <span>Salin Tautan Perbandingan</span>
              </>
            )}
          </button>
        </header>

        {/* Cohort Presets */}
        <section
          aria-label="Preset Kohort Wilayah"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {COHORT_PRESETS.map((preset) => {
            const isActive = preset.codes.join(',') === activeCodes.join(',');
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setCodes(preset.codes)}
                className={`rounded-xl border p-3.5 text-left transition-all ${
                  isActive
                    ? 'border-[#111111] bg-[#111111] text-white shadow-sm'
                    : 'border-[#E5E4DF] bg-white text-[#111111] hover:border-[#111111]/35 hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold">
                    {preset.label}
                  </span>
                  <Sparkles
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? 'text-[#E39A67]' : 'text-[#A1A1AA]'
                    }`}
                  />
                </div>
                <p
                  className={`mt-1 text-[11px] leading-snug ${
                    isActive ? 'text-white/75' : 'text-[#6B6B73]'
                  }`}
                >
                  {preset.desc}
                </p>
              </button>
            );
          })}
        </section>

        {/* Active Region Chips + Add Region Picker */}
        <section
          aria-label="Daftar Wilayah Aktif dalam Perbandingan"
          className="rounded-xl border border-[#E5E4DF] bg-white p-3.5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
        >
          <div className="flex flex-wrap items-center gap-2">
            {selectedRecords.map((rec, idx) => (
              <span
                key={rec.bpsCode}
                className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] px-3 text-xs text-[#111111]"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: REGION_PALETTE[idx % REGION_PALETTE.length] }}
                />
                <Link
                  to={`/region/${rec.bpsCode}`}
                  className="font-semibold text-[#111111] transition-colors hover:text-[#B8652B]"
                >
                  {rec.name}
                </Link>
                <span className="font-mono text-[10px] text-[#71717A]">{rec.bpsCode}</span>
                {selectedRecords.length > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setCodes(activeCodes.filter((c) => c !== rec.bpsCode))
                    }
                    aria-label={`Hapus ${rec.name}`}
                    className="ml-0.5 rounded p-0.5 text-[#71717A] transition-colors hover:bg-[#E5E4DF] hover:text-rose-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            ))}

            {selectedRecords.length < 6 && (
              <div className="relative min-w-[240px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8A94]" />
                <input
                  type="text"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="Tambah wilayah ke perbandingan (maks 6)..."
                  aria-label="Tambah wilayah ke perbandingan"
                  className="h-9 w-full rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] pl-8 pr-3 text-xs text-[#111111] placeholder:text-[#8A8A94] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
                {pickerMatches.length > 0 && (
                  <div className="absolute left-0 right-0 top-10 z-30 overflow-hidden rounded-xl border border-[#E5E4DF] bg-white shadow-xl">
                    {pickerMatches.map((m) => (
                      <button
                        key={`${m.level}-${m.bpsCode}`}
                        type="button"
                        onClick={() => {
                          setCodes([...activeCodes, m.bpsCode]);
                          setPickerQuery('');
                        }}
                        className="flex min-h-[40px] w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors hover:bg-[#F7F6F3]"
                      >
                        <span className="truncate font-medium text-[#111111]">
                          {m.name}{' '}
                          <span className="font-normal text-[#6B6B73]">· {m.provinceName}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#B8652B]">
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

        {/* CHARTS GRID: Normalized Radar + Horizontal Absolute Comparison Bar */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: 6-Axis Radar */}
          <div
            data-showcase-id="compare-radar-chart"
            className="rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)] lg:col-span-6"
          >
            <div className="mb-3 flex items-start justify-between gap-2 border-b border-[#ECEAE4] pb-3">
              <div>
                <h2 className="font-display text-sm font-bold text-[#111111]">
                  Profil Multi-Dimensi Ternormalisasi (0–100)
                </h2>
                <p className="mt-0.5 text-[11px] text-[#6B6B73]">
                  Skor lebih luar selalu berarti kinerja lebih baik (Kemiskinan dibalik)
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="hidden rounded-md border border-[#E5E4DF] bg-[#F7F6F3] px-2 py-1 font-mono text-[10px] font-medium text-[#52525B] sm:inline-block">
                  6 Dimensi
                </span>
                <button
                  type="button"
                  data-testid="compare-export-radar-hd-btn"
                  onClick={() => {
                    const chart = radarChartRef.current;
                    if (!chart) return;
                    const names = selectedRecords.map((r) => shortenRegionLabel(r.name)).join(' vs ');
                    setExportState({
                      open: true,
                      sourceDataUrl: chart.getDataURL({
                        type: 'png',
                        pixelRatio: 2,
                        backgroundColor: '#FFFFFF',
                      }),
                      title: `Profil Radar 6 Dimensi (${year})`,
                      subtitle: `Perbandingan skor ternormalisasi 0–100: ${names}`,
                      sourceLabel: 'Snapshot Resmi WebAPI BPS 2022–2025 & Kalibrasi Struktural',
                      filenamePrefix: `radar-${activeCodes.join('-')}`,
                    });
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-2.5 font-mono text-[10.5px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
                >
                  <Camera className="h-3.5 w-3.5 text-[#B8652B]" />
                  <span>Export Grafik HD</span>
                </button>
              </div>
            </div>
            <div ref={radarRef} className="h-[310px] w-full" />
          </div>

          {/* Right: Horizontal Absolute Comparison Bar + Live Spread Strip */}
          <div
            data-showcase-id="compare-bar-chart"
            className="flex flex-col justify-between rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)] lg:col-span-6"
          >
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <BarChart3 className="h-4 w-4 shrink-0 text-[#B8652B]" />
                    <h2 className="font-display truncate text-sm font-bold text-[#111111]">
                      Komparasi Nilai Absolut ({year})
                    </h2>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#6B6B73]">
                    Nilai aktual ({activeBarIndicator.unit}) dibandingkan garis median nasional
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label="Pilih indikator grafik batang"
                    data-showcase-id="compare-metric-ipm-btn"
                    value={barMetricId}
                    onChange={(e) => setBarMetricId(e.target.value)}
                    className="h-9 max-w-[200px] rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] pl-2.5 pr-6 text-xs font-semibold text-[#111111] transition-colors focus:border-[#111111] focus:bg-white focus:outline-none"
                  >
                    {INDICATORS.map((ind) => (
                      <option key={ind.id} value={ind.id} className="bg-white text-[#111111]">
                        {ind.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    data-testid="compare-export-bar-hd-btn"
                    onClick={() => {
                      const chart = barChartRef.current;
                      if (!chart) return;
                      const names = selectedRecords.map((r) => shortenRegionLabel(r.name)).join(', ');
                      setExportState({
                        open: true,
                        sourceDataUrl: chart.getDataURL({
                          type: 'png',
                          pixelRatio: 2,
                          backgroundColor: '#FFFFFF',
                        }),
                        title: `Komparasi ${activeBarIndicator.label} (${year})`,
                        subtitle: `${names} dibandingkan garis median nasional (${cohortUniverse.length} wilayah)`,
                        sourceLabel: activeBarIndicator.source,
                        filenamePrefix: `komparasi-${barMetricId}`,
                      });
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-2.5 font-mono text-[10.5px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
                  >
                    <Camera className="h-3.5 w-3.5 text-[#B8652B]" />
                    <span className="hidden sm:inline">Export HD</span>
                  </button>
                </div>
              </div>

              <div ref={barRef} className="h-[248px] w-full" />
            </div>

            {/* Compact Spread Summary Strip */}
            {barSummary && (
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#ECEAE4] pt-3">
                <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] px-2.5 py-2">
                  <div className="font-mono text-[9.5px] uppercase text-[#71717A]">
                    Terbaik Kohort
                  </div>
                  <div className="mt-0.5 truncate text-[11px] font-bold text-[#111111]">
                    {shortenRegionLabel(barSummary.top.rec.name)}
                  </div>
                  <div className="font-mono text-[10px] font-semibold text-emerald-700 tabular-nums">
                    {formatMetricValue(barSummary.top.value, activeBarIndicator)}{' '}
                    {activeBarIndicator.unit}
                  </div>
                </div>
                <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] px-2.5 py-2">
                  <div className="font-mono text-[9.5px] uppercase text-[#71717A]">
                    Median Nasional
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-bold text-[#B8652B] tabular-nums">
                    {barSummary.median !== null
                      ? formatMetricValue(barSummary.median, activeBarIndicator)
                      : '—'}
                  </div>
                  <div className="font-mono text-[10px] text-[#6B6B73]">
                    {activeBarIndicator.unit} ({cohortUniverse.length} wil)
                  </div>
                </div>
                <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] px-2.5 py-2">
                  <div className="font-mono text-[9.5px] uppercase text-[#71717A]">
                    Rasio Ketimpangan
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-bold text-[#111111] tabular-nums">
                    {barSummary.gapRatio !== null ? `${barSummary.gapRatio.toFixed(2)}×` : '—'}
                  </div>
                  <div className="truncate font-mono text-[10px] text-[#6B6B73]">
                    vs {shortenRegionLabel(barSummary.bottom.rec.name)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* POLARITY-AWARE PRECISION MATRIX TABLE (Monolith Registry Style) */}
        <section className="overflow-hidden rounded-xl border border-[#E5E4DF] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E4DF] px-5 py-3.5">
            <div>
              <h2 className="font-display text-sm font-bold text-[#111111]">
                Matriks Presisi Sadar Polaritas ({year})
              </h2>
              <p className="text-[11px] text-[#6B6B73]">
                Nilai terbaik &amp; terlemah dalam kohort disorot otomatis mengikuti arah polaritas indikator
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                ● Terbaik Kohort
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-semibold text-rose-800">
                ● Terlemah Kohort
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E4DF] bg-[#FAF9F6] font-mono text-[10px] uppercase tracking-wider text-[#6B6B73]">
                  <th className="px-5 py-3 font-semibold">Indikator</th>
                  <th className="px-3 py-3 font-semibold">Arah</th>
                  <th className="px-3 py-3 text-right font-semibold">Median Nas.</th>
                  {selectedRecords.map((rec, idx) => (
                    <th key={rec.bpsCode} className="px-4 py-3 text-right font-semibold">
                      <Link
                        to={`/region/${rec.bpsCode}`}
                        className="group inline-flex items-center gap-1.5 text-[#111111] transition-colors hover:text-[#B8652B]"
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: REGION_PALETTE[idx % REGION_PALETTE.length],
                          }}
                        />
                        <span>{shortenRegionLabel(rec.name)}</span>
                        <ArrowUpRight className="h-3 w-3 text-[#A1A1AA] transition-colors group-hover:text-[#B8652B]" />
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE4]">
                {INDICATORS.map((ind) => {
                  const vals = selectedRecords.map((r) => getMetricValue(r, ind.id, year));
                  const st = statsByIndicator.get(ind.id);
                  const bestVal =
                    ind.polarity === 'higher-is-better'
                      ? Math.max(...vals)
                      : Math.min(...vals);
                  const worstVal =
                    ind.polarity === 'higher-is-better'
                      ? Math.min(...vals)
                      : Math.max(...vals);

                  return (
                    <tr
                      key={ind.id}
                      onClick={() => setBarMetricId(ind.id)}
                      className={`cursor-pointer transition-colors ${
                        barMetricId === ind.id
                          ? 'bg-[#FAF5F0]/70'
                          : 'hover:bg-[#FAF9F6]'
                      }`}
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-semibold ${
                              barMetricId === ind.id ? 'text-[#B8652B]' : 'text-[#111111]'
                            }`}
                          >
                            {ind.label}
                          </span>
                          <span className="font-mono text-[10px] text-[#71717A]">
                            ({ind.unit})
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[10px] text-[#6B6B73]">
                        {ind.polarity === 'higher-is-better' ? '↑ Tinggi' : '↓ Rendah'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[11px] text-[#6B6B73] tabular-nums">
                        {st ? formatMetricValue(st.median, ind) : '—'}
                      </td>
                      {selectedRecords.map((rec, i) => {
                        const v = vals[i];
                        const isBest = Math.abs(v - bestVal) < 1e-6;
                        const isWorst =
                          selectedRecords.length > 1 && Math.abs(v - worstVal) < 1e-6;
                        return (
                          <td
                            key={rec.bpsCode}
                            className="px-4 py-3 text-right font-mono tabular-nums"
                          >
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 ${
                                isBest
                                  ? 'border border-emerald-200 bg-emerald-50 font-bold text-emerald-800'
                                  : isWorst
                                    ? 'border border-rose-200 bg-rose-50 font-semibold text-rose-800'
                                    : 'font-medium text-[#111111]'
                              }`}
                            >
                              {formatMetricValue(v, ind)}
                            </span>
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

      <ExportStudioModal
        open={exportState.open}
        onClose={() => setExportState((prev) => ({ ...prev, open: false }))}
        sourceDataUrl={exportState.sourceDataUrl}
        title={exportState.title}
        subtitle={exportState.subtitle}
        year={year}
        sourceLabel={exportState.sourceLabel}
        filenamePrefix={exportState.filenamePrefix}
        contentBg="#FFFFFF"
      />
    </div>
  );
}

export default ComparePage;
