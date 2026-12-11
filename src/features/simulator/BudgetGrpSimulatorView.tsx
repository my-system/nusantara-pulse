import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { EChartsCoreOption } from 'echarts/core';
import {
  ArrowUpRight,
  BookmarkPlus,
  Check,
  Download,
  ImageDown,
  Link2,
  Lock,
  LockOpen,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import { PROVINCES_DATA } from '../../data/provincesSeed';
import {
  BUDGET_STRATEGY_PRESETS,
  simulateFiveYearBudgetPolicy,
  type BudgetSimulationResult,
} from '../../engine/budgetPolicyEngine';
import { EChartsPanel } from '../intelligence/EChartsPanel';
import { triggerCsvDownload } from '../../utils/bpsCsvExport';
import { downloadDataUrl } from '../../utils/chartPngExport';
import {
  buildBudgetProjectionCsv,
  buildBudgetProjectionCsvFilename,
  buildBudgetShareQuery,
  loadSavedBudgetScenarios,
  parseBudgetShareParams,
  saveBudgetScenarios,
  type SavedBudgetScenario,
} from '../../utils/scenarioShareUtils';

interface BudgetGrpSimulatorViewProps {
  targetCode: string;
}

function roundQuarter(val: number): number {
  return Math.round(val * 4) / 4;
}

export function BudgetGrpSimulatorView({ targetCode }: BudgetGrpSimulatorViewProps) {
  const [searchParams] = useSearchParams();
  const initialUrlShare = useMemo(
    () => parseBudgetShareParams(searchParams.toString()),
    // Only hydrate initial slider values from the URL on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const initLog = initialUrlShare.logisticsBudget ?? 3.0;
  const initHum = initialUrlShare.humanDevBudget ?? 3.0;

  const [envelopeLocked, setEnvelopeLocked] = useState<boolean>(
    initialUrlShare.envelopeLocked ?? true,
  );
  const [totalEnvelope, setTotalEnvelope] = useState<number>(
    roundQuarter(Math.min(40, initLog + initHum)),
  );
  const [logisticsBudget, setLogisticsBudget] = useState<number>(initLog);
  const [humanDevBudget, setHumanDevBudget] = useState<number>(initHum);
  const [savedScenarios, setSavedScenarios] = useState<SavedBudgetScenario[]>(() =>
    loadSavedBudgetScenarios(),
  );
  const [overlayScenarioId, setOverlayScenarioId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const trajectoryExporterRef = useRef<(() => string | null) | null>(null);
  const handleRegisterTrajectoryExport = useCallback(
    (exporter: (() => string | null) | null) => {
      trajectoryExporterRef.current = exporter;
    },
    [],
  );

  useEffect(() => {
    saveBudgetScenarios(savedScenarios);
  }, [savedScenarios]);

  const isProvince = useMemo(
    () => PROVINCES_DATA.some((p) => p.bpsCode === targetCode),
    [targetCode],
  );

  const activeRecords = isProvince ? PROVINCES_DATA : REGENCIES_DATA;

  const result: BudgetSimulationResult | null = useMemo(
    () =>
      simulateFiveYearBudgetPolicy(activeRecords, targetCode, {
        logisticsBudgetTrillion: logisticsBudget,
        humanDevBudgetTrillion: humanDevBudget,
      }),
    [activeRecords, targetCode, logisticsBudget, humanDevBudget],
  );

  const regionSavedScenarios = useMemo(
    () => savedScenarios.filter((s) => s.regionCode === targetCode),
    [savedScenarios, targetCode],
  );

  const activeOverlayScenario = useMemo(
    () =>
      regionSavedScenarios.find((s) => s.id === overlayScenarioId) ??
      regionSavedScenarios[0] ??
      null,
    [regionSavedScenarios, overlayScenarioId],
  );

  const activeOverlayYearlyGrp = useMemo<number[] | null>(() => {
    if (!activeOverlayScenario) return null;
    const sim = simulateFiveYearBudgetPolicy(activeRecords, activeOverlayScenario.regionCode, {
      logisticsBudgetTrillion: activeOverlayScenario.logisticsBudget,
      humanDevBudgetTrillion: activeOverlayScenario.humanDevBudget,
    });
    return sim ? sim.yearly.map((y) => y.simulatedGrp) : null;
  }, [activeOverlayScenario, activeRecords]);

  const handleTotalEnvelopeChange = (nextTotal: number) => {
    const clamped = Math.max(0, Math.min(20, roundQuarter(nextTotal)));
    const currentTotal = logisticsBudget + humanDevBudget;
    const ratio = currentTotal > 0.01 ? logisticsBudget / currentTotal : 0.5;
    const nextLog = roundQuarter(clamped * ratio);
    const nextHum = roundQuarter(Math.max(0, clamped - nextLog));
    setTotalEnvelope(clamped);
    setLogisticsBudget(nextLog);
    setHumanDevBudget(nextHum);
  };

  const handleLogisticsChange = (nextLogRaw: number) => {
    const maxAllowed = envelopeLocked ? totalEnvelope : 20;
    const nextLog = Math.max(0, Math.min(maxAllowed, roundQuarter(nextLogRaw)));
    setLogisticsBudget(nextLog);
    if (envelopeLocked) {
      setHumanDevBudget(roundQuarter(Math.max(0, totalEnvelope - nextLog)));
    } else {
      setTotalEnvelope(roundQuarter(Math.min(40, nextLog + humanDevBudget)));
    }
  };

  const handleHumanDevChange = (nextHumRaw: number) => {
    const maxAllowed = envelopeLocked ? totalEnvelope : 20;
    const nextHum = Math.max(0, Math.min(maxAllowed, roundQuarter(nextHumRaw)));
    setHumanDevBudget(nextHum);
    if (envelopeLocked) {
      setLogisticsBudget(roundQuarter(Math.max(0, totalEnvelope - nextHum)));
    } else {
      setTotalEnvelope(roundQuarter(Math.min(40, logisticsBudget + nextHum)));
    }
  };

  const handleApplyPreset = (
    logisticsSharePct: number,
    recommendedTotal?: number,
  ) => {
    const baseTotal =
      recommendedTotal ?? (totalEnvelope > 0.25 ? totalEnvelope : 6.0);
    const nextLog = roundQuarter((baseTotal * logisticsSharePct) / 100);
    const nextHum = roundQuarter(Math.max(0, baseTotal - nextLog));
    setTotalEnvelope(roundQuarter(nextLog + nextHum));
    setLogisticsBudget(nextLog);
    setHumanDevBudget(nextHum);
  };

  const handleResetBaseline = () => {
    setEnvelopeLocked(false);
    setTotalEnvelope(0);
    setLogisticsBudget(0);
    setHumanDevBudget(0);
  };

  const handleSaveScenario = () => {
    if (!result) return;
    const id = `scen-${Date.now()}`;
    const entry: SavedBudgetScenario = {
      id,
      label: `Rp ${result.totalBudgetTrillion.toFixed(1)}T (${Math.round(result.logisticsSharePct)}/${Math.round(result.humanDevSharePct)})`,
      regionCode: result.region.bpsCode,
      regionName: result.region.name,
      logisticsBudget: result.input.logisticsBudgetTrillion,
      humanDevBudget: result.input.humanDevBudgetTrillion,
      projectedGrp2030: result.projectedGrp2030,
      projected5YrGrowthPct: result.projected5YrGrowthPct,
      cagrPct: result.projectedCagrPct,
      ipm2030: result.projectedIpm2030,
    };
    setSavedScenarios((prev) => [entry, ...prev].slice(0, 12));
    setOverlayScenarioId(id);
  };

  const handleDeleteScenario = (id: string) => {
    setSavedScenarios((prev) => prev.filter((s) => s.id !== id));
    if (overlayScenarioId === id) {
      setOverlayScenarioId(null);
    }
  };

  const handleCopyShareLink = async () => {
    const query = buildBudgetShareQuery({
      targetCode,
      logisticsBudget,
      humanDevBudget,
      envelopeLocked,
    });
    const shareUrl = `${window.location.origin}/simulator${query}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      window.history.replaceState(null, '', `/simulator${query}`);
    } catch {
      window.history.replaceState(null, '', `/simulator${query}`);
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleDownloadCsv = () => {
    if (!result) return;
    const csv = buildBudgetProjectionCsv(result);
    const filename = buildBudgetProjectionCsvFilename(result);
    triggerCsvDownload(csv, filename);
  };

  const handleExportTrajectoryPng = () => {
    if (!result) return;
    const dataUrl = trajectoryExporterRef.current?.();
    if (!dataUrl) return;
    const slug = result.region.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36);
    downloadDataUrl(dataUrl, `proyeksi-pdrb-5th-${result.region.bpsCode}-${slug}.png`);
  };

  const trajectoryOption = useMemo<EChartsCoreOption>(() => {
    if (!result) return {};
    const years = result.yearly.map((y) => String(y.year));
    const baselineSeries = result.yearly.map((y) => y.baselineGrp);
    const simulatedSeries = result.yearly.map((y) => y.simulatedGrp);

    const allValues = [
      ...baselineSeries,
      ...simulatedSeries,
      ...(activeOverlayYearlyGrp ?? []),
    ];
    const minVal = Math.min(...allValues);
    const maxVal = Math.max(...allValues);
    const pad = Math.max(2, (maxVal - minVal) * 0.18);

    const legendItems = ['Baseline BPS (2025–2030)', 'Lintasan Simulasi Kebijakan'];
    const seriesList: Array<Record<string, unknown>> = [
      {
        name: 'Baseline BPS (2025–2030)',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        data: baselineSeries,
        lineStyle: { color: '#71717A', width: 2, type: 'dashed' },
        itemStyle: { color: '#71717A' },
      },
      {
        name: 'Lintasan Simulasi Kebijakan',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        data: simulatedSeries,
        lineStyle: { color: '#B8652B', width: 3 },
        itemStyle: { color: '#B8652B', borderColor: '#FFFFFF', borderWidth: 1.5 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(184, 101, 43, 0.22)' },
              { offset: 1, color: 'rgba(184, 101, 43, 0.02)' },
            ],
          },
        },
      },
    ];

    if (activeOverlayScenario && activeOverlayYearlyGrp) {
      const overlayName = `Pembanding: ${activeOverlayScenario.label}`;
      legendItems.push(overlayName);
      seriesList.push({
        name: overlayName,
        type: 'line',
        smooth: true,
        symbol: 'diamond',
        symbolSize: 6,
        data: activeOverlayYearlyGrp,
        lineStyle: { color: '#0F766E', width: 2, type: 'dotted' },
        itemStyle: { color: '#0F766E' },
      });
    }

    return {
      animationDuration: 280,
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#111111',
        borderColor: '#27272A',
        textStyle: { color: '#FFFFFF', fontSize: 12 },
        valueFormatter: (val: unknown) => `Rp ${Number(val).toFixed(2)} Jt`,
      },
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 14,
        itemHeight: 8,
        itemGap: 16,
        textStyle: { color: '#3F3F46', fontSize: 11 },
        data: legendItems,
      },
      grid: {
        top: 46,
        left: 60,
        right: 22,
        bottom: 28,
      },
      xAxis: {
        type: 'category',
        data: years,
        boundaryGap: false,
        axisLine: { lineStyle: { color: '#DCDAD3' } },
        axisLabel: { color: '#3F3F46', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      yAxis: {
        type: 'value',
        name: 'Rp Jt / kapita',
        min: Math.max(0, Math.floor(minVal - pad)),
        max: Math.ceil(maxVal + pad),
        nameTextStyle: { color: '#71717A', fontSize: 10 },
        axisLabel: { color: '#52525B', fontSize: 10, fontFamily: 'JetBrains Mono' },
        splitLine: { lineStyle: { color: '#F0EFEA', type: 'dashed' } },
      },
      series: seriesList,
    };
  }, [result, activeOverlayScenario, activeOverlayYearlyGrp]);

  const decompositionOption = useMemo<EChartsCoreOption>(() => {
    if (!result) return {};
    const forecastYears = result.yearly.slice(1);
    return {
      animationDuration: 260,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#111111',
        borderColor: '#27272A',
        textStyle: { color: '#FFFFFF', fontSize: 12 },
        valueFormatter: (val: unknown) => `+Rp ${Number(val).toFixed(2)} Jt`,
      },
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 12,
        itemHeight: 8,
        itemGap: 14,
        textStyle: { color: '#3F3F46', fontSize: 11 },
        data: ['Logistik', 'Pembangunan Manusia', 'Sinergi Lintas Sektor'],
      },
      grid: {
        top: 42,
        left: 56,
        right: 18,
        bottom: 26,
      },
      xAxis: {
        type: 'category',
        data: forecastYears.map((y) => String(y.year)),
        axisLine: { lineStyle: { color: '#DCDAD3' } },
        axisLabel: { color: '#3F3F46', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      yAxis: {
        type: 'value',
        name: '+Rp Jt',
        nameTextStyle: { color: '#71717A', fontSize: 10 },
        axisLabel: { color: '#52525B', fontSize: 10, fontFamily: 'JetBrains Mono' },
        splitLine: { lineStyle: { color: '#F0EFEA', type: 'dashed' } },
      },
      series: [
        {
          name: 'Logistik',
          type: 'bar',
          stack: 'gain',
          barMaxWidth: 28,
          itemStyle: { color: '#111111' },
          data: forecastYears.map((y) => y.logisticsGainGrp),
        },
        {
          name: 'Pembangunan Manusia',
          type: 'bar',
          stack: 'gain',
          barMaxWidth: 28,
          itemStyle: { color: '#B8652B' },
          data: forecastYears.map((y) => y.humanDevGainGrp),
        },
        {
          name: 'Sinergi Lintas Sektor',
          type: 'bar',
          stack: 'gain',
          barMaxWidth: 28,
          itemStyle: { color: '#0F766E', borderRadius: [4, 4, 0, 0] },
          data: forecastYears.map((y) => y.synergyGainGrp),
        },
      ],
    };
  }, [result]);

  if (!result) return null;

  const logBarPct = result.totalBudgetTrillion > 0 ? result.logisticsSharePct : 50;
  const humBarPct = result.totalBudgetTrillion > 0 ? result.humanDevSharePct : 50;

  return (
    <div data-testid="budget-grp-simulator-view" className="space-y-5">
      {/* 4-Column Executive KPI Summary Strip */}
      <section
        aria-label="Ringkasan Proyeksi PDRB per Kapita 5 Tahun"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Proyeksi PDRB / Kapita 2030
          </div>
          <div
            data-testid="budget-kpi-grp2030"
            className="mt-1.5 font-display text-2xl font-bold text-[#111111] tabular-nums"
          >
            Rp {result.projectedGrp2030.toFixed(1)} Jt
          </div>
          <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
            <span
              className={
                result.policyGrpGain2030 > 0
                  ? 'font-semibold text-[#0F766E]'
                  : 'text-[#71717A]'
              }
            >
              +{result.policyGrpGain2030.toFixed(1)} Jt tambahan
            </span>
            <span className="text-[#A1A1AA]">·</span>
            <span className="text-[#71717A]">Base Rp {result.baselineGrp2030.toFixed(1)} Jt</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Pertumbuhan PDRB 5 Tahun (2025–2030)
          </div>
          <div
            data-testid="budget-kpi-growth5yr"
            className="mt-1.5 font-display text-2xl font-bold text-[#B8652B] tabular-nums"
          >
            +{result.projected5YrGrowthPct.toFixed(1)}%
          </div>
          <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
            <span className="font-semibold text-[#111111]">
              CAGR {result.projectedCagrPct.toFixed(2)}%/thn
            </span>
            <span className="text-[#A1A1AA]">·</span>
            <span className="text-[#0F766E]">+{result.policyGrowthBonusPp.toFixed(1)} pp vs base</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Anggaran 5 Tahun &amp; Imbal Hasil Fiskal
          </div>
          <div
            data-testid="budget-kpi-total"
            className="mt-1.5 font-display text-2xl font-bold text-[#111111] tabular-nums"
          >
            Rp {result.totalBudgetTrillion.toFixed(2)} T
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#52525B] tabular-nums">
            +{result.grpGainPerTrillion.toFixed(2)} Jt / Rp 1T · {result.fiscalMultiplierIndex.toFixed(2)}× efek
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Proyeksi IPM 2030 &amp; Kemiskinan
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#111111] tabular-nums">
            {result.projectedIpm2030.toFixed(2)} poin
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#52525B] tabular-nums">
            <span className="font-semibold text-[#0F766E]">+{result.ipmGain2030.toFixed(2)} IPM</span>
            <span className="mx-1 text-[#A1A1AA]">·</span>
            <span>Kemiskinan −{result.povertyDropPp.toFixed(2)} pp</span>
          </div>
        </div>
      </section>

      {/* Main 2-Column Interactive Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT: Budget Allocation Controls */}
        <section
          aria-label="Kontrol Alokasi Anggaran Daerah"
          className="flex flex-col justify-between space-y-4 rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-5"
        >
          <div className="space-y-4">
            {/* Header + Envelope Lock Toggle */}
            <div className="flex items-start justify-between gap-3 border-b border-[#ECEAE4] pb-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-sm font-bold text-[#111111]">
                  Kontrol Alokasi Anggaran 5 Tahun
                </h2>
                <p className="mt-0.5 text-xs text-[#52525B]">
                  Atur porsi Logistik &amp; Pembangunan Manusia untuk {result.region.name}
                </p>
              </div>
              <button
                type="button"
                data-testid="budget-lock-toggle"
                aria-pressed={envelopeLocked}
                onClick={() => setEnvelopeLocked((v) => !v)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 font-mono text-[11px] font-semibold transition-colors ${
                  envelopeLocked
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : 'border-[#DCDAD3] bg-[#F7F6F3] text-[#3F3F46] hover:border-[#111111]'
                }`}
              >
                {envelopeLocked ? <Lock className="h-3 w-3" /> : <LockOpen className="h-3 w-3" />}
                <span>{envelopeLocked ? 'Pagu Tetap' : 'Belanja Bebas'}</span>
              </button>
            </div>

            {/* Strategy Presets */}
            <div>
              <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                Preset Strategi Alokasi
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {BUDGET_STRATEGY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`budget-preset-${preset.id}`}
                    title={preset.description}
                    onClick={() =>
                      handleApplyPreset(
                        preset.logisticsSharePct,
                        preset.recommendedTotalTrillion,
                      )
                    }
                    className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-2.5 py-2 text-left text-[11px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
                  >
                    {preset.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Allocation Split Visual Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                <span className="font-semibold text-[#111111]">
                  Logistik {result.logisticsSharePct.toFixed(0)}% (Rp {logisticsBudget.toFixed(2)} T)
                </span>
                <span className="font-semibold text-[#B8652B]">
                  SDM/IPM {result.humanDevSharePct.toFixed(0)}% (Rp {humanDevBudget.toFixed(2)} T)
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#ECEAE4]">
                <div
                  className="h-full bg-[#111111] transition-all duration-150"
                  style={{ width: `${logBarPct}%` }}
                />
                <div
                  className="h-full bg-[#B8652B] transition-all duration-150"
                  style={{ width: `${humBarPct}%` }}
                />
              </div>
            </div>

            {/* Slider 1: Total 5-Year Budget Envelope */}
            <div className="rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-total-envelope"
                  className="text-xs font-semibold text-[#111111]"
                >
                  Total Pagu Anggaran Kebijakan 5 Tahun
                </label>
                <span className="font-mono text-xs font-bold text-[#111111] tabular-nums">
                  Rp {result.totalBudgetTrillion.toFixed(2)} T
                </span>
              </div>
              <input
                id="slider-total-envelope"
                data-testid="slider-total-envelope"
                type="range"
                min={0}
                max={20}
                step={0.5}
                value={Math.min(20, result.totalBudgetTrillion)}
                onChange={(e) => handleTotalEnvelopeChange(Number(e.target.value))}
                className="mt-2.5 h-2 w-full cursor-pointer accent-[#111111]"
              />
              <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#71717A] tabular-nums">
                <span>Rp 0 T (Baseline)</span>
                <span>{envelopeLocked ? 'Menjaga rasio porsi otomatis' : 'Skala kedua sektor'}</span>
                <span>Rp 20 T</span>
              </div>
            </div>

            {/* Slider 2: Logistics Infrastructure Budget */}
            <div className="rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <label
                    htmlFor="slider-logistics-budget"
                    className="block text-xs font-semibold text-[#111111]"
                  >
                    Infrastruktur Logistik &amp; Konektivitas
                  </label>
                  <span className="text-[11px] text-[#52525B]">
                    Jalan, pelabuhan, simpul angkutan · Dorongan cepat Tahun 1–3
                  </span>
                </div>
                <span className="shrink-0 font-mono text-xs font-bold text-[#111111] tabular-nums">
                  Rp {logisticsBudget.toFixed(2)} T
                </span>
              </div>
              <input
                id="slider-logistics-budget"
                data-testid="slider-logistics-budget"
                type="range"
                min={0}
                max={envelopeLocked ? Math.max(0.25, totalEnvelope) : 20}
                step={0.25}
                value={logisticsBudget}
                onChange={(e) => handleLogisticsChange(Number(e.target.value))}
                className="mt-2.5 h-2 w-full cursor-pointer accent-[#111111]"
              />
              <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#71717A] tabular-nums">
                <span>Rp 0 T</span>
                <span>Bobot struktural ×{result.logisticsStructuralWeight.toFixed(2)}</span>
                <span>Rp {(envelopeLocked ? totalEnvelope : 20).toFixed(1)} T</span>
              </div>
            </div>

            {/* Slider 3: Human Development Budget */}
            <div className="rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <label
                    htmlFor="slider-humandev-budget"
                    className="block text-xs font-semibold text-[#111111]"
                  >
                    Pembangunan Manusia (Pendidikan, Kesehatan &amp; Vokasi)
                  </label>
                  <span className="text-[11px] text-[#52525B]">
                    Talenta vokasi, sekolah &amp; puskesmas · Majemuk Tahun 3–5 + IPM
                  </span>
                </div>
                <span className="shrink-0 font-mono text-xs font-bold text-[#B8652B] tabular-nums">
                  Rp {humanDevBudget.toFixed(2)} T
                </span>
              </div>
              <input
                id="slider-humandev-budget"
                data-testid="slider-humandev-budget"
                type="range"
                min={0}
                max={envelopeLocked ? Math.max(0.25, totalEnvelope) : 20}
                step={0.25}
                value={humanDevBudget}
                onChange={(e) => handleHumanDevChange(Number(e.target.value))}
                className="mt-2.5 h-2 w-full cursor-pointer accent-[#B8652B]"
              />
              <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#71717A] tabular-nums">
                <span>Rp 0 T</span>
                <span>Bobot struktural ×{result.humanDevStructuralWeight.toFixed(2)}</span>
                <span>Rp {(envelopeLocked ? totalEnvelope : 20).toFixed(1)} T</span>
              </div>
            </div>

            {/* Optimal Split + Save + Share + Reset Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                data-testid="budget-save-scenario-btn"
                onClick={handleSaveScenario}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#B8652B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#9F5421]"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>Simpan Skenario</span>
              </button>

              <button
                type="button"
                data-testid="budget-apply-optimal-btn"
                onClick={() =>
                  handleApplyPreset(result.optimalSplit.logisticsSharePct)
                }
                className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#111111] bg-white px-3 text-xs font-semibold text-[#111111] transition-colors hover:bg-[#FAF9F6]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#B8652B]" />
                <span>
                  Optimal {result.optimalSplit.logisticsSharePct}/
                  {result.optimalSplit.humanDevSharePct}
                </span>
              </button>

              <button
                type="button"
                data-testid="budget-share-link-btn"
                onClick={handleCopyShareLink}
                title="Salin tautan skenario agar bisa dibuka langsung dengan parameter yang sama"
                className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCDAD3] bg-white px-2.5 text-xs font-semibold text-[#3F3F46] transition-colors hover:border-[#111111] hover:text-[#111111]"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                    <span className="text-[#0F766E]">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    <span>Salin Tautan</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="budget-reset-btn"
                onClick={handleResetBaseline}
                title="Reset kedua anggaran ke Rp 0 T (baseline)"
                aria-label="Reset alokasi anggaran ke nol"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCDAD3] bg-white text-[#52525B] hover:border-[#111111] hover:text-[#111111]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Policy Verdict */}
          <div className="rounded-lg border border-[#ECEAE4] bg-[#F7F6F3] p-3.5 text-xs leading-relaxed text-[#3F3F46]">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8652B]">
              Wawasan Alokasi Struktural
            </div>
            <p className="mt-1">{result.policyVerdict}</p>
          </div>
        </section>

        {/* RIGHT: 5-Year Trajectory Chart + Annual Decomposition Chart */}
        <section className="space-y-4 lg:col-span-7">
          {/* Chart 1: 5-Year GRP per Capita Trajectory */}
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <TrendingUp className="h-4 w-4 shrink-0 text-[#B8652B]" />
                <h3 className="truncate font-display text-sm font-bold text-[#111111]">
                  Proyeksi PDRB per Kapita 5 Tahun (2025–2030 · {result.region.name})
                </h3>
              </div>
              <div className="flex shrink-0 items-center gap-2.5">
                <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                  Base 2025: Rp {result.grp2025.toFixed(1)} Jt
                </span>
                <button
                  type="button"
                  data-testid="budget-export-png-btn"
                  onClick={handleExportTrajectoryPng}
                  className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-[#E5E4DF] bg-[#FAF9F6] px-2 text-[11px] font-semibold text-[#3F3F46] transition-colors hover:border-[#111111] hover:bg-white hover:text-[#111111]"
                >
                  <ImageDown className="h-3.5 w-3.5" />
                  <span>Unduh PNG</span>
                </button>
              </div>
            </div>

            <EChartsPanel
              option={trajectoryOption}
              height={285}
              testId="budget-trajectory-chart"
              onRegisterExport={handleRegisterTrajectoryExport}
              ariaLabel={`Kurva proyeksi PDRB per kapita 2025 hingga 2030 untuk ${result.region.name}`}
            />
          </div>

          {/* Chart 2: Annual Uplift Attribution */}
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#111111]">
                  Tambahan PDRB Tahunan per Kanal Investasi (2026–2030)
                </h3>
                <p className="text-[11px] text-[#71717A]">
                  Memperlihatkan akselerasi awal logistik vs efek majemuk SDM dan sinergi lintas sektor
                </p>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#0F766E] tabular-nums">
                Dampak 2030: +Rp {result.policyGrpGain2030.toFixed(2)} Jt
              </span>
            </div>

            <EChartsPanel
              option={decompositionOption}
              height={215}
              testId="budget-decomposition-chart"
              ariaLabel={`Rincian tambahan PDRB per kapita tahunan dari logistik, pembangunan manusia, dan sinergi untuk ${result.region.name}`}
            />
          </div>
        </section>
      </div>

      {/* Bottom Row: Year-by-Year Ledger + Saved Scenarios Comparison */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Year-by-Year Projection Matrix */}
        <section className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#111111]">
                Tabel Proyeksi Tahunan 5 Tahun (2025–2030)
              </h3>
              <p className="text-xs text-[#71717A]">
                Perbandingan PDRB per kapita baseline vs simulasi (Rp Juta) dan lintasan IPM
              </p>
            </div>
            <button
              type="button"
              data-testid="budget-export-csv-btn"
              onClick={handleDownloadCsv}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCDAD3] bg-[#FAF9F6] px-2.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#ECEAE4] font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                  <th className="py-2 pr-3 font-semibold">Tahun</th>
                  <th className="py-2 pr-3 text-right font-semibold">PDRB Base</th>
                  <th className="py-2 pr-3 text-right font-semibold">PDRB Simulasi</th>
                  <th className="py-2 pr-3 text-right font-semibold">Logistik</th>
                  <th className="py-2 pr-3 text-right font-semibold">SDM/IPM</th>
                  <th className="py-2 pr-3 text-right font-semibold">Sinergi</th>
                  <th className="py-2 pr-3 text-right font-semibold">Uplift</th>
                  <th className="py-2 text-right font-semibold">IPM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F0EB]">
                {result.yearly.map((row) => (
                  <tr
                    key={row.year}
                    className={row.year === 2030 ? 'bg-[#FAF9F6] font-semibold' : 'hover:bg-[#FAF9F6]'}
                  >
                    <td className="py-2.5 pr-3 font-mono text-[#111111] tabular-nums">
                      {row.year}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#71717A] tabular-nums">
                      {row.baselineGrp.toFixed(1)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold text-[#111111] tabular-nums">
                      {row.simulatedGrp.toFixed(1)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#3F3F46] tabular-nums">
                      +{row.logisticsGainGrp.toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#B8652B] tabular-nums">
                      +{row.humanDevGainGrp.toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#0F766E] tabular-nums">
                      +{row.synergyGainGrp.toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold text-[#0F766E] tabular-nums">
                      +{row.policyUpliftPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 text-right font-mono text-[#111111] tabular-nums">
                      {row.simulatedIpm.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Saved Scenarios Comparison Ledger */}
        <section className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#111111]">
                Perbandingan Skenario Tersimpan ({regionSavedScenarios.length})
              </h3>
              <p className="text-xs text-[#71717A]">
                Tersimpan otomatis di peramban untuk menumpuk kurva pembanding di grafik
              </p>
            </div>
          </div>

          {regionSavedScenarios.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#DCDAD3] bg-[#FAF9F6] px-4 py-8 text-center">
              <p className="text-xs font-medium text-[#3F3F46]">
                Belum ada skenario tersimpan untuk {result.region.name}.
              </p>
              <p className="mt-1 text-[11px] text-[#71717A]">
                Simpan bauran anggaran saat ini untuk menampilkan kurva pembanding putus-putus pada
                grafik 5 tahun.
              </p>
              <button
                type="button"
                onClick={handleSaveScenario}
                className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#111111] px-3 text-xs font-semibold text-white hover:bg-[#27272A]"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>Simpan Bauran Saat Ini</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {regionSavedScenarios.map((sc) => {
                const isOverlay = activeOverlayScenario?.id === sc.id;
                const scTotal = roundQuarter(sc.logisticsBudget + sc.humanDevBudget);
                return (
                  <div
                    key={sc.id}
                    data-testid={`saved-scenario-${sc.id}`}
                    className={`flex items-center justify-between gap-2 rounded-lg border p-3 transition-colors ${
                      isOverlay
                        ? 'border-[#0F766E] bg-[#F0FDFA]/50'
                        : 'border-[#ECEAE4] bg-white hover:border-[#DCDAD3]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOverlayScenarioId(sc.id);
                        setTotalEnvelope(scTotal);
                        setLogisticsBudget(sc.logisticsBudget);
                        setHumanDevBudget(sc.humanDevBudget);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-bold text-[#111111]">
                          {sc.label}
                        </span>
                        {isOverlay && (
                          <span className="font-mono text-[10px] font-semibold text-[#0F766E]">
                            Overlay aktif
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-[#52525B] tabular-nums">
                        <span>PDRB 2030: Rp {sc.projectedGrp2030.toFixed(1)} Jt</span>
                        <span className="font-semibold text-[#B8652B]">
                          +{sc.projected5YrGrowthPct.toFixed(1)}%
                        </span>
                        <span>IPM {sc.ipm2030.toFixed(1)}</span>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setOverlayScenarioId(sc.id)}
                        title="Tampilkan kurva pembanding di grafik"
                        aria-label={`Bandingkan skenario ${sc.label} di grafik`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[#52525B] hover:bg-[#F7F6F3] hover:text-[#0F766E]"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteScenario(sc.id)}
                        aria-label={`Hapus skenario ${sc.label}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[#71717A] hover:bg-[#F7F6F3] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
