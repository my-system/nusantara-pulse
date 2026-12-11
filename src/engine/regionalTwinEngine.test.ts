import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  computeRegionalDnaTwins,
  getRadarComparisonSeries,
} from './regionalTwinEngine';

test('computeRegionalDnaTwins returns ranked structural twins and role models without self-match', () => {
  const profile = computeRegionalDnaTwins(REGENCIES_DATA, '7206', { year: 2025 });
  assert.ok(profile);
  assert.equal(profile.target.bpsCode, '7206');
  assert.equal(profile.structuralTwins.length, 6);
  assert.ok(profile.futureRoleModels.length >= 1);
  assert.ok(profile.structuralTwins.every((t) => t.bpsCode !== '7206'));
  // Sorted descending by similarity
  for (let i = 1; i < profile.structuralTwins.length; i++) {
    assert.ok(
      profile.structuralTwins[i - 1].similarityPct >=
        profile.structuralTwins[i].similarityPct,
    );
  }
});

test('crossIslandOnly excludes regions on the same island group', () => {
  const profile = computeRegionalDnaTwins(REGENCIES_DATA, '7206', {
    year: 2025,
    crossIslandOnly: true,
  });
  assert.ok(profile);
  assert.ok(
    profile.structuralTwins.every((t) => t.islandGroup !== 'Sulawesi'),
    'Cross-island filter must exclude Sulawesi twins for Morowali',
  );
  const radar = getRadarComparisonSeries(
    REGENCIES_DATA,
    '7206',
    profile.structuralTwins[0].bpsCode,
  );
  assert.equal(radar.labels.length, 8);
  assert.equal(radar.targetScores.length, 8);
  assert.equal(radar.twinScores.length, 8);
});
