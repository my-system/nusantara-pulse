import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  Anchor,
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  Copy,
  Download,
  FileText,
  Fingerprint,
  GitCompareArrows,
  Globe2,
  MapPin,
  Printer,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  AVAILABLE_YEARS,
  BASELINE_HISTORICAL_YEAR,
  INDICATORS,
  formatMetricValue,
  getIndicator,
  isProjectedYear,
} from '../data/indicators';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { getRecordsByLevel } from '../data/indonesiaGeo';
import { buildRegionalDossier } from '../engine/peerMatcher';
import { diagnoseRegion } from '../engine/diagnosticEngine';
import { useEChartsInstance } from '../hooks/useEChartsInstance';
import { VectorIndonesiaMap } from '../components/map/VectorIndonesiaMap';
import { useBpsSyncStore } from '../data/bpsSyncStore';
import {
  buildRegionBpsCsv,
  buildRegionCsvFilename,
  triggerCsvDownload,
} from '../utils/bpsCsvExport';
import { BottleneckTreeCard } from '../features/diagnostics/BottleneckTreeCard';
import { DualTrackPlaybook } from '../features/diagnostics/DualTrackPlaybook';
import { PeerSuccessBridge } from '../features/diagnostics/PeerSuccessBridge';
import { ExportStudioModal } from '../components/ui/ExportStudioModal';

const SCORECARD_DIMENSIONS = [
  {
    title: 'Dimensi Ekonomi & Daya Beli',
    accent: 'border-cyan-500/30',
    metricIds: ['pdrb_per_kapita', 'pdrb_non_migas', 'pengeluaran_kapita'],
  },
  {
    title: 'Pembangunan Manusia & Kesejahteraan',
    accent: 'border-emerald-500/30',
    metricIds: ['ipm', 'kemiskinan'],
  },
  {
    title: 'Konektivitas & Infrastruktur Digital',
    accent: 'border-amber-500/30',
    metricIds: ['konektivitas', 'internet_listrik'],
  },
  {
    title: 'Ketangguhan & Risiko Bencana',
    accent: 'border-rose-500/30',
    metricIds: ['risiko_bencana'],
  },
];

