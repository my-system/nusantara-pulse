import type { DataLayerHorizon, IndicatorDefinition } from '../types/telemetry';

export const HISTORICAL_YEARS = [2022, 2023, 2024, 2025] as const;
export const PROJECTED_YEARS = [2026, 2027, 2028, 2029, 2030] as const;
export const AVAILABLE_YEARS = [...HISTORICAL_YEARS, ...PROJECTED_YEARS] as const;
export const BASELINE_HISTORICAL_YEAR = 2025;

export function isProjectedYear(year: number): boolean {
  return year > BASELINE_HISTORICAL_YEAR;
}

export function getYearHorizon(year: number): DataLayerHorizon {
  return isProjectedYear(year) ? 'projected' : 'historical';
}

export function getYearsForHorizon(horizon: DataLayerHorizon): readonly number[] {
  return horizon === 'projected' ? PROJECTED_YEARS : HISTORICAL_YEARS;
}

export const INDICATORS: IndicatorDefinition[] = [
  {
    id: 'pdrb_per_kapita',
    label: 'PDRB per Kapita ADHB',
    shortLabel: 'PDRB / Kapita',
    unit: 'Jt Rp',
    category: 'ekonomi',
    polarity: 'higher-is-better',
    source: 'WebAPI BPS (var 288) — PDRB per Kapita ADHB 2022–2025',
    description:
      'Nilai tambah barang dan jasa per penduduk atas dasar harga berlaku. Tingkat provinsi bersumber resmi WebAPI BPS; sub-provinsi dikalibrasi terhadap agregat provinsi BPS.',
    decimals: 1,
  },
  {
    id: 'ipm',
    label: 'Indeks Pembangunan Manusia (IPM)',
    shortLabel: 'IPM',
    unit: 'Poin',
    category: 'pembangunan',
    polarity: 'higher-is-better',
    source: 'WebAPI BPS (var 2205) — IPM Long Form SP2020 (38 Prov & 514 Kab/Kota)',
    description:
      'Komposit capaian umur panjang dan hidup sehat, pengetahuan, serta standar hidup layak dalam skala 0–100 dari publikasi resmi WebAPI BPS 2022–2025.',
    decimals: 2,
  },
  {
    id: 'kemiskinan',
    label: 'Tingkat Kemiskinan',
    shortLabel: 'Kemiskinan',
    unit: '%',
    category: 'pembangunan',
    polarity: 'lower-is-better',
    source: 'WebAPI BPS (var 621) — Persentase Penduduk Miskin P0 (38 Prov & 514 Kab/Kota)',
    description:
      'Persentase penduduk yang berada di bawah garis kemiskinan daerah dari publikasi resmi WebAPI BPS 2022–2025. Nilai lebih rendah menandakan kesejahteraan lebih merata.',
    decimals: 2,
  },
  {
    id: 'konektivitas',
    label: 'Indeks Konektivitas Logistik',
    shortLabel: 'Konektivitas',
    unit: 'Indeks',
    category: 'konektivitas',
    polarity: 'higher-is-better',
    source: 'Model Komposit Regional — Simpul Pelabuhan, Jalan & Tol Laut',
    description:
      'Skor komposit 0–100 keterhubungan simpul pelabuhan, jalan mantap, frekuensi angkutan logistik antarpulau, dan efisiensi biaya angkut.',
    decimals: 1,
  },
  {
    id: 'internet_listrik',
    label: 'Rasio Akses Internet & Listrik',
    shortLabel: 'Internet & Listrik',
    unit: '%',
    category: 'konektivitas',
    polarity: 'higher-is-better',
    source: 'WebAPI BPS (var 398) — Rumah Tangga Mengakses Internet 2022–2025',
    description:
      'Persentase rumah tangga yang mengakses internet (Perkotaan+Perdesaan) dari WebAPI BPS pada 38 provinsi dan dikalibrasi pada 514 kabupaten/kota.',
    decimals: 1,
  },
  {
    id: 'pdrb_non_migas',
    label: 'Porsi PDRB Non-Migas & Non-Tambang',
    shortLabel: 'PDRB Non-Migas',
    unit: '%',
    category: 'ekonomi',
    polarity: 'higher-is-better',
    source: 'Kalibrasi Struktur Lapangan Usaha Regional (BPS Baseline)',
    description:
      'Kontribusi sektor manufaktur, jasa, perdagangan, dan agribisnis di luar migas/pertambangan primer. Mengukur diversifikasi ekonomi.',
    decimals: 1,
  },
  {
    id: 'pengeluaran_kapita',
    label: 'Pengeluaran per Kapita Disesuaikan',
    shortLabel: 'Pengeluaran / Kap',
    unit: 'Jt Rp',
    category: 'ekonomi',
    polarity: 'higher-is-better',
    source: 'WebAPI BPS (var 416) — Pengeluaran Disesuaikan PPP (38 Prov & 514 Kab/Kota)',
    description:
      'Rata-rata pengeluaran riil per kapita per tahun (PPP) dari publikasi resmi WebAPI BPS 2022–2025. Membedakan daya beli rumah tangga vs output korporasi ekstraktif.',
    decimals: 2,
  },
  {
    id: 'risiko_bencana',
    label: 'Indeks Risiko Bencana Indonesia',
    shortLabel: 'Risiko Bencana',
    unit: 'Skor',
    category: 'risiko',
    polarity: 'lower-is-better',
    source: 'Kalibrasi BNPB — Indeks Risiko Bencana Indonesia (IRBI)',
    description:
      'Tingkat kerentanan multihazard (gempa, tsunami, banjir, longsor, karhutla) dalam rentang 0–240. Nilai lebih rendah berarti ketangguhan lebih tinggi.',
    decimals: 1,
  },
];

export const INDICATOR_MAP: Record<string, IndicatorDefinition> = Object.fromEntries(
  INDICATORS.map((item) => [item.id, item]),
);

export function getIndicator(id: string): IndicatorDefinition {
  return INDICATOR_MAP[id] ?? INDICATORS[0];
}

export function formatMetricValue(value: number, indicator: IndicatorDefinition): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: indicator.decimals,
    maximumFractionDigits: indicator.decimals,
  });
}
