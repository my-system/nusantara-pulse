import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUpRight, Globe2, Pause, Play, RotateCcw } from 'lucide-react';
import type { EChartsCoreOption } from 'echarts/core';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import type { IslandGroup } from '../../types/telemetry';
import {
  CONVERGENCE_TIMELINE_YEARS,
  TRAJECTORY_META,
  calculateCatchUpTimeline,
  computeConvergenceRadar,
  type CatchUpBenchmarkId,
  type ConvergenceTrajectoryClass,
  type MotionBubblePoint,
} from '../../engine/convergenceRadarEngine';
import { EChartsPanel } from './EChartsPanel';

const TRAJECTORY_KEYS: ConvergenceTrajectoryClass[] = [
  'leapfrogger',
  'steady-climber',
  'extractive-skew',
  'income-trap',
];

const QUICK_CATCHUP_CODES = ['7206', '7371', '3510', '5310', '9501'] as const;

export function ConvergenceRadarLab() {
  const navigate = useNavigate();
  const [yearIndex, setYearIndex] = useState<number>(3); // Default 2025
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [islandFilter, setIslandFilter] = useState<IslandGroup | 'all'>('all');
  const [trajectoryFilter, setTrajectoryFilter] = useState<
    ConvergenceTrajectoryClass | 'all'
  >('all');
  const [selectedCode, setSelectedCode] = useState<string>('7206'); // Kab. Morowali default
  const [benchmarkId, setBenchmarkId] = useState<CatchUpBenchmarkId>('emas-2045');
  const [listTab, setListTab] = useState<'leapfrogger' | 'trap'>('leapfrogger');

  const radar = useMemo(() => computeConvergenceRadar(REGENCIES_DATA), []);
  const activeYear = CONVERGENCE_TIMELINE_YEARS[yearIndex] ?? 2025;

  // Smooth Gapminder playback timer (respects prefers-reduced-motion)
  useEffect(() => {
    if (!isPlaying) return undefined;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const intervalMs = reduced ? 1100 : 720;

    const timer = window.setInterval(() => {
      setYearIndex((prev) => {
        if (prev >= CONVERGENCE_TIMELINE_YEARS.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const selectedProfile = useMemo(
    () =>
      radar.profiles.find((p) => p.bpsCode === selectedCode) ?? radar.profiles[0],
    [radar.profiles, selectedCode],
  );

  const catchUp = useMemo(
    () =>
      selectedProfile
        ? calculateCatchUpTimeline(selectedProfile, radar.profiles, benchmarkId)
        : null,
    [selectedProfile, radar.profiles, benchmarkId],
  );

  const sortedProfilesForSelect = useMemo(
    () => [...radar.profiles].sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [radar.profiles],
  );

  // Gapminder Motion Bubble Option (X: log PDRB, Y: IPM, size: Connectivity)
  const motionBubbleOption = useMemo<EChartsCoreOption>(() => {
    const frame = radar.framesByYear[activeYear] ?? [];
    const filtered = frame.filter((pt) => {
      if (islandFilter !== 'all' && pt.islandGroup !== islandFilter) return false;
      if (trajectoryFilter !== 'all' && pt.trajectory !== trajectoryFilter) return false;
      return true;
    });

    const activeClasses =
      trajectoryFilter === 'all' ? TRAJECTORY_KEYS : [trajectoryFilter];
    const focusPt = frame.find((p) => p.bpsCode === selectedCode);

    return {
      animationDurationUpdate: 520,
      animationEasingUpdate: 'cubicOut',
      grid: { left: 50, right: 24, top: 28, bottom: 42 },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E4DF',
        borderWidth: 1,
        textStyle: { color: '#111111', fontSize: 11 },
        formatter: (params: unknown) => {
          const p = params as { data?: { pt?: MotionBubblePoint } };
          const pt = p.data?.pt;
          if (!pt) return '';
          const meta = TRAJECTORY_META[pt.trajectory];
          return `
            <div style="min-width:210px;">
              <div style="font-weight:700;">${pt.name} (${activeYear})</div>
              <div style="font-size:11px;color:#71717A;margin-bottom:4px;">${pt.provinceName} · ${pt.islandGroup}</div>
              <div style="font-size:11px;font-weight:600;color:${meta.color};margin-bottom:4px;">${meta.label}</div>
              <div style="font-family:JetBrains Mono,monospace;font-size:11px;">
                PDRB/Kapita: <b>Rp ${pt.pdrb.toFixed(1)} Jt</b>
              </div>
              <div style="font-family:JetBrains Mono,monospace;font-size:11px;">
                IPM: <b>${pt.ipm.toFixed(2)} Poin</b> · Konektivitas: <b>${pt.connectivity.toFixed(1)}</b>
              </div>
              <div style="margin-top:4px;font-size:10px;color:#71717A;">Klik gelembung untuk hitung tahun konvergensi</div>
            </div>
          `;
        },
      },
      xAxis: {
        type: 'log',
        name: 'PDRB per Kapita (Jt Rp · Skala Log)',
        nameLocation: 'middle',
        nameGap: 26,
        min: 10,
        max: 1400,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4' } },
      },
      yAxis: {
        type: 'value',
        name: 'IPM (Poin)',
        min: 50,
        max: 95,
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
        splitLine: { lineStyle: { color: '#ECEAE4' } },
      },
      series: [
        ...activeClasses.map((cls) => {
          const meta = TRAJECTORY_META[cls];
          return {
            name: meta.shortLabel,
            type: 'scatter',
            symbolSize: (val: number[]) => {
              const conn = val[2] ?? 55;
              return 5 + Math.max(0, (conn - 25) / 75) * 11;
            },
            itemStyle: {
              color: meta.color,
              opacity: 0.72,
              borderColor: '#FFFFFF',
              borderWidth: 0.6,
            },
            data: filtered
              .filter((p) => p.trajectory === cls)
              .map((pt) => ({
                value: [Math.max(10, pt.pdrb), pt.ipm, pt.connectivity],
                pt,
              })),
          };
        }),
        ...(focusPt
          ? [
              {
                name: 'Wilayah Terpilih',
                type: 'scatter',
                z: 15,
                symbolSize: 20,
                itemStyle: {
                  color: 'rgba(184, 101, 43, 0.25)',
                  borderColor: '#111111',
                  borderWidth: 2.2,
                },
                data: [
                  {
                    value: [Math.max(10, focusPt.pdrb), focusPt.ipm, focusPt.connectivity],
                    pt: focusPt,
                  },
                ],
              },
            ]
          : []),
      ],
    };
  }, [radar.framesByYear, activeYear, islandFilter, trajectoryFilter, selectedCode]);

  // Sigma Convergence Dual-Line Option
  const sigmaChartOption = useMemo<EChartsCoreOption>(() => {
    return {
      animationDuration: 380,
      grid: { left: 46, right: 46, top: 28, bottom: 32 },
      legend: { top: 0, textStyle: { fontSize: 11, color: '#52525B' } },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E4DF',
        borderWidth: 1,
        textStyle: { color: '#111111', fontSize: 11 },
      },
      xAxis: {
        type: 'category',
        data: radar.sigmaSeries.map((s) => String(s.year)),
        axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#71717A' },
      },
      yAxis: [
        {
          type: 'value',
          name: 'CV PDRB (%)',
          axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#B8652B' },
          splitLine: { lineStyle: { color: '#ECEAE4' } },
        },
        {
          type: 'value',
          name: 'CV IPM (%)',
          axisLabel: { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#0D9488' },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Dispersi PDRB (CV %)',
          type: 'line',
          smooth: true,
          yAxisIndex: 0,
          lineStyle: { color: '#B8652B', width: 2.2 },
          itemStyle: { color: '#B8652B' },
          data: radar.sigmaSeries.map((s) => s.pdrbCv),
        },
        {
          name: 'Dispersi IPM (CV %)',
          type: 'line',
          smooth: true,
          yAxisIndex: 1,
          lineStyle: { color: '#0D9488', width: 2.2 },
          itemStyle: { color: '#0D9488' },
          data: radar.sigmaSeries.map((s) => s.ipmCv),
        },
      ],
    };
  }, [radar.sigmaSeries]);

  const activeLeaderboard =
    listTab === 'leapfrogger' ? radar.topLeapfroggers : radar.incomeTrapWatchlist;

  return (
    <div data-testid="lab-convergence-view" className="space-y-6">
      {/* Motion Playback & Filter Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E4DF] bg-white px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-testid="convergence-play-btn"
            onClick={() => {
              if (yearIndex >= CONVERGENCE_TIMELINE_YEARS.length - 1) {
                setYearIndex(0);
              }
              setIsPlaying((p) => !p);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap hover:bg-[#27272A]"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Jeda Animasi' : 'Putar 2022–2045'}</span>
          </button>

          <button
            type="button"
            aria-label="Reset tahun ke 2022"
            onClick={() => {
              setIsPlaying(false);
              setYearIndex(0);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCDAD3] text-[#52525B] hover:border-[#111111] hover:text-[#111111]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-2.5">
            <span className="font-mono text-sm font-bold tabular-nums text-[#B8652B]">
              {activeYear}
            </span>
            <input
              type="range"
              aria-label="Scrubber tahun lintasan konvergensi 2022 hingga 2045"
              data-testid="convergence-year-slider"
              min={0}
              max={CONVERGENCE_TIMELINE_YEARS.length - 1}
              step={1}
              value={yearIndex}
              onChange={(e) => {
                setIsPlaying(false);
                setYearIndex(Number(e.target.value));
              }}
              className="w-36 accent-[#B8652B] sm:w-48"
            />
            <span className="font-mono text-[11px] text-[#71717A]">
              {activeYear <= 2025
                ? 'Historis BPS'
                : activeYear <= 2030
                  ? 'Proyeksi 2030'
                  : 'Horizon Emas 2045'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter gugus kepulauan radar konvergensi"
            value={islandFilter}
            onChange={(e) => setIslandFilter(e.target.value as IslandGroup | 'all')}
            className="rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] px-2.5 py-1.5 text-xs font-medium text-[#111111]"
          >
            <option value="all">Semua Kepulauan</option>
            <option value="Sumatera">Sumatera</option>
            <option value="Jawa">Jawa</option>
            <option value="Bali-Nusra">Bali-Nusra</option>
            <option value="Kalimantan">Kalimantan</option>
            <option value="Sulawesi">Sulawesi</option>
            <option value="Maluku-Papua">Maluku-Papua</option>
          </select>

          <select
            aria-label="Filter kelas lintasan konvergensi"
            value={trajectoryFilter}
            onChange={(e) =>
              setTrajectoryFilter(e.target.value as ConvergenceTrajectoryClass | 'all')
            }
            className="rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] px-2.5 py-1.5 text-xs font-medium text-[#111111]"
          >
            <option value="all">Semua Lintasan (514)</option>
            {TRAJECTORY_KEYS.map((k) => (
              <option key={k} value={k}>
                {TRAJECTORY_META[k].shortLabel} ({radar.classCounts[k]})
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* 4-Column Convergence Econometrics Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Beta-Konvergensi PDRB (OLS)</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#111111]">
            β = {radar.betaSlopePdrb >= 0 ? '+' : ''}
            {radar.betaSlopePdrb.toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            {radar.betaSlopePdrb < 0
              ? 'Negatif — daerah miskin mengejar lebih cepat'
              : 'Positif — pusat ekonomi masih melaju lebih cepat'}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Beta-Konvergensi IPM (SDM)</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0D9488]">
            β = {radar.betaSlopeIpm >= 0 ? '+' : ''}
            {radar.betaSlopeIpm.toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            {radar.betaVerdict}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Sigma-Konvergensi (2022 → 2030)</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#111111]">
            {radar.sigmaSeries[0]?.ipmCv.toFixed(1)}% →{' '}
            {radar.sigmaSeries.find((s) => s.year === 2030)?.ipmCv.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-[#52525B]">{radar.sigmaTrendLabel}</div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="text-xs text-[#71717A]">Leapfrogger vs Risiko Stagnasi</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#111111]">
            <span className="text-[#0D9488]">{radar.classCounts.leapfrogger}</span>{' '}
            <span className="text-[#DCDAD3]">/</span>{' '}
            <span className="text-[#DC2626]">{radar.classCounts['income-trap']}</span>
          </div>
          <div className="mt-1 text-xs text-[#52525B]">
            {radar.classCounts['steady-climber']} Stabil · {radar.classCounts['extractive-skew']} Tumbuh Pincang
          </div>
        </div>
      </section>

      {/* Main Visual Row: Gapminder Bubble Radar + Catch-Up 2045 Calculator */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#111111]">
                Motion Bubble Radar · 514 Kab/Kota ({activeYear})
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Sumbu X: PDRB per Kapita (Log) · Sumbu Y: IPM · Ukuran Gelembung: Indeks Konektivitas.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#52525B]">
              {TRAJECTORY_KEYS.map((k) => (
                <span key={k} className="inline-flex items-center gap-1">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: TRAJECTORY_META[k].color }}
                  />
                  <span>{TRAJECTORY_META[k].shortLabel}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="mt-2">
            <EChartsPanel
              option={motionBubbleOption}
              height={370}
              ariaLabel="Grafik animasi gelembung konvergensi 514 Kabupaten Kota 2022 hingga 2045"
              testId="convergence-motion-chart"
              onPointClick={(params) => {
                const d = params.data as { pt?: MotionBubblePoint } | undefined;
                if (d?.pt?.bpsCode) {
                  setSelectedCode(d.pt.bpsCode);
                }
              }}
            />
          </div>
        </div>

        {/* Interactive Catch-Up Year Calculator */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-4">
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#111111]">
                Kalkulator Tahun Konvergensi 2045
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Hitung estimasi tahun saat suatu daerah menyamai target nasional atau kota maju dengan laju pertumbuhannya saat ini.
              </p>
            </div>

            <div className="space-y-3">
              <label className="block text-xs">
                <span className="block font-medium text-[#52525B]">Pilih Daerah (514 Kab/Kota)</span>
                <select
                  aria-label="Pilih kabupaten kota untuk kalkulator konvergensi"
                  data-testid="catchup-region-select"
                  value={selectedCode}
                  onChange={(e) => setSelectedCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] px-2.5 py-2 text-xs font-semibold text-[#111111]"
                >
                  {sortedProfilesForSelect.map((p) => (
                    <option key={p.bpsCode} value={p.bpsCode}>
                      {p.name} ({p.provinceName})
                    </option>
                  ))}
                </select>
              </label>

              {/* Quick sample buttons */}
              <div className="flex flex-wrap gap-1">
                {QUICK_CATCHUP_CODES.map((code) => {
                  const prof = radar.profiles.find((p) => p.bpsCode === code);
                  if (!prof) return null;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setSelectedCode(code)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                        selectedCode === code
                          ? 'bg-[#111111] text-white'
                          : 'bg-[#F7F6F3] text-[#52525B] hover:text-[#111111]'
                      }`}
                    >
                      {prof.name.replace(/^Kab\.\s+|^Kota\s+/i, '')}
                    </button>
                  );
                })}
              </div>

              <label className="block text-xs">
                <span className="block font-medium text-[#52525B]">Target Pembanding</span>
                <select
                  aria-label="Pilih target pembanding konvergensi"
                  value={benchmarkId}
                  onChange={(e) => setBenchmarkId(e.target.value as CatchUpBenchmarkId)}
                  className="mt-1 w-full rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] px-2.5 py-2 text-xs font-semibold text-[#111111]"
                >
                  <option value="emas-2045">Target Indonesia Emas 2045 (PDRB 260 · IPM 82)</option>
                  <option value="national-mean">Rata-rata Nasional (2025)</option>
                  <option value="surabaya-2025">Level Kota Surabaya (2025)</option>
                  <option value="jakarta-2025">Level Jakarta Pusat (2025)</option>
                </select>
              </label>
            </div>

            {catchUp && (
              <div className="space-y-3 border-t border-[#ECEAE4] pt-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-3">
                    <div className="text-[11px] text-[#71717A]">Target PDRB</div>
                    <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#111111]">
                      {catchUp.pdrbYearsToCatchUp === 0
                        ? 'Tercapai'
                        : catchUp.pdrbCatchUpYear
                          ? `Tahun ${catchUp.pdrbCatchUpYear}`
                          : 'Perlu Akselerasi'}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-[#71717A] tabular-nums">
                      {catchUp.currentPdrb} → {catchUp.targetPdrb} Jt ({catchUp.regionPdrbCagrPct}%/thn)
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-3">
                    <div className="text-[11px] text-[#71717A]">Target IPM</div>
                    <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0D9488]">
                      {catchUp.ipmYearsToCatchUp === 0
                        ? 'Tercapai'
                        : catchUp.ipmCatchUpYear
                          ? `Tahun ${catchUp.ipmCatchUpYear}`
                          : 'Stagnan'}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-[#71717A] tabular-nums">
                      {catchUp.currentIpm.toFixed(1)} → {catchUp.targetIpm.toFixed(1)} Poin
                    </div>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[#27272A]">
                  {catchUp.verdict}
                </p>
              </div>
            )}
          </div>

          {selectedProfile && (
            <div className="mt-4 flex items-center gap-2 border-t border-[#ECEAE4] pt-3">
              <button
                type="button"
                onClick={() =>
                  navigate(`/explorer?focus=${selectedProfile.bpsCode}&level=regency`)
                }
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DCDAD3] px-3 py-2 text-xs font-medium text-[#111111] hover:border-[#111111]"
              >
                <Globe2 className="h-3.5 w-3.5" />
                <span>Lihat di Peta 3D</span>
              </button>
              <button
                type="button"
                onClick={() => navigate(`/region/${selectedProfile.bpsCode}`)}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#111111] px-3 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                <span>Buka Dossier</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Secondary Row: Sigma Convergence Chart + Leapfroggers / Trap Watchlist */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#111111]">
            Lintasan Sigma-Konvergensi (2022–2045)
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Koefisien variasi (CV %) — kurva menurun berarti kesenjangan antar-514 kab/kota benar-benar menyempit.
          </p>
          <div className="mt-2">
            <EChartsPanel
              option={sigmaChartOption}
              height={265}
              ariaLabel="Grafik Sigma-Konvergensi dispersi PDRB dan IPM"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#111111]">
                Radar Akselerator &amp; Perangkap Stagnasi
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Daerah dengan laju lompatan ganda tercepat vs wilayah berisiko terjebak pertumbuhan lambat.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#DCDAD3] bg-[#F7F6F3] p-0.5">
              <button
                type="button"
                onClick={() => setListTab('leapfrogger')}
                className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap ${
                  listTab === 'leapfrogger'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#52525B]'
                }`}
              >
                Top Leapfroggers
              </button>
              <button
                type="button"
                onClick={() => setListTab('trap')}
                className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap ${
                  listTab === 'trap' ? 'bg-[#111111] text-white' : 'text-[#52525B]'
                }`}
              >
                Watchlist Stagnasi
              </button>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E4DF] text-[11px] text-[#71717A]">
                  <th className="py-2 pr-3 font-medium">Wilayah</th>
                  <th className="px-2 py-2 text-right font-medium">CAGR PDRB</th>
                  <th className="px-2 py-2 text-right font-medium">ΔIPM / thn</th>
                  <th className="px-2 py-2 text-right font-medium">Proyeksi 2045</th>
                  <th className="py-2 pl-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE4]">
                {activeLeaderboard.slice(0, 8).map((row) => (
                  <tr key={row.bpsCode} className="hover:bg-[#FAF9F6]">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#111111]">{row.name}</div>
                      <div className="text-[11px] text-[#71717A]">
                        {row.provinceName} · {row.islandGroup}
                      </div>
                    </td>
                    <td
                      className={`px-2 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        listTab === 'leapfrogger' ? 'text-[#0D9488]' : 'text-[#DC2626]'
                      }`}
                    >
                      +{row.pdrbCagrPct.toFixed(1)}%
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums text-[#111111]">
                      +{row.ipmAnnualGain.toFixed(2)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums text-[#52525B]">
                      Rp {row.pdrb2045.toFixed(0)} Jt · IPM {row.ipm2045.toFixed(1)}
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedCode(row.bpsCode)}
                        className="mr-1.5 rounded-md border border-[#DCDAD3] px-2 py-1 text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                      >
                        Hitung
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
        </div>
      </section>
    </div>
  );
}
