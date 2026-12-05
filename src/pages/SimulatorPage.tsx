import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Globe2,
  Layers,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { BASELINE_HISTORICAL_YEAR } from '../data/indicators';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { computeRegionStats, getMetricValue } from '../engine/analyticsEngine';
import {
  DEFAULT_POLICY_LEVERS,
  simulatePolicyScenario,
  type PolicyLevers,
} from '../engine/simulationEngine';
import { useEChartsInstance } from '../hooks/useEChartsInstance';
import type { QuadrantCode } from '../types/telemetry';
import { prefersReducedMotion, useShowcaseAction } from '../utils/showcaseBridge';

const QUICK_TARGETS = [
  { code: '9524', label: 'Kab. Nduga' },
  { code: '9502', label: 'Kab. Jayawijaya' },
  { code: '7206', label: 'Kab. Morowali' },
  { code: '9301', label: 'Kab. Merauke' },
  { code: '6471', label: 'Kota Balikpapan' },
];

const MODERATE_PRESET: PolicyLevers = {
  connectivityPct: 16,
  infrastructurePct: 14,
  nonMigasPct: 12,
  disasterRiskPct: -10,
};

const AGGRESSIVE_PRESET: PolicyLevers = {
  connectivityPct: 35,
  infrastructurePct: 30,
  nonMigasPct: 26,
  disasterRiskPct: -25,
};

const QUADRANT_META: Record<
  QuadrantCode,
  { short: string; title: string; desc: string }
> = {
  HH: {
    short: 'HH',
    title: 'Maju & Terkoneksi',
    desc: 'PDRB tinggi, logistik kuat',
  },
  HL: {
    short: 'HL',
    title: 'Paradoks Ekstraktif',
    desc: 'PDRB tinggi, akses tertinggal',
  },
  LH: {
    short: 'LH',
    title: 'Siap Lepas Landas',
    desc: 'Akses kuat, PDRB moderat',
  },
  LL: {
    short: 'LL',
    title: 'Prioritas Afirmasi',
    desc: 'PDRB & konektivitas rendah',
  },
};

function isSameLevers(a: PolicyLevers, b: PolicyLevers): boolean {
  return (
    a.connectivityPct === b.connectivityPct &&
    a.infrastructurePct === b.infrastructurePct &&
    a.nonMigasPct === b.nonMigasPct &&
    a.disasterRiskPct === b.disasterRiskPct
  );
}

