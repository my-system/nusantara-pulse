import type {
  AnalyticsTab,
  ArcCategory,
  CameraViewState,
  ColorScaleMode,
  SpatialLevel,
  VizMode,
} from '../types/telemetry';
import type { ShowcaseActionEvent } from '../utils/showcaseBridge';
import type { ShowcaseKpiBadge } from './showcaseTimeline';

export const DIRECTOR_V2_AUDIO_URL = '/assets/showcase-v4-vo.wav';
export const DIRECTOR_V2_DURATION_SEC = 233.14;

export interface DirectorV2Chapter {
  index: number; // 1..9
  code: string; // '01'..'09'
  shortTitle: string;
  fullTitle: string;
  routeLabel: string;
  startSec: number;
  endSec: number;
  accentHex: string;
}

export interface DirectorV2MapState {
  spatialLevel?: SpatialLevel;
  vizMode?: VizMode;
  colorScaleMode?: ColorScaleMode;
  activeYear?: number;
  primaryMetricId?: string;
  secondaryMetricId?: string;
  highlightedCodes?: string[];
  selectedRegionCode?: string | null;
  hoveredRegionCode?: string | null;
  arcCategoryFilter?: ArcCategory | 'all';
  showControlDock?: boolean;
  showAnalyticsLab?: boolean;
  analyticsTab?: AnalyticsTab;
  scatterXMetricId?: string;
  scatterYMetricId?: string;
}

export interface DirectorV2Spotlight {
  targetId: string;
  title: string;
  caption: string;
  metricTag?: string;
  mode?: 'dim' | 'frame-only';
  placement?: 'auto' | 'top' | 'bottom' | 'left' | 'right';
  padding?: number;
}

export interface DirectorV2CursorCue {
  targetId: string;
  click?: boolean;
  label?: string;
  delayMs?: number;
}

export interface DirectorV2HeroStat {
  label: string;
  value: string;
  delta?: string;
  tone?: 'terracotta' | 'cyan' | 'emerald' | 'amber';
}

export interface DirectorV2Cue {
  id: string;
  startSec: number;
  chapterIndex: number; // 1..9
  route: string;
  badgeText: string;
  chapterTitle: string;
  scrollToTargetId?: string;
  scrollBlock?: ScrollLogicalPosition;
  spotlight?: DirectorV2Spotlight;
  cursorTarget?: DirectorV2CursorCue;
  heroStat?: DirectorV2HeroStat;
  mapState?: DirectorV2MapState;
  camera?: CameraViewState;
  orbitActive?: boolean;
  actions?: ShowcaseActionEvent[];
  prefetchRoutes?: string[];
  kpiHighlights?: ShowcaseKpiBadge[];
  showIntroCard?: boolean;
  showOutroCard?: boolean;
  showProofPill?: boolean;
  showYearWatermark?: boolean;
  showBpsProofCard?: boolean;
  hideLegend?: boolean;
  accentTone?: 'terracotta' | 'cyan' | 'emerald' | 'amber';
}

export interface DirectorV2Subtitle {
  startSec: number;
  endSec: number;
  text: string;
}

export interface DirectorCameraKeyframe {
  timeSec: number;
  camera: CameraViewState;
}

/**
 * 9-Chapter Cross-Route Director's Cut V4 ("Studio Edition")
 * synced frame-accurately to `/assets/showcase-v4-vo.wav` (03:53.14 / 233.14s).
 */
export const DIRECTOR_V2_CHAPTERS: DirectorV2Chapter[] = [
  {
    index: 1,
    code: '01',
    shortTitle: 'Command',
    fullTitle: 'Executive Command Hook',
    routeLabel: '/',
    startSec: 0.0,
    endSec: 30.0,
    accentHex: '#E39A67',
  },
  {
    index: 2,
    code: '02',
    shortTitle: 'Atlas 3D',
    fullTitle: '3D Atlas · Time-Travel & Linked Lab',
    routeLabel: '/explorer',
    startSec: 30.0,
    endSec: 83.8,
    accentHex: '#22D3EE',
  },
  {
    index: 3,
    code: '03',
    shortTitle: 'Diagnosa',
    fullTitle: 'Root-Cause & Opportunity Playbook',
    routeLabel: '/region/7206',
    startSec: 83.8,
    endSec: 108.5,
    accentHex: '#34D399',
  },
  {
    index: 4,
    code: '04',
    shortTitle: 'Simulator',
    fullTitle: 'Live What-If Policy Simulation',
    routeLabel: '/simulator',
    startSec: 108.5,
    endSec: 142.0,
    accentHex: '#FBBF24',
  },
  {
    index: 5,
    code: '05',
    shortTitle: 'Matrix',
    fullTitle: 'Bloomberg Matrix & Compare',
    routeLabel: '/rankings → /compare',
    startSec: 142.0,
    endSec: 167.8,
    accentHex: '#22D3EE',
  },
  {
    index: 6,
    code: '06',
    shortTitle: 'Stories',
    fullTitle: 'Editorial Data Journalism',
    routeLabel: '/stories',
    startSec: 167.8,
    endSec: 179.5,
    accentHex: '#E39A67',
  },
  {
    index: 7,
    code: '07',
    shortTitle: 'Interactive',
    fullTitle: 'Viral & Public Interactive Hub',
    routeLabel: '/play',
    startSec: 179.5,
    endSec: 192.6,
    accentHex: '#34D399',
  },
  {
    index: 8,
    code: '08',
    shortTitle: 'Studio',
    fullTitle: 'Command Palette · Export & WebAPI BPS',
    routeLabel: '⌘K + Export HD',
    startSec: 192.6,
    endSec: 209.2,
    accentHex: '#22D3EE',
  },
  {
    index: 9,
    code: '09',
    shortTitle: 'Finale',
    fullTitle: 'Observatory & Grand Finale 2030',
    routeLabel: '/methodology → /explorer',
    startSec: 209.2,
    endSec: DIRECTOR_V2_DURATION_SEC,
    accentHex: '#FBBF24',
  },
];

