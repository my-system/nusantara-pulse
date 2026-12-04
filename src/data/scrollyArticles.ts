import type { VectorMapBeacon } from '../components/map/VectorIndonesiaMap';

export interface ScrollyStep {
  id: string;
  chapterLabel: string;
  headline: string;
  body: string;
  takeawayMetric: {
    label: string;
    value: string;
    tone: 'cyan' | 'amber' | 'emerald' | 'rose';
  };
  /** Province BPS codes (4 digits e.g. '7200', '9400') matching PROVINCES_DATA */
  highlightProvinces: string[];
  beacons: VectorMapBeacon[];
  mapMetricId: string;
  chartMetricId: string;
  chartRegionCodes: string[];
  cta?: {
    label: string;
    to: string;
  };
}

export interface ScrollyArticle {
  slug: string;
  kicker: string;
  title: string;
  subtitle: string;
  readingTimeMin: number;
  category: 'Ekonomi Ekstraktif' | 'Konektivitas Spasial' | 'Kebijakan Afirmasi';
  accentClass: string;
  heroMetric: string;
  steps: ScrollyStep[];
}

export const SCROLLY_ARTICLES: ScrollyArticle[] = [
  {
    slug: 'paradoks-ekstraktif',
    kicker: 'ESAI DATA 01 · EKONOMI SUMBER DAYA',
    title: 'Paradoks Ekstraktif: Saat PDRB Meroket Namun IPM Tertinggal',
    subtitle:
      'Membedah kesenjangan antara output ekonomi berbasis smelter & tambang di Morowali, Halmahera Tengah, dan Mimika dibandingkan efisiensi sosial kota jasa.',
    readingTimeMin: 4,
    category: 'Ekonomi Ekstraktif',
    accentClass: 'border-amber-500/40 text-amber-300 bg-amber-500/10',
    heroMetric: 'Kuadran HL · High PDRB / Mid IPM',
    steps: [
      {
        id: 'pe-1',
        chapterLabel: '01 / 05 · PETA BESAR',
        headline: 'Tiga Episentrum Sumber Daya yang Mendominasi Ekstrusi 3D',
        body: 'Ketika peta PDRB per kapita 514 kabupaten/kota diekstrusi dalam 3D, tiga pilar raksasa langsung mencuat di luar Pulau Jawa: Morowali di Sulawesi Tengah, Halmahera Tengah di Maluku Utara, dan Mimika di Papua Tengah. Nilai output per kapita mereka melampaui ambang batas Tukey IQR nasional.',
        takeawayMetric: {
          label: 'Klaster Ekstraktif Utama',
          value: '3 Outlier Ekstrem',
          tone: 'amber',
        },
        highlightProvinces: ['7200', '8200', '9400'],
        beacons: [
          { code: '7206', label: 'Morowali', coords: [121.95, -2.45], tone: 'amber' },
          { code: '8202', label: 'Halmahera Tengah', coords: [128.05, 0.45], tone: 'amber' },
          { code: '9409', label: 'Mimika', coords: [136.89, -4.54], tone: 'amber' },
        ],
        mapMetricId: 'pdrb_per_kapita',
        chartMetricId: 'pdrb_per_kapita',
        chartRegionCodes: ['7206', '8202', '9409', '3171', '3578'],
      },
      {
        id: 'pe-2',
        chapterLabel: '02 / 05 · KASUS MOROWALI',
        headline: 'Hilirisasi Nikel Mengubah Wajah Sulawesi Tengah',
        body: 'Kawasan industri nikel di Kabupaten Morowali mendorong lonjakan PDRB per kapita hingga berkali-kali lipat median nasional. Namun struktur ekonomi yang padat modal membuat porsi PDRB non-migas/non-tambang dan daya beli rumah tangga lokal tetap tertinggal dari angka output smelter.',
        takeawayMetric: {
          label: 'Fokus Anomali',
          value: 'BPS 7206 · Morowali',
          tone: 'amber',
        },
        highlightProvinces: ['7200'],
        beacons: [
          { code: '7206', label: 'Kab. Morowali', coords: [121.95, -2.45], tone: 'amber' },
          { code: '7271', label: 'Kota Palu', coords: [119.87, -0.9], tone: 'cyan' },
        ],
        mapMetricId: 'pdrb_per_kapita',
        chartMetricId: 'pengeluaran_kapita',
        chartRegionCodes: ['3171', '7271', '7206', '7212'],
      },
      {
        id: 'pe-3',
        chapterLabel: '03 / 05 · KONTRAS IPM',
        headline: 'Mengapa Kota Jasa Mengungguli Kabupaten Tambang di Indeks Manusia?',
        body: 'Begitu lapisan warna diganti menjadi Indeks Pembangunan Manusia (IPM), piramida terbalik: Yogyakarta, Jakarta Pusat, Surabaya, dan Denpasar memimpin jauh di atas 80 poin, sementara kabupaten ekstraktif berada di kelas menengah.',
        takeawayMetric: {
          label: 'Gap Kualitas Manusia',
          value: 'Jasa > Ekstraktif',
          tone: 'emerald',
        },
        highlightProvinces: ['3100', '3400', '3500', '5100'],
        beacons: [
          { code: '3171', label: 'Jakarta Pusat', coords: [106.835, -6.186], tone: 'emerald' },
          { code: '3471', label: 'Kota Yogyakarta', coords: [110.369, -7.795], tone: 'emerald' },
          { code: '7206', label: 'Morowali', coords: [121.95, -2.45], tone: 'amber' },
        ],
        mapMetricId: 'ipm',
        chartMetricId: 'ipm',
        chartRegionCodes: ['3471', '3171', '3578', '7206', '9409'],
      },
      {
        id: 'pe-4',
        chapterLabel: '04 / 05 · KEMISKINAN LOKAL',
        headline: 'Tingkat Kemiskinan Belum Turun Sebanding Pertumbuhan Output',
        body: 'Data kemiskinan menunjukkan paradoks paling tajam: wilayah penghasil mineral strategis kerap memiliki angka kemiskinan dua digit karena keterbatasan rantai pasok UMKM lokal, akses kesehatan rujukan, serta disparitas keterampilan tenaga kerja.',
        takeawayMetric: {
          label: 'Tekanan Sosial',
          value: 'Kemiskinan Persisten',
          tone: 'rose',
        },
        highlightProvinces: ['7200', '8200', '9400'],
        beacons: [
          { code: '7206', label: 'Morowali', coords: [121.95, -2.45], tone: 'rose' },
          { code: '9409', label: 'Mimika', coords: [136.89, -4.54], tone: 'rose' },
        ],
        mapMetricId: 'kemiskinan',
        chartMetricId: 'kemiskinan',
        chartRegionCodes: ['9409', '8202', '7206', '3578', '3171'],
      },
      {
        id: 'pe-5',
        chapterLabel: '05 / 05 · IMPLIKASI KEBIJAKAN',
        headline: 'Mengubah Bonus Fiskal Menjadi Lompatan Pendidikan & Digital',
        body: 'Pengalaman lintas 514 daerah membuktikan bahwa mengalokasikan Dana Bagi Hasil (DBH) sumber daya alam ke infrastruktur internet, konektivitas logistik, dan diversifikasi non-tambang memiliki elastisitas jauh lebih tinggi terhadap IPM daripada ekspansi ekstraksi semata.',
        takeawayMetric: {
          label: 'Rekomendasi Aksi',
          value: 'Bivariate 3D + Simulasi',
          tone: 'cyan',
        },
        highlightProvinces: ['7200', '8200', '9400', '6400'],
        beacons: [
          { code: '7206', label: 'Simulasikan Morowali', coords: [121.95, -2.45], tone: 'cyan' },
        ],
        mapMetricId: 'ipm',
        chartMetricId: 'konektivitas',
        chartRegionCodes: ['3171', '6471', '7206', '8202', '9409'],
        cta: {
          label: 'Buka Mode Bivariate 3D di Morowali',
          to: '/explorer?focus=7206&mode=bivariate&metric=pdrb_per_kapita&secondary=ipm',
        },
      },
    ],
  },
  {
    slug: 'ketimpangan-jawa-timur',
    kicker: 'ESAI DATA 02 · KONEKTIVITAS NUSANTARA',
    title: 'Koridor Jawa vs Indonesia Timur: Anatomi Jurang Konektivitas',
    subtitle:
      'Mengapa akses maritim, jaringan serat optik, dan rasio elektrifikasi menjadi penentu utama kecepatan konvergensi ekonomi lintas pulau.',
    readingTimeMin: 4,
    category: 'Konektivitas Spasial',
    accentClass: 'border-cyan-500/40 text-cyan-300 bg-cyan-500/10',
    heroMetric: 'Koridor Barat ↔ Tengah ↔ Timur',
    steps: [
      {
        id: 'kj-1',
        chapterLabel: '01 / 05 · KONSENTRASI BARAT',
        headline: 'Tulang Punggung Ekonomi Masih Terpusat di Koridor Jawa–Sumatera',
        body: 'Lebih dari separuh pusat aktivitas logistik dan infrastruktur digital kelas satu berada di sepanjang poros Jakarta–Bandung–Semarang–Surabaya. Kepadatan jaringan menciptakan biaya logistik rendah dan efek aglomerasi produktivitas.',
        takeawayMetric: {
          label: 'Poros Utama',
          value: 'Jawa · Indeks > 85',
          tone: 'cyan',
        },
        highlightProvinces: ['3100', '3200', '3300', '3400', '3500', '3600'],
        beacons: [
          { code: '3171', label: 'Jakarta', coords: [106.835, -6.186], tone: 'cyan' },
          { code: '3578', label: 'Surabaya', coords: [112.752, -7.257], tone: 'cyan' },
        ],
        mapMetricId: 'konektivitas',
        chartMetricId: 'konektivitas',
        chartRegionCodes: ['3171', '3578', '3273', '7371', '9502'],
      },
      {
        id: 'kj-2',
        chapterLabel: '02 / 05 · SIMPUL TENGAH',
        headline: 'Makassar & Balikpapan: Gerbang Penyeimbang Tengah Nusantara',
        body: 'Pengembangan pelabuhan hub Makassar dan koridor Balikpapan–Samarinda (penyangga IKN) mulai menggeser pusat gravitasi logistik ke tengah kepulauan. Keduanya mencatat skor konektivitas tertinggi di luar Jawa.',
        takeawayMetric: {
          label: 'Hub Penyeimbang',
          value: 'Makassar & Balikpapan',
          tone: 'emerald',
        },
        highlightProvinces: ['6400', '7300'],
        beacons: [
          { code: '6471', label: 'Balikpapan', coords: [116.852, -1.237], tone: 'emerald' },
          { code: '7371', label: 'Makassar', coords: [119.432, -5.147], tone: 'emerald' },
        ],
        mapMetricId: 'konektivitas',
        chartMetricId: 'internet_listrik',
        chartRegionCodes: ['3171', '6471', '7371', '7271', '9301'],
      },
      {
        id: 'kj-3',
        chapterLabel: '03 / 05 · JURANG DIGITAL',
        headline: 'Kesenjangan Internet & Listrik Memperlambat Konvergensi IPM',
        body: 'Analisis regresi silang 514 daerah menunjukkan korelasi sangat kuat antara indeks akses internet-listrik dengan capaian IPM. Di wilayah kepulauan Maluku dan pedalaman Papua, hambatan topografi membuat biaya energi dan bandwidth melonjak tajam.',
        takeawayMetric: {
          label: 'Penentu Utama IPM',
          value: 'Digital & Elektrifikasi',
          tone: 'amber',
        },
        highlightProvinces: ['8100', '8200', '9100', '9200', '9500'],
        beacons: [
          { code: '9502', label: 'Jayawijaya', coords: [138.94, -4.09], tone: 'rose' },
          { code: '9524', label: 'Nduga', coords: [138.35, -4.22], tone: 'rose' },
        ],
        mapMetricId: 'internet_listrik',
        chartMetricId: 'ipm',
        chartRegionCodes: ['3171', '7371', '9301', '9502', '9524'],
      },
      {
        id: 'kj-4',
        chapterLabel: '04 / 05 · TOL LAUT 3D',
        headline: 'Arus Maritim Menjembatani Disparitas Harga Antarpulau',
        body: 'Koridor maritim Tanjung Priok → Tanjung Perak → Makassar → Sorong → Merauke menjadi urat nadi stabilisasi harga pokok. Memperpendek waktu sandar kapal dan mengintegrasikan pelabuhan pengumpan langsung menurunkan beban biaya hidup kawasan timur.',
        takeawayMetric: {
          label: 'Koridor Aktif',
          value: 'Maritim · Logistik · Energi',
          tone: 'cyan',
        },
        highlightProvinces: ['3100', '3500', '7300', '9600', '9300'],
        beacons: [
          { code: '3578', label: 'Tg. Perak', coords: [112.752, -7.257], tone: 'cyan' },
          { code: '7371', label: 'Makassar', coords: [119.432, -5.147], tone: 'cyan' },
          { code: '9301', label: 'Merauke', coords: [140.4, -8.49], tone: 'cyan' },
        ],
        mapMetricId: 'konektivitas',
        chartMetricId: 'pdrb_per_kapita',
        chartRegionCodes: ['3578', '7371', '6471', '9301'],
        cta: {
          label: 'Buka Jaringan Flow Arc 3D',
          to: '/explorer?mode=flow&metric=konektivitas',
        },
      },
      {
        id: 'kj-5',
        chapterLabel: '05 / 05 · PROYEKSI 2030',
        headline: 'Skenario Konvergensi 2026–2030 Jika Konektivitas Dipercepat',
        body: 'Dalam lapisan proyeksi 2030, percepatan konektivitas logistik dan digital di Indonesia Tengah dan Timur menjadi syarat mutlak agar rasio kesenjangan PDRB P90/P10 menyempit secara berkelanjutan.',
        takeawayMetric: {
          label: 'Horizon Proyeksi',
          value: '2026–2030',
          tone: 'emerald',
        },
        highlightProvinces: ['6400', '7200', '7300', '9300', '9400', '9500', '9600'],
        beacons: [
          { code: '6471', label: 'Balikpapan', coords: [116.852, -1.237], tone: 'emerald' },
          { code: '9301', label: 'Merauke', coords: [140.4, -8.49], tone: 'emerald' },
        ],
        mapMetricId: 'ipm',
        chartMetricId: 'konektivitas',
        chartRegionCodes: ['6471', '7371', '9301', '9409', '9502'],
        cta: {
          label: 'Bandingkan Metropolitan vs Timur',
          to: '/compare?codes=3171,3578,6471,7371,9301',
        },
      },
    ],
  },
  {
    slug: 'peta-prioritas-papua',
    kicker: 'ESAI DATA 03 · 4 DOB PAPUA',
    title: 'Peta Prioritas 4 DOB Papua: Mengukur Intervensi Afirmasi',
    subtitle:
      'Pemetaan presisi kode Kemendagri↔BPS untuk Papua Selatan, Papua Tengah, Papua Pegunungan, dan Papua Barat Daya sebagai dasar kebijakan berbasis data.',
    readingTimeMin: 4,
    category: 'Kebijakan Afirmasi',
    accentClass: 'border-rose-500/40 text-rose-300 bg-rose-500/10',
    heroMetric: 'Kode 93 · 94 · 95 · 96 (4 DOB)',
    steps: [
      {
        id: 'pp-1',
        chapterLabel: '01 / 05 · ARSITEKTUR 38 PROVINSI',
        headline: 'Pemekaran 4 Provinsi Baru Mengubah Peta Administratif & Statistik',
        body: 'Sejak pembentukan Papua Selatan (93), Papua Tengah (94), Papua Pegunungan (95), dan Papua Barat Daya (96), agregasi data regional tidak lagi bisa dibaca secara tunggal. Setiap provinsi DOB memiliki profil geografis dan tantangan layanan publik yang kontras.',
        takeawayMetric: {
          label: 'Struktur Baru',
          value: '34 → 38 Provinsi',
          tone: 'cyan',
        },
        highlightProvinces: ['9300', '9400', '9500', '9600'],
        beacons: [
          { code: '9301', label: 'Merauke (93)', coords: [140.4, -8.49], tone: 'cyan' },
          { code: '9409', label: 'Mimika (94)', coords: [136.89, -4.54], tone: 'amber' },
          { code: '9502', label: 'Jayawijaya (95)', coords: [138.94, -4.09], tone: 'rose' },
        ],
        mapMetricId: 'ipm',
        chartMetricId: 'ipm',
        chartRegionCodes: ['9301', '9409', '9502', '9524'],
      },
      {
        id: 'pp-2',
        chapterLabel: '02 / 05 · KONTRAS TOPOGRAFI',
        headline: 'Papua Pegunungan Menghadapi Tantangan Akses Paling Berat di Indonesia',
        body: 'Kabupaten di dataran tinggi seperti Nduga (9524) dan Jayawijaya (9502) bertumpu pada angkutan udara perintis. Akibatnya, indikator akses internet-listrik dan IPM berada di kelompok Low Outlier secara nasional.',
        takeawayMetric: {
          label: 'Prioritas Afirmasi LL',
          value: 'Papua Pegunungan (95)',
          tone: 'rose',
        },
        highlightProvinces: ['9500'],
        beacons: [
          { code: '9524', label: 'Kab. Nduga', coords: [138.35, -4.22], tone: 'rose' },
          { code: '9502', label: 'Kab. Jayawijaya', coords: [138.94, -4.09], tone: 'rose' },
        ],
        mapMetricId: 'kemiskinan',
        chartMetricId: 'kemiskinan',
        chartRegionCodes: ['9524', '9502', '9301', '9409'],
      },
      {
        id: 'pp-3',
        chapterLabel: '03 / 05 · POLARISASI INTERNAL',
        headline: 'Dalam Satu Pulau: PDRB Mimika vs Kabupaten Tetangga',
        body: 'Papua Tengah menyimpan ketimpangan intra-provinsi yang tajam: Mimika menjadi salah satu kabupaten dengan PDRB per kapita tertinggi di Indonesia, sementara kabupaten pegunungan di sekitarnya masih berjuang membangun akses listrik dan pendidikan dasar.',
        takeawayMetric: {
          label: 'Disparitas Internal',
          value: 'Mimika vs Pegunungan',
          tone: 'amber',
        },
        highlightProvinces: ['9400', '9500'],
        beacons: [
          { code: '9409', label: 'Mimika (PDRB Tinggi)', coords: [136.89, -4.54], tone: 'amber' },
          { code: '9524', label: 'Nduga (Prioritas)', coords: [138.35, -4.22], tone: 'rose' },
        ],
        mapMetricId: 'pdrb_per_kapita',
        chartMetricId: 'pdrb_per_kapita',
        chartRegionCodes: ['9409', '9301', '9502', '9524'],
      },
      {
        id: 'pp-4',
        chapterLabel: '04 / 05 · DAYA UNGKIT',
        headline: 'Simulasi Empiris: Kombinasi Digital + Konektivitas + Diversifikasi',
        body: 'Menggunakan model elastisitas OLS dari 514 kabupaten/kota, intervensi terpadu (+20% konektivitas, +20% internet-listrik, dan mitigasi risiko bencana) diproyeksikan mampu mengangkat IPM kabupaten prioritas secara signifikan sekaligus memangkas kemiskinan.',
        takeawayMetric: {
          label: 'Dampak Simulasi',
          value: 'IPM Naik · Miskin Turun',
          tone: 'emerald',
        },
        highlightProvinces: ['9300', '9400', '9500', '9600'],
        beacons: [
          { code: '9524', label: 'Uji Simulasi Nduga', coords: [138.35, -4.22], tone: 'emerald' },
        ],
        mapMetricId: 'internet_listrik',
        chartMetricId: 'internet_listrik',
        chartRegionCodes: ['9409', '9301', '9502', '9524'],
        cta: {
          label: 'Uji Skenario Kebijakan Kab. Nduga',
          to: '/simulator?target=9524',
        },
      },
      {
        id: 'pp-5',
        chapterLabel: '05 / 05 · AUDIT CROSSWALK',
        headline: 'Integritas Kode Kemendagri↔BPS Kunci Akurasi Alokasi Dana',
        body: 'Kesalahan pemetaan kode pasca-pemekaran berisiko mengacaukan penyaluran transfer daerah. Data Observatory kami mendokumentasikan crosswalk 4 digit secara transparan agar setiap analisis dan peta 3D tetap akurat.',
        takeawayMetric: {
          label: 'Standar Data',
          value: '100% Terpetakan',
          tone: 'cyan',
        },
        highlightProvinces: ['9100', '9200', '9300', '9400', '9500', '9600'],
        beacons: [
          { code: '9301', label: 'Papua Selatan', coords: [140.4, -8.49], tone: 'cyan' },
          { code: '9502', label: 'Papua Pegunungan', coords: [138.94, -4.09], tone: 'cyan' },
        ],
        mapMetricId: 'ipm',
        chartMetricId: 'konektivitas',
        chartRegionCodes: ['9301', '9409', '9502', '9524'],
        cta: {
          label: 'Lihat Tabel Crosswalk di Data Observatory',
          to: '/methodology',
        },
      },
    ],
  },
];

export function getScrollyArticle(slug: string): ScrollyArticle | undefined {
  return SCROLLY_ARTICLES.find((a) => a.slug === slug);
}
