import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { EChartsCoreOption } from 'echarts/core';
import {
  ArrowUpRight,
  Download,
  FileText,
  Printer,
} from 'lucide-react';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import { PROVINCES_DATA } from '../../data/provincesSeed';
import { formatMetricValue, getIndicator } from '../../data/indicators';
import {
  formatPolicyBriefMarkdown,
  generateExecutivePolicyBrief,
  type BriefAudienceTone,
} from '../../engine/policyBriefEngine';
import { EChartsPanel } from '../intelligence/EChartsPanel';
import { RegionSearchCombobox } from '../../components/ui/RegionSearchCombobox';

const AUDIENCE_OPTIONS: Array<{
  id: BriefAudienceTone;
  label: string;
  desc: string;
}> = [
  { id: 'pemda', label: 'Eksekutif Pemda', desc: 'Prioritas RPJMD & layanan dasar' },
  { id: 'investor', label: 'Investor & Industri', desc: 'Peluang PDRB & risiko guncangan' },
  { id: 'akademik', label: 'Riset Akademik', desc: 'LISA, Moran & konvergensi 2045' },
];

export function PolicyBriefView() {
  const [searchParams] = useSearchParams();
  const allRegions = useMemo(
    () => [
      ...[...REGENCIES_DATA].sort((a, b) => a.name.localeCompare(b.name, 'id')),
      ...[...PROVINCES_DATA].sort((a, b) => a.name.localeCompare(b.name, 'id')),
    ],
    [],
  );

  const urlRegion = searchParams.get('region');
  const initialCode = useMemo(() => {
    if (
      urlRegion &&
      (REGENCIES_DATA.some((r) => r.bpsCode === urlRegion) ||
        PROVINCES_DATA.some((p) => p.bpsCode === urlRegion))
    ) {
      return urlRegion;
    }
    return '7206';
  }, [urlRegion]);

  const [regionCode, setRegionCode] = useState<string>(initialCode);
  const [audience, setAudience] = useState<BriefAudienceTone>('pemda');

  useEffect(() => {
    if (
      urlRegion &&
      (REGENCIES_DATA.some((r) => r.bpsCode === urlRegion) ||
        PROVINCES_DATA.some((p) => p.bpsCode === urlRegion))
    ) {
      setRegionCode(urlRegion);
    }
  }, [urlRegion]);

  const isProvince = useMemo(
    () => PROVINCES_DATA.some((p) => p.bpsCode === regionCode),
    [regionCode],
  );

  const brief = useMemo(
    () =>
      generateExecutivePolicyBrief(
        isProvince ? PROVINCES_DATA : REGENCIES_DATA,
        regionCode,
        audience,
      ),
    [isProvince, regionCode, audience],
  );

  const trendOption = useMemo<EChartsCoreOption>(() => {
    if (!brief) return {};
    const years = brief.trendSeries.map((pt) => String(pt.year));
    const pdrbs = brief.trendSeries.map((pt) => pt.pdrb);
    const ipms = brief.trendSeries.map((pt) => pt.ipm);

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#111111',
        borderColor: '#27272A',
        textStyle: { color: '#FFFFFF', fontSize: 12 },
      },
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 14,
        itemHeight: 8,
        textStyle: { color: '#3F3F46', fontSize: 11 },
        data: ['PDRB / Kapita (Rp Jt)', 'IPM (Indeks 0–100)'],
      },
      grid: {
        top: 44,
        left: 56,
        right: 54,
        bottom: 28,
      },
      xAxis: {
        type: 'category',
        data: years,
        axisLine: { lineStyle: { color: '#DCDAD3' } },
        axisLabel: { color: '#52525B', fontSize: 11 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'Rp Jt',
          nameTextStyle: { color: '#71717A', fontSize: 10 },
          axisLabel: { color: '#52525B', fontSize: 10 },
          splitLine: { lineStyle: { color: '#F0EFEA' } },
        },
        {
          type: 'value',
          name: 'IPM',
          min: (val: { min: number }) => Math.max(40, Math.floor(val.min - 3)),
          max: (val: { max: number }) => Math.min(100, Math.ceil(val.max + 3)),
          nameTextStyle: { color: '#B8652B', fontSize: 10 },
          axisLabel: { color: '#B8652B', fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'PDRB / Kapita (Rp Jt)',
          type: 'line',
          yAxisIndex: 0,
          smooth: true,
          symbolSize: 6,
          data: pdrbs,
          lineStyle: { color: '#111111', width: 2.2 },
          itemStyle: { color: '#111111' },
        },
        {
          name: 'IPM (Indeks 0–100)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: ipms,
          lineStyle: { color: '#B8652B', width: 2.2, type: 'dashed' },
          itemStyle: { color: '#B8652B' },
        },
      ],
    };
  }, [brief]);

  const handleDownloadMarkdown = () => {
    if (!brief) return;
    const md = formatPolicyBriefMarkdown(brief);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${brief.documentId.toLowerCase()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!brief) return null;

  return (
    <div data-testid="policy-brief-view" className="space-y-6">
      {/* Controls Bar (hidden in print) */}
      <section className="no-print rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <label
              htmlFor="brief-region-select"
              className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]"
            >
              Wilayah Laporan (514 Kab/Kota &amp; 38 Provinsi)
            </label>
            <RegionSearchCombobox
              id="brief-region-select"
              testId="brief-region-select"
              ariaLabel="Pilih wilayah laporan kebijakan"
              value={regionCode}
              onChange={setRegionCode}
              regions={allRegions}
            />
          </div>

          <div className="lg:col-span-5">
            <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Sudut Pandang &amp; Gaya Bahasa Brief
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-1">
              {AUDIENCE_OPTIONS.map((opt) => {
                const isActive = audience === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`brief-tone-${opt.id}`}
                    onClick={() => setAudience(opt.id)}
                    className={`rounded-md px-2 py-2 text-center text-[11px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#111111] text-white'
                        : 'text-[#52525B] hover:bg-white hover:text-[#111111]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 lg:col-span-3 lg:justify-end">
            <button
              type="button"
              data-testid="brief-print-btn"
              onClick={handlePrint}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] lg:flex-none"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak / PDF</span>
            </button>
            <button
              type="button"
              data-testid="brief-download-md-btn"
              onClick={handleDownloadMarkdown}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#DCDAD3] bg-white px-3.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] lg:flex-none"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh .md</span>
            </button>
          </div>
        </div>
      </section>

      {/* Print-Ready A4-Inspired Editorial Policy Brief Document */}
      <article
        data-testid="policy-brief-document"
        className="mx-auto max-w-[960px] rounded-xl border border-[#E5E4DF] bg-white p-6 sm:p-8"
      >
        {/* Publication Masthead */}
        <header className="border-b-2 border-[#111111] pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8652B]">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" />
              Nusantara Pulse 3D · Executive Policy Brief
            </span>
            <span className="text-[#71717A] tabular-nums">
              {brief.documentId} · {brief.generatedDateIso}
            </span>
          </div>

          <h2 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-[#111111] sm:text-3xl">
            {brief.executiveHeadline}
          </h2>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
            <span>
              Wilayah:{' '}
              <strong className="text-[#111111]">{brief.region.name}</strong> ·{' '}
              {brief.region.provinceName} · Gugus {brief.region.islandGroup} · Kode BPS{' '}
              <span className="font-mono">{brief.region.bpsCode}</span>
            </span>
            <Link
              to={`/region/${brief.region.bpsCode}`}
              className="no-print inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#B8652B] hover:underline"
            >
              <span>Buka Dossier Lengkap</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        {/* Section 1: Executive Summary */}
        <section className="mt-6">
          <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
            01 · Ringkasan Eksekutif
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#27272A]">
            {brief.executiveSummary}
          </p>
        </section>

        {/* Section 2: Cross-Engine Diagnosis */}
        <section className="mt-6">
          <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
            02 · Diagnosis Lintas-Engine (Spasial, Krisis &amp; Konvergensi 2045)
          </h3>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-4">
              <div className="font-mono text-[10px] uppercase text-[#71717A]">
                Klaster Spasial LISA
              </div>
              <div className="mt-1 font-display text-base font-bold text-[#111111]">
                {brief.lisaLabel}
              </div>
              <div className="mt-1 text-xs text-[#52525B] tabular-nums">
                Rata-rata 6 tetangga terdekat: Rp {brief.neighborPdrbMean.toFixed(1)} Jt
              </div>
            </div>

            <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-4">
              <div className="font-mono text-[10px] uppercase text-[#71717A]">
                Ketahanan Struktural
              </div>
              <div className="mt-1 font-display text-base font-bold text-[#111111] tabular-nums">
                {brief.resilienceScore.toFixed(1)} / 100
              </div>
              <div className="mt-1 text-xs text-[#52525B] tabular-nums">
                Risiko utama: {brief.topRiskScenarioLabel} ({brief.topRiskPdrbDeltaPct.toFixed(1)}%
                PDRB)
              </div>
            </div>

            <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-4">
              <div className="font-mono text-[10px] uppercase text-[#71717A]">
                Konvergensi 2045
              </div>
              <div className="mt-1 font-display text-base font-bold text-[#B8652B]">
                {brief.trajectoryLabel}
              </div>
              <div className="mt-1 text-xs text-[#52525B]">
                {brief.catchUpVerdict || 'Evaluasi lintasan 2022–2030'}
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Trend Sparkline + 6-Indicator Matrix */}
        <section className="mt-6">
          <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
            03 · Lintasan PDRB &amp; IPM (2022–2030) serta Matriks Indikator Utama
          </h3>

          <div className="mt-3 rounded-lg border border-[#ECEAE4] bg-[#FAF9F6]/60 p-3">
            <EChartsPanel
              option={trendOption}
              height={235}
              testId="brief-trend-chart"
              ariaLabel={`Grafik tren PDRB per kapita dan IPM 2022 hingga 2030 untuk ${brief.region.name}`}
            />
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCDAD3] font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                  <th className="py-2 pr-3 font-semibold">Indikator</th>
                  <th className="py-2 pr-3 text-right font-semibold">2022</th>
                  <th className="py-2 pr-3 text-right font-semibold">2025</th>
                  <th className="py-2 pr-3 text-right font-semibold">Proyeksi 2030</th>
                  <th className="py-2 pr-3 text-right font-semibold">Median 2025</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EFEA]">
                {brief.metricsTable.map((row) => {
                  const ind = getIndicator(row.metricId);
                  return (
                    <tr key={row.metricId}>
                      <td className="py-2.5 pr-3 font-medium text-[#111111]">
                        {row.label}{' '}
                        <span className="font-mono text-[10px] text-[#71717A]">({row.unit})</span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-[#52525B] tabular-nums">
                        {formatMetricValue(row.value2022, ind)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold text-[#111111] tabular-nums">
                        {formatMetricValue(row.value2025, ind)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-[#111111] tabular-nums">
                        {formatMetricValue(row.value2030, ind)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-[#71717A] tabular-nums">
                        {formatMetricValue(row.nationalMedian2025, ind)}
                      </td>
                      <td
                        className={`py-2.5 font-mono text-[11px] font-medium ${
                          row.statusNote.includes('atas')
                            ? 'text-[#0F766E]'
                            : 'text-[#B8652B]'
                        }`}
                      >
                        {row.statusNote}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 4: Three 5-Year Policy Priorities */}
        <section className="mt-6">
          <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
            04 · Tiga Prioritas Kebijakan 5 Tahun (2026–2030)
          </h3>

          <div className="mt-3 space-y-3">
            {brief.priorities.map((pr) => (
              <div
                key={pr.number}
                className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-sm font-bold text-[#B8652B] tabular-nums">
                      {pr.number}
                    </span>
                    <h4 className="font-display text-sm font-bold text-[#111111]">{pr.title}</h4>
                  </div>
                  <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                    Horizon {pr.horizon}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#3F3F46]">{pr.rationale}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#ECEAE4] pt-2 font-mono text-[11px] text-[#52525B]">
                  <span>
                    <strong className="text-[#111111]">Target KPI:</strong> {pr.targetKpi}
                  </span>
                  <span>
                    <strong className="text-[#111111]">Indikasi Anggaran:</strong>{' '}
                    {pr.estimatedBudgetBand}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <footer className="mt-6 border-t border-[#ECEAE4] pt-4 text-[11px] text-[#71717A]">
          Disusun otomatis oleh Nusantara Pulse 3D berbasis dataset BPS 2022–2025 &amp; proyeksi
          2026–2030, analisis spasial LISA k-NN, stress-test guncangan koridor, dan model
          konvergensi Indonesia Emas 2045.
        </footer>
      </article>
    </div>
  );
}