export function RegionDossierPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  const [year, setYear] = useState<number>(BASELINE_HISTORICAL_YEAR);
  const [chartMetricId, setChartMetricId] = useState<string>('ipm');
  const [copied, setCopied] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportDataUrl, setExportDataUrl] = useState('');

  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useEChartsInstance(chartRef);

  const dossier = useMemo(
    () => (code ? buildRegionalDossier(code, year) : null),
    [code, year],
  );

  const levelRecords = useMemo(
    () => (dossier ? getRecordsByLevel(dossier.record.level) : []),
    [dossier],
  );

  const diagnosticReport = useMemo(
    () => (dossier ? diagnoseRegion(dossier.record, levelRecords, year) : null),
    [dossier, levelRecords, year],
  );

  useEffect(() => {
    if (window.location.hash === '#diagnostic-playbook') {
      const el = document.getElementById('diagnostic-playbook');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [code]);

  useEffect(() => {
    const chart = chartInstanceRef.current;
    if (!dossier || !chart) return;

    const ind = getIndicator(chartMetricId);
    const series = dossier.historicalSeries[chartMetricId];
    if (!series) return;

    const histData = series.years.map((yr, i) =>
      yr <= BASELINE_HISTORICAL_YEAR ? series.region[i] : null,
    );
    const projData = series.years.map((yr, i) =>
      yr >= BASELINE_HISTORICAL_YEAR ? series.region[i] : null,
    );

    chart.setOption(
      {
        animationDuration: 320,
        grid: { left: 48, right: 18, top: 34, bottom: 28 },
        tooltip: {
          trigger: 'axis',
          backgroundColor: '#0B1120',
          borderColor: '#334155',
          textStyle: { color: '#E2E8F0', fontSize: 11, fontFamily: 'JetBrains Mono' },
        },
        legend: {
          top: 2,
          right: 8,
          textStyle: { color: '#94A3B8', fontSize: 10 },
          itemWidth: 14,
          itemHeight: 8,
        },
        xAxis: {
          type: 'category',
          data: series.years.map(String),
          axisLine: { lineStyle: { color: '#334155' } },
          axisLabel: { color: '#94A3B8', fontFamily: 'JetBrains Mono', fontSize: 10 },
        },
        yAxis: {
          type: 'value',
          scale: true,
          name: ind.unit,
          nameTextStyle: { color: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono' },
          splitLine: { lineStyle: { color: 'rgba(148,163,184,0.1)' } },
          axisLabel: { color: '#94A3B8', fontFamily: 'JetBrains Mono', fontSize: 10 },
        },
        series: [
          {
            name: `${dossier.record.name} (Historis)`,
            type: 'line',
            data: histData,
            smooth: 0.25,
            symbolSize: 6,
            lineStyle: { color: '#22D3EE', width: 2.5 },
            itemStyle: { color: '#22D3EE' },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(34,211,238,0.22)' },
                  { offset: 1, color: 'rgba(34,211,238,0.01)' },
                ],
              },
            },
          },
          {
            name: 'Proyeksi (2026–2030)',
            type: 'line',
            data: projData,
            smooth: 0.25,
            symbolSize: 5,
            lineStyle: { color: '#F59E0B', width: 2.5, type: 'dashed' },
            itemStyle: { color: '#F59E0B' },
          },
          {
            name: 'Median Nasional',
            type: 'line',
            data: series.nationalMedian,
            smooth: 0.2,
            showSymbol: false,
            lineStyle: { color: '#94A3B8', width: 1.5, type: 'dotted' },
            itemStyle: { color: '#94A3B8' },
          },
          {
            name: 'Rata-rata Provinsi',
            type: 'line',
            data: series.provinceAvg,
            smooth: 0.2,
            showSymbol: false,
            lineStyle: { color: '#A78BFA', width: 1.5 },
            itemStyle: { color: '#A78BFA' },
          },
        ],
      },
      true,
    );
  }, [dossier, chartMetricId, chartInstanceRef]);

  const handleCopyLink = () => {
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

  if (!dossier) {
    const suggestions = ['7206', '3171', '9409', '9524', '3578', '6471']
      .map((c) => REGENCIES_DATA.find((r) => r.bpsCode === c))
      .filter((r): r is (typeof REGENCIES_DATA)[number] => Boolean(r));

    return (
      <div
        data-testid="region-not-found"
        className="mx-auto flex min-h-[75dvh] max-w-xl flex-col items-center justify-center px-4 text-center"
      >
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1 font-mono text-xs text-rose-300">
          KODE WILAYAH TIDAK DITEMUKAN ({code ?? '—'})
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-slate-100">
          Dossier Wilayah Tidak Tersedia
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Pastikan kode BPS 4 digit valid (38 provinsi atau 514 kabupaten/kota). Pilih salah satu
          wilayah strategis di bawah atau buka National Telemetry Matrix.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {suggestions.map((rec) => (
            <Link
              key={rec.bpsCode}
              to={`/region/${rec.bpsCode}`}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-cyan-300 hover:border-cyan-500/60"
            >
              {rec.bpsCode} · {rec.name}
            </Link>
          ))}
        </div>
        <Link
          to="/rankings"
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-400 px-4 text-xs font-semibold text-slate-950"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Peringkat Nasional</span>
        </Link>
      </div>
    );
  }

  const { record, metrics, quadrant, quadrantLabel, primaryInsight, peers, connectedArcs } =
    dossier;
  const metricById = new Map(metrics.map((m) => [m.indicator.id, m]));
  const comparePeerCodes = [record.bpsCode, ...peers.slice(0, 3).map((p) => p.record.bpsCode)].join(
    ',',
  );
  const projected = isProjectedYear(year);
  const highlightProvBps = `${record.bpsCode.slice(0, 2)}00`;

  return (
    <div
      data-testid="region-dossier-page"
      className="bg-carto-grid min-h-[100dvh] w-full"
    >
      <div className="mx-auto max-w-[1320px] space-y-6 px-4 pb-24 pt-6 sm:px-6 md:pb-8 lg:px-8 lg:py-8">
        {/* Top Breadcrumb + Year Selector */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Link to="/" className="hover:text-cyan-300">
              Beranda
            </Link>
            <span>/</span>
            <Link to="/rankings" className="hover:text-cyan-300">
              Peringkat
            </Link>
            <span>/</span>
            <span className="font-mono text-cyan-300">{record.bpsCode}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
            {AVAILABLE_YEARS.map((yr) => {
              const active = yr === year;
              const isProj = isProjectedYear(yr);
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setYear(yr)}
                  className={`min-h-[32px] rounded-lg px-2 font-mono text-[11px] tabular-nums transition-colors ${
                    active
                      ? isProj
                        ? 'bg-amber-500/20 font-semibold text-amber-300'
                        : 'bg-cyan-500/20 font-semibold text-cyan-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {yr}
                </button>
              );
            })}
          </div>
        </div>

        {/* HERO DOSSIER HEADER + MINI SVG LOCATOR */}
        <section
          data-showcase-id="dossier-hero"
          className="tactical-card grid grid-cols-1 gap-6 rounded-2xl p-5 lg:grid-cols-12 lg:p-6"
        >
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="rounded-md border border-cyan-500/40 bg-cyan-500/12 px-2 py-0.5 font-semibold text-cyan-300 tabular-nums">
                BPS {record.bpsCode}
              </span>
              {record.kemendagriCode && (
                <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-300 tabular-nums">
                  Kemendagri {record.kemendagriCode}
                </span>
              )}
              <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-300">
                {record.level === 'regency' ? record.provinceName : 'Tingkat Provinsi'} ·{' '}
                {record.islandGroup}
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 ${
                  projected
                    ? 'border-amber-500/40 bg-amber-500/12 text-amber-300'
                    : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                }`}
              >
                {year} {projected ? 'PROYEKSI' : 'HISTORIS'}
              </span>
            </div>

            <div>
              <h1 className="print-text-dark font-display text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
                {record.name}
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Klasifikasi Kuadran:{' '}
                <span className="font-semibold text-cyan-300">
                  {quadrant} — {quadrantLabel}
                </span>{' '}
                · {record.islandGroup}
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="no-print flex flex-wrap items-center gap-2 pt-1">
              <Link
                to={`/explorer?focus=${record.bpsCode}&level=${record.level}&year=${year}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-cyan-400 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
              >
                <Globe2 className="h-4 w-4" />
                <span>Buka di 3D Explorer</span>
              </Link>
              <Link
                to={`/simulator?target=${record.bpsCode}&mode=budget`}
                data-testid="dossier-budget-sim-btn"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-violet-500/45 bg-violet-500/12 px-3.5 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-500/20"
              >
                <SlidersHorizontal className="h-4 w-4 text-violet-400" />
                <span>Simulasi Anggaran 5 Tahun</span>
              </Link>
              {record.level === 'regency' && (
                <Link
                  to={`/studio?tool=twin&region=${record.bpsCode}`}
                  data-testid="dossier-dna-twin-btn"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E5E4DF] bg-white px-3.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111]"
                >
                  <Fingerprint className="h-4 w-4 text-[#B8652B]" />
                  <span>Kembaran DNA 8D</span>
                </Link>
              )}
              <Link
                to={`/studio?tool=brief&region=${record.bpsCode}`}
                data-testid="dossier-policy-brief-btn"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E5E4DF] bg-white px-3.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111]"
              >
                <FileText className="h-4 w-4 text-[#0F766E]" />
                <span>Policy Brief 1-Klik</span>
              </Link>
              <Link
                to={`/play?tab=rapor&code=${record.bpsCode}`}
                data-testid="dossier-story-card-btn"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B8652B]/45 bg-[#FAF5F0] px-3.5 text-xs font-semibold text-[#9A4E1C] transition-colors hover:border-[#B8652B]"
              >
                <Sparkles className="h-4 w-4 text-[#B8652B]" />
                <span>Buat Kartu Story 9:16</span>
              </Link>
              <Link
                to={`/compare?codes=${comparePeerCodes}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-200"
              >
                <GitCompareArrows className="h-4 w-4 text-cyan-400" />
                <span>Bandingkan dgn Peers</span>
              </Link>
              <button
                type="button"
                data-testid="dossier-download-csv-btn"
                onClick={() => {
                  const sync = useBpsSyncStore.getState();
                  const csv = buildRegionBpsCsv(record, {
                    source: sync.source,
                    cached: sync.cached,
                    fetchedAt: sync.fetchedAt,
                  });
                  triggerCsvDownload(csv, buildRegionCsvFilename(record));
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-200"
              >
                <Download className="h-4 w-4 text-cyan-400" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                data-showcase-id="dossier-print-pdf-btn"
                onClick={() => window.print()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500"
              >
                <Printer className="h-4 w-4 text-slate-400" />
                <span>Cetak PDF</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin Link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Mini SVG Locator Map (Zero WebGL2!) */}
          <div className="flex flex-col justify-between rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] p-3 lg:col-span-4">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
              <span className="flex items-center gap-1 text-cyan-300">
                <MapPin className="h-3 w-3" />
                LOCATOR GEOSPASIAL
              </span>
              <span className="tabular-nums">
                {record.centroid[1].toFixed(2)}°, {record.centroid[0].toFixed(2)}°
              </span>
            </div>
            <VectorIndonesiaMap
              highlightedCodes={[highlightProvBps]}
              focusCoords={record.centroid}
              focusLabel={record.name}
              className="aspect-[16/8.5] w-full"
            />
          </div>
        </section>

        {/* EXECUTIVE AUTO-INSIGHT BRIEF */}
        <section className="tactical-card rounded-2xl border-cyan-500/25 p-5">
          <div className="mb-2 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Ringkasan Intelijen Statistik Otomatis</span>
          </div>
          <p className="text-sm leading-relaxed text-slate-200">{primaryInsight}</p>
        </section>

        {/* RADAR MASALAH & PLAYBOOK PELUANG DAERAH (v2.5 PRESCRIPTIVE DIAGNOSTICS) */}
        {diagnosticReport && (
          <section
            id="diagnostic-playbook"
            aria-label="Radar Masalah & Playbook Peluang Daerah"
            className="scroll-mt-6 space-y-4"
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight text-[#111111]">
                  Radar Masalah &amp; Playbook Peluang Daerah
                </h2>
                <p className="text-xs text-[#52525B]">
                  Identifikasi akar hambatan pembangunan, modal lokal, rekomendasi dua jalur, dan
                  benchmark daerah kembaran
                </p>
              </div>
              <span className="rounded-md border border-[#E5E4DF] bg-white px-2.5 py-1 font-mono text-[10px] font-semibold text-[#52525B]">
                HRV Diagnostics · {year}
              </span>
            </div>

            <BottleneckTreeCard report={diagnosticReport} />
            <DualTrackPlaybook report={diagnosticReport} />
            <PeerSuccessBridge
              record={record}
              levelRecords={levelRecords}
              report={diagnosticReport}
              year={year}
            />

            <p className="rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] px-4 py-2.5 text-[11px] leading-relaxed text-[#52525B]">
              <strong className="font-mono text-[10px] uppercase tracking-wider text-[#111111]">
                Metodologi Diagnosa:{' '}
              </strong>
              {diagnosticReport.methodologyDisclaimer}
            </p>
          </section>
        )}

        {/* 4-DIMENSION SCORECARD GRID */}
        <section aria-label="Kartu Skor 4 Dimensi">
          <h2 className="mb-3 font-display text-base font-semibold text-slate-100">
            Kartu Skor Telemetri 8 Indikator ({year})
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {SCORECARD_DIMENSIONS.map((dim) => (
              <div
                key={dim.title}
                className={`tactical-card rounded-2xl border ${dim.accent} p-4`}
              >
                <div className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {dim.title}
                </div>
                <div className="space-y-3">
                  {dim.metricIds.map((mId) => {
                    const card = metricById.get(mId);
                    if (!card) return null;
                    const { indicator: ind, value, ranking, isFavorableVsMedian } = card;
                    return (
                      <div
                        key={mId}
                        className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-medium text-slate-200">
                            {ind.label}
                          </span>
                          <span className="font-mono text-lg font-bold text-slate-50 tabular-nums">
                            {formatMetricValue(value, ind)}{' '}
                            <span className="text-[11px] font-normal text-slate-400">
                              {ind.unit}
                            </span>
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-slate-400 tabular-nums">
                          <span>
                            Nasional:{' '}
                            <strong className="text-cyan-300">
                              #{ranking.nationalRank}/{ranking.nationalTotal}
                            </strong>
                          </span>
                          {ranking.provinceTotal && ranking.provinceRank && (
                            <span>
                              Provinsi:{' '}
                              <strong className="text-slate-200">
                                #{ranking.provinceRank}/{ranking.provinceTotal}
                              </strong>
                            </span>
                          )}
                          <span>
                            Pulau:{' '}
                            <strong className="text-slate-200">
                              #{ranking.islandRank}/{ranking.islandTotal}
                            </strong>
                          </span>
                          {(() => {
                            const deltaPct =
                              Math.abs(card.stats.median) > 1e-9
                                ? ((value - card.stats.median) / card.stats.median) * 100
                                : 0;
                            return (
                              <span
                                className={
                                  isFavorableVsMedian ? 'text-emerald-400' : 'text-amber-400'
                                }
                              >
                                {deltaPct >= 0 ? '+' : ''}
                                {deltaPct.toFixed(1)}% vs Median
                              </span>
                            );
                          })()}
                          <span>
                            Z = {ranking.zScore >= 0 ? '+' : ''}
                            {ranking.zScore.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ECHARTS TRAJECTORY 2022–2030 */}
        <section className="tactical-card rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-display text-base font-semibold text-slate-100">
                <TrendingUp className="h-4 w-4 text-cyan-400" />
                <span>Lintasan Historis &amp; Proyeksi (2022–2030)</span>
              </div>
              <p className="text-xs text-slate-400">
                Perbandingan tren wilayah terhadap Median Nasional dan Rata-rata Provinsi
              </p>
            </div>
            <div className="no-print flex flex-wrap items-center gap-1.5">
              {INDICATORS.map((ind) => (
                <button
                  key={ind.id}
                  type="button"
                  onClick={() => setChartMetricId(ind.id)}
                  className={`min-h-[34px] rounded-lg border px-2.5 font-mono text-[11px] transition-colors ${
                    chartMetricId === ind.id
                      ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {ind.shortLabel}
                </button>
              ))}
              <button
                type="button"
                data-testid="dossier-export-chart-hd-btn"
                onClick={() => {
                  const chart = chartInstanceRef.current;
                  if (!chart) return;
                  const dataUrl = chart.getDataURL({
                    type: 'png',
                    pixelRatio: 2,
                    backgroundColor: '#FFFFFF',
                  });
                  setExportDataUrl(dataUrl);
                  setExportModalOpen(true);
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#111111] bg-[#111111] px-3 font-mono text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A]"
              >
                <Camera className="h-3.5 w-3.5 text-[#E39A67]" />
                <span>Export Grafik Tren HD</span>
              </button>
            </div>
          </div>

          <div ref={chartRef} className="h-[290px] w-full" />
        </section>

        {/* STATISTICAL PEER GROUP & CONNECTIVITY */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="tactical-card rounded-2xl p-5 lg:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Kelompok Pembanding Statistik (Top 5 Peers)
                </h2>
                <p className="text-xs text-slate-400">
                  Dihitung dari jarak Euclidean terstandarisasi (Z-score) lintas 6 indikator makro
                </p>
              </div>
              <Link
                to={`/compare?codes=${comparePeerCodes}`}
                className="no-print inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/12 px-3 py-1.5 font-mono text-[11px] text-cyan-200 hover:bg-cyan-500/20"
              >
                <span>Bandingkan Top 3 Peers</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-400">
                    <th className="py-2 pr-3">Wilayah</th>
                    <th className="py-2 pr-3 text-right">Kemiripan</th>
                    <th className="py-2 pr-3 text-right">PDRB (Jt)</th>
                    <th className="py-2 pr-3 text-right">IPM</th>
                    <th className="py-2 text-right">Kemiskinan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {peers.map((peer) => (
                    <tr
                      key={peer.record.bpsCode}
                      onClick={() => navigate(`/region/${peer.record.bpsCode}`)}
                      className="cursor-pointer transition-colors hover:bg-slate-800/50"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-100">{peer.record.name}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {peer.record.bpsCode} · {peer.record.provinceName}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold text-emerald-300 tabular-nums">
                        {peer.similarityScore.toFixed(0)}%
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-slate-200 tabular-nums">
                        {(peer.metricValues.pdrb_per_kapita ?? 0).toFixed(1)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-slate-200 tabular-nums">
                        {(peer.metricValues.ipm ?? 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-200 tabular-nums">
                        {(peer.metricValues.kemiskinan ?? 0).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="tactical-card rounded-2xl p-5 lg:col-span-4">
            <div className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-slate-100">
              <Anchor className="h-4 w-4 text-cyan-400" />
              <span>Koridor Logistik Terhubung</span>
            </div>
            {connectedArcs.length === 0 ? (
              <p className="text-xs leading-relaxed text-slate-400">
                Wilayah ini terhubung secara tidak langsung melalui pelabuhan hub utama di provinsi{' '}
                <strong className="text-slate-200">{record.provinceName}</strong>. Buka mode{' '}
                <Link to="/explorer?mode=flow" className="text-cyan-300 underline">
                  Flow Arc 3D
                </Link>{' '}
                untuk melihat jaringan tol laut nasional.
              </p>
            ) : (
              <div className="space-y-2.5">
                {connectedArcs.map((arc) => (
                  <div
                    key={arc.id}
                    className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase text-cyan-300">
                        {arc.category}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        Vol {arc.volume}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-slate-100">
                      {arc.originName} → {arc.destName}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{arc.label}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <ExportStudioModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        sourceDataUrl={exportDataUrl}
        title={`Lintasan ${getIndicator(chartMetricId).label} — ${record.name}`}
        subtitle={`Tren historis 2022–2025 & proyeksi 2026–2030 dibandingkan Median Nasional dan Rata-rata ${record.provinceName}`}
        year={year}
        sourceLabel={getIndicator(chartMetricId).source}
        filenamePrefix={`tren-${record.name}-${chartMetricId}`}
        contentBg="#FFFFFF"
      />
    </div>
  );
}

export default RegionDossierPage;
