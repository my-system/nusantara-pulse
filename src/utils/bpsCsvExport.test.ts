import test from 'node:test';
import assert from 'node:assert/strict';
import { PROVINCES_DATA } from '../data/provincesSeed';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  buildRegionBpsCsv,
  buildRegionCsvFilename,
  buildRegistrySnapshotCsv,
  escapeCsvCell,
} from './bpsCsvExport';

test('escapeCsvCell neutralizes spreadsheet formula injection and handles RFC 4180 quoting', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(escapeCsvCell('+cmd|test'), "'+cmd|test");
  assert.equal(escapeCsvCell('@evil'), "'@evil");
  assert.equal(escapeCsvCell(-12.5), '-12.5');
  assert.equal(escapeCsvCell('Kab. "Test", Timur'), '"Kab. ""Test"", Timur"');
});

test('buildRegionBpsCsv exports all 9 years (2022-2030) with live BPS values and sync metadata', () => {
  const dki = PROVINCES_DATA.find((p) => p.bpsCode === '3100')!;
  const csv = buildRegionBpsCsv(dki, {
    source: 'live-bps',
    cached: false,
    fetchedAt: '2026-12-05T09:00:00.000Z',
  });

  assert.ok(csv.startsWith('\uFEFF'), 'includes UTF-8 BOM for Excel');
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 10, '1 header + 9 years (2022-2030)');
  assert.match(lines[0], /BPS_Code,Wilayah,Level,Provinsi/);
  const row2025 = lines.find((l) => l.includes(',2025,'))!;
  assert.ok(row2025, 'contains 2025 official BPS row');
  assert.match(row2025, /3100,DKI Jakarta,Provinsi/);
  assert.match(row2025, /367\.7,85\.05,4\.28,20\.68,98\.2/);
  assert.match(row2025, /WebAPI BPS Live,Live Upstream/);
});

test('buildRegionCsvFilename produces clean safe filenames for selected regencies', () => {
  const morowali = REGENCIES_DATA.find((r) => r.bpsCode === '7206')!;
  assert.equal(buildRegionCsvFilename(morowali), 'bps-dataset-7206-kab-morowali-2022-2030.csv');
});

test('buildRegistrySnapshotCsv exports filtered regencies with official BPS indicators', () => {
  const sample = REGENCIES_DATA.filter((r) => r.bpsCode === '3471' || r.bpsCode === '9524');
  const csv = buildRegistrySnapshotCsv(sample, 2025, {
    source: 'live-bps',
    cached: true,
    fetchedAt: '2026-12-05T09:00:00.000Z',
  });
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 3);
  assert.match(lines[1], /3471,Kota Yogyakarta/);
  assert.match(lines[1], /89\.53/);
  assert.match(lines[2], /9524,Kab\. Nduga/);
  assert.match(lines[2], /40\.35/);
});