export const DIRECTOR_V2_SUBTITLES: DirectorV2Subtitle[] = [
  // Ch 01 (0.0 – 30.0)
  {
    startSec: 0.0,
    endSec: 4.5,
    text: '514 kabupaten dan kota di Indonesia menyimpan satu paradoks besar.',
  },
  {
    startSec: 4.5,
    endSec: 12.0,
    text: 'Lihat Kabupaten Morowali: berkat hilirisasi nikel, PDRB per kapitanya melesat hingga Rp 315,6 juta.',
  },
  {
    startSec: 12.0,
    endSec: 17.2,
    text: 'Namun, Indeks Pembangunan Manusianya masih tertahan di 74,70.',
  },
  {
    startSec: 17.2,
    endSec: 30.0,
    text: 'Di Portal Komando Eksekutif ini, 4 indikator makro, saringan 6 koridor pulau, grafik tren 2 sumbu, dan 7 arketipe masalah langsung menyingkap ketimpangan tersebut.',
  },
  // Ch 02 (30.0 – 83.8)
  {
    startSec: 30.0,
    endSec: 37.2,
    text: 'Memasuki Atlas Spasial 3D, kita menjelajah 38 provinsi termasuk 4 DOB Papua',
  },
  {
    startSec: 37.2,
    endSec: 43.4,
    text: 'hingga detail 514 kabupaten dan kota dengan skala elevasi logaritmik anti-distorsi.',
  },
  {
    startSec: 43.4,
    endSec: 53.5,
    text: 'Tampilan bivariat memadukan tinggi PDRB dan warna IPM sekaligus—memperlihatkan kontras Morowali, Badung, dan Tolikara,',
  },
  {
    startSec: 53.5,
    endSec: 57.8,
    text: 'didukung skala deviasi median serta palet Okabe-Ito ramah buta warna.',
  },
  {
    startSec: 57.8,
    endSec: 68.0,
    text: 'Saat lapisan waktu digerakkan dari 2022 melewati 2025 hingga proyeksi 2030, pilar-pilar ekonomi Nusantara tumbuh dinamis melampaui batas waktu.',
  },
  {
    startSec: 68.0,
    endSec: 74.0,
    text: 'Lapisan jalur aliran 3D membuka 24 koridor tol laut dan energi antarpulau.',
  },
  {
    startSec: 74.0,
    endSec: 83.8,
    text: 'Di bawahnya, laboratorium analitik menampilkan korelasi langsung—menyorot satu titik grafik serentak menyalakan poligon 3D di peta.',
  },
  // Ch 03 (83.8 – 108.5)
  {
    startSec: 83.8,
    endSec: 92.2,
    text: 'Masuk ke profil mendalam Kabupaten Morowali, mesin diagnostik akar masalah membedah mengapa kemiskinan masih bertahan di 10,38%.',
  },
  {
    startSec: 92.2,
    endSec: 100.6,
    text: 'Dari 31 wilayah unggulan terkurasi, panduan aksi dua jalur memisahkan peluang warga & UMKM dari prioritas kebijakan Pemda,',
  },
  {
    startSec: 100.6,
    endSec: 108.5,
    text: 'lengkap dengan pembanding Kota Balikpapan yang menekan kemiskinan di bawah 2% serta ringkasan siap cetak PDF.',
  },
  // Ch 04 (108.5 – 142.0)
  {
    startSec: 108.5,
    endSec: 119.0,
    text: 'Satu klik membawa rekomendasi ke Simulator Kebijakan berbasis regresi 514 daerah yang diredam faktor 0,42 kali agar tetap realistis.',
  },
  {
    startSec: 119.0,
    endSec: 127.8,
    text: 'Saat tuas konektivitas, akses internet, diversifikasi non-migas, dan mitigasi bencana digeser bertahap, dampaknya langsung terhitung.',
  },
  {
    startSec: 127.8,
    endSec: 142.0,
    text: 'IPM Morowali terproyeksi naik ke 78,10, kemiskinan turun ke 5,44%, dan peringkat nasional melonjak dari #213 menuju #99 lengkap grafik sebelum vs sesudah.',
  },
  // Ch 05 (142.0 – 167.8)
  {
    startSec: 142.0,
    endSec: 152.8,
    text: 'Di Matriks Peringkat bergaya terminal, ratusan wilayah tersaring instan dengan deteksi anomali Tukey IQR, grafik tren mini 4 tahun, dan ekspor CSV satu klik.',
  },
  {
    startSec: 152.8,
    endSec: 167.8,
    text: 'Saat Morowali, Badung, dan Tolikara diadu pada radar 6 dimensi lalu indikator diganti dari PDRB ke IPM, Badung (84,27) langsung menyalip ke puncak.',
  },
  // Ch 06 (167.8 – 179.5)
  {
    startSec: 167.8,
    endSec: 179.5,
    text: 'Temuan mendalam ini dirangkai dalam 4 esai jurnalisme data interaktif—peta vektor dan grafik otomatis bertransformasi mengikuti guliran narasi.',
  },
  // Ch 07 (179.5 – 192.6)
  {
    startSec: 179.5,
    endSec: 185.6,
    text: 'Agar publik luas ikut terlibat, Studio Interaktif menghadirkan Rapor Daerah 9:16 siap unggah,',
  },
  {
    startSec: 185.6,
    endSec: 188.5,
    text: 'Pencari Kota Ideal sesuai prioritas hidup,',
  },
  {
    startSec: 188.5,
    endSec: 192.6,
    text: 'hingga duel kuis Tebak Nusantara antara Morowali dan Badung.',
  },
  // Ch 08 (192.6 – 209.2)
  {
    startSec: 192.6,
    endSec: 197.8,
    text: 'Bilah Perintah Cepat melompat seketika ke 552 wilayah,',
  },
  {
    startSec: 197.8,
    endSec: 204.8,
    text: 'sementara Studio Ekspor HD menghasilkan visual 16:9 dan 9:16 lengkap sitasi otomatis BPS,',
  },
  {
    startSec: 204.8,
    endSec: 209.2,
    text: 'didukung sinkronisasi WebService resmi BPS dan tautan yang langsung bisa dibagikan.',
  },
  // Ch 09 (209.2 – 233.14)
  {
    startSec: 209.2,
    endSec: 222.2,
    text: 'Didukung pemetaan kode resmi Kemendagri–BPS 38 provinsi dan 4 DOB Papua, mode cadangan 2D, serta arsitektur statis 0 dolar.',
  },
  {
    startSec: 222.2,
    endSec: 228.5,
    text: 'Dan kapan saja Anda ingin menguji data sendiri, tekan jeda untuk mengambil alih kendali peta secara bebas.',
  },
  {
    startSec: 228.5,
    endSec: DIRECTOR_V2_DURATION_SEC,
    text: 'Inilah Nusantara Pulse 3D. Membaca denyut Indonesia dalam satu pandangan.',
  },
];

/**
 * Continuous 3D camera choreography for Explorer chapters (Ch 02: 30.0–83.8s & Ch 09 Finale: 222.2–233.14s).
 */
export const DIRECTOR_V2_CAMERA_SEGMENTS: {
  startSec: number;
  endSec: number;
  keyframes: DirectorCameraKeyframe[];
}[] = [
  {
    startSec: 30.0,
    endSec: 83.8,
    keyframes: [
      // 38 Provinces majestic opening sweep
      { timeSec: 30.0, camera: { lng: 112.0, lat: -2.0, zoom: 4.35, pitch: 52, bearing: -14 } },
      // 4 DOB Papua eastern sweep
      { timeSec: 33.8, camera: { lng: 135.2, lat: -3.8, zoom: 5.25, pitch: 52, bearing: -10 } },
      // Dive into 514 regencies -> Kab. Morowali (7206)
      { timeSec: 38.2, camera: { lng: 121.97, lat: -2.79, zoom: 6.35, pitch: 56, bearing: 12 } },
      { timeSec: 43.4, camera: { lng: 122.1, lat: -2.75, zoom: 6.1, pitch: 55, bearing: 18 } },
      // Contrast Morowali (7206), Badung (5103), Tolikara (9514) across archipelago
      { timeSec: 49.0, camera: { lng: 124.2, lat: -3.4, zoom: 4.55, pitch: 52, bearing: 6 } },
      { timeSec: 53.5, camera: { lng: 118.4, lat: -2.1, zoom: 4.35, pitch: 50, bearing: -4 } },
      // Diverging / Okabe-Ito showcase
      { timeSec: 57.6, camera: { lng: 116.8, lat: -1.8, zoom: 4.28, pitch: 48, bearing: -12 } },
      // Time-Travel 2022 -> 2030 sweeping panorama
      { timeSec: 62.5, camera: { lng: 118.6, lat: -1.7, zoom: 4.35, pitch: 51, bearing: 0 } },
      { timeSec: 67.8, camera: { lng: 120.2, lat: -1.9, zoom: 4.42, pitch: 53, bearing: 10 } },
      // 24 Flow Arcs Tol Laut corridor
      { timeSec: 69.5, camera: { lng: 118.2, lat: -2.2, zoom: 4.32, pitch: 49, bearing: -8 } },
      { timeSec: 73.8, camera: { lng: 119.8, lat: -2.0, zoom: 4.58, pitch: 49, bearing: 2 } },
      // Linked Scatter: frame Morowali in upper half cleanly above AnalyticsLab drawer
      { timeSec: 75.2, camera: { lng: 121.97, lat: -3.9, zoom: 5.55, pitch: 48, bearing: 10 } },
      { timeSec: 79.4, camera: { lng: 115.8, lat: -8.9, zoom: 5.35, pitch: 48, bearing: -6 } },
      { timeSec: 81.8, camera: { lng: 121.97, lat: -3.85, zoom: 5.65, pitch: 50, bearing: 12 } },
      { timeSec: 83.8, camera: { lng: 121.97, lat: -3.85, zoom: 5.65, pitch: 50, bearing: 14 } },
    ],
  },
  {
    startSec: 222.2,
    endSec: DIRECTOR_V2_DURATION_SEC,
    keyframes: [
      { timeSec: 222.2, camera: { lng: 118.2, lat: -1.8, zoom: 4.45, pitch: 50, bearing: -14 } },
      { timeSec: 225.8, camera: { lng: 117.0, lat: -1.5, zoom: 4.22, pitch: 46, bearing: 0 } },
      { timeSec: 229.0, camera: { lng: 116.2, lat: -1.4, zoom: 4.12, pitch: 43, bearing: 10 } },
      {
        timeSec: DIRECTOR_V2_DURATION_SEC,
        camera: { lng: 115.6, lat: -1.35, zoom: 4.06, pitch: 42, bearing: 16 },
      },
    ],
  },
];