function clampInt(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function parsePresetFromParams(params: URLSearchParams): {
  levers: PolicyLevers;
  playbookTitle: string | null;
} | null {
  const hasAny =
    params.has('conn') ||
    params.has('net') ||
    params.has('nonmigas') ||
    params.has('disaster') ||
    params.has('playbook');
  if (!hasAny) return null;
  return {
    levers: {
      connectivityPct: clampInt(params.get('conn'), 0, 40, 0),
      infrastructurePct: clampInt(params.get('net'), 0, 35, 0),
      nonMigasPct: clampInt(params.get('nonmigas'), 0, 30, 0),
      disasterRiskPct: clampInt(params.get('disaster'), -30, 0, 0),
    },
    playbookTitle: params.get('playbook')?.trim() || null,
  };
}

interface MonolithSliderProps {
  id: string;
  showcaseId?: string;
  label: string;
  valueLabel: string;
  beforeAfterHint: string;
  elasticityNote: string;
  min: number;
  max: number;
  value: number;
  minLabel: string;
  maxLabel: string;
  reverseFill?: boolean;
  accent?: 'obsidian' | 'terracotta';
  onChange: (next: number) => void;
}

function MonolithSlider({
  id,
  showcaseId,
  label,
  valueLabel,
  beforeAfterHint,
  elasticityNote,
  min,
  max,
  value,
  minLabel,
  maxLabel,
  reverseFill = false,
  accent = 'obsidian',
  onChange,
}: MonolithSliderProps) {
  const span = max - min || 1;
  const pct = Math.min(100, Math.max(0, ((value - min) / span) * 100));
  const fillLeft = reverseFill ? pct : 0;
  const fillWidth = reverseFill ? 100 - pct : pct;
  const isActive = reverseFill ? value < max : value > min;
  const fillColor = accent === 'terracotta' ? 'bg-[#B8652B]' : 'bg-[#111111]';

  return (
    <div
      data-showcase-id={showcaseId}
      className="rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-3 transition-colors hover:border-[#D6D3CB]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <label
            htmlFor={id}
            className="block text-xs font-semibold text-[#111111]"
          >
            {label}
          </label>
          <div className="mt-0.5 font-mono text-[10px] text-[#6B6B73] tabular-nums">
            {beforeAfterHint}
          </div>
        </div>
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
            isActive
              ? accent === 'terracotta'
                ? 'bg-[#B8652B]/12 text-[#9A4E1C]'
                : 'bg-[#111111] text-white'
              : 'border border-[#E5E4DF] bg-white text-[#6B6B73]'
          }`}
        >
          {valueLabel}
        </span>
      </div>

      {/* Custom Architectural Track + Native Accessible Range Input */}
      <div className="relative mt-3 flex h-5 items-center">
        <div className="pointer-events-none absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-[#E5E4DF]">
          <div
            className={`absolute inset-y-0 rounded-full transition-all duration-100 ${fillColor}`}
            style={{ left: `${fillLeft}%`, width: `${fillWidth}%` }}
          />
        </div>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className={`relative z-10 h-5 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:shadow-md [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-md ${
            accent === 'terracotta'
              ? '[&::-moz-range-thumb]:bg-[#B8652B] [&::-webkit-slider-thumb]:bg-[#B8652B]'
              : '[&::-moz-range-thumb]:bg-[#111111] [&::-webkit-slider-thumb]:bg-[#111111]'
          }`}
        />
      </div>

      <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#71717A]">
        <span>{minLabel}</span>
        <span className="text-[#52525B]">{elasticityNote}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
}

export function SimulatorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const targetCode = searchParams.get('target') || '9524';
  const urlPreset = useMemo(() => parsePresetFromParams(searchParams), [searchParams]);

  const [levers, setLevers] = useState<PolicyLevers>(() =>
    urlPreset ? { ...urlPreset.levers } : { ...MODERATE_PRESET },
  );
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const leversRef = useRef<PolicyLevers>(levers);
  leversRef.current = levers;
  const animRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (animRafRef.current !== null) {
        window.cancelAnimationFrame(animRafRef.current);
      }
    };
  }, []);

  useShowcaseAction((event) => {
    if (event.type === 'simulator:sweep-chart') {
      const chart = chartInstanceRef.current;
      if (!chart || chart.isDisposed()) return;
      chart.dispatchAction({
        type: 'showTip',
        seriesIndex: 1,
        dataIndex: Math.max(0, Math.min(2, event.dataIndex)),
      });
      return;
    }
    if (event.type !== 'simulator:animate-levers') return;
    if (animRafRef.current !== null) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    const targetLevers = event.target;
    if (prefersReducedMotion() || event.durationMs <= 50) {
      setLevers({ ...targetLevers });
      return;
    }
    const startLevers = { ...leversRef.current };
    const startMs = performance.now();
    const duration = Math.max(120, event.durationMs);

    const step = (now: number) => {
      const t = Math.min(1, (now - startMs) / duration);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      setLevers({
        connectivityPct: Math.round(
          startLevers.connectivityPct + (targetLevers.connectivityPct - startLevers.connectivityPct) * eased,
        ),
        infrastructurePct: Math.round(
          startLevers.infrastructurePct +
            (targetLevers.infrastructurePct - startLevers.infrastructurePct) * eased,
        ),
        nonMigasPct: Math.round(
          startLevers.nonMigasPct + (targetLevers.nonMigasPct - startLevers.nonMigasPct) * eased,
        ),
        disasterRiskPct: Math.round(
          startLevers.disasterRiskPct + (targetLevers.disasterRiskPct - startLevers.disasterRiskPct) * eased,
        ),
      });
      if (t < 1) {
        animRafRef.current = window.requestAnimationFrame(step);
      } else {
        setLevers({ ...targetLevers });
        animRafRef.current = null;
      }
    };

    animRafRef.current = window.requestAnimationFrame(step);
  });

  const presetSignature = `${targetCode}|${searchParams.get('conn') ?? ''}|${searchParams.get('net') ?? ''}|${searchParams.get('nonmigas') ?? ''}|${searchParams.get('disaster') ?? ''}|${searchParams.get('playbook') ?? ''}`;

  useEffect(() => {
    if (urlPreset) {
      if (animRafRef.current !== null) {
        window.cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
      setLevers({ ...urlPreset.levers });
      setBannerDismissed(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetSignature]);

  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useEChartsInstance(chartRef);

  const year = BASELINE_HISTORICAL_YEAR;

  const outcome = useMemo(
    () => simulatePolicyScenario(REGENCIES_DATA, targetCode, levers, year),
    [targetCode, levers, year],
  );

  // National medians for calibrated KPI gauges & chart benchmarks
  const nationalMedians = useMemo(() => {
    const ipm = computeRegionStats(REGENCIES_DATA, 'ipm', year).median;
    const kemiskinan = computeRegionStats(REGENCIES_DATA, 'kemiskinan', year).median;
    const pdrb = computeRegionStats(REGENCIES_DATA, 'pdrb_per_kapita', year).median;
    const konektivitas = computeRegionStats(REGENCIES_DATA, 'konektivitas', year).median;
    return { ipm, kemiskinan, pdrb, konektivitas };
  }, [year]);

  // Exact per-lever baseline -> simulated input values + IPM/Poverty contribution attribution
  const leverAttribution = useMemo(() => {
    if (!outcome) return null;
    const { target, elasticities } = outcome;
    const baseConn = getMetricValue(target, 'konektivitas', year);
    const baseInfra = getMetricValue(target, 'internet_listrik', year);
    const baseNonMigas = getMetricValue(target, 'pdrb_non_migas', year);
    const baseDisaster = getMetricValue(target, 'risiko_bencana', year);

    const nextConn = Math.min(99, baseConn * (1 + levers.connectivityPct / 100));
    const nextInfra = Math.min(99.5, baseInfra * (1 + levers.infrastructurePct / 100));
    const nextNonMigas = Math.min(98, baseNonMigas * (1 + levers.nonMigasPct / 100));
    const nextDisaster = Math.max(35, baseDisaster * (1 + levers.disasterRiskPct / 100));

    const dConn = nextConn - baseConn;
    const dInfra = nextInfra - baseInfra;
    const dNonMigas = nextNonMigas - baseNonMigas;
    const dDisaster = nextDisaster - baseDisaster;

    const ipmFromConn = dConn * elasticities.slopeIpmPerConnectivity;
    const ipmFromInfra = dInfra * elasticities.slopeIpmPerInfra;
    const ipmFromNonMigas = dNonMigas * elasticities.slopeIpmPerNonMigas;

    const povFromConn = Math.abs(dConn * elasticities.slopePovertyPerConnectivity);
    const povFromInfra = Math.abs(dInfra * elasticities.slopePovertyPerInfra);
    const povFromDisaster = Math.abs(dDisaster * elasticities.slopePovertyPerDisaster);

    const pdrbFromConn = dConn * elasticities.slopePdrbPerConnectivity;
    const pdrbFromNonMigas = dNonMigas * elasticities.slopePdrbPerNonMigas;
    const pdrbFromDisaster = Math.abs(dDisaster) * 0.14;

    const drivers = [
      {
        id: 'conn',
        label: 'Konektivitas & Logistik',
        ipmGain: ipmFromConn,
        povDrop: povFromConn,
        pdrbGain: pdrbFromConn,
        score: ipmFromConn * 2.2 + povFromConn + pdrbFromConn * 0.25,
      },
      {
        id: 'infra',
        label: 'Internet & Listrik Dasar',
        ipmGain: ipmFromInfra,
        povDrop: povFromInfra,
        pdrbGain: 0,
        score: ipmFromInfra * 2.2 + povFromInfra,
      },
      {
        id: 'nonmigas',
        label: 'Diversifikasi Non-Migas',
        ipmGain: ipmFromNonMigas,
        povDrop: 0,
        pdrbGain: pdrbFromNonMigas,
        score: ipmFromNonMigas * 2.2 + pdrbFromNonMigas * 0.25,
      },
      {
        id: 'disaster',
        label: 'Mitigasi Risiko Bencana',
        ipmGain: 0,
        povDrop: povFromDisaster,
        pdrbGain: pdrbFromDisaster,
        score: povFromDisaster + pdrbFromDisaster * 0.25,
      },
    ];

    const totalScore = drivers.reduce((sum, d) => sum + d.score, 0);

    return {
      inputs: {
        baseConn,
        nextConn,
        baseInfra,
        nextInfra,
        baseNonMigas,
        nextNonMigas,
        baseDisaster,
        nextDisaster,
      },
      drivers: drivers
        .map((d) => ({
          ...d,
          sharePct: totalScore > 1e-6 ? Math.round((d.score / totalScore) * 100) : 0,
        }))
        .sort((a, b) => b.score - a.score),
    };
  }, [outcome, levers, year]);

  // Monolith Light Editorial ECharts: Baseline vs Simulasi + National Median Marker
  useEffect(() => {
    const chart = chartInstanceRef.current;
    if (!chart || !outcome) return;

    const { ipm, kemiskinan, konektivitas } = outcome.metrics;

    chart.setOption(
      {
        animationDuration: 320,
        grid: { left: 112, right: 64, top: 34, bottom: 26 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: '#FFFFFF',
          borderColor: '#E5E4DF',
          borderWidth: 1,
          textStyle: { color: '#111111', fontSize: 11, fontFamily: 'JetBrains Mono' },
          extraCssText: 'box-shadow: 0 10px 28px rgba(17,17,17,0.12); border-radius: 10px;',
        },
        legend: {
          top: 0,
          right: 4,
          itemWidth: 12,
          itemHeight: 8,
          itemGap: 16,
          textStyle: { color: '#52525B', fontSize: 11, fontFamily: 'Plus Jakarta Sans' },
        },
        xAxis: {
          type: 'value',
          max: 100,
          splitLine: { lineStyle: { color: '#ECEAE4', type: 'dashed' } },
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { color: '#71717A', fontFamily: 'JetBrains Mono', fontSize: 10 },
        },
        yAxis: {
          type: 'category',
          data: ['Konektivitas', 'Kemiskinan (%)', 'IPM (poin)'],
          axisLine: { lineStyle: { color: '#D6D3CB' } },
          axisTick: { show: false },
          axisLabel: {
            color: '#111111',
            fontWeight: 600,
            fontSize: 11,
            fontFamily: 'Plus Jakarta Sans',
          },
        },
        series: [
          {
            name: `Baseline ${year}`,
            type: 'bar',
            barGap: '16%',
            barMaxWidth: 16,
            itemStyle: { color: '#D6D3CB', borderRadius: [0, 4, 4, 0] },
            label: {
              show: true,
              position: 'right',
              color: '#6B6B73',
              fontFamily: 'JetBrains Mono',
              fontSize: 10,
              formatter: '{c}',
            },
            data: [
              Number(konektivitas.before.toFixed(1)),
              Number(kemiskinan.before.toFixed(2)),
              Number(ipm.before.toFixed(2)),
            ],
          },
          {
            name: 'Simulasi Intervensi',
            type: 'bar',
            barMaxWidth: 16,
            itemStyle: { color: '#B8652B', borderRadius: [0, 4, 4, 0] },
            label: {
              show: true,
              position: 'right',
              color: '#111111',
              fontWeight: 700,
              fontFamily: 'JetBrains Mono',
              fontSize: 10,
              formatter: '{c}',
            },
            data: [
              Number(konektivitas.after.toFixed(1)),
              Number(kemiskinan.after.toFixed(2)),
              Number(ipm.after.toFixed(2)),
            ],
          },
          {
            name: 'Median Nasional',
            type: 'scatter',
            symbol: 'diamond',
            symbolSize: 8,
            z: 10,
            itemStyle: { color: '#111111', borderColor: '#FFFFFF', borderWidth: 1.5 },
            data: [
              Number(nationalMedians.konektivitas.toFixed(1)),
              Number(nationalMedians.kemiskinan.toFixed(2)),
              Number(nationalMedians.ipm.toFixed(2)),
            ],
          },
        ],
      },
      true,
    );
  }, [outcome, year, nationalMedians, chartInstanceRef]);

  const setTarget = (code: string) => {
    setSearchParams({ target: code }, { replace: true });
  };

  const activePreset: 'reset' | 'moderate' | 'aggressive' | 'custom' =
    isSameLevers(levers, DEFAULT_POLICY_LEVERS)
      ? 'reset'
      : isSameLevers(levers, MODERATE_PRESET)
        ? 'moderate'
        : isSameLevers(levers, AGGRESSIVE_PRESET)
          ? 'aggressive'
          : 'custom';

  const applyPreset = (type: 'reset' | 'moderate' | 'aggressive') => {
    if (type === 'reset') {
      setLevers({ ...DEFAULT_POLICY_LEVERS });
    } else if (type === 'moderate') {
      setLevers({ ...MODERATE_PRESET });
    } else {
      setLevers({ ...AGGRESSIVE_PRESET });
    }
  };

  if (!outcome || !leverAttribution) return null;

  const { target, elasticities, metrics, quadrantBefore, quadrantAfter, quadrantShifted } =
    outcome;
  const { inputs, drivers } = leverAttribution;

  const kpiCards = [
    {
      id: 'ipm',
      label: 'Proyeksi IPM',
      value: metrics.ipm.after.toFixed(2),
      unit: 'pt',
      deltaText: `${metrics.ipm.delta >= 0 ? '+' : ''}${metrics.ipm.delta.toFixed(2)}`,
      baselineText: `Base ${metrics.ipm.before.toFixed(2)}`,
      favorable: metrics.ipm.delta > 0,
      beforePct: Math.min(100, Math.max(4, metrics.ipm.before)),
      afterPct: Math.min(100, Math.max(4, metrics.ipm.after)),
      medianPct: Math.min(100, Math.max(4, nationalMedians.ipm)),
      medianLabel: `Med ${nationalMedians.ipm.toFixed(1)}`,
    },
    {
      id: 'kemiskinan',
      label: 'Kemiskinan',
      value: `${metrics.kemiskinan.after.toFixed(2)}%`,
      unit: '',
      deltaText: `${metrics.kemiskinan.delta > 0 ? '+' : ''}${metrics.kemiskinan.delta.toFixed(2)} pp`,
      baselineText: `Base ${metrics.kemiskinan.before.toFixed(1)}%`,
      favorable: metrics.kemiskinan.delta < 0,
      beforePct: Math.min(100, Math.max(4, (metrics.kemiskinan.before / 50) * 100)),
      afterPct: Math.min(100, Math.max(4, (metrics.kemiskinan.after / 50) * 100)),
      medianPct: Math.min(100, Math.max(4, (nationalMedians.kemiskinan / 50) * 100)),
      medianLabel: `Med ${nationalMedians.kemiskinan.toFixed(1)}%`,
    },
    {
      id: 'pdrb',
      label: 'PDRB / Kapita',
      value: metrics.pdrb_per_kapita.after.toFixed(1),
      unit: 'Jt Rp',
      deltaText: `${metrics.pdrb_per_kapita.delta >= 0 ? '+' : ''}${metrics.pdrb_per_kapita.delta.toFixed(1)} Jt`,
      baselineText: `Base ${metrics.pdrb_per_kapita.before.toFixed(1)} Jt`,
      favorable: metrics.pdrb_per_kapita.delta > 0,
      beforePct: Math.min(100, Math.max(4, (metrics.pdrb_per_kapita.before / 250) * 100)),
      afterPct: Math.min(100, Math.max(4, (metrics.pdrb_per_kapita.after / 250) * 100)),
      medianPct: Math.min(100, Math.max(4, (nationalMedians.pdrb / 250) * 100)),
      medianLabel: `Med ${nationalMedians.pdrb.toFixed(0)} Jt`,
    },
    {
      id: 'rank',
      label: 'Peringkat IPM',
      value: `#${metrics.ipm.rankAfter}`,
      unit: `/${metrics.ipm.totalRegions}`,
      deltaText:
        metrics.ipm.rankDelta > 0
          ? `Naik ${metrics.ipm.rankDelta} pos`
          : metrics.ipm.rankDelta < 0
            ? `Turun ${Math.abs(metrics.ipm.rankDelta)}`
            : 'Tetap',
      baselineText: `Base #${metrics.ipm.rankBefore}`,
      favorable: metrics.ipm.rankDelta > 0,
      beforePct: Math.min(
        100,
        Math.max(4, ((metrics.ipm.totalRegions - metrics.ipm.rankBefore) / metrics.ipm.totalRegions) * 100),
      ),
      afterPct: Math.min(
        100,
        Math.max(4, ((metrics.ipm.totalRegions - metrics.ipm.rankAfter) / metrics.ipm.totalRegions) * 100),
      ),
      medianPct: 50,
      medianLabel: 'Persentil',
    },
  ];

  const quadrantOrder: QuadrantCode[] = ['LH', 'HH', 'LL', 'HL'];

  return (
    <div
      data-testid="simulator-page"
      className="min-h-[100dvh] w-full bg-[#F7F6F3] text-[#111111]"
    >
      <div className="mx-auto max-w-[1360px] space-y-5 px-4 pb-10 pt-6 sm:px-6 sm:pt-7 lg:px-8">
        {/* Monolith Editorial Masthead */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E4DF] pb-5">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B8652B]">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>SIMULATOR // WHAT-IF OLS ({elasticities.sampleSize} KAB/KOTA)</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#111111] sm:text-3xl">
              Simulator Intervensi Kebijakan Daerah
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#6B6B73]">
              Uji sensitivitas IPM, tingkat kemiskinan, PDRB per kapita, dan pergeseran peringkat
              nasional menggunakan koefisien elastisitas OLS silang tahun {year}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/region/${target.bpsCode}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111]/40 hover:bg-[#FAF9F6]"
            >
              <span>Buka Dossier</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to={`/explorer?focus=${target.bpsCode}&level=regency`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
            >
              <Globe2 className="h-3.5 w-3.5" />
              <span>Lihat di 3D</span>
            </Link>
          </div>
        </header>

        {/* Playbook Preset Notification Banner */}
        {urlPreset && !bannerDismissed && (
          <div
            role="status"
            data-testid="playbook-preset-banner"
            data-showcase-id="simulator-preset-banner"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs text-[#065F46]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#047857] text-white">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#047857]">
                  Skenario Dimuat dari Playbook {target.name}
                </span>
                <div className="font-semibold text-[#111111]">
                  {urlPreset.playbookTitle ?? 'Preset Rekomendasi Aksi Daerah'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Tutup notifikasi skenario playbook"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] bg-white text-[#047857] transition-colors hover:bg-[#D1FAE5]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Region Target Selector Bar */}
        <section
          aria-label="Pilih Wilayah Target Simulasi"
          data-showcase-id={!urlPreset || bannerDismissed ? 'simulator-preset-banner' : undefined}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E4DF] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="sim-target-select"
              className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B6B73]"
            >
              Wilayah Target
            </label>
            <select
              id="sim-target-select"
              value={target.bpsCode}
              onChange={(e) => setTarget(e.target.value)}
              className="h-9 min-w-[270px] rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] px-3 text-xs font-semibold text-[#111111] transition-colors focus:border-[#111111] focus:bg-white focus:outline-none"
            >
              {REGENCIES_DATA.map((r) => (
                <option key={r.bpsCode} value={r.bpsCode} className="bg-white text-[#111111]">
                  {r.bpsCode} · {r.name} ({r.provinceName})
                </option>
              ))}
            </select>
            <span className="hidden rounded-md border border-[#E5E4DF] bg-[#F7F6F3] px-2 py-1 font-mono text-[10px] text-[#52525B] xl:inline-block">
              {target.islandGroup} · Baseline #{metrics.ipm.rankBefore}/{metrics.ipm.totalRegions}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_TARGETS.map((qt) => {
              const active = target.bpsCode === qt.code;
              return (
                <button
                  key={qt.code}
                  type="button"
                  onClick={() => setTarget(qt.code)}
                  aria-pressed={active}
                  className={`min-h-[34px] rounded-lg border px-2.5 font-mono text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#E5E4DF] bg-white text-[#52525B] hover:border-[#111111]/40 hover:text-[#111111]'
                  }`}
                >
                  {qt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* MAIN 2-COLUMN WORKSPACE */}
        <div
          data-showcase-id="simulator-workspace-grid"
          className="grid grid-cols-1 gap-5 lg:grid-cols-12"
        >
          {/* LEFT: 4 Architectural Policy Levers */}
          <section
            aria-label="Tuas Intervensi Kebijakan"
            data-showcase-id="simulator-levers-panel"
            className="flex flex-col justify-between space-y-4 rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)] lg:col-span-5"
          >
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-[#111111]">
                    Tuas Intervensi Kebijakan
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#6B6B73]">
                    Sesuaikan skenario alokasi anggaran &amp; infrastruktur
                  </p>
                </div>

                {/* Preset Segmented Control */}
                <div className="flex items-center gap-1 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-0.5">
                  <button
                    type="button"
                    onClick={() => applyPreset('moderate')}
                    aria-pressed={activePreset === 'moderate'}
                    className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-semibold transition-colors ${
                      activePreset === 'moderate'
                        ? 'bg-[#111111] text-white shadow-sm'
                        : 'text-[#52525B] hover:text-[#111111]'
                    }`}
                  >
                    Moderat
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('aggressive')}
                    aria-pressed={activePreset === 'aggressive'}
                    className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-semibold transition-colors ${
                      activePreset === 'aggressive'
                        ? 'bg-[#B8652B] text-white shadow-sm'
                        : 'text-[#52525B] hover:text-[#111111]'
                    }`}
                  >
                    Agresif
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('reset')}
                    title="Reset semua tuas ke 0"
                    aria-label="Reset tuas simulasi"
                    className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                      activePreset === 'reset'
                        ? 'bg-white text-[#111111] shadow-sm'
                        : 'text-[#6B6B73] hover:bg-white hover:text-[#111111]'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <MonolithSlider
                  id="slider-connectivity"
                  showcaseId="simulator-slider-conn"
                  label="Investasi Konektivitas & Logistik"
                  valueLabel={`+${levers.connectivityPct}%`}
                  beforeAfterHint={`Indeks ${inputs.baseConn.toFixed(1)} → ${inputs.nextConn.toFixed(1)}`}
                  elasticityNote={`β = ${elasticities.slopeIpmPerConnectivity.toFixed(3)} IPM/pt`}
                  min={0}
                  max={40}
                  value={levers.connectivityPct}
                  minLabel="0%"
                  maxLabel="+40%"
                  accent="obsidian"
                  onChange={(v) => setLevers((l) => ({ ...l, connectivityPct: v }))}
                />

                <MonolithSlider
                  id="slider-infra"
                  showcaseId="simulator-slider-net"
                  label="Akselerasi Akses Internet & Listrik"
                  valueLabel={`+${levers.infrastructurePct}%`}
                  beforeAfterHint={`Akses ${inputs.baseInfra.toFixed(1)}% → ${inputs.nextInfra.toFixed(1)}%`}
                  elasticityNote={`β = ${elasticities.slopeIpmPerInfra.toFixed(3)} IPM/pt`}
                  min={0}
                  max={35}
                  value={levers.infrastructurePct}
                  minLabel="0%"
                  maxLabel="+35%"
                  accent="terracotta"
                  onChange={(v) => setLevers((l) => ({ ...l, infrastructurePct: v }))}
                />

                <MonolithSlider
                  id="slider-nonmigas"
                  showcaseId="simulator-slider-nonmigas"
                  label="Diversifikasi Ekonomi Non-Migas & UMKM"
                  valueLabel={`+${levers.nonMigasPct}%`}
                  beforeAfterHint={`Porsi ${inputs.baseNonMigas.toFixed(1)}% → ${inputs.nextNonMigas.toFixed(1)}%`}
                  elasticityNote={`β = ${elasticities.slopeIpmPerNonMigas.toFixed(3)} IPM/pt`}
                  min={0}
                  max={30}
                  value={levers.nonMigasPct}
                  minLabel="0%"
                  maxLabel="+30%"
                  accent="obsidian"
                  onChange={(v) => setLevers((l) => ({ ...l, nonMigasPct: v }))}
                />

                <MonolithSlider
                  id="slider-disaster"
                  showcaseId="simulator-slider-disaster"
                  label="Mitigasi Risiko Bencana (IRBI)"
                  valueLabel={`${levers.disasterRiskPct}%`}
                  beforeAfterHint={`Skor IRBI ${inputs.baseDisaster.toFixed(0)} → ${inputs.nextDisaster.toFixed(0)}`}
                  elasticityNote="Menekan kerentanan kemiskinan"
                  min={-30}
                  max={0}
                  value={levers.disasterRiskPct}
                  minLabel="−30% (Tangguh)"
                  maxLabel="0%"
                  reverseFill
                  accent="terracotta"
                  onChange={(v) => setLevers((l) => ({ ...l, disasterRiskPct: v }))}
                />
              </div>
            </div>

            {/* High-Contrast Methodology Disclosure */}
            <div className="rounded-xl border border-[#E5E4DF] border-l-2 border-l-[#B8652B] bg-[#F7F6F3] p-3.5 text-[11px] leading-relaxed text-[#52525B]">
              <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#9A4E1C]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B8652B]" />
                <span>Catatan Metodologi Transparan</span>
              </div>
              Estimasi menggunakan regresi OLS silang {elasticities.sampleSize} kabupaten/kota
              dengan faktor redaman multikolinearitas konservatif (0,42×) untuk eksplorasi
              sensitivitas kebijakan — bukan proyeksi kausal resmi BPS/Bappenas.
            </div>
          </section>

          {/* RIGHT: Impact KPIs + Visual Quadrant Matrix + ECharts + Attribution Breakdown */}
          <section className="space-y-4 lg:col-span-7">
            {/* 4 Executive KPI Cards with Baseline -> Simulated Gauges */}
            <div
              data-showcase-id="simulator-kpi-grid"
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              {kpiCards.map((card) => (
                <div
                  key={card.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E5E4DF] bg-white p-3.5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
                >
                  <div>
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B6B73]">
                      {card.label}
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-1 font-mono text-xl font-bold tracking-tight text-[#111111] tabular-nums">
                      <span>{card.value}</span>
                      {card.unit && (
                        <span className="text-[10px] font-medium text-[#71717A]">
                          {card.unit}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-1.5">
                    {/* Dual-Layer Mini Gauge (Baseline Stone + Simulated Terracotta + Median Tick) */}
                    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[#ECEAE4]">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-[#C7C3B8]"
                        style={{ width: `${card.beforePct}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-[#B8652B] transition-all duration-200"
                        style={{ width: `${card.afterPct}%` }}
                      />
                      <div
                        title={card.medianLabel}
                        className="absolute inset-y-0 w-[1.5px] bg-[#111111]"
                        style={{ left: `${card.medianPct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-1 font-mono text-[10px] tabular-nums">
                      <span
                        className={`inline-flex items-center gap-0.5 font-semibold ${
                          card.favorable ? 'text-emerald-700' : 'text-[#6B6B73]'
                        }`}
                      >
                        {card.favorable &&
                          (card.id === 'kemiskinan' ? (
                            <ArrowDownRight className="h-3 w-3" />
                          ) : (
                            <ArrowUpRight className="h-3 w-3" />
                          ))}
                        {card.deltaText}
                      </span>
                      <span className="truncate text-[9px] text-[#71717A]">
                        {card.baselineText}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Strategic Quadrant Shift + Mini 2x2 Quadrant Matrix */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E4DF] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B6B73]">
                  <Layers className="h-3.5 w-3.5 text-[#B8652B]" />
                  <span>Pergeseran Kuadran Strategis (PDRB × Konektivitas)</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-[#E5E4DF] bg-[#F7F6F3] px-2 py-0.5 font-mono text-xs font-bold text-[#52525B]">
                    {quadrantBefore}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#8A8A94]" />
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                      quadrantShifted
                        ? 'bg-[#B8652B] text-white'
                        : 'bg-[#111111] text-white'
                    }`}
                  >
                    {quadrantAfter}
                  </span>
                  <span className="text-xs font-semibold text-[#111111]">
                    {QUADRANT_META[quadrantAfter].title}
                  </span>
                  {quadrantShifted ? (
                    <span className="rounded border border-emerald-700/30 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                      Lompatan Kuadran Tercapai
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] text-[#71717A]">
                      · Penguatan dalam kuadran {quadrantBefore}
                    </span>
                  )}
                </div>
                <div className="mt-1 font-mono text-[10px] text-[#6B6B73] tabular-nums">
                  Peringkat IPM Nasional: #{metrics.ipm.rankBefore} → #{metrics.ipm.rankAfter} /{' '}
                  {metrics.ipm.totalRegions} · Konektivitas {metrics.konektivitas.before.toFixed(1)}{' '}
                  → {metrics.konektivitas.after.toFixed(1)}
                </div>
              </div>

              {/* Visual 2x2 Quadrant Matrix Thumbnail */}
              <div
                aria-label="Matriks posisi kuadran"
                className="grid shrink-0 grid-cols-2 gap-1 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-1.5"
              >
                {quadrantOrder.map((q) => {
                  const isAfter = quadrantAfter === q;
                  const isBeforeOnly = quadrantBefore === q && !isAfter;
                  return (
                    <div
                      key={q}
                      title={`${q}: ${QUADRANT_META[q].title} (${QUADRANT_META[q].desc})`}
                      className={`flex h-7 w-10 items-center justify-center rounded font-mono text-[10px] font-bold transition-colors ${
                        isAfter
                          ? 'bg-[#111111] text-white shadow-sm'
                          : isBeforeOnly
                            ? 'border border-[#B8652B] bg-[#B8652B]/15 text-[#9A4E1C]'
                            : 'border border-[#E5E4DF] bg-white text-[#8A8A94]'
                      }`}
                    >
                      {q}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ECharts Comparison Chart (Monolith Light Editorial) */}
            <div
              data-showcase-id="simulator-comparison-chart"
              className="rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-[#111111]">
                  <TrendingUp className="h-4 w-4 text-[#B8652B]" />
                  <span>Perbandingan Baseline vs Simulasi ({target.name})</span>
                </div>
                <span className="font-mono text-[10px] text-[#6B6B73]">
                  Skala 0–100 · ◆ = Median Nasional
                </span>
              </div>
              <div ref={chartRef} className="h-[228px] w-full" />
            </div>

            {/* Monolith Per-Lever Impact Attribution Breakdown (Matching Monolith Channel Bars) */}
            <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#111111]">
                    Atribusi Dampak per Tuas Kebijakan
                  </h3>
                  <p className="text-[11px] text-[#6B6B73]">
                    Porsi kontribusi tiap intervensi terhadap penguatan IPM, penurunan kemiskinan, &amp; PDRB
                  </p>
                </div>
                <span className="rounded-md border border-[#E5E4DF] bg-[#F7F6F3] px-2 py-0.5 font-mono text-[10px] font-medium text-[#52525B]">
                  OLS 0,42× damped
                </span>
              </div>

              <div className="space-y-3">
                {drivers.map((d) => (
                  <div key={d.id} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#111111]">{d.label}</span>
                      <div className="flex shrink-0 items-center gap-2.5 font-mono text-[11px] tabular-nums">
                        {d.ipmGain > 0.005 && (
                          <span className="text-emerald-700">
                            +{d.ipmGain.toFixed(2)} IPM
                          </span>
                        )}
                        {d.povDrop > 0.005 && (
                          <span className="text-[#9A4E1C]">
                            −{d.povDrop.toFixed(2)} pp Miskin
                          </span>
                        )}
                        {d.pdrbGain > 0.05 && (
                          <span className="text-[#52525B]">
                            +{d.pdrbGain.toFixed(1)} Jt
                          </span>
                        )}
                        <span className="min-w-[34px] text-right font-bold text-[#111111]">
                          {d.sharePct}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ECEAE4]">
                      <div
                        className="h-full rounded-full bg-[#B8652B] transition-all duration-200"
                        style={{ width: `${Math.max(d.sharePct > 0 ? 4 : 0, d.sharePct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default SimulatorPage;
