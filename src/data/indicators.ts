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
    source: 'BPS — Produk Domestik Regional Bruto',
    description:
      'Nilai tambah barang dan jasa per penduduk atas dasar harga berlaku. Mencerminkan kapasitas produksi ekonomi wilayah, termasuk efek sektor ekstraktif dan hilirisasi.',
    decimals: 1,
  },
  {
    id: 'ipm',
    label: 'Indeks Pembangunan Manusia (IPM)',
    shortLabel: 'IPM',
    unit: 'Poin',
    category: 'pembangunan',
    polarity: 'higher-is-better',
    source: 'BPS — Indeks Pembangunan Manusia',
    description:
      'Komposit capaian umur panjang dan hidup sehat, pengetahuan, serta standar hidup layak dalam skala 0–100.',
    decimals: 2,
  },
  {
    id: 'kemiskinan',
    label: 'Tingkat Kemiskinan',
    shortLabel: 'Kemiskinan',
    unit: '%',
    category: 'pembangunan',
    polarity: 'lower-is-better',
    source: 'BPS — Susenas Profil Kemiskinan',
    description:
      'Persentase penduduk yang berada di bawah garis kemiskinan daerah. Nilai lebih rendah menandakan kesejahteraan lebih merata.',
    decimals: 2,
  },
  {
    id: 'konektivitas',
    label: 'Indeks Konektivitas Logistik',
    shortLabel: 'Konektivitas',
    unit: 'Indeks',
    category: 'konektivitas',
    polarity: 'higher-is-better',
    source: 'Kemenhub & BIG — Simpul Pelabuhan, Jalan & Tol Laut',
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
    source: 'Komdigi & PLN — Elektrifikasi & Penetrasi Pita Lebar',
    description:
      'Persentase rumah tangga yang terjangkau jaringan listrik andal serta konektivitas internet pita lebar 4G/serat optik.',
    decimals: 1,
  },
  {
    id: 'pdrb_non_migas',
    label: 'Porsi PDRB Non-Migas & Non-Tambang',
    shortLabel: 'PDRB Non-Migas',
    unit: '%',
    category: 'ekonomi',
    polarity: 'higher-is-better',
    source: 'BPS — Struktur Lapangan Usaha Regional',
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
    source: 'BPS — Daya Beli Riil Rumah Tangga (PPP)',
    description:
      'Rata-rata pengeluaran riil per kapita per tahun yang disesuaikan paritas daya beli. Membedakan kemakmuran rumah tangga vs output korporasi ekstraktif.',
    decimals: 2,
  },
  {
    id: 'risiko_bencana',
    label: 'Indeks Risiko Bencana Indonesia',
    shortLabel: 'Risiko Bencana',
    unit: 'Skor',
    category: 'risiko',
    polarity: 'lower-is-better',
    source: 'BNPB — Indeks Risiko Bencana Indonesia (IRBI)',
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
