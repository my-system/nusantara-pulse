import test from 'node:test';
import assert from 'node:assert/strict';
import { PROVINCES_DATA } from '../data/provincesSeed';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { CURATED_FLAGSHIP_PLAYBOOKS } from '../data/regionalEndowments';
import {
  diagnoseAllRegions,
  diagnoseRegion,
  getArchetypeDistribution,
} from './diagnosticEngine';

test('Layer 1 detects extractive-paradox for Morowali and Halmahera Tengah', () => {
  const morowali = REGENCIES_DATA.find((r) => r.bpsCode === '7206')!;
  const halteng = REGENCIES_DATA.find((r) => r.bpsCode === '8202')!;

  const repMorowali = diagnoseRegion(morowali, REGENCIES_DATA, 2025);
  const repHalteng = diagnoseRegion(halteng, REGENCIES_DATA, 2025);

  assert.equal(repMorowali.primaryBottleneck.archetypeId, 'extractive-paradox');
  assert.equal(repMorowali.isDeepCurated, true);
  assert.ok(repMorowali.commodities.length >= 2);
  assert.ok(repMorowali.communityActions.length >= 2);
  assert.ok(repMorowali.governmentActions.length >= 1);
  assert.ok(repMorowali.primaryBottleneck.paradoxExplanation?.includes('IMIP'));

  assert.equal(repHalteng.primaryBottleneck.archetypeId, 'extractive-paradox');
  assert.equal(repHalteng.isDeepCurated, true);
});

test('Layer 1 detects underutilized-hc on high-IPM moderate-PDRB regions and basic-service-gap on Nduga', () => {
  const nduga = REGENCIES_DATA.find((r) => r.bpsCode === '9524')!;
  const repNduga = diagnoseRegion(nduga, REGENCIES_DATA, 2025);
  assert.equal(repNduga.primaryBottleneck.archetypeId, 'basic-service-gap');
  assert.equal(repNduga.primaryBottleneck.severity, 'kritis');
  assert.equal(repNduga.isDeepCurated, true);

  // Verify underutilized-hc archetype appears across the 514-regency national population
  const dist = getArchetypeDistribution(REGENCIES_DATA, 2025);
  const underutilized = dist.find((d) => d.archetypeId === 'underutilized-hc');
  assert.ok(underutilized && underutilized.count > 0, 'underutilized-hc archetype detected in 514 population');
});

test('Layer 3 curates at least 30 real Indonesian flagship regions including Badung and Morowali', () => {
  assert.ok(CURATED_FLAGSHIP_PLAYBOOKS.length >= 30);
  const badung = REGENCIES_DATA.find((r) => r.bpsCode === '5103')!;
  const repBadung = diagnoseRegion(badung, REGENCIES_DATA, 2025);
  assert.equal(repBadung.isDeepCurated, true);
  assert.ok(repBadung.endowments.includes('pariwisata-budaya'));
  assert.ok(repBadung.peerBenchmarkCode);
});

test('diagnoseAllRegions covers all 38 provinces & 514 regencies in under 50ms total', () => {
  const t0 = performance.now();
  const regMap = diagnoseAllRegions(REGENCIES_DATA, 2025);
  const elapsedMs = performance.now() - t0;

  assert.equal(regMap.size, 514);
  assert.ok(elapsedMs < 50, `Expected < 50ms for 514 regencies, got ${elapsedMs.toFixed(2)}ms`);

  for (const report of regMap.values()) {
    assert.ok(report.endowments.length >= 2, `${report.bpsCode} has >= 2 endowments`);
    assert.ok(report.communityActions.length >= 1, `${report.bpsCode} has community actions`);
    assert.ok(report.governmentActions.length >= 1, `${report.bpsCode} has government actions`);
    assert.ok(report.methodologyDisclaimer.length > 20);
  }

  const provMap = diagnoseAllRegions(PROVINCES_DATA, 2025);
  assert.equal(provMap.size, 38);
});
