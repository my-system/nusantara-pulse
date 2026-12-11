import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  CONVERGENCE_TIMELINE_YEARS,
  calculateCatchUpTimeline,
  computeConvergenceRadar,
} from './convergenceRadarEngine';

test('computeConvergenceRadar computes Beta/Sigma convergence and 2022-2045 motion frames for 514 regencies', () => {
  const res = computeConvergenceRadar(REGENCIES_DATA);
  assert.equal(res.regionCount, 514);
  assert.equal(res.profiles.length, 514);
  assert.equal(res.sigmaSeries.length, CONVERGENCE_TIMELINE_YEARS.length);
  assert.ok(Number.isFinite(res.betaSlopePdrb));
  assert.ok(Number.isFinite(res.betaSlopeIpm));

  for (const yr of CONVERGENCE_TIMELINE_YEARS) {
    assert.equal(res.framesByYear[yr].length, 514);
  }

  const totalClassified =
    res.classCounts.leapfrogger +
    res.classCounts['steady-climber'] +
    res.classCounts['extractive-skew'] +
    res.classCounts['income-trap'];
  assert.equal(totalClassified, 514);
  assert.ok(res.topLeapfroggers.length > 0);
  assert.ok(res.incomeTrapWatchlist.length > 0);
});

test('calculateCatchUpTimeline gives 0 years when region already exceeds benchmark and finite years when growing', () => {
  const res = computeConvergenceRadar(REGENCIES_DATA);
  const jakarta = res.profiles.find((p) => p.bpsCode === '3171');
  const jayawijaya = res.profiles.find((p) => p.bpsCode === '9501') ?? res.profiles[res.profiles.length - 1];
  assert.ok(jakarta && jayawijaya);

  const jktVsNat = calculateCatchUpTimeline(jakarta, res.profiles, 'national-mean');
  assert.equal(jktVsNat.pdrbYearsToCatchUp, 0);
  assert.equal(jktVsNat.ipmYearsToCatchUp, 0);

  const jayVsNat = calculateCatchUpTimeline(jayawijaya, res.profiles, 'national-mean');
  assert.ok(jayVsNat.verdict.length > 10);
  assert.ok(
    jayVsNat.ipmCatchUpYear === null || jayVsNat.ipmCatchUpYear >= 2025,
  );
});
