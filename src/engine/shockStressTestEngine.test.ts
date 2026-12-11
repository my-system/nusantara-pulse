import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { runShockStressTest, SHOCK_SCENARIOS } from './shockStressTestEngine';

test('runShockStressTest evaluates all 514 regencies across all 5 scenarios without NaN', () => {
  for (const scenario of SHOCK_SCENARIOS) {
    const res = runShockStressTest(REGENCIES_DATA, scenario.id, {
      year: 2025,
      intensity: 1.0,
    });
    assert.equal(res.regions.length, 514);
    assert.equal(res.islandSummaries.length, 6);
    assert.ok(res.stressedArcs.length >= 20);
    assert.ok(Number.isFinite(res.nationalAvgPdrbDeltaPct));
    assert.ok(Number.isFinite(res.nationalAvgPovertyDeltaPp));

    if (scenario.polarity === 'negative') {
      assert.ok(
        res.nationalAvgPdrbDeltaPct < 0,
        `${scenario.id} should reduce national average PDRB`,
      );
      assert.ok(
        res.nationalAvgPovertyDeltaPp > 0,
        `${scenario.id} should increase poverty pressure`,
      );
    } else {
      assert.ok(
        res.nationalAvgPdrbDeltaPct > 0,
        `${scenario.id} positive scenario should raise PDRB`,
      );
      assert.ok(
        res.nationalAvgPovertyDeltaPp < 0,
        `${scenario.id} positive scenario should lower poverty`,
      );
    }
  }
});

test('commodity-crash hits extractive regency Morowali (7206) harder than diversified Kota Yogyakarta (3471)', () => {
  const res = runShockStressTest(REGENCIES_DATA, 'commodity-crash', {
    year: 2025,
    intensity: 1.2,
  });
  const morowali = res.regions.find((r) => r.bpsCode === '7206');
  const yogya = res.regions.find((r) => r.bpsCode === '3471');
  assert.ok(morowali && yogya);
  assert.ok(
    morowali.totalPdrbDeltaPct < yogya.totalPdrbDeltaPct,
    `Expected Morowali (${morowali.totalPdrbDeltaPct}%) to drop more than Yogyakarta (${yogya.totalPdrbDeltaPct}%)`,
  );
});

test('eastern-leapfrog delivers stronger uplift to Maluku-Papua than Jawa', () => {
  const res = runShockStressTest(REGENCIES_DATA, 'eastern-leapfrog', {
    year: 2025,
    intensity: 1.0,
  });
  const mp = res.islandSummaries.find((i) => i.islandGroup === 'Maluku-Papua');
  const jawa = res.islandSummaries.find((i) => i.islandGroup === 'Jawa');
  assert.ok(mp && jawa);
  assert.ok(
    mp.avgPdrbDeltaPct > jawa.avgPdrbDeltaPct,
    `Expected Maluku-Papua (${mp.avgPdrbDeltaPct}%) > Jawa (${jawa.avgPdrbDeltaPct}%)`,
  );
});
