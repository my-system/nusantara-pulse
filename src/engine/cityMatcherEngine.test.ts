import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  CITY_MATCHER_PRESETS,
  DEFAULT_MATCHER_PREFERENCES,
  isKotaRecord,
  parseMatcherParams,
  rankIdealCities,
  serializeMatcherParams,
  type CityMatcherPreferences,
} from './cityMatcherEngine';

test('rankIdealCities returns scores strictly bounded in [0, 100] with concrete reasons', () => {
  const results = rankIdealCities(REGENCIES_DATA, DEFAULT_MATCHER_PREFERENCES, 2025, 10);
  assert.equal(results.length, 10);

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    assert.equal(r.rank, i + 1);
    assert.ok(r.matchScore >= 0 && r.matchScore <= 100, `score out of range: ${r.matchScore}`);
    assert.ok(r.reasons.length >= 2 && r.reasons.length <= 3);
    if (i > 0) {
      assert.ok(
        results[i - 1].matchScore >= r.matchScore,
        'results must be sorted descending by matchScore',
      );
    }
  }
});

test('affordability weight correctly inverts pengeluaran_kapita polarity (cheaper = higher score)', () => {
  const cheapOnly: CityMatcherPreferences = {
    affordabilityWeight: 100,
    internetWeight: 0,
    safetyWeight: 0,
    humanDevWeight: 0,
    economyWeight: 0,
    islandFilter: 'ALL',
    cityTypeFilter: 'all',
  };

  const results = rankIdealCities(REGENCIES_DATA, cheapOnly, 2025, 514);
  assert.ok(results.length > 100);
  const top5AvgCost =
    results.slice(0, 5).reduce((s, r) => s + r.rawValues.pengeluaranKapita, 0) / 5;
  const bottom5AvgCost =
    results.slice(-5).reduce((s, r) => s + r.rawValues.pengeluaranKapita, 0) / 5;

  assert.ok(
    top5AvgCost < bottom5AvgCost,
    `expected cheaper cities on top (${top5AvgCost}) vs bottom (${bottom5AvgCost})`,
  );
  assert.ok(results[0].dimensions.affordability >= 95);
});

test('safety weight correctly inverts risiko_bencana IRBI polarity (lower IRBI = higher score)', () => {
  const safeOnly: CityMatcherPreferences = {
    affordabilityWeight: 0,
    internetWeight: 0,
    safetyWeight: 100,
    humanDevWeight: 0,
    economyWeight: 0,
    islandFilter: 'ALL',
    cityTypeFilter: 'all',
  };

  const results = rankIdealCities(REGENCIES_DATA, safeOnly, 2025, 514);
  const top5AvgRisk =
    results.slice(0, 5).reduce((s, r) => s + r.rawValues.risikoBencana, 0) / 5;
  const bottom5AvgRisk =
    results.slice(-5).reduce((s, r) => s + r.rawValues.risikoBencana, 0) / 5;

  assert.ok(
    top5AvgRisk < bottom5AvgRisk,
    `expected lower IRBI risk on top (${top5AvgRisk}) vs bottom (${bottom5AvgRisk})`,
  );
  assert.ok(results[0].dimensions.safety >= 95);
});

test('islandFilter and cityTypeFilter filter candidates accurately', () => {
  const sulawesiKota = rankIdealCities(
    REGENCIES_DATA,
    {
      ...DEFAULT_MATCHER_PREFERENCES,
      islandFilter: 'Sulawesi',
      cityTypeFilter: 'kota',
    },
    2025,
    10,
  );

  assert.ok(sulawesiKota.length > 0);
  for (const item of sulawesiKota) {
    assert.equal(item.record.islandGroup, 'Sulawesi');
    assert.equal(isKotaRecord(item.record), true, `expected Kota, got ${item.record.name}`);
  }

  const jawaKab = rankIdealCities(
    REGENCIES_DATA,
    {
      ...DEFAULT_MATCHER_PREFERENCES,
      islandFilter: 'Jawa',
      cityTypeFilter: 'kabupaten',
    },
    2025,
    10,
  );
  assert.equal(jawaKab.length, 10);
  for (const item of jawaKab) {
    assert.equal(item.record.islandGroup, 'Jawa');
    assert.equal(isKotaRecord(item.record), false, `expected Kabupaten, got ${item.record.name}`);
  }
});

test('handles all-zero weights safely without NaN and runs under 25ms for 514 regencies', () => {
  const zeroPrefs: CityMatcherPreferences = {
    affordabilityWeight: 0,
    internetWeight: 0,
    safetyWeight: 0,
    humanDevWeight: 0,
    economyWeight: 0,
    islandFilter: 'ALL',
    cityTypeFilter: 'all',
  };

  const t0 = performance.now();
  const res = rankIdealCities(REGENCIES_DATA, zeroPrefs, 2025, 10);
  const elapsed = performance.now() - t0;

  assert.equal(res.length, 10);
  assert.ok(Number.isFinite(res[0].matchScore));
  assert.ok(elapsed < 25, `expected fast execution, took ${elapsed.toFixed(2)}ms`);
});

test('presets and URL query round-trip preserve exact matcher preferences', () => {
  assert.equal(CITY_MATCHER_PRESETS.length, 4);
  for (const preset of CITY_MATCHER_PRESETS) {
    const serialized = new URLSearchParams(serializeMatcherParams(preset.prefs)).toString();
    const parsed = parseMatcherParams(serialized);
    assert.deepEqual(parsed, preset.prefs);
  }
});
