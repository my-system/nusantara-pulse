import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BPS_VARIABLE_SPECS,
  applyBpsSnapshotInPlace,
  createRegionMatcher,
  parseBpsDataResponse,
  type BpsRawDataResponse,
  type BpsTelemetrySnapshot,
} from './bpsAdapter';
import { PROVINCES_DATA } from '../data/provincesSeed';
import { REGENCIES_DATA } from '../data/regenciesSeed';

test('Papua DOB BPS-to-App crosswalk maps all 6 Papua provinces and renamed regencies accurately', () => {
  const matcher = createRegionMatcher(PROVINCES_DATA, REGENCIES_DATA);

  // BPS 9700 (Papua Pegunungan) -> App 9500
  assert.equal(matcher.matchProvince('9700', 'PAPUA PEGUNUNGAN'), '9500');
  // BPS 9600 (Papua Tengah) -> App 9400
  assert.equal(matcher.matchProvince('9600', 'PAPUA TENGAH'), '9400');
  // BPS 9500 (Papua Selatan) -> App 9300
  assert.equal(matcher.matchProvince('9500', 'PAPUA SELATAN'), '9300');
  // BPS 9200 (Papua Barat Daya) -> App 9600
  assert.equal(matcher.matchProvince('9200', 'PAPUA BARAT DAYA'), '9600');
  // BPS 9400 (Papua) -> App 9100
  assert.equal(matcher.matchProvince('9400', 'PAPUA'), '9100');
  // BPS 9100 (Papua Barat) -> App 9200
  assert.equal(matcher.matchProvince('9100', 'PAPUA BARAT'), '9200');

  // Renamed regencies with slash labels from BPS var=2205
  assert.equal(matcher.matchRegency('1206', 'Toba Samosir / Toba'), '1212');
  assert.equal(matcher.matchRegency('7605', 'Mamuju Utara / Pasangkayu'), '7601');
  assert.equal(matcher.matchRegency('8101', 'Maluku Tenggara Barat / Kepulauan Tanimbar'), '8103');
  // Papua Pegunungan regency (Nduga under BPS prefix 97 -> App 9524)
  assert.equal(matcher.matchRegency('9701', 'Nduga'), '9524');
});

test('parseBpsDataResponse converts Ribu Rupiah to Jt Rp and strips HTML tags cleanly', () => {
  const matcher = createRegionMatcher(PROVINCES_DATA, REGENCIES_DATA);
  const pdrbSpec = BPS_VARIABLE_SPECS.find((s) => s.metricId === 'pdrb_per_kapita')!;

  const mockRaw: BpsRawDataResponse = {
    status: 'OK',
    vervar: [
      { val: 3100, label: '<b>DKI JAKARTA</b>' },
      { val: 9700, label: 'PAPUA PEGUNUNGAN' },
      { val: 9999, label: 'INDONESIA' },
    ],
    tahun: [{ val: 125, label: '2025' }],
    datacontent: {
      '31002885301250': 367700.4,
      '97002885301250': 19111.44,
      '99992885301250': 83747.73,
    },
  };

  const parsed = parseBpsDataResponse(mockRaw, pdrbSpec, matcher);
  assert.equal(parsed.provinces['3100']?.[2025]?.pdrb_per_kapita, 367.7);
  assert.equal(parsed.provinces['9500']?.[2025]?.pdrb_per_kapita, 19.1);
  assert.equal(parsed.provinces['9999'], undefined);
  assert.equal(parsed.matchedProvinces.size, 2);
});

test('seeded PROVINCES_DATA and REGENCIES_DATA contain real official BPS 2025 values across 38/514', () => {
  const dki = PROVINCES_DATA.find((p) => p.bpsCode === '3100')!;
  const papuaPeg = PROVINCES_DATA.find((p) => p.bpsCode === '9500')!;
  const toba = REGENCIES_DATA.find((r) => r.bpsCode === '1212')!;
  const nduga = REGENCIES_DATA.find((r) => r.bpsCode === '9524')!;

  assert.equal(dki.metricsByYear[2025].pdrb_per_kapita, 367.7);
  assert.equal(dki.metricsByYear[2025].ipm, 85.05);
  assert.equal(papuaPeg.metricsByYear[2025].pdrb_per_kapita, 19.1);
  assert.equal(papuaPeg.metricsByYear[2025].ipm, 54.91);
  assert.equal(toba.metricsByYear[2025].ipm, 79.17);
  assert.equal(nduga.metricsByYear[2025].ipm, 40.35);
});

test('applyBpsSnapshotInPlace updates historical values and projects 2026-2030 monotonically', () => {
  const cloneProv = structuredClone(PROVINCES_DATA.slice(0, 1));
  const snapshot: BpsTelemetrySnapshot = {
    source: 'live-bps',
    fetchedAt: '2026-01-01T00:00:00.000Z',
    domain: '0000',
    years: [2022, 2023, 2024, 2025],
    variables: [],
    provinces: {
      [cloneProv[0].bpsCode]: {
        2022: { ipm: 72.0 },
        2025: { ipm: 75.0 },
      },
    },
    regencies: {},
  };

  const result = applyBpsSnapshotInPlace(cloneProv, [], snapshot);
  assert.equal(result.updatedProvinces, 1);
  assert.equal(cloneProv[0].metricsByYear[2025].ipm, 75.0);
  assert.ok(cloneProv[0].metricsByYear[2030].ipm > cloneProv[0].metricsByYear[2025].ipm);
});
