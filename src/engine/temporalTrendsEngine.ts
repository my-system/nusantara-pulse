import type { EChartsCoreOption } from 'echarts/core';
import {
  AVAILABLE_YEARS,
  BASELINE_HISTORICAL_YEAR,
  formatMetricValue,
  getIndicator,
} from '../data/indicators';
import {
  computeRegionStats,
  getMetricValue,
  getRegionRanking,
} from './analyticsEngine';
import type { RegionRecord } from '../types/telemetry';

export type TemporalHorizon = 'hist' | 'proj' | 'full';
export type TemporalMetricMode = 'combined' | 'pdrb' | 'ipm';

export interface RegionalTemporalSeries {
  record: RegionRecord;
  horizon: TemporalHorizon;
  years: number[];
  pdrbValues: number[];
  pdrbHistorical: Array<number | null>;
  pdrbProjected: Array<number | null>;
  pdrbNationalMedian: number[];
  ipmValues: number[];
  ipmHistorical: Array<number | null>;
  ipmProjected: Array<number | null>;
  ipmNationalMedian: number[];
  summary: {
    pdrb2022: number;
    pdrb2025: number;
    pdrb2030: number;
    pdrbHistChangePct: number;
    pdrbHistCagrPct: number;
    pdrbProjChangePct: number;
    pdrbRank2025: number | null;
    pdrbTotal: number;
    ipm2022: number;
    ipm2025: number;
    ipm2030: number;
    ipmHistChangePts: number;
    ipmProjChangePts: number;
    ipmRank2025: number | null;
    ipmTotal: number;
    couplingLabel: string;
  };
}

