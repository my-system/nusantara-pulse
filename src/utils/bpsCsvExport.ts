import { AVAILABLE_YEARS, isProjectedYear } from '../data/indicators';
import type { RegionRecord } from '../types/telemetry';

export interface BpsExportSyncMeta {
  source: 'live-bps' | 'official-snapshot';
  cached: boolean;
  fetchedAt: string;
}

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet formula injection
 * on string values while preserving numeric values (including negative numbers) intact.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }

  let str = String(value);
  if (FORMULA_TRIGGER_RE.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildRegionCsvFilename(record: RegionRecord): string {
  const slug = record.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `bps-dataset-${record.bpsCode}-${slug || 'wilayah'}-2022-2030.csv`;
}

const MULTI_YEAR_HEADER = [
  'BPS_Code',
  'Wilayah',
  'Level',
  'Provinsi',
  'Kepulauan',
  'Tahun',
  'Horizon',
  'PDRB_Per_Kapita_Jt_Rp',
  'IPM_Poin',
  'Kemiskinan_Pct',
  'Pengeluaran_Per_Kapita_Jt_Rp',
  'Akses_Internet_Pct',
  'Konektivitas_Indeks',
  'PDRB_Non_Migas_Pct',
  'Risiko_Bencana_Skor',
  'Sumber_Data',
  'Mode_Cache',
  'Sinkronisasi_UTC',
];

function formatSyncMode(meta?: BpsExportSyncMeta): { sourceLabel: string; cacheLabel: string; fetchedAt: string } {
  if (!meta) {
    return { sourceLabel: 'BPS Resmi 2022-2025', cacheLabel: 'Local Store', fetchedAt: '' };
  }
  const sourceLabel = meta.source === 'live-bps' ? 'WebAPI BPS Live' : 'Snapshot Resmi BPS';
  const cacheLabel = meta.source === 'live-bps' && !meta.cached ? 'Live Upstream' : 'Cached';
  return { sourceLabel, cacheLabel, fetchedAt: meta.fetchedAt };
}

function buildRowsForRegion(record: RegionRecord, meta?: BpsExportSyncMeta): string[] {
  const sync = formatSyncMode(meta);
  const rows: string[] = [];

  for (const year of AVAILABLE_YEARS) {
    const m = record.metricsByYear[year];
    if (!m) continue;
    const horizon = isProjectedYear(year) ? 'Proyeksi Tren' : 'Historis BPS';

    rows.push(
      [
        record.bpsCode,
        record.name,
        record.level === 'province' ? 'Provinsi' : 'Kabupaten/Kota',
        record.provinceName,
        record.islandGroup,
        year,
        horizon,
        m.pdrb_per_kapita,
        m.ipm,
        m.kemiskinan,
        m.pengeluaran_kapita,
        m.internet_listrik,
        m.konektivitas,
        m.pdrb_non_migas,
        m.risiko_bencana,
        sync.sourceLabel,
        sync.cacheLabel,
        sync.fetchedAt,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return rows;
}

/**
 * Builds a UTF-8 (with BOM) RFC 4180 CSV containing the full currently loaded BPS dataset
 * (2022-2030 across all 8 indicators + sync metadata) for one or more selected regions.
 */
export function buildRegionBpsCsv(
  records: RegionRecord | readonly RegionRecord[],
  meta?: BpsExportSyncMeta,
): string {
  const list = Array.isArray(records) ? records : [records];
  const lines = [MULTI_YEAR_HEADER.map(escapeCsvCell).join(',')];

  for (const rec of list) {
    lines.push(...buildRowsForRegion(rec, meta));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

/**
 * Builds a single-year cross-sectional CSV for a filtered list of regions on the dashboard.
 */
export function buildRegistrySnapshotCsv(
  records: readonly RegionRecord[],
  year: number,
  meta?: BpsExportSyncMeta,
): string {
  const sync = formatSyncMode(meta);
  const header = [
    'BPS_Code',
    'Wilayah',
    'Provinsi',
    'Kepulauan',
    'Tahun',
    'PDRB_Per_Kapita_Jt_Rp',
    'IPM_Poin',
    'Kemiskinan_Pct',
    'Pengeluaran_Per_Kapita_Jt_Rp',
    'Akses_Internet_Pct',
    'Konektivitas_Indeks',
    'PDRB_Non_Migas_Pct',
    'Risiko_Bencana_Skor',
    'Sumber_Data',
    'Mode_Cache',
  ];

  const lines = [header.map(escapeCsvCell).join(',')];
  for (const rec of records) {
    const m = rec.metricsByYear[year];
    if (!m) continue;
    lines.push(
      [
        rec.bpsCode,
        rec.name,
        rec.provinceName,
        rec.islandGroup,
        year,
        m.pdrb_per_kapita,
        m.ipm,
        m.kemiskinan,
        m.pengeluaran_kapita,
        m.internet_listrik,
        m.konektivitas,
        m.pdrb_non_migas,
        m.risiko_bencana,
        sync.sourceLabel,
        sync.cacheLabel,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
