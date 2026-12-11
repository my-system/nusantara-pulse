import { useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { EChartsCoreOption } from 'echarts/core';
import {
  ArrowLeftRight,
  Check,
  Download,
  Equal,
  ImageDown,
  Link2,
  Lock,
  LockOpen,
  Scale,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PROVINCES_DATA } from '../../data/provincesSeed';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import {
  compareBudgetPolicies,
  POLICY_MATCHUP_PRESETS,
  type BudgetSimulationResult,
  type ComparisonWinner,
} from '../../engine/budgetPolicyEngine';
import { EChartsPanel } from '../intelligence/EChartsPanel';
import { triggerCsvDownload } from '../../utils/bpsCsvExport';
import { downloadDataUrl } from '../../utils/chartPngExport';
import {
  buildBudgetCompareShareQuery,
  buildBudgetComparisonCsv,
  parseBudgetCompareParams,
} from '../../utils/scenarioShareUtils';

interface BudgetComparisonViewProps {
  targetCode: string;
}

interface PolicyDraft {
  name: string;
  logisticsBudget: number;
  humanDevBudget: number;
  totalEnvelope: number;
  envelopeLocked: boolean;
}

function roundQuarter(val: number): number {
  return Math.round(val * 4) / 4;
}

function formatWinnerBadge(winner: ComparisonWinner): {
  text: string;
  className: string;
} {
  if (winner === 'A') {
    return { text: 'Kebijakan A Unggul', className: 'text-[#B8652B]' };
  }
  if (winner === 'B') {
    return { text: 'Kebijakan B Unggul', className: 'text-[#0F766E]' };
  }
  return { text: 'Seimbang', className: 'text-[#71717A]' };
}

interface PolicyColumnCardProps {
  slot: 'A' | 'B';
  accentHex: string;
  draft: PolicyDraft;
  result: BudgetSimulationResult;
  onChange: (next: PolicyDraft) => void;
}

function PolicyColumnCard({
  slot,
  accentHex,
  draft,
  result,
  onChange,
}: PolicyColumnCardProps) {
  const testPrefix = slot === 'A' ? 'compare-a' : 'compare-b';
  const accentTextClass = slot === 'A' ? 'text-[#B8652B]' : 'text-[#0F766E]';
  const accentBgClass = slot === 'A' ? 'bg-[#B8652B]' : 'bg-[#0F766E]';

  const handleTotalChange = (nextTotalRaw: number) => {
    const clamped = Math.max(0, Math.min(20, roundQuarter(nextTotalRaw)));
    const curTotal = draft.logisticsBudget + draft.humanDevBudget;
    const ratio = curTotal > 0.01 ? draft.logisticsBudget / curTotal : 0.5;
    const nextLog = roundQuarter(clamped * ratio);
    const nextHum = roundQuarter(Math.max(0, clamped - nextLog));
    onChange({
      ...draft,
      totalEnvelope: clamped,
      logisticsBudget: nextLog,
      humanDevBudget: nextHum,
    });
  };

  const handleLogChange = (nextLogRaw: number) => {
    const maxAllowed = draft.envelopeLocked ? draft.totalEnvelope : 20;
    const nextLog = Math.max(0, Math.min(maxAllowed, roundQuarter(nextLogRaw)));
    if (draft.envelopeLocked) {
      onChange({
        ...draft,
        logisticsBudget: nextLog,
        humanDevBudget: roundQuarter(Math.max(0, draft.totalEnvelope - nextLog)),
      });
    } else {
      onChange({
        ...draft,
        logisticsBudget: nextLog,
        totalEnvelope: roundQuarter(Math.min(40, nextLog + draft.humanDevBudget)),
      });
    }
  };

  const handleHumChange = (nextHumRaw: number) => {
    const maxAllowed = draft.envelopeLocked ? draft.totalEnvelope : 20;
    const nextHum = Math.max(0, Math.min(maxAllowed, roundQuarter(nextHumRaw)));
    if (draft.envelopeLocked) {
      onChange({
        ...draft,
        humanDevBudget: nextHum,
        logisticsBudget: roundQuarter(Math.max(0, draft.totalEnvelope - nextHum)),
      });
    } else {
      onChange({
        ...draft,
        humanDevBudget: nextHum,
        totalEnvelope: roundQuarter(Math.min(40, draft.logisticsBudget + nextHum)),
      });
    }
  };

  const applySplit = (logPct: number, label: string) => {
    const baseTotal = draft.totalEnvelope > 0.25 ? draft.totalEnvelope : 6.0;
    const nextLog = roundQuarter((baseTotal * logPct) / 100);
    const nextHum = roundQuarter(Math.max(0, baseTotal - nextLog));
    onChange({
      ...draft,
      name: label,
      totalEnvelope: roundQuarter(nextLog + nextHum),
      logisticsBudget: nextLog,
      humanDevBudget: nextHum,
    });
  };

  const logBarPct = result.totalBudgetTrillion > 0 ? result.logisticsSharePct : 50;
  const humBarPct = result.totalBudgetTrillion > 0 ? result.humanDevSharePct : 50;

  return (
    <section
      data-testid={`${testPrefix}-panel`}
      aria-label={`Pengaturan Kebijakan ${slot}`}
      className="flex flex-col justify-between space-y-3.5 rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5"
    >
      <div className="space-y-3.5">
        {/* Column Header */}
        <div className="flex items-start justify-between gap-2 border-b border-[#ECEAE4] pb-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: accentHex }}
              />
              <span className={`font-mono text-[10px] font-bold uppercase tracking-wider ${accentTextClass}`}>
                Kebijakan {slot}
              </span>
            </div>
            <h3 className="mt-0.5 truncate font-display text-sm font-bold text-[#111111]">
              {draft.name}
            </h3>
          </div>

          <button
            type="button"
            data-testid={`${testPrefix}-lock-toggle`}
            aria-pressed={draft.envelopeLocked}
            onClick={() =>
              onChange({ ...draft, envelopeLocked: !draft.envelopeLocked })
            }
            className={`inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 font-mono text-[10.5px] font-semibold transition-colors ${
              draft.envelopeLocked
                ? 'border-[#111111] bg-[#111111] text-white'
                : 'border-[#DCDAD3] bg-[#F7F6F3] text-[#3F3F46] hover:border-[#111111]'
            }`}
          >
            {draft.envelopeLocked ? (
              <Lock className="h-3 w-3" />
            ) : (
              <LockOpen className="h-3 w-3" />
            )}
            <span>{draft.envelopeLocked ? 'Pagu Tetap' : 'Bebas'}</span>
          </button>
        </div>

        {/* Quick Split Buttons */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => applySplit(75, 'Fokus Logistik (75/25)')}
            className="rounded-md border border-[#E5E4DF] bg-[#FAF9F6] px-2 py-1.5 font-mono text-[10.5px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
          >
            Log 75/25
          </button>
          <button
            type="button"
            onClick={() => applySplit(50, 'Sinergi Seimbang (50/50)')}
            className="rounded-md border border-[#E5E4DF] bg-[#FAF9F6] px-2 py-1.5 font-mono text-[10.5px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
          >
            50/50
          </button>
          <button
            type="button"
            onClick={() => applySplit(25, 'Fokus SDM & IPM (25/75)')}
            className="rounded-md border border-[#E5E4DF] bg-[#FAF9F6] px-2 py-1.5 font-mono text-[10.5px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
          >
            SDM 25/75
          </button>
          <button
            type="button"
            onClick={() =>
              applySplit(
                result.optimalSplit.logisticsSharePct,
                `Optimal (${result.optimalSplit.logisticsSharePct}/${result.optimalSplit.humanDevSharePct})`,
              )
            }
            className="inline-flex items-center justify-center gap-1 rounded-md border border-[#E5E4DF] bg-[#FAF9F6] px-2 py-1.5 font-mono text-[10.5px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
          >
            <Sparkles className="h-3 w-3 text-[#B8652B]" />
            <span>Opt</span>
          </button>
        </div>

        {/* Visual Split Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
            <span className="font-semibold text-[#111111]">
              Logistik {result.logisticsSharePct.toFixed(0)}% (Rp {draft.logisticsBudget.toFixed(2)} T)
            </span>
            <span className={`font-semibold ${accentTextClass}`}>
              SDM/IPM {result.humanDevSharePct.toFixed(0)}% (Rp {draft.humanDevBudget.toFixed(2)} T)
            </span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#ECEAE4]">
            <div
              className="h-full bg-[#111111] transition-all duration-150"
              style={{ width: `${logBarPct}%` }}
            />
            <div
              className={`h-full transition-all duration-150 ${accentBgClass}`}
              style={{ width: `${humBarPct}%` }}
            />
          </div>
        </div>

        {/* Total Budget Slider */}
        <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${testPrefix}-total-slider`}
              className="text-xs font-semibold text-[#111111]"
            >
              Total Pagu 5 Tahun
            </label>
            <span className="font-mono text-xs font-bold text-[#111111] tabular-nums">
              Rp {result.totalBudgetTrillion.toFixed(2)} T
            </span>
          </div>
          <input
            id={`${testPrefix}-total-slider`}
            data-testid={`${testPrefix}-total-slider`}
            type="range"
            min={0}
            max={20}
            step={0.5}
            value={Math.min(20, result.totalBudgetTrillion)}
            onChange={(e) => handleTotalChange(Number(e.target.value))}
            className="mt-2 h-1.5 w-full cursor-pointer accent-[#111111]"
          />
        </div>

        {/* Logistics & Human Dev Sliders */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-3">
            <div className="flex items-center justify-between gap-1">
              <label
                htmlFor={`${testPrefix}-logistics-slider`}
                className="truncate text-[11.5px] font-semibold text-[#111111]"
              >
                Logistik
              </label>
              <span className="shrink-0 font-mono text-[11.5px] font-bold text-[#111111] tabular-nums">
                Rp {draft.logisticsBudget.toFixed(2)} T
              </span>
            </div>
            <input
              id={`${testPrefix}-logistics-slider`}
              data-testid={`${testPrefix}-logistics-slider`}
              type="range"
              min={0}
              max={draft.envelopeLocked ? Math.max(0.25, draft.totalEnvelope) : 20}
              step={0.25}
              value={draft.logisticsBudget}
              onChange={(e) => handleLogChange(Number(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer accent-[#111111]"
            />
          </div>

          <div className="rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-3">
            <div className="flex items-center justify-between gap-1">
              <label
                htmlFor={`${testPrefix}-humandev-slider`}
                className="truncate text-[11.5px] font-semibold text-[#111111]"
              >
                SDM &amp; IPM
              </label>
              <span className={`shrink-0 font-mono text-[11.5px] font-bold tabular-nums ${accentTextClass}`}>
                Rp {draft.humanDevBudget.toFixed(2)} T
              </span>
            </div>
            <input
              id={`${testPrefix}-humandev-slider`}
              data-testid={`${testPrefix}-humandev-slider`}
              type="range"
              min={0}
              max={draft.envelopeLocked ? Math.max(0.25, draft.totalEnvelope) : 20}
              step={0.25}
              value={draft.humanDevBudget}
              onChange={(e) => handleHumChange(Number(e.target.value))}
              style={{ accentColor: accentHex }}
              className="mt-2 h-1.5 w-full cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Live Policy Outcome Readout */}
      <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#ECEAE4] bg-[#F7F6F3] px-3 py-2.5 font-mono text-[11px] tabular-nums">
        <div>
          <div className="text-[9.5px] uppercase text-[#71717A]">PDRB 2030</div>
          <div
            data-testid={`${testPrefix}-grp2030`}
            className="mt-0.5 font-bold text-[#111111]"
          >
            Rp {result.projectedGrp2030.toFixed(1)} Jt
          </div>
        </div>
        <div>
          <div className="text-[9.5px] uppercase text-[#71717A]">Tumbuh 5Th</div>
          <div className={`mt-0.5 font-bold ${accentTextClass}`}>
            +{result.projected5YrGrowthPct.toFixed(1)}%
          </div>
        </div>
        <div>
          <div className="text-[9.5px] uppercase text-[#71717A]">IPM 2030</div>
          <div className="mt-0.5 font-bold text-[#111111]">
            {result.projectedIpm2030.toFixed(2)}
          </div>
        </div>
      </div>
    </section>
  );
}

export function BudgetComparisonView({ targetCode }: BudgetComparisonViewProps) {
  const [searchParams] = useSearchParams();
  const initialUrl = useMemo(
    () => parseBudgetCompareParams(searchParams.toString()),
    // Hydrate once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const defaultPreset = POLICY_MATCHUP_PRESETS[0];

  const [policyA, setPolicyA] = useState<PolicyDraft>(() => {
    const log = initialUrl.logA ?? defaultPreset.policyA.logisticsBudgetTrillion;
    const hum = initialUrl.humA ?? defaultPreset.policyA.humanDevBudgetTrillion;
    return {
      name:
        initialUrl.logA !== undefined || initialUrl.humA !== undefined
          ? 'Kebijakan Kustom A'
          : defaultPreset.policyA.name,
      logisticsBudget: log,
      humanDevBudget: hum,
      totalEnvelope: roundQuarter(log + hum),
      envelopeLocked: true,
    };
  });

  const [policyB, setPolicyB] = useState<PolicyDraft>(() => {
    const log = initialUrl.logB ?? defaultPreset.policyB.logisticsBudgetTrillion;
    const hum = initialUrl.humB ?? defaultPreset.policyB.humanDevBudgetTrillion;
    return {
      name:
        initialUrl.logB !== undefined || initialUrl.humB !== undefined
          ? 'Kebijakan Kustom B'
          : defaultPreset.policyB.name,
      logisticsBudget: log,
      humanDevBudget: hum,
      totalEnvelope: roundQuarter(log + hum),
      envelopeLocked: true,
    };
  });

  const [copiedLink, setCopiedLink] = useState(false);

  const chartExporterRef = useRef<(() => string | null) | null>(null);
  const handleRegisterExport = useCallback(
    (exporter: (() => string | null) | null) => {
      chartExporterRef.current = exporter;
    },
    [],
  );

  const isProvince = useMemo(
    () => PROVINCES_DATA.some((p) => p.bpsCode === targetCode),
    [targetCode],
  );
  const activeRecords = isProvince ? PROVINCES_DATA : REGENCIES_DATA;

  const comparison = useMemo(
    () =>
      compareBudgetPolicies(
        activeRecords,
        targetCode,
        {
          logisticsBudgetTrillion: policyA.logisticsBudget,
          humanDevBudgetTrillion: policyA.humanDevBudget,
        },
        {
          logisticsBudgetTrillion: policyB.logisticsBudget,
          humanDevBudgetTrillion: policyB.humanDevBudget,
        },
      ),
    [activeRecords, targetCode, policyA, policyB],
  );

  const handleApplyMatchup = (presetId: string) => {
    const preset = POLICY_MATCHUP_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setPolicyA({
      name: preset.policyA.name,
      logisticsBudget: preset.policyA.logisticsBudgetTrillion,
      humanDevBudget: preset.policyA.humanDevBudgetTrillion,
      totalEnvelope: roundQuarter(
        preset.policyA.logisticsBudgetTrillion + preset.policyA.humanDevBudgetTrillion,
      ),
      envelopeLocked: true,
    });
    setPolicyB({
      name: preset.policyB.name,
      logisticsBudget: preset.policyB.logisticsBudgetTrillion,
      humanDevBudget: preset.policyB.humanDevBudgetTrillion,
      totalEnvelope: roundQuarter(
        preset.policyB.logisticsBudgetTrillion + preset.policyB.humanDevBudgetTrillion,
      ),
      envelopeLocked: true,
    });
  };

  const handleSwapPolicies = () => {
    const prevA = policyA;
    setPolicyA(policyB);
    setPolicyB(prevA);
  };

  const handleMatchEnvelopes = () => {
    const targetTotal = roundQuarter(policyA.logisticsBudget + policyA.humanDevBudget);
    const curB = policyB.logisticsBudget + policyB.humanDevBudget;
    const ratioB = curB > 0.01 ? policyB.logisticsBudget / curB : 0.5;
    const nextLogB = roundQuarter(targetTotal * ratioB);
    const nextHumB = roundQuarter(Math.max(0, targetTotal - nextLogB));
    setPolicyB((prev) => ({
      ...prev,
      totalEnvelope: targetTotal,
      logisticsBudget: nextLogB,
      humanDevBudget: nextHumB,
    }));
  };

  const handleCopyShareLink = async () => {
    const query = buildBudgetCompareShareQuery({
      targetCode,
      logA: policyA.logisticsBudget,
      humA: policyA.humanDevBudget,
      logB: policyB.logisticsBudget,
      humB: policyB.humanDevBudget,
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
    if (!comparison) return;
    const csv = buildBudgetComparisonCsv(comparison);
    const slug = comparison.region.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36);
    triggerCsvDownload(csv, `perbandingan-kebijakan-ab-${comparison.region.bpsCode}-${slug}.csv`);
  };

  const handleExportPng = () => {
    if (!comparison) return;
    const dataUrl = chartExporterRef.current?.();
    if (!dataUrl) return;
    downloadDataUrl(
      dataUrl,
      `perbandingan-pdrb-5th-${comparison.region.bpsCode}-a-vs-b.png`,
    );
  };

  const trajectoryOption = useMemo<EChartsCoreOption>(() => {
    if (!comparison) return {};
    const years = comparison.yearlyComparison.map((y) => String(y.year));
    const baseData = comparison.yearlyComparison.map((y) => y.baselineGrp);
    const aData = comparison.yearlyComparison.map((y) => y.policyAGrp);
    const bData = comparison.yearlyComparison.map((y) => y.policyBGrp);

    const allVals = [...baseData, ...aData, ...bData];
    const minVal = Math.min(...allVals);
    const maxVal = Math.max(...allVals);
    const pad = Math.max(2, (maxVal - minVal) * 0.18);

    const labelA = `Kebijakan A (${Math.round(comparison.policyA.logisticsSharePct)}/${Math.round(comparison.policyA.humanDevSharePct)} · ${comparison.policyA.totalBudgetTrillion.toFixed(1)}T)`;
    const labelB = `Kebijakan B (${Math.round(comparison.policyB.logisticsSharePct)}/${Math.round(comparison.policyB.humanDevSharePct)} · ${comparison.policyB.totalBudgetTrillion.toFixed(1)}T)`;

    return {
      animationDuration: 260,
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
        itemGap: 14,
        textStyle: { color: '#3F3F46', fontSize: 11 },
        data: ['Baseline BPS', labelA, labelB],
      },
      grid: { top: 48, left: 60, right: 20, bottom: 28 },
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
      series: [
        {
          name: 'Baseline BPS',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 5,
          data: baseData,
          lineStyle: { color: '#71717A', width: 2, type: 'dashed' },
          itemStyle: { color: '#71717A' },
        },
        {
          name: labelA,
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 7,
          data: aData,
          lineStyle: { color: '#B8652B', width: 3 },
          itemStyle: { color: '#B8652B', borderColor: '#FFFFFF', borderWidth: 1.5 },
        },
        {
          name: labelB,
          type: 'line',
          smooth: true,
          symbol: 'diamond',
          symbolSize: 7,
          data: bData,
          lineStyle: { color: '#0F766E', width: 3 },
          itemStyle: { color: '#0F766E', borderColor: '#FFFFFF', borderWidth: 1.5 },
        },
      ],
    };
  }, [comparison]);

  const channelComparisonOption = useMemo<EChartsCoreOption>(() => {
    if (!comparison) return {};
    const a2030 = comparison.policyA.yearly[5];
    const b2030 = comparison.policyB.yearly[5];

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
        itemGap: 16,
        textStyle: { color: '#3F3F46', fontSize: 11 },
        data: ['Kebijakan A', 'Kebijakan B'],
      },
      grid: { top: 44, left: 54, right: 16, bottom: 28 },
      xAxis: {
        type: 'category',
        data: ['Logistik', 'SDM & IPM', 'Sinergi', 'Total 2030'],
        axisLine: { lineStyle: { color: '#DCDAD3' } },
        axisLabel: { color: '#3F3F46', fontSize: 11 },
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
          name: 'Kebijakan A',
          type: 'bar',
          barMaxWidth: 22,
          itemStyle: { color: '#B8652B', borderRadius: [4, 4, 0, 0] },
          data: [
            a2030.logisticsGainGrp,
            a2030.humanDevGainGrp,
            a2030.synergyGainGrp,
            a2030.totalPolicyGainGrp,
          ],
        },
        {
          name: 'Kebijakan B',
          type: 'bar',
          barMaxWidth: 22,
          itemStyle: { color: '#0F766E', borderRadius: [4, 4, 0, 0] },
          data: [
            b2030.logisticsGainGrp,
            b2030.humanDevGainGrp,
            b2030.synergyGainGrp,
            b2030.totalPolicyGainGrp,
          ],
        },
      ],
    };
  }, [comparison]);

  if (!comparison) return null;

  const grpBadge = formatWinnerBadge(comparison.grp2030Winner);
  const growthBadge = formatWinnerBadge(comparison.growth5YrWinner);
  const effBadge = formatWinnerBadge(comparison.efficiencyWinner);
  const ipmBadge = formatWinnerBadge(comparison.ipmWinner);

  return (
    <div data-testid="budget-comparison-view" className="space-y-5">
      {/* Matchup Presets & Utility Toolbar */}
      <section className="flex flex-col justify-between gap-3 rounded-xl border border-[#E5E4DF] bg-white px-4 py-3 xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B6B73]">
            <Scale className="h-3.5 w-3.5 text-[#B8652B]" />
            <span>Skenario Duel:</span>
          </span>
          {POLICY_MATCHUP_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-testid={`compare-preset-${preset.id}`}
              title={preset.description}
              onClick={() => handleApplyMatchup(preset.id)}
              className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="compare-swap-btn"
            onClick={handleSwapPolicies}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCDAD3] bg-white px-2.5 text-xs font-semibold text-[#3F3F46] transition-colors hover:border-[#111111] hover:text-[#111111]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Tukar A ↔ B</span>
          </button>
          <button
            type="button"
            data-testid="compare-equalize-btn"
            onClick={handleMatchEnvelopes}
            title="Samakan total pagu Kebijakan B mengikuti total pagu Kebijakan A"
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCDAD3] bg-white px-2.5 text-xs font-semibold text-[#3F3F46] transition-colors hover:border-[#111111] hover:text-[#111111]"
          >
            <Equal className="h-3.5 w-3.5" />
            <span>Samakan Pagu</span>
          </button>
          <button
            type="button"
            data-testid="compare-share-btn"
            onClick={handleCopyShareLink}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCDAD3] bg-white px-2.5 text-xs font-semibold text-[#3F3F46] transition-colors hover:border-[#111111] hover:text-[#111111]"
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
        </div>
      </section>

      {/* 4-Column Head-to-Head KPI Verdict Strip */}
      <section
        aria-label="Ringkasan Perbandingan Kebijakan A vs B"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* KPI 1: 2030 GRP */}
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              PDRB / Kapita 2030
            </span>
            <span className={`font-mono text-[10px] font-bold ${grpBadge.className}`}>
              {grpBadge.text}
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
            <div>
              <span className="text-[10px] font-semibold text-[#B8652B]">A </span>
              <span className="font-display text-lg font-bold text-[#111111]">
                {comparison.policyA.projectedGrp2030.toFixed(1)}
              </span>
            </div>
            <span className="text-xs text-[#A1A1AA]">vs</span>
            <div>
              <span className="text-[10px] font-semibold text-[#0F766E]">B </span>
              <span className="font-display text-lg font-bold text-[#111111]">
                {comparison.policyB.projectedGrp2030.toFixed(1)}
              </span>
            </div>
          </div>
          <div
            data-testid="compare-kpi-grp-diff"
            className="mt-1 font-mono text-[11px] text-[#52525B] tabular-nums"
          >
            Selisih B−A: {comparison.grp2030Diff >= 0 ? '+' : ''}
            {comparison.grp2030Diff.toFixed(2)} Jt Rp
          </div>
        </div>

        {/* KPI 2: 5-Year Growth */}
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Pertumbuhan 5 Tahun
            </span>
            <span className={`font-mono text-[10px] font-bold ${growthBadge.className}`}>
              {growthBadge.text}
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
            <div>
              <span className="text-[10px] font-semibold text-[#B8652B]">A </span>
              <span className="font-display text-lg font-bold text-[#111111]">
                +{comparison.policyA.projected5YrGrowthPct.toFixed(1)}%
              </span>
            </div>
            <span className="text-xs text-[#A1A1AA]">vs</span>
            <div>
              <span className="text-[10px] font-semibold text-[#0F766E]">B </span>
              <span className="font-display text-lg font-bold text-[#111111]">
                +{comparison.policyB.projected5YrGrowthPct.toFixed(1)}%
              </span>
            </div>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#52525B] tabular-nums">
            CAGR: {comparison.policyA.projectedCagrPct.toFixed(2)}% vs{' '}
            {comparison.policyB.projectedCagrPct.toFixed(2)}%/thn
          </div>
        </div>

        {/* KPI 3: Fiscal Efficiency */}
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Efisiensi per Rp 1T
            </span>
            <span className={`font-mono text-[10px] font-bold ${effBadge.className}`}>
              {effBadge.text}
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
            <div>
              <span className="text-[10px] font-semibold text-[#B8652B]">A </span>
              <span className="font-display text-lg font-bold text-[#111111]">
                +{comparison.policyA.grpGainPerTrillion.toFixed(2)}
              </span>
            </div>
            <span className="text-xs text-[#A1A1AA]">vs</span>
            <div>
              <span className="text-[10px] font-semibold text-[#0F766E]">B </span>
              <span className="font-display text-lg font-bold text-[#111111]">
                +{comparison.policyB.grpGainPerTrillion.toFixed(2)}
              </span>
            </div>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#52525B] tabular-nums">
            Pagu: Rp {comparison.policyA.totalBudgetTrillion.toFixed(1)}T vs Rp{' '}
            {comparison.policyB.totalBudgetTrillion.toFixed(1)}T
          </div>
        </div>

        {/* KPI 4: HDI & Poverty */}
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              IPM 2030 &amp; Kemiskinan
            </span>
            <span className={`font-mono text-[10px] font-bold ${ipmBadge.className}`}>
              {ipmBadge.text}
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
            <div>
              <span className="text-[10px] font-semibold text-[#B8652B]">A </span>
              <span className="font-display text-lg font-bold text-[#111111]">
                {comparison.policyA.projectedIpm2030.toFixed(2)}
              </span>
            </div>
            <span className="text-xs text-[#A1A1AA]">vs</span>
            <div>
              <span className="text-[10px] font-semibold text-[#0F766E]">B </span>
              <span className="font-display text-lg font-bold text-[#111111]">
                {comparison.policyB.projectedIpm2030.toFixed(2)}
              </span>
            </div>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#52525B] tabular-nums">
            Kemiskinan turun: −{comparison.policyA.povertyDropPp.toFixed(2)} vs −
            {comparison.policyB.povertyDropPp.toFixed(2)} pp
          </div>
        </div>
      </section>

      {/* Side-by-Side Dual Policy Control Columns */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PolicyColumnCard
          slot="A"
          accentHex="#B8652B"
          draft={policyA}
          result={comparison.policyA}
          onChange={setPolicyA}
        />
        <PolicyColumnCard
          slot="B"
          accentHex="#0F766E"
          draft={policyB}
          result={comparison.policyB}
          onChange={setPolicyB}
        />
      </div>

      {/* Head-to-Head Analytical Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <TrendingUp className="h-4 w-4 shrink-0 text-[#B8652B]" />
              <h3 className="truncate font-display text-sm font-bold text-[#111111]">
                Lintasan PDRB 5 Tahun: Kebijakan A vs B ({comparison.region.name})
              </h3>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {comparison.crossoverYear && (
                <span className="font-mono text-[10.5px] font-semibold text-[#0F766E]">
                  Titik silang: {comparison.crossoverYear}
                </span>
              )}
              <button
                type="button"
                data-testid="compare-export-png-btn"
                onClick={handleExportPng}
                className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-[#E5E4DF] bg-[#FAF9F6] px-2 text-[11px] font-semibold text-[#3F3F46] transition-colors hover:border-[#111111] hover:bg-white hover:text-[#111111]"
              >
                <ImageDown className="h-3.5 w-3.5" />
                <span>Unduh PNG</span>
              </button>
            </div>
          </div>
          <EChartsPanel
            option={trajectoryOption}
            height={280}
            testId="compare-trajectory-chart"
            onRegisterExport={handleRegisterExport}
            ariaLabel={`Grafik perbandingan proyeksi PDRB 2025 hingga 2030 antara Kebijakan A dan Kebijakan B untuk ${comparison.region.name}`}
          />
        </section>

        <section className="rounded-xl border border-[#E5E4DF] bg-white p-5 lg:col-span-5">
          <div className="mb-2">
            <h3 className="font-display text-sm font-bold text-[#111111]">
              Dekomposisi Tambahan PDRB 2030 (A vs B)
            </h3>
            <p className="text-[11px] text-[#71717A]">
              Perbandingan kontribusi Logistik, SDM, dan Sinergi di akhir horizon 5 tahun
            </p>
          </div>
          <EChartsPanel
            option={channelComparisonOption}
            height={280}
            testId="compare-channel-chart"
            ariaLabel="Grafik batang perbandingan tambahan PDRB 2030 per kanal antara Kebijakan A dan Kebijakan B"
          />
        </section>
      </div>

      {/* Verdict Summary + Year-by-Year A vs B Ledger Table */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-5">
        <div className="mb-4 rounded-lg border border-[#ECEAE4] bg-[#F7F6F3] p-3.5">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8652B]">
            Kesimpulan Analisis Komparatif
          </div>
          <p
            data-testid="compare-verdict-text"
            className="mt-1 text-xs leading-relaxed text-[#3F3F46]"
          >
            {comparison.comparisonVerdict}
          </p>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#111111]">
              Tabel Perbandingan Tahunan Kebijakan A vs B (2025–2030)
            </h3>
            <p className="text-xs text-[#71717A]">
              Nilai PDRB per kapita (Rp Juta), selisih B−A, serta proyeksi IPM kedua skenario
            </p>
          </div>
          <button
            type="button"
            data-testid="compare-export-csv-btn"
            onClick={handleDownloadCsv}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCDAD3] bg-[#FAF9F6] px-2.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh CSV A vs B</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#ECEAE4] font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                <th className="py-2 pr-3 font-semibold">Tahun</th>
                <th className="py-2 pr-3 text-right font-semibold">Baseline</th>
                <th className="py-2 pr-3 text-right font-semibold text-[#B8652B]">PDRB A</th>
                <th className="py-2 pr-3 text-right font-semibold text-[#0F766E]">PDRB B</th>
                <th className="py-2 pr-3 text-right font-semibold">Selisih (B−A)</th>
                <th className="py-2 pr-3 text-right font-semibold text-[#B8652B]">IPM A</th>
                <th className="py-2 pr-3 text-right font-semibold text-[#0F766E]">IPM B</th>
                <th className="py-2 text-right font-semibold">Δ IPM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F0EB]">
              {comparison.yearlyComparison.map((row) => (
                <tr
                  key={row.year}
                  className={
                    row.year === 2030 ? 'bg-[#FAF9F6] font-semibold' : 'hover:bg-[#FAF9F6]'
                  }
                >
                  <td className="py-2.5 pr-3 font-mono text-[#111111] tabular-nums">
                    {row.year}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono text-[#71717A] tabular-nums">
                    {row.baselineGrp.toFixed(1)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono font-semibold text-[#B8652B] tabular-nums">
                    {row.policyAGrp.toFixed(1)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono font-semibold text-[#0F766E] tabular-nums">
                    {row.policyBGrp.toFixed(1)}
                  </td>
                  <td
                    className={`py-2.5 pr-3 text-right font-mono font-semibold tabular-nums ${
                      row.gapBMinusAGrp > 0.02
                        ? 'text-[#0F766E]'
                        : row.gapBMinusAGrp < -0.02
                          ? 'text-[#B8652B]'
                          : 'text-[#71717A]'
                    }`}
                  >
                    {row.gapBMinusAGrp >= 0 ? '+' : ''}
                    {row.gapBMinusAGrp.toFixed(2)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono text-[#3F3F46] tabular-nums">
                    {row.policyAIpm.toFixed(2)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono text-[#3F3F46] tabular-nums">
                    {row.policyBIpm.toFixed(2)}
                  </td>
                  <td
                    className={`py-2.5 text-right font-mono tabular-nums ${
                      row.gapBMinusAIpm > 0.01
                        ? 'text-[#0F766E]'
                        : row.gapBMinusAIpm < -0.01
                          ? 'text-[#B8652B]'
                          : 'text-[#71717A]'
                    }`}
                  >
                    {row.gapBMinusAIpm >= 0 ? '+' : ''}
                    {row.gapBMinusAIpm.toFixed(2)}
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
