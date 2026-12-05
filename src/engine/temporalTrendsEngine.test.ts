import test from 'node:test';
import assert from 'node:assert/strict';
import { PROVINCES_DATA } from '../data/provincesSeed';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { BASELINE_HISTORICAL_YEAR } from '../data/indicators';
import {
  buildRegionalTemporalSeries,
  buildTemporalEChartsOption,
  getHorizonYears,
} from './temporalTrendsEngine';

test('getHorizonYears slices historical, projected, and full year horizons accurately', () => {
  assert.deepEqual(getHorizonYears('hist'), [2022, 2023, 2024, 2025]);
  assert.deepEqual(getHorizonYears('proj'), [2025, 2026, 2027, 2028, 2029, 2030]);
  assert.equal(getHorizonYears('full').length, 9);
  assert.equal(getHorizonYears('full')[0], 2022);
  assert.equal(getHorizonYears('full')[8], 2030);
});

test('buildRegionalTemporalSeries bridges 2025 seamlessly for both PDRB and HDI (IPM) on a province', () => {
  const jakarta = PROVINCES_DATA.find((p) => p.bpsCode === '3100');
  assert.ok(jakarta, 'DKI Jakarta (3100) must exist in PROVINCES_DATA');

  const series = buildRegionalTemporalSeries(jakarta, PROVINCES_DATA, 'full');
  assert.equal(series.years.length, 9);
  assert.equal(series.pdrbValues.length, 9);
  assert.equal(series.ipmValues.length, 9);

  const baselineIdx = series.years.indexOf(BASELINE_HISTORICAL_YEAR);
  assert.equal(baselineIdx, 3);
  // Both historical and projected series must share the 2025 bridge point so ECharts renders a continuous trajectory
  assert.equal(series.pdrbHistorical[baselineIdx], series.pdrbProjected[baselineIdx]);
  assert.equal(series.ipmHistorical[baselineIdx], series.ipmProjected[baselineIdx]);
  assert.equal(series.pdrbHistorical[baselineIdx + 1], null);
  assert.equal(series.pdrbProjected[baselineIdx - 1], null);

  assert.equal(series.summary.pdrbTotal, 38);
  assert.equal(series.summary.pdrbRank2025, 1);
  assert.equal(series.summary.couplingLabel, 'Konvergen Maju');
});

test('buildRegionalTemporalSeries detects extractive paradox for Kab. Morowali (7206)', () => {
  const morowali = REGENCIES_DATA.find((r) => r.bpsCode === '7206');
  assert.ok(morowali, 'Kab. Morowali (7206) must exist in REGENCIES_DATA');

  const series = buildRegionalTemporalSeries(morowali, REGENCIES_DATA, 'full');
  assert.ok(series.summary.pdrb2025 > 250, 'Morowali PDRB/kapita should exceed 250 Jt Rp');
  assert.ok(series.summary.ipm2025 > 70 && series.summary.ipm2025 < 80);
  assert.equal(series.summary.pdrbTotal, 514);
  assert.ok(Number.isFinite(series.summary.pdrbHistCagrPct));
  assert.ok(Number.isFinite(series.summary.ipmHistChangePts));
});

test('buildTemporalEChartsOption configures dual Y-axes in combined mode and single axis in focused modes', () => {
  const jakarta = PROVINCES_DATA.find((p) => p.bpsCode === '3100')!;
  const series = buildRegionalTemporalSeries(jakarta, PROVINCES_DATA, 'full');

  const combined = buildTemporalEChartsOption(series, {
    mode: 'combined',
    showNationalMedian: true,
    okabeIto: false,
  }) as { yAxis: unknown[]; series: unknown[] };

  assert.equal(combined.yAxis.length, 2, 'Combined mode must mount 2 Y-axes (PDRB left + HDI right)');
  assert.equal(combined.series.length, 6, 'Combined mode with medians mounts 6 series (hist+proj+median x 2)');

  const pdrbOnly = buildTemporalEChartsOption(series, {
    mode: 'pdrb',
    showNationalMedian: false,
    okabeIto: true,
  }) as { yAxis: unknown[]; series: unknown[] };

  assert.equal(pdrbOnly.yAxis.length, 1, 'PDRB-only mode must mount 1 Y-axis');
  assert.equal(pdrbOnly.series.length, 2, 'PDRB-only without median mounts hist + proj');

  const ipmOnly = buildTemporalEChartsOption(series, {
    mode: 'ipm',
    showNationalMedian: false,
    okabeIto: false,
  }) as { yAxis: unknown[]; series: unknown[] };

  assert.equal(ipmOnly.yAxis.length, 1, 'IPM-only mode must mount 1 Y-axis');
  assert.equal(ipmOnly.series.length, 2, 'IPM-only without median mounts hist + proj');
});
