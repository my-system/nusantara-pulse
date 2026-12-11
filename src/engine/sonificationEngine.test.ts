import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { buildNusantaraSonificationScore } from './sonificationEngine';

test('buildNusantaraSonificationScore maps all 514 regencies into 24 West-to-East musical slices', () => {
  const score = buildNusantaraSonificationScore(REGENCIES_DATA, {
    year: 2025,
    sliceCount: 24,
    scaleId: 'slendro-nusantara',
  });
  assert.equal(score.slices.length, 24);
  const totalRegions = score.slices.reduce((acc, s) => acc + s.regionCount, 0);
  assert.equal(totalRegions, 514);

  for (let i = 1; i < score.slices.length; i++) {
    assert.ok(score.slices[i].lngCenter > score.slices[i - 1].lngCenter);
  }
  for (const s of score.slices) {
    assert.ok(s.frequencyHz >= 200 && s.frequencyHz <= 950);
    assert.ok(s.velocity >= 0.2 && s.velocity <= 1.0);
    assert.ok(s.paradoxIndex >= 0 && s.paradoxIndex <= 100);
  }
});

test('harmonic-minor scale produces distinct pitch frequencies from slendro-nusantara', () => {
  const slendro = buildNusantaraSonificationScore(REGENCIES_DATA, {
    scaleId: 'slendro-nusantara',
  });
  const minor = buildNusantaraSonificationScore(REGENCIES_DATA, {
    scaleId: 'harmonic-minor',
  });
  const differs = slendro.slices.some(
    (s, idx) => s.frequencyHz !== minor.slices[idx].frequencyHz,
  );
  assert.ok(differs, 'Expected different frequency mappings between scales');
});