export function getHorizonYears(horizon: TemporalHorizon): number[] {
  if (horizon === 'hist') {
    return AVAILABLE_YEARS.filter((yr) => yr <= BASELINE_HISTORICAL_YEAR);
  }
  if (horizon === 'proj') {
    return AVAILABLE_YEARS.filter((yr) => yr >= BASELINE_HISTORICAL_YEAR);
  }
  return [...AVAILABLE_YEARS];
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Pure extractor for dual-metric temporal trends (PDRB per Kapita & HDI/IPM)
 * for any selected province (38) or regency/city (514), aligned against its
 * peer-level national median across historical (2022–2025) and projected (2026–2030) years.
 */
export function buildRegionalTemporalSeries(
  record: RegionRecord,
  levelRecords: RegionRecord[],
  horizon: TemporalHorizon = 'full',
): RegionalTemporalSeries {
  const years = getHorizonYears(horizon);

  const pdrbValues: number[] = [];
  const pdrbHistorical: Array<number | null> = [];
  const pdrbProjected: Array<number | null> = [];
  const pdrbNationalMedian: number[] = [];

  const ipmValues: number[] = [];
  const ipmHistorical: Array<number | null> = [];
  const ipmProjected: Array<number | null> = [];
  const ipmNationalMedian: number[] = [];

  for (const yr of years) {
    const rawPdrb = getMetricValue(record, 'pdrb_per_kapita', yr);
    const pdrb = Number.isFinite(rawPdrb) ? roundTo(rawPdrb, 2) : NaN;
    const rawIpm = getMetricValue(record, 'ipm', yr);
    const ipm = Number.isFinite(rawIpm) ? roundTo(rawIpm, 2) : NaN;

    const pdrbMed = roundTo(computeRegionStats(levelRecords, 'pdrb_per_kapita', yr).median, 2);
    const ipmMed = roundTo(computeRegionStats(levelRecords, 'ipm', yr).median, 2);

    pdrbValues.push(pdrb);
    ipmValues.push(ipm);
    pdrbNationalMedian.push(pdrbMed);
    ipmNationalMedian.push(ipmMed);

    // Bridge at BASELINE_HISTORICAL_YEAR (2025) so solid historical & dashed projected lines connect seamlessly
    pdrbHistorical.push(yr <= BASELINE_HISTORICAL_YEAR && Number.isFinite(pdrb) ? pdrb : null);
    pdrbProjected.push(yr >= BASELINE_HISTORICAL_YEAR && Number.isFinite(pdrb) ? pdrb : null);

    ipmHistorical.push(yr <= BASELINE_HISTORICAL_YEAR && Number.isFinite(ipm) ? ipm : null);
    ipmProjected.push(yr >= BASELINE_HISTORICAL_YEAR && Number.isFinite(ipm) ? ipm : null);
  }

  const firstYear = AVAILABLE_YEARS[0];
  const lastYear = AVAILABLE_YEARS[AVAILABLE_YEARS.length - 1];
  const spanHistYears = Math.max(1, BASELINE_HISTORICAL_YEAR - firstYear);

  const pdrb2022 = getMetricValue(record, 'pdrb_per_kapita', firstYear);
  const pdrb2025 = getMetricValue(record, 'pdrb_per_kapita', BASELINE_HISTORICAL_YEAR);
  const pdrb2030 = getMetricValue(record, 'pdrb_per_kapita', lastYear);

  const ipm2022 = getMetricValue(record, 'ipm', firstYear);
  const ipm2025 = getMetricValue(record, 'ipm', BASELINE_HISTORICAL_YEAR);
  const ipm2030 = getMetricValue(record, 'ipm', lastYear);

  const pdrbHistChangePct = pdrb2022 > 0 ? ((pdrb2025 - pdrb2022) / pdrb2022) * 100 : 0;
  const pdrbHistCagrPct =
    pdrb2022 > 0 && pdrb2025 > 0
      ? (Math.pow(pdrb2025 / pdrb2022, 1 / spanHistYears) - 1) * 100
      : 0;
  const pdrbProjChangePct = pdrb2025 > 0 ? ((pdrb2030 - pdrb2025) / pdrb2025) * 100 : 0;

  const ipmHistChangePts = ipm2025 - ipm2022;
  const ipmProjChangePts = ipm2030 - ipm2025;

  const pdrbRank = getRegionRanking(
    levelRecords,
    record.bpsCode,
    'pdrb_per_kapita',
    BASELINE_HISTORICAL_YEAR,
    'higher-is-better',
  );
  const ipmRank = getRegionRanking(
    levelRecords,
    record.bpsCode,
    'ipm',
    BASELINE_HISTORICAL_YEAR,
    'higher-is-better',
  );

  const pdrbMedian2025 = computeRegionStats(
    levelRecords,
    'pdrb_per_kapita',
    BASELINE_HISTORICAL_YEAR,
  ).median;
  const ipmMedian2025 = computeRegionStats(levelRecords, 'ipm', BASELINE_HISTORICAL_YEAR).median;

  const highPdrb = pdrb2025 >= pdrbMedian2025;
  const highIpm = ipm2025 >= ipmMedian2025;

  let couplingLabel = 'Perlu Akselerasi Ganda';
  if (highPdrb && highIpm) {
    couplingLabel = 'Konvergen Maju';
  } else if (highPdrb && !highIpm) {
    couplingLabel = 'Paradoks Ekstraktif';
  } else if (!highPdrb && highIpm) {
    couplingLabel = 'Modal Manusia Tangguh';
  }

  return {
    record,
    horizon,
    years,
    pdrbValues,
    pdrbHistorical,
    pdrbProjected,
    pdrbNationalMedian,
    ipmValues,
    ipmHistorical,
    ipmProjected,
    ipmNationalMedian,
    summary: {
      pdrb2022,
      pdrb2025,
      pdrb2030,
      pdrbHistChangePct,
      pdrbHistCagrPct,
      pdrbProjChangePct,
      pdrbRank2025: pdrbRank?.nationalRank ?? null,
      pdrbTotal: levelRecords.length,
      ipm2022,
      ipm2025,
      ipm2030,
      ipmHistChangePts,
      ipmProjChangePts,
      ipmRank2025: ipmRank?.nationalRank ?? null,
      ipmTotal: levelRecords.length,
      couplingLabel,
    },
  };
}

export interface TemporalChartConfig {
  mode: TemporalMetricMode;
  showNationalMedian: boolean;
  okabeIto: boolean;
  reducedMotion?: boolean;
}

/**
 * Generates an ECharts option for PDRB per Kapita & HDI (IPM) temporal trends.
 * Uses dual Y-axes in combined mode so wildly different scales (Jt Rp vs 0–100 HDI points)
 * remain proportionally legible and comparable across 2022–2030.
 */
export function buildTemporalEChartsOption(
  data: RegionalTemporalSeries,
  config: TemporalChartConfig,
): EChartsCoreOption {
  const { mode, showNationalMedian, okabeIto, reducedMotion = false } = config;
  const showPdrb = mode === 'combined' || mode === 'pdrb';
  const showIpm = mode === 'combined' || mode === 'ipm';

  const pdrbInd = getIndicator('pdrb_per_kapita');
  const ipmInd = getIndicator('ipm');

  // Monolith Light editorial palette + Okabe-Ito color-blind-safe alternative
  const pdrbColor = okabeIto ? '#D55E00' : '#B8652B';
  const pdrbAreaTop = okabeIto ? 'rgba(213, 94, 0, 0.16)' : 'rgba(184, 101, 43, 0.16)';
  const pdrbAreaBot = okabeIto ? 'rgba(213, 94, 0, 0.01)' : 'rgba(184, 101, 43, 0.01)';

  const ipmColor = okabeIto ? '#0072B2' : '#0F766E';
  const ipmAreaTop = okabeIto ? 'rgba(0, 114, 178, 0.15)' : 'rgba(15, 118, 110, 0.15)';
  const ipmAreaBot = okabeIto ? 'rgba(0, 114, 178, 0.01)' : 'rgba(15, 118, 110, 0.01)';

  const yearLabels = data.years.map(String);
  const hasBaselineSplit =
    data.years.includes(BASELINE_HISTORICAL_YEAR) &&
    data.years.some((yr) => yr > BASELINE_HISTORICAL_YEAR);
  const lastYearStr = yearLabels[yearLabels.length - 1];

  const yAxes: Record<string, unknown>[] = [];
  let pdrbAxisIndex = 0;
  let ipmAxisIndex = 0;

  if (showPdrb) {
    pdrbAxisIndex = yAxes.length;
    yAxes.push({
      type: 'value',
      name: 'PDRB (Jt Rp)',
      nameLocation: 'end',
      nameGap: 12,
      nameTextStyle: {
        color: pdrbColor,
        fontSize: 10,
        fontWeight: 600,
        fontFamily: 'JetBrains Mono, monospace',
        align: 'left',
      },
      scale: true,
      splitNumber: 4,
      splitLine: { lineStyle: { color: '#ECEAE4', type: 'solid' } },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: '#52525B',
        fontSize: 10,
        fontFamily: 'JetBrains Mono, monospace',
        formatter: (v: number) => `${v >= 100 ? v.toFixed(0) : v.toFixed(1)}`,
      },
    });
  }

  if (showIpm) {
    ipmAxisIndex = yAxes.length;
    yAxes.push({
      type: 'value',
      name: 'HDI / IPM (poin)',
      nameLocation: 'end',
      nameGap: 12,
      position: mode === 'combined' ? 'right' : 'left',
      nameTextStyle: {
        color: ipmColor,
        fontSize: 10,
        fontWeight: 600,
        fontFamily: 'JetBrains Mono, monospace',
        align: mode === 'combined' ? 'right' : 'left',
      },
      scale: true,
      splitNumber: 4,
      splitLine: {
        show: mode !== 'combined',
        lineStyle: { color: '#ECEAE4', type: 'solid' },
      },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: '#52525B',
        fontSize: 10,
        fontFamily: 'JetBrains Mono, monospace',
        formatter: (v: number) => v.toFixed(1),
      },
    });
  }

  const series: Record<string, unknown>[] = [];

  const projectionMarkLine = hasBaselineSplit
    ? {
        silent: true,
        symbol: 'none',
        lineStyle: { color: '#71717A', type: 'dashed', width: 1 },
        label: {
          show: true,
          position: 'end',
          formatter: 'Proyeksi →',
          color: '#71717A',
          fontSize: 9.5,
          fontFamily: 'JetBrains Mono, monospace',
          distance: 6,
          align: 'left',
        },
        data: [{ xAxis: String(BASELINE_HISTORICAL_YEAR) }],
      }
    : undefined;

  const projectionMarkArea = hasBaselineSplit
    ? {
        silent: true,
        itemStyle: { color: 'rgba(245, 244, 240, 0.72)' },
        data: [[{ xAxis: String(BASELINE_HISTORICAL_YEAR) }, { xAxis: lastYearStr }]],
      }
    : undefined;

  let markerAttached = false;

  if (showPdrb) {
    series.push({
      name: 'PDRB (Historis)',
      type: 'line',
      yAxisIndex: pdrbAxisIndex,
      data: data.pdrbHistorical,
      smooth: 0.22,
      symbol: 'circle',
      symbolSize: 6,
      lineStyle: { color: pdrbColor, width: 2.5 },
      itemStyle: { color: pdrbColor, borderColor: '#FFFFFF', borderWidth: 1.5 },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: pdrbAreaTop },
            { offset: 1, color: pdrbAreaBot },
          ],
        },
      },
      ...(projectionMarkLine && !markerAttached
        ? { markLine: projectionMarkLine, markArea: projectionMarkArea }
        : {}),
    });
    markerAttached = true;

    if (data.years.some((yr) => yr > BASELINE_HISTORICAL_YEAR)) {
      series.push({
        name: 'PDRB (Proyeksi)',
        type: 'line',
        yAxisIndex: pdrbAxisIndex,
        data: data.pdrbProjected,
        smooth: 0.22,
        symbol: 'emptyCircle',
        symbolSize: 6,
        lineStyle: { color: pdrbColor, width: 2.2, type: 'dashed' },
        itemStyle: { color: '#FFFFFF', borderColor: pdrbColor, borderWidth: 2 },
      });
    }

    if (showNationalMedian) {
      series.push({
        name: 'Median PDRB Nasional',
        type: 'line',
        yAxisIndex: pdrbAxisIndex,
        data: data.pdrbNationalMedian,
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { color: pdrbColor, width: 1.3, type: 'dotted', opacity: 0.65 },
        itemStyle: { color: pdrbColor },
      });
    }
  }

  if (showIpm) {
    series.push({
      name: 'HDI / IPM (Historis)',
      type: 'line',
      yAxisIndex: ipmAxisIndex,
      data: data.ipmHistorical,
      smooth: 0.22,
      symbol: 'diamond',
      symbolSize: 7,
      lineStyle: { color: ipmColor, width: 2.5 },
      itemStyle: { color: ipmColor, borderColor: '#FFFFFF', borderWidth: 1.5 },
      areaStyle:
        mode === 'ipm'
          ? {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: ipmAreaTop },
                  { offset: 1, color: ipmAreaBot },
                ],
              },
            }
          : undefined,
      ...(projectionMarkLine && !markerAttached
        ? { markLine: projectionMarkLine, markArea: projectionMarkArea }
        : {}),
    });
    markerAttached = true;

    if (data.years.some((yr) => yr > BASELINE_HISTORICAL_YEAR)) {
      series.push({
        name: 'HDI / IPM (Proyeksi)',
        type: 'line',
        yAxisIndex: ipmAxisIndex,
        data: data.ipmProjected,
        smooth: 0.22,
        symbol: 'diamond',
        symbolSize: 6,
        lineStyle: { color: ipmColor, width: 2.2, type: 'dashed' },
        itemStyle: { color: '#FFFFFF', borderColor: ipmColor, borderWidth: 2 },
      });
    }

    if (showNationalMedian) {
      series.push({
        name: 'Median HDI Nasional',
        type: 'line',
        yAxisIndex: ipmAxisIndex,
        data: data.ipmNationalMedian,
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { color: ipmColor, width: 1.3, type: 'dotted', opacity: 0.65 },
        itemStyle: { color: ipmColor },
      });
    }
  }

  return {
    animation: !reducedMotion,
    animationDuration: reducedMotion ? 0 : 320,
    backgroundColor: 'transparent',
    grid: {
      left: 52,
      right: mode === 'combined' ? 52 : 20,
      top: 38,
      bottom: 62,
      containLabel: false,
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#FFFFFF',
      borderColor: '#111111',
      borderWidth: 1,
      padding: [10, 12],
      textStyle: {
        color: '#111111',
        fontSize: 11,
        fontFamily: 'JetBrains Mono, monospace',
      },
      axisPointer: {
        type: 'line',
        lineStyle: { color: '#111111', opacity: 0.28, type: 'dashed' },
      },
      formatter: (rawParams: unknown) => {
        const list = Array.isArray(rawParams) ? rawParams : [];
        if (list.length === 0) return '';
        const first = list[0] as { axisValue?: string; dataIndex?: number };
        const yrNum = Number(first.axisValue);
        const idx = typeof first.dataIndex === 'number' ? first.dataIndex : 0;
        const phase = yrNum > BASELINE_HISTORICAL_YEAR ? 'Proyeksi' : 'Historis BPS';

        const lines: string[] = [
          `<div style="font-weight:700;margin-bottom:6px;color:#111111;">${yrNum} · <span style="font-weight:500;color:#71717A;">${phase}</span></div>`,
        ];

        if (showPdrb) {
          const val = data.pdrbValues[idx];
          const med = data.pdrbNationalMedian[idx];
          if (Number.isFinite(val)) {
            lines.push(
              `<div style="display:flex;justify-content:space-between;gap:16px;margin-bottom:3px;">` +
                `<span style="color:${pdrbColor};font-weight:600;">● PDRB / Kapita</span>` +
                `<span style="font-weight:700;">Rp ${formatMetricValue(val, pdrbInd)} Jt</span>` +
                `</div>`,
            );
            if (showNationalMedian && Number.isFinite(med)) {
              lines.push(
                `<div style="display:flex;justify-content:space-between;gap:16px;margin-bottom:4px;font-size:10px;color:#71717A;">` +
                  `<span>  Median Nasional</span>` +
                  `<span>Rp ${formatMetricValue(med, pdrbInd)} Jt</span>` +
                  `</div>`,
              );
            }
          }
        }

        if (showIpm) {
          const val = data.ipmValues[idx];
          const med = data.ipmNationalMedian[idx];
          if (Number.isFinite(val)) {
            lines.push(
              `<div style="display:flex;justify-content:space-between;gap:16px;margin-bottom:3px;">` +
                `<span style="color:${ipmColor};font-weight:600;">◆ HDI / IPM</span>` +
                `<span style="font-weight:700;">${formatMetricValue(val, ipmInd)} poin</span>` +
                `</div>`,
            );
            if (showNationalMedian && Number.isFinite(med)) {
              lines.push(
                `<div style="display:flex;justify-content:space-between;gap:16px;font-size:10px;color:#71717A;">` +
                  `<span>  Median Nasional</span>` +
                  `<span>${formatMetricValue(med, ipmInd)} poin</span>` +
                  `</div>`,
              );
            }
          }
        }

        return lines.join('');
      },
    },
    legend: {
      type: 'scroll',
      bottom: 2,
      left: 'center',
      itemWidth: 16,
      itemHeight: 8,
      itemGap: 14,
      pageIconSize: 10,
      pageTextStyle: {
        color: '#71717A',
        fontSize: 10,
        fontFamily: 'JetBrains Mono, monospace',
      },
      textStyle: {
        color: '#52525B',
        fontSize: 10.5,
        fontFamily: 'Plus Jakarta Sans, sans-serif',
      },
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: yearLabels,
      axisLine: { lineStyle: { color: '#D4D1C9' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#52525B',
        fontSize: 10.5,
        fontFamily: 'JetBrains Mono, monospace',
        margin: 10,
      },
    },
    yAxis: yAxes,
    series,
  };
}
