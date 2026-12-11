import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  CORRIDOR_PRESETS,
  pointToSegmentDistanceKm,
  simulateCustomCorridor,
} from './corridorSandboxEngine';

test('pointToSegmentDistanceKm returns 0 at endpoints and positive perpendicular distance off-axis', () => {
  const d0 = pointToSegmentDistanceKm([110, -7], [110, -7], [115, -7]);
  assert.ok(d0 < 0.01);
  const dOff = pointToSegmentDistanceKm([112.5, -6], [110, -7], [115, -7]);
  assert.ok(dOff > 95 && dOff < 125, `Expected ~111km, got ${dOff}`);
});

test('simulateCustomCorridor computes valid capex, logistics savings, BCR, and beneficiaries for all presets', () => {
  for (const preset of CORRIDOR_PRESETS) {
    const res = simulateCustomCorridor(REGENCIES_DATA, {
      id: preset.id,
      originCode: preset.originCode,
      destCode: preset.destCode,
      infraType: preset.infraType,
    });
    assert.ok(res, `Preset ${preset.id} should simulate cleanly`);
    assert.ok(res.straightLineKm > 50);
    assert.ok(res.effectiveRouteKm > res.straightLineKm);
    assert.ok(res.estimatedCapexTrillionRp > 1);
    assert.ok(res.logisticsCostCutPct > 5 && res.logisticsCostCutPct < 50);
    assert.ok(res.benefitCostRatio > 0.5 && res.benefitCostRatio < 6);
    assert.ok(res.beneficiaries.length >= 2);
  }
});

test('simulateCustomCorridor rejects identical origin and destination cleanly', () => {
  const res = simulateCustomCorridor(REGENCIES_DATA, {
    id: 'invalid',
    originCode: '7206',
    destCode: '7206',
    infraType: 'tol-laut',
  });
  assert.equal(res, null);
});
