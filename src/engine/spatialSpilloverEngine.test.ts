import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { PROVINCES_DATA } from '../data/provincesSeed';
import {
  buildLorenzCurve,
  computeGiniCoefficient,
  computeInequalityTrajectory,
  computeSpatialSpilloverAnalysis,
  computeTheilDecomposition,
  haversineKm,
} from './spatialSpilloverEngine';

test('haversineKm computes accurate Jakarta-Surabaya distance (~660-690 km)', () => {
  const km = haversineKm([106.8456, -6.2088], [112.7521, -7.2575]);
  assert.ok(km > 640 && km < 710, `Expected ~665km, got ${km}`);
  assert.equal(haversineKm([110, -7], [110, -7]), 0);
});

test('computeGiniCoefficient and buildLorenzCurve satisfy exact boundary axioms', () => {
  assert.equal(computeGiniCoefficient([50, 50, 50, 50]), 0);
  const skewed = computeGiniCoefficient([1, 1, 1, 1, 100]);
  assert.ok(skewed > 0.7 && skewed < 1, `Expected high Gini, got ${skewed}`);

  const curve = buildLorenzCurve([10, 20, 30, 40, 100], 10);
  assert.equal(curve[0].populationSharePct, 0);
  assert.equal(curve[0].valueSharePct, 0);
  assert.equal(curve[curve.length - 1].populationSharePct, 100);
  assert.ok(Math.abs(curve[curve.length - 1].valueSharePct - 100) < 0.05);
  // Lorenz curve lies at or below equality line
  for (const pt of curve) {
    assert.ok(pt.valueSharePct <= pt.equalityPct + 0.05);
  }
});

test('computeTheilDecomposition decomposes total inequality into between + within islands cleanly', () => {
  const res = computeTheilDecomposition([
    { islandGroup: 'Jawa', value: 120 },
    { islandGroup: 'Jawa', value: 140 },
    { islandGroup: 'Maluku-Papua', value: 30 },
    { islandGroup: 'Maluku-Papua', value: 45 },
  ]);
  assert.ok(res.totalTheil > 0);
  assert.ok(
    Math.abs(res.betweenIslandTheil + res.withinIslandTheil - res.totalTheil) < 1e-6,
  );
  assert.ok(Math.abs(res.betweenSharePct + res.withinSharePct - 100) < 1e-6);
  assert.ok(res.betweenSharePct > 80, 'Inter-island gap should dominate this fixture');
});

test('computeSpatialSpilloverAnalysis classifies all 514 regencies with valid Moran I, LISA clusters, and extractive enclaves', () => {
  const analysis = computeSpatialSpilloverAnalysis(REGENCIES_DATA, 'pdrb_per_kapita', 2025);
  assert.equal(analysis.regionCount, 514);
  assert.ok(analysis.globalMoransI >= -1 && analysis.globalMoransI <= 1);
  assert.ok(analysis.giniCoefficient > 0.15 && analysis.giniCoefficient < 0.9);
  const sumClusters =
    analysis.clusterCounts.HH +
    analysis.clusterCounts.HL +
    analysis.clusterCounts.LH +
    analysis.clusterCounts.LL;
  assert.equal(sumClusters, 514);
  assert.ok(analysis.enclaveHighlights.length > 0, 'Should detect extractive/oasis HL enclaves');
  assert.ok(analysis.spilloverRings.length === 5);
  assert.equal(analysis.spilloverRings[0].relativeToCorePct, 100);

  // Trajectory across years works on provinces without NaN
  const traj = computeInequalityTrajectory(PROVINCES_DATA, 'ipm', [2022, 2025, 2030]);
  assert.equal(traj.length, 3);
  for (const pt of traj) {
    assert.ok(Number.isFinite(pt.gini) && Number.isFinite(pt.moransI));
  }
});