export const DIRECTOR_V2_CUES: DirectorV2Cue[] = [
  // =========================================================================
  // BABAK 01 — Executive Command Hook (/) — 00:00 – 00:30
  // =========================================================================
  {
    id: 'v4-ch01-intro',
    startSec: 0.0,
    chapterIndex: 1,
    route: '/',
    badgeText: 'EXECUTIVE COMMAND PORTAL · 514 KAB/KOTA',
    chapterTitle: 'Paradoks Kemakmuran Nusantara',
    showIntroCard: true,
    accentTone: 'terracotta',
    actions: [{ type: 'shell:palette-close' }, { type: 'shell:export-preview-close' }],
    prefetchRoutes: ['/explorer'],
  },
  {
    id: 'v4-ch01-morowali-pdrb',
    startSec: 4.5,
    chapterIndex: 1,
    route: '/',
    badgeText: 'TREN TEMPORAL · KAB. MOROWALI (7206)',
    chapterTitle: 'Ledakan PDRB Hilirisasi Nikel Morowali',
    accentTone: 'terracotta',
    scrollToTargetId: 'overview-temporal-trends',
    scrollBlock: 'center',
    actions: [
      { type: 'overview:set-islands', islands: [] },
      { type: 'overview:select-trend', bpsCode: '7206' },
      { type: 'overview:sweep-trend-year', yearIndex: 3 },
    ],
    heroStat: {
      label: 'PDRB Morowali 2025',
      value: 'Rp 315,6 Jt',
      delta: 'Top Nasional',
      tone: 'terracotta',
    },
    spotlight: {
      targetId: 'overview-temporal-trends',
      title: 'PDRB Meroket ke Rp 315,6 Juta/Kapita',
      caption: 'Grafik ECharts dua sumbu memperlihatkan lonjakan output industri nikel Morowali dibanding median nasional.',
      metricTag: 'BPS 7206 · DUAL-AXIS ECHARTS',
      placement: 'top',
    },
    prefetchRoutes: ['/explorer'],
  },
  {
    id: 'v4-ch01-morowali-ipm',
    startSec: 12.0,
    chapterIndex: 1,
    route: '/',
    badgeText: 'PARADOKS EKSTRAKTIF · GAP KESEJAHTERAAN',
    chapterTitle: 'IPM Tertahan di Tengah Ledakan Output',
    accentTone: 'amber',
    actions: [{ type: 'overview:sweep-trend-year', yearIndex: 3 }],
    heroStat: {
      label: 'IPM Morowali 2025',
      value: '74,70',
      delta: 'Rank #213',
      tone: 'amber',
    },
    spotlight: {
      targetId: 'overview-temporal-trends',
      title: 'IPM Tertahan di 74,70 Poin',
      caption: 'Jurang lebar antara garis PDRB dan IPM menandai nilai tambah tambang belum sepenuhnya terkonversi menjadi kualitas hidup.',
      metricTag: 'IPM 74,70 · GAP STRUKTURAL',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch01-kpis',
    startSec: 17.2,
    chapterIndex: 1,
    route: '/',
    badgeText: 'TELEMETRI MAKRO · 4 PILAR NASIONAL',
    chapterTitle: 'Ringkasan Disparitas Lintas 514 Wilayah',
    accentTone: 'terracotta',
    scrollToTargetId: 'overview-kpi-grid',
    scrollBlock: 'center',
    spotlight: {
      targetId: 'overview-kpi-grid',
      title: '4 Indikator Makro Nasional + Sparkline',
      caption: 'Median PDRB, Median IPM, Rasio Disparitas P90/P10, dan Korelasi Pearson r & Spearman ρ.',
      metricTag: '514 KAB/KOTA · BPS 2022–2030',
      placement: 'bottom',
    },
  },
  {
    id: 'v4-ch01-islands',
    startSec: 20.6,
    chapterIndex: 1,
    route: '/',
    badgeText: 'CROSS-FILTER · 6 KORIDOR PULAU',
    chapterTitle: 'Saringan Interaktif Koridor Kepulauan',
    accentTone: 'terracotta',
    scrollToTargetId: 'overview-island-filter',
    scrollBlock: 'center',
    actions: [{ type: 'overview:set-islands', islands: ['Sulawesi'] }],
    cursorTarget: {
      targetId: 'overview-island-sulawesi',
      click: true,
      label: 'Klik · Koridor Sulawesi',
      delayMs: 320,
    },
    spotlight: {
      targetId: 'overview-island-filter',
      title: 'Cross-Filter 6 Koridor Kepulauan',
      caption: 'Klik satu kepulauan seketika memfilter KPI, kurva tren, dan registri wilayah di seluruh dasbor.',
      metricTag: '6 KORIDOR NUSANTARA',
      placement: 'left',
    },
  },
  {
    id: 'v4-ch01-trends-reset',
    startSec: 23.2,
    chapterIndex: 1,
    route: '/',
    badgeText: 'GRAFIK 2 SUMBU · PROYEKSI 2030',
    chapterTitle: 'Lintasan Historis hingga Proyeksi 2030',
    accentTone: 'cyan',
    scrollToTargetId: 'overview-temporal-trends',
    scrollBlock: 'center',
    actions: [
      { type: 'overview:set-islands', islands: [] },
      { type: 'overview:sweep-trend-year', yearIndex: 8 },
    ],
    spotlight: {
      targetId: 'overview-temporal-trends',
      mode: 'frame-only',
      title: 'Sapuan Otomatis 2022 → 2030',
      caption: 'Kurva membandingkan realisasi resmi BPS 2022–2025 dengan proyeksi trajektori hingga 2030.',
      metricTag: 'HISTORIS + PROYEKSI',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch01-radar',
    startSec: 25.4,
    chapterIndex: 1,
    route: '/',
    badgeText: 'RADAR MASALAH · 7 ARKETIPE STRUKTURAL',
    chapterTitle: 'Klasifikasi Otomatis Sumbatan Pembangunan',
    accentTone: 'terracotta',
    scrollToTargetId: 'overview-radar-extractive',
    scrollBlock: 'center',
    heroStat: {
      label: 'Mesin Diagnostik HRV',
      value: '7 Arketipe',
      delta: '514 Daerah',
      tone: 'terracotta',
    },
    spotlight: {
      targetId: 'overview-radar-extractive',
      title: 'Radar 7 Arketipe Masalah Nasional',
      caption: 'Mengelompokkan tiap kabupaten ke akar sumbatan struktural menuju peringkat dan playbook aksi.',
      metricTag: '7 ARKETIPE · HRV ENGINE',
      placement: 'top',
    },
    prefetchRoutes: ['/explorer'],
  },

  // =========================================================================
  // BABAK 02 — 3D Geospatial Atlas, Color Modes, Time-Travel, Arcs & Lab (/explorer) — 00:30 – 01:23.8
  // =========================================================================
  {
    id: 'v4-ch02-atlas-38',
    startSec: 30.0,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'WEBGL2 ATLAS · 38 PROVINSI',
    chapterTitle: 'Menjelajah 38 Provinsi Nusantara',
    accentTone: 'cyan',
    mapState: {
      spatialLevel: 'province',
      vizMode: 'extrusion',
      colorScaleMode: 'standard',
      activeYear: 2025,
      primaryMetricId: 'pdrb_per_kapita',
      secondaryMetricId: 'ipm',
      highlightedCodes: [],
      selectedRegionCode: null,
      hoveredRegionCode: null,
      showControlDock: false,
      showAnalyticsLab: false,
    },
    kpiHighlights: [
      { label: 'Engine 3D', value: 'WebGL2 60fps', sublabel: 'MapLibre + Deck.gl', tone: 'cyan' },
      { label: 'Skala Spasial', value: '38 Provinsi', sublabel: 'Batas resmi BIG/BPS', tone: 'emerald' },
    ],
  },
  {
    id: 'v4-ch02-papua-dob',
    startSec: 33.8,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'PEMEKARAN TERBARU · 4 DOB PAPUA (93–96)',
    chapterTitle: 'Mencakup Penuh 4 DOB Papua',
    accentTone: 'cyan',
    mapState: {
      spatialLevel: 'province',
      vizMode: 'extrusion',
      colorScaleMode: 'standard',
      activeYear: 2025,
      primaryMetricId: 'pdrb_per_kapita',
      highlightedCodes: ['9300', '9400', '9500', '9600'],
      showAnalyticsLab: false,
    },
    kpiHighlights: [
      { label: 'DOB Papua', value: 'Kode 93–96', sublabel: 'Selatan · Tengah · Pegunungan · Barat Daya', tone: 'amber' },
    ],
  },
  {
    id: 'v4-ch02-regency-514',
    startSec: 37.2,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: '514 KAB/KOTA · ELEVASI LOG1P + P98',
    chapterTitle: 'Menyelam ke 514 Kabupaten & Kota',
    accentTone: 'cyan',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'extrusion',
      colorScaleMode: 'standard',
      activeYear: 2025,
      primaryMetricId: 'pdrb_per_kapita',
      highlightedCodes: ['7206'],
      showAnalyticsLab: false,
    },
    heroStat: {
      label: 'Normalisasi Elevasi',
      value: 'log1p + P98',
      delta: 'Anti-Outlier',
      tone: 'cyan',
    },
    kpiHighlights: [
      { label: 'Granularitas', value: '514 Kab/Kota', sublabel: 'Zoom: Kab. Morowali (7206)', tone: 'cyan' },
    ],
  },
  {
    id: 'v4-ch02-bivariate',
    startSec: 43.4,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'BIVARIATE 3D · TINGGI PDRB × WARNA IPM',
    chapterTitle: 'Tampilan Bivariat Dua Dimensi',
    accentTone: 'amber',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'bivariate',
      colorScaleMode: 'standard',
      activeYear: 2025,
      primaryMetricId: 'pdrb_per_kapita',
      secondaryMetricId: 'ipm',
      highlightedCodes: ['7206'],
      showAnalyticsLab: false,
    },
    spotlight: {
      targetId: 'explorer-bivariate-legend',
      mode: 'frame-only',
      title: 'Matriks Bivariat 3×3 Interaktif',
      caption: 'Tinggi balok 3D membaca PDRB/kapita sementara warna membaca kualitas IPM secara serentak.',
      metricTag: 'TINGGI × WARNA · 0 DIM',
      placement: 'left',
    },
  },
  {
    id: 'v4-ch02-contrast-3poles',
    startSec: 49.0,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: '3 KUTUB KONTRAS · 7206 × 5103 × 9514',
    chapterTitle: 'Kontras Morowali, Badung & Tolikara',
    accentTone: 'amber',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'bivariate',
      colorScaleMode: 'standard',
      activeYear: 2025,
      highlightedCodes: ['7206', '5103', '9514'],
      showAnalyticsLab: false,
    },
    heroStat: {
      label: '3 Kutub Pembangunan',
      value: 'Morowali · Badung · Tolikara',
      tone: 'amber',
    },
    kpiHighlights: [
      { label: 'Morowali (7206)', value: 'PDRB 315,6', sublabel: 'IPM 74,70 · Ekstraktif', tone: 'amber' },
      { label: 'Badung (5103)', value: 'IPM 84,27', sublabel: 'Tolikara (9514) · 52,71', tone: 'emerald' },
    ],
  },
  {
    id: 'v4-ch02-scale-diverging',
    startSec: 53.5,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'SKALA DEVIASI MEDIAN NASIONAL',
    chapterTitle: 'Mengaktifkan Mode Skala Diverging',
    accentTone: 'cyan',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'extrusion',
      colorScaleMode: 'diverging',
      activeYear: 2025,
      primaryMetricId: 'ipm',
      highlightedCodes: [],
      showAnalyticsLab: false,
    },
    heroStat: {
      label: 'Skala Warna',
      value: 'Diverging Δ Median',
      delta: 'Simetris',
      tone: 'cyan',
    },
  },
  {
    id: 'v4-ch02-scale-okabe',
    startSec: 55.6,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'AKSESIBILITAS · PALET OKABE-ITO',
    chapterTitle: 'Palet Ilmiah Ramah Buta Warna',
    accentTone: 'emerald',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'extrusion',
      colorScaleMode: 'colorblind',
      activeYear: 2025,
      primaryMetricId: 'ipm',
      highlightedCodes: [],
      showAnalyticsLab: false,
    },
    heroStat: {
      label: 'Aksesibilitas Visual',
      value: 'Palet Okabe-Ito',
      delta: 'CVD-Safe',
      tone: 'emerald',
    },
  },
  // Time-Travel 2022 -> 2030 Pillar Morphing (57.8s – 68.0s)
  {
    id: 'v4-ch02-tt-2022',
    startSec: 57.8,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'TIME-TRAVEL 3D · DATA HISTORIS 2022',
    chapterTitle: 'Pertumbuhan Pilar Lintas Waktu (2022–2030)',
    accentTone: 'cyan',
    showYearWatermark: true,
    mapState: {
      spatialLevel: 'province',
      vizMode: 'extrusion',
      colorScaleMode: 'standard',
      activeYear: 2022,
      primaryMetricId: 'pdrb_per_kapita',
      highlightedCodes: [],
      showAnalyticsLab: false,
    },
  },
  {
    id: 'v4-ch02-tt-2023',
    startSec: 59.4,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'TIME-TRAVEL 3D · HISTORIS 2023',
    chapterTitle: 'Pertumbuhan Pilar Lintas Waktu (2022–2030)',
    accentTone: 'cyan',
    showYearWatermark: true,
    mapState: { activeYear: 2023 },
  },
  {
    id: 'v4-ch02-tt-2024',
    startSec: 60.8,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'TIME-TRAVEL 3D · HISTORIS 2024',
    chapterTitle: 'Pertumbuhan Pilar Lintas Waktu (2022–2030)',
    accentTone: 'cyan',
    showYearWatermark: true,
    mapState: { activeYear: 2024 },
  },
  {
    id: 'v4-ch02-tt-2025',
    startSec: 61.8,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'TIME-TRAVEL 3D · BASELINE RESMI BPS 2025',
    chapterTitle: 'Melewati Baseline Realisasi 2025',
    accentTone: 'cyan',
    showYearWatermark: true,
    mapState: { activeYear: 2025 },
  },
  {
    id: 'v4-ch02-tt-2026',
    startSec: 63.2,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'TIME-TRAVEL 3D · PROYEKSI TRAJEKTORI 2026',
    chapterTitle: 'Memasuki Horizon Proyeksi 2026–2030',
    accentTone: 'amber',
    showYearWatermark: true,
    mapState: { activeYear: 2026 },
  },
  {
    id: 'v4-ch02-tt-2027',
    startSec: 64.3,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'TIME-TRAVEL 3D · PROYEKSI 2027',
    chapterTitle: 'Ekspansi Pilar Ekonomi Proyeksi',
    accentTone: 'amber',
    showYearWatermark: true,
    mapState: { activeYear: 2027 },
  },
  {
    id: 'v4-ch02-tt-2028',
    startSec: 65.3,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'TIME-TRAVEL 3D · PROYEKSI 2028',
    chapterTitle: 'Ekspansi Pilar Ekonomi Proyeksi',
    accentTone: 'amber',
    showYearWatermark: true,
    mapState: { activeYear: 2028 },
  },
  {
    id: 'v4-ch02-tt-2029',
    startSec: 66.2,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'TIME-TRAVEL 3D · PROYEKSI 2029',
    chapterTitle: 'Ekspansi Pilar Ekonomi Proyeksi',
    accentTone: 'amber',
    showYearWatermark: true,
    mapState: { activeYear: 2029 },
  },
  {
    id: 'v4-ch02-tt-2030',
    startSec: 67.1,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'TIME-TRAVEL 3D · HORIZON 2030',
    chapterTitle: 'Puncak Trajektori Nusantara 2030',
    accentTone: 'amber',
    showYearWatermark: true,
    mapState: { activeYear: 2030 },
  },
  {
    id: 'v4-ch02-flow-arcs',
    startSec: 68.0,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'FLOW ARCS 3D · 24 KORIDOR MARITIM & ENERGI',
    chapterTitle: 'Jaringan 24 Koridor Tol Laut & Energi',
    accentTone: 'cyan',
    showYearWatermark: false,
    mapState: {
      spatialLevel: 'province',
      vizMode: 'flow',
      colorScaleMode: 'standard',
      activeYear: 2025,
      primaryMetricId: 'pdrb_per_kapita',
      arcCategoryFilter: 'all',
      highlightedCodes: [],
      showAnalyticsLab: false,
    },
    kpiHighlights: [
      { label: 'Koridor Aktif', value: '24 Rute 3D', sublabel: 'Tol Laut · Logistik · Energi', tone: 'cyan' },
      { label: 'Aliran Animasi', value: 'Live Photons', sublabel: 'Arus kargo antarpulau', tone: 'emerald' },
    ],
  },
  {
    id: 'v4-ch02-linked-scatter-morowali',
    startSec: 74.0,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'CROSS-BRUSHING 2 ARAH · SCATTER ↔ PETA 3D',
    chapterTitle: 'Laboratorium Analitik & Sorotan Serentak',
    accentTone: 'cyan',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'bivariate',
      colorScaleMode: 'standard',
      activeYear: 2025,
      primaryMetricId: 'pdrb_per_kapita',
      secondaryMetricId: 'ipm',
      highlightedCodes: ['7206'],
      hoveredRegionCode: '7206',
      showAnalyticsLab: true,
      analyticsTab: 'scatter',
      scatterXMetricId: 'pdrb_per_kapita',
      scatterYMetricId: 'ipm',
    },
    spotlight: {
      targetId: 'explorer-analytics-scatter',
      mode: 'frame-only',
      title: 'Cross-Brushing 2 Arah (<1ms)',
      caption: 'Menyorot titik Morowali langsung menyalakan suar radar poligon 3D di kanvas WebGL2 tanpa rebuild layer.',
      metricTag: 'ZERO-REBUILD BRUSHING',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch02-linked-scatter-badung',
    startSec: 79.0,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'CROSS-BRUSHING · PINDAH KE KAB. BADUNG (5103)',
    chapterTitle: 'Sorotan Sinkron Kuadran HH vs HL',
    accentTone: 'emerald',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'bivariate',
      highlightedCodes: ['5103'],
      hoveredRegionCode: '5103',
      showAnalyticsLab: true,
      analyticsTab: 'scatter',
    },
    spotlight: {
      targetId: 'explorer-analytics-scatter',
      mode: 'frame-only',
      title: 'Lompat Instan: Badung (5103)',
      caption: 'Kuadran HH menyala serentak antara grafik korelasi dan pilar Bali-Nusra di peta 3D.',
      metricTag: 'KUADRAN HH · 5103',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch02-linked-scatter-return',
    startSec: 81.4,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'CROSS-BRUSHING · FOKUS MOROWALI (7206)',
    chapterTitle: 'Kembali ke Suar Morowali Sebelum Dossier',
    accentTone: 'cyan',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'bivariate',
      highlightedCodes: ['7206'],
      hoveredRegionCode: '7206',
      showAnalyticsLab: true,
      analyticsTab: 'scatter',
    },
    prefetchRoutes: ['/region/7206'],
  },

  // =========================================================================
  // BABAK 03 — Root-Cause & Opportunity Playbook (/region/7206) — 01:23.8 – 01:48.5
  // =========================================================================
  {
    id: 'v4-ch03-dossier-hero',
    startSec: 83.8,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: 'PROFIL MENDALAM · KAB. MOROWALI (7206)',
    chapterTitle: 'Membuka Profil Mendalam Kab. Morowali',
    accentTone: 'emerald',
    mapState: {
      showAnalyticsLab: false,
      hoveredRegionCode: null,
      selectedRegionCode: null,
      highlightedCodes: [],
    },
    scrollToTargetId: 'dossier-hero',
    scrollBlock: 'start',
    spotlight: {
      targetId: 'dossier-hero',
      title: 'Profil Lengkap Kab. Morowali (BPS 7206)',
      caption: 'Menampilkan posisi kuadran, histori 2022–2030, serta ekspor CSV dan ringkasan siap cetak PDF.',
      metricTag: 'SULAWESI TENGAH · 7206',
      placement: 'bottom',
    },
  },
  {
    id: 'v4-ch03-bottleneck',
    startSec: 86.2,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: 'MESIN DIAGNOSTIK HRV · AKAR MASALAH',
    chapterTitle: 'Membedah Kemiskinan 10,38% di Morowali',
    accentTone: 'terracotta',
    scrollToTargetId: 'dossier-bottleneck-tree',
    scrollBlock: 'center',
    heroStat: {
      label: 'Tingkat Kemiskinan Morowali',
      value: '10,38%',
      delta: 'HRV Root-Cause',
      tone: 'terracotta',
    },
    spotlight: {
      targetId: 'dossier-bottleneck-tree',
      title: 'Pohon Kausalitas Akar Masalah',
      caption: 'Mengurai gejala indikator menjadi akar sumbatan konektivitas, diversifikasi lokal, dan modal manusia.',
      metricTag: 'KEMISKINAN 10,38% · HRV',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch03-playbook-umkm',
    startSec: 92.2,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: '31 WILAYAH TERKURASI · JALUR WARGA & UMKM',
    chapterTitle: 'Panduan Aksi 2 Jalur · Masyarakat & UMKM',
    accentTone: 'emerald',
    scrollToTargetId: 'dossier-dual-playbook',
    scrollBlock: 'center',
    actions: [{ type: 'dossier:set-playbook-track', track: 'masyarakat-umkm' }],
    heroStat: {
      label: 'Basis Pengetahuan',
      value: '31 Playbook',
      delta: 'Flagship Terkurasi',
      tone: 'emerald',
    },
    spotlight: {
      targetId: 'dossier-dual-playbook',
      title: 'Jalur 1: Peluang Nyata Warga & UMKM',
      caption: 'Rekomendasi konkret rantai pasok lokal, logistik, dan jasa non-tambang yang dapat dijalankan pelaku usaha.',
      metricTag: 'TRACK MASYARAKAT & UMKM',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch03-playbook-pemda',
    startSec: 96.6,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: 'DUAL-TRACK PLAYBOOK · KEBIJAKAN PEMDA',
    chapterTitle: 'Prioritas Belanja & Intervensi Pemda',
    accentTone: 'emerald',
    scrollToTargetId: 'dossier-dual-playbook',
    scrollBlock: 'center',
    actions: [{ type: 'dossier:set-playbook-track', track: 'pemda-kebijakan' }],
    cursorTarget: {
      targetId: 'dossier-tab-pemda',
      click: true,
      label: 'Klik · Kebijakan Pemda',
      delayMs: 280,
    },
    spotlight: {
      targetId: 'dossier-playbook-sim-cta',
      mode: 'frame-only',
      title: 'Terhubung Langsung ke Simulator Kebijakan',
      caption: 'Setiap prioritas belanja daerah membawa parameter preset terkalibrasi untuk diuji pada regresi What-If.',
      metricTag: '1-KLIK KE SIMULATOR',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch03-peer-bridge',
    startSec: 100.6,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: 'PEER SUCCESS BRIDGE · KOTA BALIKPAPAN (6471)',
    chapterTitle: 'Bukti Pembanding Kota Balikpapan',
    accentTone: 'emerald',
    scrollToTargetId: 'dossier-peer-bridge',
    scrollBlock: 'center',
    heroStat: {
      label: 'Benchmark Kota Balikpapan',
      value: 'Kemiskinan < 2%',
      delta: '1,97% · BPS 6471',
      tone: 'emerald',
    },
    spotlight: {
      targetId: 'dossier-peer-bridge',
      title: 'Bukti Empiris Kota Balikpapan (BPS 6471)',
      caption: 'Kota energi-industri yang sukses mengonversi pertumbuhan ekonomi menjadi IPM 83,23 & kemiskinan 1,97%.',
      metricTag: 'PEER MATCH · 6471',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch03-print-pdf',
    startSec: 105.4,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: 'EXECUTIVE BRIEF · CETAK PDF & EKSPOR CSV',
    chapterTitle: 'Ringkasan Siap Cetak ke Format PDF',
    accentTone: 'cyan',
    scrollToTargetId: 'dossier-hero',
    scrollBlock: 'start',
    cursorTarget: {
      targetId: 'dossier-print-pdf-btn',
      click: false,
      label: 'Cetak Ringkasan PDF',
      delayMs: 360,
    },
    spotlight: {
      targetId: 'dossier-print-pdf-btn',
      mode: 'frame-only',
      title: 'Stylesheet Khusus Cetak Executive Brief',
      caption: 'Menyembunyikan navigasi dan merender ringkasan diagnosis lengkap menjadi dokumen PDF siap rapat.',
      metricTag: '@MEDIA PRINT PDF',
      placement: 'bottom',
    },
    prefetchRoutes: ['/simulator'],
  },

  // =========================================================================
  // BABAK 04 — Live What-If Policy Simulation (/simulator) — 01:48.5 – 02:22.0
  // =========================================================================
  {
    id: 'v4-ch04-sim-preset',
    startSec: 108.5,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'SIMULATOR KEBIJAKAN · OLS 514 DAERAH',
    chapterTitle: 'Regresi Empiris dengan Redaman 0,42×',
    accentTone: 'amber',
    scrollToTargetId: 'simulator-preset-banner',
    scrollBlock: 'start',
    heroStat: {
      label: 'Kalibrasi Regresi',
      value: 'Faktor 0,42×',
      delta: 'Anti-Multikolinearitas',
      tone: 'amber',
    },
    spotlight: {
      targetId: 'simulator-preset-banner',
      title: 'Preset Playbook Morowali (BPS 7206)',
      caption: 'Koefisien regresi lintas 514 daerah diredam 0,42× agar simulasi tidak melebih-lebihkan proyeksi dampak.',
      metricTag: 'DAMPED OLS 0,42×',
      placement: 'bottom',
    },
  },
  {
    id: 'v4-ch04-sim-lever-1',
    startSec: 119.0,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'INTERVENSI 1/4 · KONEKTIVITAS +24%',
    chapterTitle: 'Menggeser Tuas Konektivitas Logistik',
    accentTone: 'amber',
    scrollToTargetId: 'simulator-workspace-grid',
    scrollBlock: 'center',
    actions: [
      {
        type: 'simulator:animate-levers',
        target: {
          connectivityPct: 24,
          infrastructurePct: 0,
          nonMigasPct: 0,
          disasterRiskPct: 0,
        },
        durationMs: 1600,
      },
    ],
    cursorTarget: {
      targetId: 'simulator-slider-conn',
      click: false,
      label: 'Konektivitas +24%',
      delayMs: 220,
    },
    spotlight: {
      targetId: 'simulator-workspace-grid',
      mode: 'frame-only',
      title: 'Simulasi Tuas Logistik & Efek Langsung KPI',
      caption: 'Panel kiri menggerakkan tuas sementara panel kanan menghitung elastisitas IPM dan peringkat real-time.',
      metricTag: 'STAGE 1/4 · CONN +24%',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch04-sim-lever-2',
    startSec: 121.0,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'INTERVENSI 2/4 · AKSES INTERNET +18%',
    chapterTitle: 'Akselerasi Akses Internet & Listrik',
    accentTone: 'amber',
    actions: [
      {
        type: 'simulator:animate-levers',
        target: {
          connectivityPct: 24,
          infrastructurePct: 18,
          nonMigasPct: 0,
          disasterRiskPct: 0,
        },
        durationMs: 1500,
      },
    ],
    cursorTarget: {
      targetId: 'simulator-slider-net',
      click: false,
      label: 'Internet +18%',
      delayMs: 120,
    },
  },
  {
    id: 'v4-ch04-sim-lever-3',
    startSec: 122.8,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'INTERVENSI 3/4 · DIVERSIFIKASI NON-MIGAS +22%',
    chapterTitle: 'Diversifikasi Ekonomi Non-Migas & UMKM',
    accentTone: 'amber',
    actions: [
      {
        type: 'simulator:animate-levers',
        target: {
          connectivityPct: 24,
          infrastructurePct: 18,
          nonMigasPct: 22,
          disasterRiskPct: 0,
        },
        durationMs: 1500,
      },
    ],
    cursorTarget: {
      targetId: 'simulator-slider-nonmigas',
      click: false,
      label: 'Non-Migas +22%',
      delayMs: 120,
    },
  },
  {
    id: 'v4-ch04-sim-lever-4',
    startSec: 124.8,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'INTERVENSI 4/4 · MITIGASI BENCANA −15%',
    chapterTitle: 'Menekan Indeks Risiko Bencana',
    accentTone: 'emerald',
    actions: [
      {
        type: 'simulator:animate-levers',
        target: {
          connectivityPct: 24,
          infrastructurePct: 18,
          nonMigasPct: 22,
          disasterRiskPct: -15,
        },
        durationMs: 1500,
      },
    ],
    cursorTarget: {
      targetId: 'simulator-slider-disaster',
      click: false,
      label: 'Mitigasi −15%',
      delayMs: 120,
    },
  },
  {
    id: 'v4-ch04-sim-kpi-ipm',
    startSec: 127.8,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=24&net=18&nonmigas=22&disaster=-15&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'HASIL SIMULASI · IPM 74,70 → 78,10',
    chapterTitle: 'Proyeksi IPM Naik ke 78,10 Poin',
    accentTone: 'emerald',
    scrollToTargetId: 'simulator-kpi-grid',
    scrollBlock: 'center',
    heroStat: {
      label: 'Proyeksi IPM Morowali',
      value: '78,10',
      delta: 'Naik +3,40 Poin',
      tone: 'emerald',
    },
    spotlight: {
      targetId: 'simulator-kpi-grid',
      mode: 'frame-only',
      title: 'Dampak Terukur di 4 KPI Utama',
      caption: 'IPM naik ke 78,10 dan kemiskinan terpangkas hampir separuhnya secara real-time.',
      metricTag: '74,70 → 78,10 IPM',
      placement: 'bottom',
    },
  },
  {
    id: 'v4-ch04-sim-kpi-rank',
    startSec: 133.5,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=24&net=18&nonmigas=22&disaster=-15&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'LONJAKAN PERINGKAT · #213 → #99 NASIONAL',
    chapterTitle: 'Kemiskinan 5,44% & Lonjakan +114 Peringkat',
    accentTone: 'amber',
    heroStat: {
      label: 'Kemiskinan & Peringkat',
      value: '5,44% · #99',
      delta: 'Lonjak +114 Pos',
      tone: 'amber',
    },
    spotlight: {
      targetId: 'simulator-kpi-grid',
      mode: 'frame-only',
      title: 'Kemiskinan 5,44% · Rank #213 → #99',
      caption: 'Pergeseran peringkat nasional dihitung langsung terhadap seluruh 514 kabupaten dan kota.',
      metricTag: '#213 → #99 NASIONAL',
      placement: 'bottom',
    },
  },
  {
    id: 'v4-ch04-sim-chart',
    startSec: 138.2,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=24&net=18&nonmigas=22&disaster=-15&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'BEFORE VS AFTER · GRAFIK PERBANDINGAN',
    chapterTitle: 'Grafik Baseline vs Skenario Intervensi',
    accentTone: 'amber',
    scrollToTargetId: 'simulator-comparison-chart',
    scrollBlock: 'center',
    actions: [{ type: 'simulator:sweep-chart', dataIndex: 2 }],
    spotlight: {
      targetId: 'simulator-comparison-chart',
      title: 'Visualisasi Sebelum & Sesudah',
      caption: 'Menampilkan garis acuan median nasional agar pengambil kebijakan melihat posisi target sesungguhnya.',
      metricTag: 'ECHARTS LIVE DELTA',
      placement: 'top',
    },
    prefetchRoutes: ['/rankings', '/compare'],
  },

  // =========================================================================
  // BABAK 05 — Bloomberg Matrix & Head-to-Head Compare (/rankings → /compare) — 02:22.0 – 02:47.8
  // =========================================================================
  {
    id: 'v4-ch05-rankings-filter',
    startSec: 142.0,
    chapterIndex: 5,
    route: '/rankings',
    badgeText: 'MATRIKS PERINGKAT · 514 KABUPATEN/KOTA',
    chapterTitle: 'Filter Instan Arketipe & Tukey IQR',
    accentTone: 'cyan',
    scrollToTargetId: 'rankings-filter-bar',
    scrollBlock: 'start',
    actions: [{ type: 'rankings:set-archetype', archetype: 'extractive-paradox' }],
    cursorTarget: {
      targetId: 'rankings-chip-extractive',
      click: true,
      label: 'Filter: Paradoks Ekstraktif',
      delayMs: 280,
    },
    spotlight: {
      targetId: 'rankings-filter-bar',
      title: 'Saringan Instan Arketipe + Anomali IQR',
      caption: 'Menyaring ratusan kabupaten berdasarkan arketipe struktural dan pagar outlier statistik Tukey IQR.',
      metricTag: 'FILTER: EXTRACTION PARADOX',
      placement: 'bottom',
    },
  },
  {
    id: 'v4-ch05-rankings-table',
    startSec: 146.5,
    chapterIndex: 5,
    route: '/rankings',
    badgeText: 'TABEL VIRTUAL 60FPS · SPARKLINE & CSV',
    chapterTitle: 'Grafik Tren Mini 4 Tahun & Ekspor CSV',
    accentTone: 'cyan',
    scrollToTargetId: 'rankings-virtual-table',
    scrollBlock: 'center',
    actions: [{ type: 'rankings:scroll-top', topPx: 460, durationMs: 4000 }],
    heroStat: {
      label: 'Anomali & Tren Mini',
      value: 'Tukey IQR',
      delta: 'Sparkline 2022–25',
      tone: 'cyan',
    },
    spotlight: {
      targetId: 'rankings-virtual-table',
      title: 'Virtualisasi 514 Wilayah + Sparkline 4 Tahun',
      caption: 'Gulir tabel mulus 60fps lengkap skor-Z, penanda outlier statistik, dan unduhan dataset CSV siap olah.',
      metricTag: 'TANSTACK VIRTUAL · 60 FPS',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch05-rankings-csv',
    startSec: 150.6,
    chapterIndex: 5,
    route: '/rankings',
    badgeText: 'EKSPOR DATA · CSV RESMI BPS 1-KLIK',
    chapterTitle: 'Unduh Dataset CSV Siap Riset',
    accentTone: 'emerald',
    scrollToTargetId: 'rankings-export-csv-btn',
    scrollBlock: 'start',
    cursorTarget: {
      targetId: 'rankings-export-csv-btn',
      click: false,
      label: 'Ekspor CSV 1-Klik',
      delayMs: 140,
    },
  },
  {
    id: 'v4-ch05-compare-radar',
    startSec: 152.8,
    chapterIndex: 5,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'KOMPARASI · MOROWALI × BADUNG × TOLIKARA',
    chapterTitle: 'Duel 3 Kutub pada Radar 6 Dimensi',
    accentTone: 'cyan',
    scrollToTargetId: 'compare-radar-chart',
    scrollBlock: 'center',
    actions: [
      { type: 'compare:set-bar-metric', metricId: 'pdrb_per_kapita' },
      { type: 'compare:sweep-radar', seriesIndex: 1 },
    ],
    spotlight: {
      targetId: 'compare-radar-chart',
      mode: 'frame-only',
      title: 'Profil Radar 6 Dimensi Ternormalisasi',
      caption: 'Membandingkan PDRB, IPM, kemiskinan, konektivitas, akses internet, dan diversifikasi ekonomi secara visual.',
      metricTag: '7206 · 5103 · 9514',
      placement: 'right',
    },
  },
  {
    id: 'v4-ch05-compare-pdrb',
    startSec: 158.8,
    chapterIndex: 5,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'INDIKATOR PDRB · MOROWALI MEMIMPIN',
    chapterTitle: 'Skor PDRB per Kapita (Morowali #1)',
    accentTone: 'amber',
    scrollToTargetId: 'compare-bar-chart',
    scrollBlock: 'center',
    actions: [{ type: 'compare:set-bar-metric', metricId: 'pdrb_per_kapita' }],
    spotlight: {
      targetId: 'compare-bar-chart',
      mode: 'frame-only',
      title: 'Pada PDRB, Morowali Jauh di Puncak',
      caption: 'Output ekstraktif Morowali (315,6 Jt) melampaui Badung — sebelum indikator diganti ke kualitas manusia.',
      metricTag: 'PDRB: MOROWALI UNGGUL',
      placement: 'left',
    },
  },
  {
    id: 'v4-ch05-compare-ipm-flip',
    startSec: 161.6,
    chapterIndex: 5,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'PEMBALIKAN PERINGKAT · PDRB → IPM',
    chapterTitle: 'Badung (84,27) Seketika Menyalip ke Puncak',
    accentTone: 'emerald',
    actions: [{ type: 'compare:set-bar-metric', metricId: 'ipm' }],
    cursorTarget: {
      targetId: 'compare-metric-ipm-btn',
      click: true,
      label: 'Klik · Ganti ke IPM',
      delayMs: 200,
    },
    heroStat: {
      label: 'Puncak IPM Kohort',
      value: 'Badung 84,27',
      delta: 'Salip Morowali',
      tone: 'emerald',
    },
    spotlight: {
      targetId: 'compare-bar-chart',
      mode: 'frame-only',
      title: 'Pembalikan Peringkat: Badung 84,27',
      caption: 'Begitu indikator diganti ke IPM, Badung langsung mengungguli Morowali (74,70) dan Tolikara (52,71).',
      metricTag: 'FLIP: PDRB → IPM',
      placement: 'left',
    },
    prefetchRoutes: ['/stories/paradoks-ekstraktif'],
  },

  // =========================================================================
  // BABAK 06 — Editorial Data Journalism (/stories/paradoks-ekstraktif) — 02:47.8 – 02:59.5
  // =========================================================================
  {
    id: 'v4-ch06-story-step0',
    startSec: 167.8,
    chapterIndex: 6,
    route: '/stories/paradoks-ekstraktif',
    badgeText: 'JURNALISME DATA · 4 ESAI SCROLLYTELLING',
    chapterTitle: 'Esai Interaktif Ringan & Cepat',
    accentTone: 'terracotta',
    actions: [{ type: 'story:scroll-step', stepIndex: 0 }],
    heroStat: {
      label: 'Format Editorial',
      value: '4 Esai Data',
      delta: '0 WebGL Overhead',
      tone: 'terracotta',
    },
    spotlight: {
      targetId: 'story-step-0',
      mode: 'frame-only',
      title: 'Narasi Jurnalistik Berbasis Bukti BPS',
      caption: 'Tanpa overhead WebGL, cerita terbuka instan dan peta vektor kanan langsung menyorot klaster utama.',
      metricTag: 'BABAK NARASI 01',
      placement: 'bottom',
    },
  },
  {
    id: 'v4-ch06-story-step1',
    startSec: 172.6,
    chapterIndex: 6,
    route: '/stories/paradoks-ekstraktif',
    badgeText: 'AUTO-SYNC STAGE · BABAK NARASI 02',
    chapterTitle: 'Peta & Grafik Berubah Mengikuti Guliran',
    accentTone: 'terracotta',
    actions: [{ type: 'story:scroll-step', stepIndex: 1 }],
    spotlight: {
      targetId: 'story-step-1',
      mode: 'frame-only',
      title: 'Sinkronisasi Narasi ↔ Peta & Grafik',
      caption: 'Panggung visual di sebelah kanan otomatis berubah menyertai perpindahan argumen cerita.',
      metricTag: 'INTERSECTION OBSERVER · 0 DIM',
      placement: 'bottom',
    },
  },
  {
    id: 'v4-ch06-story-stage',
    startSec: 175.8,
    chapterIndex: 6,
    route: '/stories/paradoks-ekstraktif',
    badgeText: 'STICKY VISUAL STAGE · VEKTOR + ECHARTS',
    chapterTitle: 'Transformasi Otomatis Visual Samping',
    accentTone: 'terracotta',
    actions: [{ type: 'story:scroll-step', stepIndex: 2 }],
    spotlight: {
      targetId: 'story-sticky-stage',
      mode: 'frame-only',
      title: 'Peta Vektor 38 Provinsi + Grafik ECharts',
      caption: 'Pembaca melihat bukti spasial dan grafik batang berdampingan sepanjang guliran artikel.',
      metricTag: 'SVG VEKTOR + ECHARTS',
      placement: 'left',
    },
    prefetchRoutes: ['/play'],
  },

  // =========================================================================
  // BABAK 07 — Viral & Public Interactive Hub (/play) — 02:59.5 – 03:12.6
  // =========================================================================
  {
    id: 'v4-ch07-rapor',
    startSec: 179.5,
    chapterIndex: 7,
    route: '/play?tab=rapor&code=7206',
    badgeText: 'STUDIO INTERAKTIF · RAPOR DAERAH 9:16',
    chapterTitle: 'Kartu Rapor 9:16 Siap Unggah ke Sosmed',
    accentTone: 'emerald',
    scrollToTargetId: 'play-rapor-canvas',
    scrollBlock: 'start',
    actions: [{ type: 'rapor:set-theme', theme: 'paradox' }],
    spotlight: {
      targetId: 'play-rapor-canvas',
      mode: 'frame-only',
      title: 'Kanvas HD 1080×1920 px Siap Bagikan',
      caption: 'Merangkum skor PDRB, IPM, dan arketipe wilayah menjadi kartu story vertikal yang menarik publik luas.',
      metricTag: 'FORMAT 9:16 · MOROWALI',
      placement: 'left',
    },
  },
  {
    id: 'v4-ch07-matcher',
    startSec: 185.6,
    chapterIndex: 7,
    route: '/play?tab=matcher',
    badgeText: 'STUDIO INTERAKTIF · PENCARI KOTA IDEAL',
    chapterTitle: 'Pencari Kota Ideal Sesuai Prioritas Hidup',
    accentTone: 'emerald',
    scrollToTargetId: 'play-matcher-podium',
    scrollBlock: 'start',
    actions: [{ type: 'matcher:select-preset', presetId: 'remote-worker' }],
    cursorTarget: {
      targetId: 'play-matcher-preset-remote',
      click: true,
      label: 'Klik · Pekerja Remote',
      delayMs: 180,
    },
    spotlight: {
      targetId: 'play-matcher-podium',
      mode: 'frame-only',
      title: 'Podium Skoring 514 Kab/Kota',
      caption: 'Menyaring kota terbaik secara instan berdasarkan akses internet, kesehatan, dan biaya hidup.',
      metricTag: 'PRESET: REMOTE WORKER',
      placement: 'left',
    },
  },
  {
    id: 'v4-ch07-quiz-load',
    startSec: 188.5,
    chapterIndex: 7,
    route: '/play?tab=quiz',
    badgeText: 'STUDIO INTERAKTIF · TEBAK NUSANTARA',
    chapterTitle: 'Duel Kuis Data: Morowali vs Badung',
    accentTone: 'emerald',
    scrollToTargetId: 'play-quiz-arena',
    scrollBlock: 'start',
    actions: [
      {
        type: 'quiz:load-demo-round',
        codeA: '7206',
        codeB: '5103',
        categoryId: 'ipm',
      },
    ],
    spotlight: {
      targetId: 'play-quiz-arena',
      mode: 'frame-only',
      title: 'Duel Intuisi: Morowali (74,70) vs Badung',
      caption: 'Menantang publik menebak apakah IPM Kabupaten Badung lebih tinggi atau lebih rendah.',
      metricTag: 'DUEL IPM · 7206 vs 5103',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch07-quiz-reveal',
    startSec: 190.4,
    chapterIndex: 7,
    route: '/play?tab=quiz',
    badgeText: 'TEBAK NUSANTARA · JAWABAN TERUNGKAP',
    chapterTitle: 'Badung Unggul IPM 84,27 di Atas Morowali',
    accentTone: 'emerald',
    actions: [
      {
        type: 'quiz:reveal-demo-round',
        codeA: '7206',
        codeB: '5103',
        categoryId: 'ipm',
        direction: 'higher',
      },
    ],
    cursorTarget: {
      targetId: 'play-quiz-btn-higher',
      click: true,
      label: 'Tebak · Lebih Tinggi',
      delayMs: 80,
    },
    heroStat: {
      label: 'Tebak Nusantara',
      value: 'Badung 84,27',
      delta: 'Tepat +1 Streak',
      tone: 'emerald',
    },
    prefetchRoutes: ['/compare', '/methodology'],
  },

  // =========================================================================
  // BABAK 08 — Power-User, Studio Export HD & BPS WebAPI (/compare overlay) — 03:12.6 – 03:29.2
  // =========================================================================
  {
    id: 'v4-ch08-palette-open',
    startSec: 192.6,
    chapterIndex: 8,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'PENELITI · BILAH PERINTAH CEPAT (⌘K)',
    chapterTitle: 'Lompat Seketika ke 552 Wilayah',
    accentTone: 'cyan',
    actions: [
      { type: 'shell:palette-open' },
      { type: 'shell:palette-type', query: 'Morowali 7206' },
    ],
    heroStat: {
      label: 'Bilah Perintah Cepat',
      value: '552 Wilayah',
      delta: 'Multi-Token Search',
      tone: 'cyan',
    },
  },
  {
    id: 'v4-ch08-export-16x9',
    startSec: 197.8,
    chapterIndex: 8,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'STUDIO EKSPOR HD · FORMAT SLIDE 16:9',
    chapterTitle: 'Visual 16:9 Lengkap Sitasi Otomatis BPS',
    accentTone: 'terracotta',
    actions: [
      { type: 'shell:palette-close' },
      { type: 'shell:export-preview-open', ratio: '16:9' },
    ],
  },
  {
    id: 'v4-ch08-export-9x16',
    startSec: 201.4,
    chapterIndex: 8,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'STUDIO EKSPOR HD · FORMAT VERTIKAL 9:16',
    chapterTitle: 'Peralihan Seketika ke Rasio 9:16 (1080×1920)',
    accentTone: 'terracotta',
    actions: [{ type: 'shell:export-preview-ratio', ratio: '9:16' }],
    cursorTarget: {
      targetId: 'export-ratio-9x16-btn',
      click: true,
      label: 'Klik · Format 9:16',
      delayMs: 220,
    },
  },
  {
    id: 'v4-ch08-bps-sync-proof',
    startSec: 204.8,
    chapterIndex: 8,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'INTEGRASI DATA · WEBSERVICE BPS & URL',
    chapterTitle: 'Sinkronisasi Resmi BPS & Tautan Siap Bagikan',
    accentTone: 'cyan',
    showBpsProofCard: true,
    actions: [{ type: 'shell:export-preview-close' }],
    prefetchRoutes: ['/methodology', '/explorer'],
  },

  // =========================================================================
  // BABAK 09 — Methodology & Unobstructed Grand Finale Orbit (/methodology → /explorer) — 03:29.2 – 03:53.14
  // =========================================================================
  {
    id: 'v4-ch09-methodology-crosswalk',
    startSec: 209.2,
    chapterIndex: 9,
    route: '/methodology',
    badgeText: 'DATA OBSERVATORY · CROSSWALK 38 & 4 DOB PAPUA',
    chapterTitle: 'Pemetaan Kode Resmi Kemendagri ↔ BPS',
    accentTone: 'cyan',
    showProofPill: true,
    showBpsProofCard: false,
    actions: [{ type: 'shell:export-preview-close' }],
    scrollToTargetId: 'methodology-crosswalk',
    scrollBlock: 'start',
    spotlight: {
      targetId: 'methodology-crosswalk',
      title: 'Validasi Resmi 38 Provinsi & 4 DOB Papua',
      caption: 'Menjaga konsistensi kode Kemendagri terhadap kode BPS terbaru (93–96) lintas seluruh modul analitik.',
      metricTag: 'DOB PAPUA 93–96 · VERIFIED',
      placement: 'top',
    },
  },
  {
    id: 'v4-ch09-methodology-arch',
    startSec: 217.6,
    chapterIndex: 9,
    route: '/methodology',
    badgeText: 'ARSITEKTUR · CADANGAN 2D & STATIS $0 VERCEL',
    chapterTitle: 'Mode Cadangan 2D & Arsitektur Statis Nol Dolar',
    accentTone: 'emerald',
    showProofPill: true,
    scrollToTargetId: 'methodology-architecture',
    scrollBlock: 'center',
    heroStat: {
      label: 'Ketahanan Platform',
      value: 'Static $0',
      delta: '+ Cadangan 2D',
      tone: 'emerald',
    },
    spotlight: {
      targetId: 'methodology-architecture',
      title: 'Isolasi WebGL2 · 2D Fallback · $0 Hosting',
      caption: 'Rute analitik bebas beban GPU, perangkat non-WebGL otomatis mendapat kanvas 2D, tanpa biaya server.',
      metricTag: '0$ STATIC-FIRST ARCHITECTURE',
      placement: 'top',
    },
    prefetchRoutes: ['/explorer'],
  },
  {
    id: 'v4-ch09-finale-orbit',
    startSec: 222.2,
    chapterIndex: 9,
    route: '/explorer',
    badgeText: 'GRAND FINALE · ORBIT NUSANTARA 2030',
    chapterTitle: 'Tekan Jeda Kapan Saja untuk Eksplorasi Bebas',
    accentTone: 'amber',
    orbitActive: true,
    showYearWatermark: true,
    heroStat: {
      label: 'Kendali Presenter',
      value: 'Pause → Explore',
      delta: 'Space / Klik Peta',
      tone: 'amber',
    },
    mapState: {
      spatialLevel: 'province',
      vizMode: 'extrusion',
      colorScaleMode: 'standard',
      activeYear: 2030,
      primaryMetricId: 'pdrb_per_kapita',
      secondaryMetricId: 'ipm',
      highlightedCodes: [],
      selectedRegionCode: null,
      hoveredRegionCode: null,
      showControlDock: false,
      showAnalyticsLab: false,
    },
  },
  {
    id: 'v4-ch09-outro-card',
    startSec: 228.5,
    chapterIndex: 9,
    route: '/explorer',
    badgeText: "DIRECTOR'S CUT V4 FINALE · 9 BABAK",
    chapterTitle: 'Membaca Denyut Indonesia Dalam Satu Pandangan',
    accentTone: 'amber',
    orbitActive: true,
    showYearWatermark: false,
    hideLegend: true,
    showOutroCard: true,
    mapState: {
      spatialLevel: 'province',
      vizMode: 'extrusion',
      colorScaleMode: 'standard',
      activeYear: 2030,
      primaryMetricId: 'pdrb_per_kapita',
      secondaryMetricId: 'ipm',
      highlightedCodes: [],
      selectedRegionCode: null,
      hoveredRegionCode: null,
      showControlDock: false,
      showAnalyticsLab: false,
    },
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngleDeg(a: number, b: number, t: number): number {
  let diff = ((b - a + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return a + diff * t;
}

export function getActiveDirectorCue(timeSec: number): DirectorV2Cue {
  const t = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
  let active = DIRECTOR_V2_CUES[0];
  for (let i = 0; i < DIRECTOR_V2_CUES.length; i++) {
    if (t >= DIRECTOR_V2_CUES[i].startSec) {
      active = DIRECTOR_V2_CUES[i];
    } else {
      break;
    }
  }
  return active;
}

export function getActiveDirectorChapter(timeSec: number): DirectorV2Chapter {
  const t = clamp(Number.isFinite(timeSec) ? timeSec : 0, 0, DIRECTOR_V2_DURATION_SEC);
  for (let i = DIRECTOR_V2_CHAPTERS.length - 1; i >= 0; i--) {
    if (t >= DIRECTOR_V2_CHAPTERS[i].startSec) {
      return DIRECTOR_V2_CHAPTERS[i];
    }
  }
  return DIRECTOR_V2_CHAPTERS[0];
}

export function getActiveDirectorSubtitle(timeSec: number): { text: string; index: number } {
  const t = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
  for (let i = 0; i < DIRECTOR_V2_SUBTITLES.length; i++) {
    const sub = DIRECTOR_V2_SUBTITLES[i];
    if (t >= sub.startSec && t < sub.endSec) {
      return { text: sub.text, index: i };
    }
  }
  return { text: '', index: -1 };
}

export function getDirectorChapterProgress(timeSec: number): {
  chapter: DirectorV2Chapter;
  progress01: number;
} {
  const chapter = getActiveDirectorChapter(timeSec);
  const span = Math.max(0.1, chapter.endSec - chapter.startSec);
  const progress01 = clamp((timeSec - chapter.startSec) / span, 0, 1);
  return { chapter, progress01: Number(progress01.toFixed(4)) };
}

export function getAdjacentDirectorChapterTime(
  currentSec: number,
  direction: 'prev' | 'next',
): number {
  const active = getActiveDirectorChapter(currentSec);
  const idx = DIRECTOR_V2_CHAPTERS.findIndex((c) => c.index === active.index);
  if (idx === -1) return 0;
  if (direction === 'next') {
    const next = DIRECTOR_V2_CHAPTERS[Math.min(DIRECTOR_V2_CHAPTERS.length - 1, idx + 1)];
    return next.startSec;
  }
  if (currentSec - active.startSec > 2.2) {
    return active.startSec;
  }
  const prev = DIRECTOR_V2_CHAPTERS[Math.max(0, idx - 1)];
  return prev.startSec;
}

export function getDirectorChapterStartSec(chapterIndex: number): number {
  const found = DIRECTOR_V2_CHAPTERS.find((c) => c.index === chapterIndex);
  return found ? found.startSec : 0;
}

/**
 * Interpolates continuous 3D camera state with organic documentary breathing
 * when Director's Cut is on /explorer (Ch 02 & Ch 09). Returns null elsewhere.
 */
export function interpolateDirectorCamera(timeSec: number): CameraViewState | null {
  const t = clamp(Number.isFinite(timeSec) ? timeSec : 0, 0, DIRECTOR_V2_DURATION_SEC);
  const seg = DIRECTOR_V2_CAMERA_SEGMENTS.find((s) => t >= s.startSec && t <= s.endSec);
  if (!seg || seg.keyframes.length === 0) return null;

  const frames = seg.keyframes;
  if (t <= frames[0].timeSec) return { ...frames[0].camera };
  const last = frames[frames.length - 1];
  if (t >= last.timeSec) return { ...last.camera };

  let idx = 0;
  for (let i = 0; i < frames.length - 1; i++) {
    if (t >= frames[i].timeSec && t <= frames[i + 1].timeSec) {
      idx = i;
      break;
    }
  }

  const start = frames[idx];
  const end = frames[idx + 1];
  const span = Math.max(1e-4, end.timeSec - start.timeSec);
  const localT = easeInOutCubic((t - start.timeSec) / span);

  const segSpan = Math.max(1e-4, seg.endSec - seg.startSec);
  const envelope = Math.sin(clamp((t - seg.startSec) / segSpan, 0, 1) * Math.PI);
  const microBearing = Math.sin(t * 0.48) * 1.15 * envelope;
  const microPitch = Math.cos(t * 0.37) * 0.75 * envelope;

  return {
    lng: Number(lerp(start.camera.lng, end.camera.lng, localT).toFixed(4)),
    lat: Number(lerp(start.camera.lat, end.camera.lat, localT).toFixed(4)),
    zoom: Number(clamp(lerp(start.camera.zoom, end.camera.zoom, localT), 3.4, 11.5).toFixed(3)),
    pitch: Number(
      clamp(lerp(start.camera.pitch, end.camera.pitch, localT) + microPitch, 0, 62).toFixed(2),
    ),
    bearing: Number(
      (lerpAngleDeg(start.camera.bearing, end.camera.bearing, localT) + microBearing).toFixed(2),
    ),
  };
}
