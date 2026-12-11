import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { EChartsCoreOption } from 'echarts/core';
import {
  ArrowUpRight,
  Compass,
  Fingerprint,
  GitCompareArrows,
  ImageDown,
  Sparkles,
} from 'lucide-react';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import { getMetricValue } from '../../engine/analyticsEngine';
import {
  computeRegionalDnaTwins,
  getRadarComparisonSeries,
  type RegionalTwinMatch,
} from '../../engine/regionalTwinEngine';
import { EChartsPanel } from '../intelligence/EChartsPanel';
import { RegionSearchCombobox } from '../../components/ui/RegionSearchCombobox';
import { downloadDataUrl } from '../../utils/chartPngExport';

const QUICK_SAMPLE_REGIONS = [
  { code: '7206', label: 'Kab. Morowali' },
  { code: '3578', label: 'Kota Surabaya' },
  { code: '9409', label: 'Kab. Mimika' },
  { code: '9502', label: 'Kab. Jayawijaya' },
  { code: '7371', label: 'Kota Makassar' },
];

export function RegionalTwinView() {
  const [searchParams] = useSearchParams();
  const sortedRegencies = useMemo(
    () => [...REGENCIES_DATA].sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [],
  );

  const urlRegion = searchParams.get('region');
  const initialCode = useMemo(() => {
    if (urlRegion && REGENCIES_DATA.some((r) => r.bpsCode === urlRegion)) {
      return urlRegion;
    }
    return '7206';
  }, [urlRegion]);

  const [targetCode, setTargetCode] = useState<string>(initialCode);
  const [crossIslandOnly, setCrossIslandOnly] = useState<boolean>(false);
  const [selectedTwinCode, setSelectedTwinCode] = useState<string | null>(null);

  useEffect(() => {
    if (urlRegion && REGENCIES_DATA.some((r) => r.bpsCode === urlRegion)) {
      setTargetCode(urlRegion);
      setSelectedTwinCode(null);
    }
  }, [urlRegion]);

  const radarExporterRef = useRef<(() => string | null) | null>(null);
  const handleRegisterRadarExport = useCallback((exporter: (() => string | null) | null) => {
    radarExporterRef.current = exporter;
  }, []);

  const profile = useMemo(
    () =>
      computeRegionalDnaTwins(REGENCIES_DATA, targetCode, {
        year: 2025,
        crossIslandOnly,
      }),
    [targetCode, crossIslandOnly],
  );

  const activeTwin: RegionalTwinMatch | null = useMemo(() => {
    if (!profile) return null;
    const allMatches: RegionalTwinMatch[] = [
      ...profile.structuralTwins,
      ...profile.futureRoleModels,
    ];
    if (selectedTwinCode) {
      const found = allMatches.find((m) => m.bpsCode === selectedTwinCode);
      if (found) return found;
    }
    return profile.structuralTwins[0] ?? null;
  }, [profile, selectedTwinCode]);

  const radarOption = useMemo<EChartsCoreOption>(() => {
    if (!profile || !activeTwin) return {};
    const series = getRadarComparisonSeries(
      REGENCIES_DATA,
      profile.target.bpsCode,
      activeTwin.bpsCode,
      2025,
    );

    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: '#111111',
        borderColor: '#27272A',
        textStyle: { color: '#FFFFFF', fontSize: 12 },
      },
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: '#3F3F46', fontSize: 11 },
        data: [profile.target.name, activeTwin.name],
      },
      radar: {
        center: ['50%', '57%'],
        radius: '62%',
        splitNumber: 4,
        indicator: series.labels.map((label) => ({ name: label, max: 100 })),
        axisName: {
          color: '#3F3F46',
          fontSize: 11,
          fontWeight: 500,
        },
        splitArea: {
          areaStyle: { color: ['#FFFFFF', '#FAF9F6'] },
        },
        splitLine: { lineStyle: { color: '#E5E4DF' } },
        axisLine: { lineStyle: { color: '#DCDAD3' } },
      },
      series: [
        {
          type: 'radar',
          symbolSize: 5,
          data: [
            {
              value: series.targetScores,
              name: profile.target.name,
              lineStyle: { color: '#111111', width: 2 },
              itemStyle: { color: '#111111' },
              areaStyle: { color: 'rgba(17, 17, 17, 0.14)' },
            },
            {
              value: series.twinScores,
              name: activeTwin.name,
              lineStyle: { color: '#B8652B', width: 2 },
              itemStyle: { color: '#B8652B' },
              areaStyle: { color: 'rgba(184, 101, 43, 0.20)' },
            },
          ],
        },
      ],
    };
  }, [profile, activeTwin]);

  if (!profile) return null;

  const targetPdrb = getMetricValue(profile.target, 'pdrb_per_kapita', 2025);
  const targetIpm = getMetricValue(profile.target, 'ipm', 2025);
  const targetPov = getMetricValue(profile.target, 'kemiskinan', 2025);

  return (
    <div data-testid="regional-twin-view" className="space-y-6">
      {/* Selector & Filter Card */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="twin-region-select"
              className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]"
            >
              Pilih Wilayah Target (Analisis Sidik Jari 8 Dimensi)
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <RegionSearchCombobox
                id="twin-region-select"
                testId="twin-region-select"
                ariaLabel="Pilih wilayah target analisis DNA"
                value={targetCode}
                onChange={(code) => {
                  setTargetCode(code);
                  setSelectedTwinCode(null);
                }}
                regions={sortedRegencies}
                className="sm:max-w-sm"
              />

              <button
                type="button"
                data-testid="twin-cross-island-toggle"
                aria-pressed={crossIslandOnly}
                onClick={() => {
                  setCrossIslandOnly((v) => !v);
                  setSelectedTwinCode(null);
                }}
                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                  crossIslandOnly
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : 'border-[#DCDAD3] bg-white text-[#3F3F46] hover:border-[#111111]/40'
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Lintas Pulau Saja</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_SAMPLE_REGIONS.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setTargetCode(item.code);
                  setSelectedTwinCode(null);
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  targetCode === item.code
                    ? 'border-[#B8652B] bg-[#FAF4EF] text-[#9A4E1C]'
                    : 'border-[#E5E4DF] bg-[#F7F6F3] text-[#52525B] hover:text-[#111111]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Target Archetype Summary */}
        <div className="mt-4 flex flex-col justify-between gap-4 rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8652B]">
              <Fingerprint className="h-3.5 w-3.5" />
              <span>Arketipe DNA · {profile.target.islandGroup}</span>
            </div>
            <div className="mt-1 font-display text-lg font-bold text-[#111111]">
              {profile.target.name}{' '}
              <span className="font-normal text-[#71717A]">— {profile.dnaArchetype}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[#52525B] tabular-nums">
              <span>PDRB 2025: Rp {targetPdrb.toFixed(1)} Jt</span>
              <span>IPM 2025: {targetIpm.toFixed(2)}</span>
              <span>Kemiskinan: {targetPov.toFixed(2)}%</span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {activeTwin && (
              <Link
                to={`/compare?codes=${profile.target.bpsCode},${activeTwin.bpsCode}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                <span>Bandingkan di Studio</span>
              </Link>
            )}
            <Link
              to={`/region/${profile.target.bpsCode}`}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#DCDAD3] bg-white px-3 text-xs font-semibold text-[#111111] hover:border-[#111111]"
            >
              <span>Dossier</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Main Grid: 8-Axis Radar + Lists */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 8-Axis Radar & Top Differentiators */}
        <section className="space-y-4 lg:col-span-6">
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#ECEAE4] pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#111111]">
                  Overlay Sidik Jari DNA 8 Indikator (Persentil 0–100)
                </h3>
                <p className="mt-0.5 text-xs text-[#71717A]">
                  {profile.target.name} vs {activeTwin?.name ?? '—'} (semakin luar semakin unggul)
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  data-testid="twin-export-png-btn"
                  onClick={() => {
                    const dataUrl = radarExporterRef.current?.();
                    if (!dataUrl) return;
                    downloadDataUrl(
                      dataUrl,
                      `radar-dna-${profile.target.bpsCode}-vs-${activeTwin?.bpsCode ?? 'twin'}.png`,
                    );
                  }}
                  className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-[#E5E4DF] bg-[#FAF9F6] px-2 text-[11px] font-semibold text-[#3F3F46] transition-colors hover:border-[#111111] hover:bg-white hover:text-[#111111]"
                >
                  <ImageDown className="h-3.5 w-3.5" />
                  <span>Unduh PNG</span>
                </button>
                {activeTwin && (
                  <div className="text-right">
                    <div className="font-mono text-[10px] uppercase text-[#71717A]">Kemiripan</div>
                    <div className="font-display text-lg font-bold text-[#B8652B] tabular-nums">
                      {activeTwin.similarityPct.toFixed(1)}%
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3">
              <EChartsPanel
                option={radarOption}
                height={340}
                testId="twin-radar-chart"
                onRegisterExport={handleRegisterRadarExport}
                ariaLabel={`Radar DNA 8 dimensi ${profile.target.name} dibandingkan ${activeTwin?.name ?? ''}`}
              />
            </div>
          </div>

          {/* Top 3 DNA Differentiators */}
          {activeTwin && (
            <div className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5">
              <h3 className="font-display text-sm font-bold text-[#111111]">
                3 Faktor Pembeda Utama ({profile.target.name} vs {activeTwin.name})
              </h3>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Diurutkan berdasarkan selisih simpangan baku (Z-score) terbesar antar kedua daerah.
              </p>

              <div className="mt-3 space-y-3">
                {activeTwin.topDifferentiators.map((gap) => (
                  <div
                    key={gap.metricId}
                    className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#111111]">
                        {gap.label} ({gap.unit})
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums ${
                          gap.favorableToTwin ? 'text-[#B8652B]' : 'text-[#0F766E]'
                        }`}
                      >
                        {gap.favorableToTwin ? 'Keunggulan Pembanding' : 'Keunggulan Target'} · Δ{' '}
                        {gap.delta > 0 ? '+' : ''}
                        {gap.delta}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-[#52525B] tabular-nums">
                      <span>
                        Target: <strong className="text-[#111111]">{gap.targetValue}</strong>
                      </span>
                      <span>
                        Pembanding: <strong className="text-[#B8652B]">{gap.twinValue}</strong>
                      </span>
                      <span>|Z| = {Math.abs(gap.zDiff).toFixed(2)}σ</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right: Structural Twins + Future Role Models */}
        <section className="space-y-4 lg:col-span-6">
          {/* Structural Twins */}
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5">
            <div className="border-b border-[#ECEAE4] pb-3">
              <h3 className="font-display text-sm font-bold text-[#111111]">
                6 Kembaran Struktural Terdekat (2025)
              </h3>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Klik kartu daerah untuk menampilkan overlay DNA-nya pada grafik radar 8 dimensi.
              </p>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {profile.structuralTwins.map((tw) => {
                const isSelected = activeTwin?.bpsCode === tw.bpsCode;
                return (
                  <button
                    key={tw.bpsCode}
                    type="button"
                    data-testid={`twin-card-${tw.bpsCode}`}
                    onClick={() => setSelectedTwinCode(tw.bpsCode)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[#111111] bg-[#FAF9F6]'
                        : 'border-[#ECEAE4] bg-white hover:border-[#DCDAD3]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-[#111111]">{tw.name}</div>
                        <div className="truncate text-[11px] text-[#71717A]">
                          {tw.provinceName} · {tw.islandGroup}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold text-[#B8652B] tabular-nums">
                        {tw.similarityPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between border-t border-[#F2F0EB] pt-2 font-mono text-[10px] text-[#52525B] tabular-nums">
                      <span>PDRB {tw.pdrb2025.toFixed(0)} Jt</span>
                      <span>IPM {tw.ipm2025.toFixed(1)}</span>
                      <span>CAGR {tw.pdrbCagrPct.toFixed(1)}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Future Role Models */}
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2 border-b border-[#ECEAE4] pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#111111]">
                  Kembaran Masa Depan (Future Role Model)
                </h3>
                <p className="mt-0.5 text-xs text-[#71717A]">
                  Daerah yang DNA 2022-nya mirip dengan kondisi {profile.target.name} hari ini,
                  namun melaju lebih cepat menuju 2030.
                </p>
              </div>
              <Sparkles className="h-4 w-4 shrink-0 text-[#B8652B]" />
            </div>

            <div className="mt-3 space-y-2.5">
              {profile.futureRoleModels.map((rm) => {
                const isSelected = activeTwin?.bpsCode === rm.bpsCode;
                return (
                  <button
                    key={rm.bpsCode}
                    type="button"
                    onClick={() => setSelectedTwinCode(rm.bpsCode)}
                    className={`block w-full rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[#B8652B] bg-[#FAF4EF]/55'
                        : 'border-[#ECEAE4] bg-white hover:border-[#DCDAD3]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-[#111111]">{rm.name}</span>
                        <span className="ml-1.5 text-[11px] text-[#71717A]">
                          ({rm.provinceName})
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-[#0F766E] tabular-nums">
                        Match 2022: {rm.historicalMatchPct.toFixed(0)}% · CAGR{' '}
                        {rm.growthAdvantagePdrbPct >= 0 ? '+' : ''}
                        {rm.growthAdvantagePdrbPct.toFixed(2)} pp
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                      {rm.blueprintLesson}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
