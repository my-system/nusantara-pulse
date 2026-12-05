import type {
  AnalyticsTab,
  ArcCategory,
  CameraViewState,
  SpatialLevel,
  VizMode,
} from '../types/telemetry';
import type { ShowcaseActionEvent } from '../utils/showcaseBridge';
import type { ShowcaseKpiBadge } from './showcaseTimeline';

export const DIRECTOR_V2_AUDIO_URL = '/assets/showcase-v3-vo.wav';
export const DIRECTOR_V2_DURATION_SEC = 128.5;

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
  placement?: 'auto' | 'top' | 'bottom' | 'left' | 'right';
  padding?: number;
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
  mapState?: DirectorV2MapState;
  camera?: CameraViewState;
  orbitActive?: boolean;
  actions?: ShowcaseActionEvent[];
  prefetchRoutes?: string[];
  kpiHighlights?: ShowcaseKpiBadge[];
  showIntroCard?: boolean;
  showOutroCard?: boolean;
  showProofPill?: boolean;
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
 * 9-Chapter Cross-Route Director's Cut synced frame-accurately to `/assets/showcase-v3-vo.wav` (02:08.5).
 */
export const DIRECTOR_V2_CHAPTERS: DirectorV2Chapter[] = [
  {
    index: 1,
    code: '01',
    shortTitle: 'Command',
    fullTitle: 'Executive Command Hook',
    routeLabel: '/',
    startSec: 0.0,
    endSec: 15.0,
    accentHex: '#E39A67',
  },
  {
    index: 2,
    code: '02',
    shortTitle: 'Atlas 3D',
    fullTitle: '3D Geospatial Atlas & Linked Lab',
    routeLabel: '/explorer',
    startSec: 15.0,
    endSec: 39.0,
    accentHex: '#22D3EE',
  },
  {
    index: 3,
    code: '03',
    shortTitle: 'Diagnosa',
    fullTitle: 'Root-Cause & Opportunity Playbook',
    routeLabel: '/region/7206',
    startSec: 39.0,
    endSec: 56.0,
    accentHex: '#34D399',
  },
  {
    index: 4,
    code: '04',
    shortTitle: 'Simulator',
    fullTitle: 'Live What-If Policy Simulation',
    routeLabel: '/simulator',
    startSec: 56.0,
    endSec: 73.0,
    accentHex: '#FBBF24',
  },
  {
    index: 5,
    code: '05',
    shortTitle: 'Matrix',
    fullTitle: 'Bloomberg Matrix & Compare',
    routeLabel: '/rankings → /compare',
    startSec: 73.0,
    endSec: 87.0,
    accentHex: '#22D3EE',
  },
  {
    index: 6,
    code: '06',
    shortTitle: 'Stories',
    fullTitle: 'Editorial Data Journalism',
    routeLabel: '/stories',
    startSec: 87.0,
    endSec: 97.0,
    accentHex: '#E39A67',
  },
  {
    index: 7,
    code: '07',
    shortTitle: 'Interactive',
    fullTitle: 'Viral & Public Interactive Hub',
    routeLabel: '/play',
    startSec: 97.0,
    endSec: 108.0,
    accentHex: '#34D399',
  },
  {
    index: 8,
    code: '08',
    shortTitle: 'Studio',
    fullTitle: 'Power-User & Export Studio',
    routeLabel: '⌘K + Export HD',
    startSec: 108.0,
    endSec: 117.0,
    accentHex: '#22D3EE',
  },
  {
    index: 9,
    code: '09',
    shortTitle: 'Finale',
    fullTitle: 'Observatory & Grand Finale',
    routeLabel: '/methodology → /explorer',
    startSec: 117.0,
    endSec: DIRECTOR_V2_DURATION_SEC,
    accentHex: '#FBBF24',
  },
];

export const DIRECTOR_V2_SUBTITLES: DirectorV2Subtitle[] = [
  // Ch 01 (0.0 – 15.0)
  {
    startSec: 0.0,
    endSec: 5.0,
    text: '514 kabupaten dan kota di Indonesia menyimpan satu paradoks besar.',
  },
  {
    startSec: 5.0,
    endSec: 15.0,
    text: 'Lihat Kabupaten Morowali: PDRB hilirisasi nikelnya melesat tajam, namun Indeks Pembangunan Manusianya masih tertahan di 74,70.',
  },
  // Ch 02 (15.0 – 39.0)
  {
    startSec: 15.0,
    endSec: 22.0,
    text: 'Di ruang peta WebGL2 tiga dimensi, kita melihat 38 provinsi hingga detail 514 kabupaten dan kota.',
  },
  {
    startSec: 22.0,
    endSec: 30.0,
    text: 'Mode bivariate memadukan tinggi PDRB dan warna IPM sekaligus—memperlihatkan kontras Morowali, Badung, dan Tolikara.',
  },
  {
    startSec: 30.0,
    endSec: 34.0,
    text: 'Lapisan flow arc menyingkap 24 koridor tol laut dan energi antarpulau.',
  },
  {
    startSec: 34.0,
    endSec: 39.0,
    text: 'Sementara grafik scatter terhubung langsung menyalakan poligon tiga dimensi secara serentak.',
  },
  // Ch 03 (39.0 – 56.0)
  {
    startSec: 39.0,
    endSec: 46.0,
    text: 'Masuk ke dosier Morowali, mesin diagnostik HRV membedah akar penyebab mengapa kemiskinan masih bertahan di 10,38%.',
  },
  {
    startSec: 46.0,
    endSec: 51.0,
    text: 'Playbook memisahkan peluang nyata bagi warga dan UMKM serta prioritas kebijakan Pemda,',
  },
  {
    startSec: 51.0,
    endSec: 56.0,
    text: 'lengkap dengan bukti pembanding dari Kota Balikpapan yang sukses menekan kemiskinan di bawah 2%.',
  },
  // Ch 04 (56.0 – 73.0)
  {
    startSec: 56.0,
    endSec: 60.5,
    text: 'Satu klik membawa rekomendasi tadi ke Policy Simulator berbasis regresi empiris 514 daerah.',
  },
  {
    startSec: 60.5,
    endSec: 67.5,
    text: 'Saat konektivitas, internet, diversifikasi non-migas, dan mitigasi bencana digeser,',
  },
  {
    startSec: 67.5,
    endSec: 73.0,
    text: 'proyeksi kenaikan IPM dan lonjakan peringkat nasional langsung terhitung secara real-time.',
  },
  // Ch 05 (73.0 – 87.0)
  {
    startSec: 73.0,
    endSec: 79.0,
    text: 'Di matriks peringkat bergaya terminal, ratusan wilayah tersaring instan lengkap dengan sparkline tren.',
  },
  {
    startSec: 79.0,
    endSec: 87.0,
    text: 'Saat Morowali, Badung, dan Tolikara diadu langsung, peringkatnya langsung berbalik begitu indikator diganti dari PDRB ke IPM.',
  },
  // Ch 06 (87.0 – 97.0)
  {
    startSec: 87.0,
    endSec: 91.5,
    text: 'Temuan mendalam ini juga dirangkai dalam format jurnalisme data interaktif.',
  },
  {
    startSec: 91.5,
    endSec: 97.0,
    text: 'Setiap kali cerita bergulir, peta vektor dan grafik di samping otomatis bertransformasi mengikuti narasi.',
  },
  // Ch 07 (97.0 – 108.0)
  {
    startSec: 97.0,
    endSec: 100.8,
    text: 'Agar publik luas ikut terlibat, tersedia rapor daerah berformat 9 banding 16 siap unggah,',
  },
  {
    startSec: 100.8,
    endSec: 104.2,
    text: 'pencari kota ideal sesuai prioritas hidup,',
  },
  {
    startSec: 104.2,
    endSec: 108.0,
    text: 'hingga duel kuis Tebak Nusantara.',
  },
  // Ch 08 (108.0 – 117.0)
  {
    startSec: 108.0,
    endSec: 112.2,
    text: 'Peneliti bisa melompat ke wilayah mana pun lewat command palette,',
  },
  {
    startSec: 112.2,
    endSec: 117.0,
    text: 'sementara mahasiswa dan kreator langsung mengekspor visual HD lengkap dengan sitasi resmi BPS.',
  },
  // Ch 09 (117.0 – 128.5)
  {
    startSec: 117.0,
    endSec: 122.2,
    text: 'Didukung crosswalk resmi 38 provinsi dan 4 DOB Papua di atas arsitektur statis nol dolar.',
  },
  {
    startSec: 122.2,
    endSec: 128.5,
    text: 'Inilah Nusantara Pulse 3D. Membaca denyut Indonesia dalam satu pandangan.',
  },
];

/**
 * Continuous 3D camera choreography for Explorer chapters (Ch 02: 15–39s & Ch 09 Finale: 122.2–128.5s).
 */
export const DIRECTOR_V2_CAMERA_SEGMENTS: {
  startSec: number;
  endSec: number;
  keyframes: DirectorCameraKeyframe[];
}[] = [
  {
    startSec: 15.0,
    endSec: 39.0,
    keyframes: [
      { timeSec: 15.0, camera: { lng: 112.4, lat: -1.8, zoom: 4.35, pitch: 52, bearing: -12 } },
      { timeSec: 18.5, camera: { lng: 117.8, lat: -2.2, zoom: 4.75, pitch: 50, bearing: -4 } },
      { timeSec: 21.8, camera: { lng: 121.97, lat: -2.79, zoom: 6.45, pitch: 56, bearing: 16 } },
      { timeSec: 26.2, camera: { lng: 123.6, lat: -3.2, zoom: 5.05, pitch: 53, bearing: 8 } },
      { timeSec: 29.8, camera: { lng: 118.2, lat: -2.4, zoom: 4.35, pitch: 51, bearing: -9 } },
      { timeSec: 33.8, camera: { lng: 120.4, lat: -2.2, zoom: 4.85, pitch: 48, bearing: 4 } },
      { timeSec: 39.0, camera: { lng: 121.97, lat: -2.65, zoom: 5.75, pitch: 50, bearing: 12 } },
    ],
  },
  {
    startSec: 122.2,
    endSec: DIRECTOR_V2_DURATION_SEC,
    keyframes: [
      { timeSec: 122.2, camera: { lng: 117.6, lat: -1.7, zoom: 4.28, pitch: 47, bearing: -10 } },
      { timeSec: 125.5, camera: { lng: 116.4, lat: -1.45, zoom: 4.12, pitch: 44, bearing: 4 } },
      { timeSec: DIRECTOR_V2_DURATION_SEC, camera: { lng: 115.8, lat: -1.4, zoom: 4.02, pitch: 42, bearing: 12 } },
    ],
  },
];

export const DIRECTOR_V2_CUES: DirectorV2Cue[] = [
  // =========================================================================
  // BABAK 01 — Executive Command Hook (/) — 00:00 – 00:15
  // =========================================================================
  {
    id: 'v3-ch01-intro',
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
    id: 'v3-ch01-kpis',
    startSec: 3.8,
    chapterIndex: 1,
    route: '/',
    badgeText: 'TELEMETRI MAKRO · BPS 2025',
    chapterTitle: 'Ringkasan Disparitas Nasional',
    showIntroCard: false,
    accentTone: 'terracotta',
    scrollToTargetId: 'overview-kpi-grid',
    scrollBlock: 'center',
    spotlight: {
      targetId: 'overview-kpi-grid',
      title: '4 Pilar Telemetri Makro Nasional',
      caption: 'Median PDRB, IPM, rasio disparitas P90/P10, dan korelasi lintas 514 kab/kota dalam satu pandangan.',
      metricTag: '514 KAB/KOTA · BPS 2022–2030',
      placement: 'bottom',
    },
    prefetchRoutes: ['/explorer'],
  },
  {
    id: 'v3-ch01-trends-morowali',
    startSec: 5.4,
    chapterIndex: 1,
    route: '/',
    badgeText: 'TREN TEMPORAL · KAB. MOROWALI (7206)',
    chapterTitle: 'Paradoks Hilirisasi Nikel Morowali',
    accentTone: 'terracotta',
    scrollToTargetId: 'overview-temporal-trends',
    scrollBlock: 'center',
    actions: [{ type: 'overview:select-trend', bpsCode: '7206' }],
    spotlight: {
      targetId: 'overview-temporal-trends',
      title: 'PDRB Melesat, IPM Tertahan di 74,70',
      caption: 'Grafik ECharts sumbu ganda menyingkap jurang antara ledakan output nikel Morowali dan konversi IPM.',
      metricTag: 'BPS 7206 · DUAL-AXIS ECHARTS',
      placement: 'top',
    },
  },
  {
    id: 'v3-ch01-radar',
    startSec: 11.8,
    chapterIndex: 1,
    route: '/',
    badgeText: 'RADAR MASALAH · HRV DIAGNOSTICS',
    chapterTitle: 'Peta Sumbatan Struktural Nasional',
    accentTone: 'terracotta',
    scrollToTargetId: 'overview-radar-extractive',
    scrollBlock: 'center',
    spotlight: {
      targetId: 'overview-radar-extractive',
      title: 'Radar Arketipe Struktural 514 Daerah',
      caption: 'Klasifikasi otomatis hambatan pembangunan langsung menuju matriks peringkat dan playbook aksi.',
      metricTag: '7 ARKETIPE STRUKTURAL',
      placement: 'top',
    },
    prefetchRoutes: ['/explorer'],
  },

  // =========================================================================
  // BABAK 02 — 3D Geospatial Atlas, Bivariate, Flow Arcs & Linked Lab (/explorer) — 00:15 – 00:39
  // =========================================================================
  {
    id: 'v3-ch02-atlas-38',
    startSec: 15.0,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'WEBGL2 ATLAS · 38 PROVINSI',
    chapterTitle: 'Ekstrusi 3D PDRB Nusantara',
    accentTone: 'cyan',
    mapState: {
      spatialLevel: 'province',
      vizMode: 'extrusion',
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
      { label: 'Engine Spasial', value: 'WebGL2 3D', sublabel: 'MapLibre + Deck.gl', tone: 'cyan' },
      { label: 'Granularitas', value: '38 Prov → 514 Kab', sublabel: 'Batas resmi BIG/BPS', tone: 'emerald' },
    ],
  },
  {
    id: 'v3-ch02-regency-morowali',
    startSec: 18.5,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: '514 KABUPATEN & KOTA · ZOOM MOROWALI',
    chapterTitle: 'Menyelam ke 514 Kabupaten & Kota',
    accentTone: 'cyan',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'extrusion',
      activeYear: 2025,
      primaryMetricId: 'pdrb_per_kapita',
      secondaryMetricId: 'ipm',
      highlightedCodes: ['7206'],
      selectedRegionCode: null,
      hoveredRegionCode: null,
      showControlDock: false,
      showAnalyticsLab: false,
    },
    kpiHighlights: [
      { label: 'Sorotan 3D', value: 'Kab. Morowali', sublabel: 'BPS 7206 · Sulawesi Tengah', tone: 'amber' },
      { label: 'Skala Elevasi', value: 'log1p + P98', sublabel: 'Anti-distorsi outlier', tone: 'cyan' },
    ],
  },
  {
    id: 'v3-ch02-bivariate',
    startSec: 22.0,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'BIVARIATE 3D · TINGGI PDRB × WARNA IPM',
    chapterTitle: 'Kontras Morowali, Badung & Tolikara',
    accentTone: 'amber',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'bivariate',
      activeYear: 2025,
      primaryMetricId: 'pdrb_per_kapita',
      secondaryMetricId: 'ipm',
      highlightedCodes: ['7206', '5103', '9514'],
      selectedRegionCode: null,
      hoveredRegionCode: null,
      showControlDock: false,
      showAnalyticsLab: false,
    },
    spotlight: {
      targetId: 'explorer-bivariate-legend',
      title: 'Matriks Bivariate 3×3 Interaktif',
      caption: 'Tinggi balok menampilkan PDRB/kapita sementara spektrum warna membaca kualitas IPM secara serentak.',
      metricTag: '7206 · 5103 · 9514',
      placement: 'left',
    },
  },
  {
    id: 'v3-ch02-flow-arcs',
    startSec: 30.0,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'FLOW ARCS · 24 KORIDOR TOL LAUT',
    chapterTitle: 'Jaringan Maritim & Energi Antarpulau',
    accentTone: 'cyan',
    mapState: {
      spatialLevel: 'province',
      vizMode: 'flow',
      activeYear: 2025,
      primaryMetricId: 'pdrb_per_kapita',
      arcCategoryFilter: 'all',
      highlightedCodes: [],
      selectedRegionCode: null,
      hoveredRegionCode: null,
      showControlDock: false,
      showAnalyticsLab: false,
    },
    kpiHighlights: [
      { label: 'Koridor Aktif', value: '24 Rute 3D', sublabel: 'Tol Laut · Logistik · Energi', tone: 'cyan' },
      { label: 'Simulasi Arus', value: 'Live Photons', sublabel: 'Akselerasi volume kargo', tone: 'emerald' },
    ],
  },
  {
    id: 'v3-ch02-linked-scatter',
    startSec: 33.8,
    chapterIndex: 2,
    route: '/explorer',
    badgeText: 'LINKED BRUSHING · SCATTER ↔ PETA 3D',
    chapterTitle: 'Analytics Lab Terhubung Langsung',
    accentTone: 'cyan',
    mapState: {
      spatialLevel: 'regency',
      vizMode: 'bivariate',
      activeYear: 2025,
      primaryMetricId: 'pdrb_per_kapita',
      secondaryMetricId: 'ipm',
      highlightedCodes: ['7206'],
      selectedRegionCode: null,
      hoveredRegionCode: '7206',
      showControlDock: false,
      showAnalyticsLab: true,
      analyticsTab: 'scatter',
      scatterXMetricId: 'pdrb_per_kapita',
      scatterYMetricId: 'ipm',
    },
    spotlight: {
      targetId: 'explorer-analytics-scatter',
      title: 'Cross-Brushing 2 Arah (<1ms)',
      caption: 'Menyorot titik Morowali di grafik kuadran langsung menyalakan suar poligon 3D di kanvas WebGL2.',
      metricTag: 'ZERO-REBUILD BRUSHING',
      placement: 'top',
    },
    prefetchRoutes: ['/region/7206'],
  },

  // =========================================================================
  // BABAK 03 — Root-Cause & Opportunity Playbook (/region/7206) — 00:39 – 00:56
  // =========================================================================
  {
    id: 'v3-ch03-dossier-hero',
    startSec: 39.0,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: 'REGIONAL DOSSIER · KAB. MOROWALI (7206)',
    chapterTitle: 'Masuk ke Dosier Wilayah Morowali',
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
      caption: 'Ringkasan peringkat nasional, profil makro, dan tombol ekspor CSV/HD satu klik.',
      metricTag: 'SULAWESI TENGAH · 7206',
      placement: 'bottom',
    },
  },
  {
    id: 'v3-ch03-bottleneck',
    startSec: 41.2,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: 'HRV GROWTH DIAGNOSTICS · AKAR MASALAH',
    chapterTitle: 'Membedah Kemiskinan 10,38% di Morowali',
    accentTone: 'terracotta',
    scrollToTargetId: 'dossier-bottleneck-tree',
    scrollBlock: 'center',
    spotlight: {
      targetId: 'dossier-bottleneck-tree',
      title: 'Pohon Kausalitas HRV Diagnostics',
      caption: 'Menghubungkan gejala indikator, akar sumbatan ekstraktif, dan potensi ekonomi lokal terkurasi.',
      metricTag: 'KEMISKINAN 10,38% · CURATED',
      placement: 'top',
    },
  },
  {
    id: 'v3-ch03-playbook-umkm',
    startSec: 46.0,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: 'DUAL-TRACK PLAYBOOK · WARGA & UMKM',
    chapterTitle: 'Peluang Aksi Masyarakat & UMKM',
    accentTone: 'emerald',
    scrollToTargetId: 'dossier-dual-playbook',
    scrollBlock: 'center',
    actions: [{ type: 'dossier:set-playbook-track', track: 'masyarakat-umkm' }],
    spotlight: {
      targetId: 'dossier-dual-playbook',
      title: 'Jalur 1: Peluang Nyata Warga & UMKM',
      caption: 'Rekomendasi konkret rantai pasok lokal, logistik, dan hilirisasi non-tambang yang dapat dieksekusi segera.',
      metricTag: 'TRACK MASYARAKAT & UMKM',
      placement: 'top',
    },
  },
  {
    id: 'v3-ch03-playbook-pemda',
    startSec: 48.6,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: 'DUAL-TRACK PLAYBOOK · KEBIJAKAN PEMDA',
    chapterTitle: 'Prioritas Belanja & Intervensi Pemda',
    accentTone: 'emerald',
    scrollToTargetId: 'dossier-playbook-sim-cta',
    scrollBlock: 'center',
    actions: [{ type: 'dossier:set-playbook-track', track: 'pemda-kebijakan' }],
    spotlight: {
      targetId: 'dossier-playbook-sim-cta',
      title: 'Terhubung Langsung ke Policy Simulator',
      caption: 'Setiap rekomendasi kebijakan membawa preset intervensi siap uji ke mesin regresi What-If.',
      metricTag: '1-KLIK UJI DAMPAK',
      placement: 'top',
    },
  },
  {
    id: 'v3-ch03-peer-bridge',
    startSec: 51.0,
    chapterIndex: 3,
    route: '/region/7206',
    badgeText: 'PEER SUCCESS BRIDGE · KOTA BALIKPAPAN (6471)',
    chapterTitle: 'Bukti Pembanding Kota Balikpapan',
    accentTone: 'emerald',
    scrollToTargetId: 'dossier-peer-bridge',
    scrollBlock: 'center',
    spotlight: {
      targetId: 'dossier-peer-bridge',
      title: 'Belajar dari Kota Balikpapan (BPS 6471)',
      caption: 'Wilayah energi-industri yang berhasil mengonversi PDRB tinggi menjadi IPM kuat dan kemiskinan di bawah 2%.',
      metricTag: 'BENCHMARK PEER · 6471',
      placement: 'top',
    },
    prefetchRoutes: ['/simulator'],
  },

  // =========================================================================
  // BABAK 04 — Live What-If Policy Simulation (/simulator) — 00:56 – 01:13
  // =========================================================================
  {
    id: 'v3-ch04-sim-preset',
    startSec: 56.0,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'POLICY SIMULATOR · REGRESI OLS 514 DAERAH',
    chapterTitle: 'Preset Playbook Masuk ke Simulator',
    accentTone: 'amber',
    scrollToTargetId: 'simulator-preset-banner',
    scrollBlock: 'start',
    spotlight: {
      targetId: 'simulator-preset-banner',
      title: 'Target: Kab. Morowali (BPS 7206)',
      caption: 'Model elastisitas silang 514 kabupaten/kota siap menghitung dampak intervensi secara real-time.',
      metricTag: 'OLS DAMPED 0.42×',
      placement: 'bottom',
    },
  },
  {
    id: 'v3-ch04-sim-lever-1',
    startSec: 60.5,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'INTERVENSI 1/3 · KONEKTIVITAS +24%',
    chapterTitle: 'Menggeser Tuas Konektivitas Logistik',
    accentTone: 'amber',
    scrollToTargetId: 'simulator-levers-panel',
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
    spotlight: {
      targetId: 'simulator-levers-panel',
      title: 'Konektivitas Logistik 0% → +24%',
      caption: 'Perbaikan akses pelabuhan dan jalan arteri mendorong efisiensi ekonomi non-tambang.',
      metricTag: 'CONN +24%',
      placement: 'right',
    },
  },
  {
    id: 'v3-ch04-sim-lever-2',
    startSec: 62.6,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'INTERVENSI 2/3 · INTERNET +18% & NON-MIGAS +22%',
    chapterTitle: 'Akselerasi Digital & Diversifikasi Non-Migas',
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
        durationMs: 1800,
      },
    ],
    spotlight: {
      targetId: 'simulator-levers-panel',
      title: 'Internet +18% & Diversifikasi Non-Migas +22%',
      caption: 'Infrastruktur digital dan penguatan UMKM memperluas manfaat pertumbuhan ke masyarakat lokal.',
      metricTag: 'NET +18% · NON-MIGAS +22%',
      placement: 'right',
    },
  },
  {
    id: 'v3-ch04-sim-lever-3',
    startSec: 65.0,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'INTERVENSI 3/3 · MITIGASI BENCANA −15%',
    chapterTitle: 'Menurunkan Indeks Risiko Bencana',
    accentTone: 'amber',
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
    spotlight: {
      targetId: 'simulator-levers-panel',
      title: 'Mitigasi Risiko Bencana 0% → −15%',
      caption: 'Paket lengkap 4 tuas kebijakan menurunkan kerentanan ekologis sekaligus menjaga ketahanan ekonomi.',
      metricTag: 'DISASTER −15%',
      placement: 'right',
    },
  },
  {
    id: 'v3-ch04-sim-kpi',
    startSec: 67.5,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'HASIL SIMULASI · PROYEKSI IPM & PERINGKAT',
    chapterTitle: 'Kenaikan IPM & Lonjakan Peringkat Nasional',
    accentTone: 'emerald',
    scrollToTargetId: 'simulator-kpi-grid',
    scrollBlock: 'center',
    spotlight: {
      targetId: 'simulator-kpi-grid',
      title: 'Proyeksi Real-Time IPM & Peringkat Nasional',
      caption: 'Kenaikan IPM, penurunan kemiskinan, serta lonjakan peringkat nasional Morowali langsung terhitung.',
      metricTag: 'LIVE COUNTERFACTUAL KPI',
      placement: 'bottom',
    },
  },
  {
    id: 'v3-ch04-sim-chart',
    startSec: 70.2,
    chapterIndex: 4,
    route:
      '/simulator?target=7206&conn=0&net=0&nonmigas=0&disaster=0&playbook=Paket%20Transformasi%20Morowali%20(Showcase)',
    badgeText: 'BEFORE VS AFTER · GRAFIK PERBANDINGAN',
    chapterTitle: 'Visualisasi Baseline vs Skenario Kebijakan',
    accentTone: 'amber',
    scrollToTargetId: 'simulator-comparison-chart',
    scrollBlock: 'center',
    spotlight: {
      targetId: 'simulator-comparison-chart',
      title: 'Grafik Baseline vs Skenario Intervensi',
      caption: 'Perbandingan langsung kondisi eksisting 2025 dengan hasil simulasi lintas 4 dimensi utama.',
      metricTag: 'ECHARTS LIVE DELTA',
      placement: 'top',
    },
    prefetchRoutes: ['/rankings', '/compare'],
  },

  // =========================================================================
  // BABAK 05 — Bloomberg Matrix & Head-to-Head Compare (/rankings -> /compare) — 01:13 – 01:27
  // =========================================================================
  {
    id: 'v3-ch05-rankings-filter',
    startSec: 73.0,
    chapterIndex: 5,
    route: '/rankings',
    badgeText: 'TELEMETRY MATRIX · 514 KABUPATEN/KOTA',
    chapterTitle: 'Matriks Peringkat Bergaya Terminal',
    accentTone: 'cyan',
    scrollToTargetId: 'rankings-filter-bar',
    scrollBlock: 'start',
    actions: [{ type: 'rankings:set-archetype', archetype: 'extractive-paradox' }],
    spotlight: {
      targetId: 'rankings-filter-bar',
      title: 'Filter Instan Arketipe Paradoks Ekstraktif',
      caption: 'Menyaring seluruh wilayah ekstraktif Indonesia dalam milidetik berdasarkan diagnosa HRV.',
      metricTag: 'FILTER: EXTRACTION PARADOX',
      placement: 'bottom',
    },
  },
  {
    id: 'v3-ch05-rankings-table',
    startSec: 75.5,
    chapterIndex: 5,
    route: '/rankings',
    badgeText: 'VIRTUALIZED TABLE · SPARKLINE TREN',
    chapterTitle: 'Tabel Virtual 60fps & Sparkline IPM',
    accentTone: 'cyan',
    scrollToTargetId: 'rankings-virtual-table',
    scrollBlock: 'center',
    actions: [{ type: 'rankings:scroll-top', topPx: 140 }],
    spotlight: {
      targetId: 'rankings-virtual-table',
      title: 'Peringkat, Z-Score & Sparkline 4 Tahun',
      caption: 'Virtualisasi baris menjaga kelancaran gulir lintas 514 wilayah dengan indikator outlier Tukey IQR.',
      metricTag: 'TANSTACK VIRTUAL · 60 FPS',
      placement: 'top',
    },
  },
  {
    id: 'v3-ch05-compare-pdrb',
    startSec: 79.0,
    chapterIndex: 5,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'BENCHMARKING · MOROWALI × BADUNG × TOLIKARA',
    chapterTitle: 'Duel 3 Kutub Pembangunan Indonesia',
    accentTone: 'cyan',
    scrollToTargetId: 'compare-radar-chart',
    scrollBlock: 'center',
    actions: [{ type: 'compare:set-bar-metric', metricId: 'pdrb_per_kapita' }],
    spotlight: {
      targetId: 'compare-radar-chart',
      title: 'Radar 6-Dimensi: Morowali, Badung, Tolikara',
      caption: 'Kontras mencolok antara kekuatan output tambang Morowali, keseimbangan pariwisata Badung, dan afirmasi Tolikara.',
      metricTag: '7206 · 5103 · 9514',
      placement: 'right',
    },
  },
  {
    id: 'v3-ch05-compare-ipm-flip',
    startSec: 82.8,
    chapterIndex: 5,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'PEMBALIKAN PERINGKAT · PDRB → IPM',
    chapterTitle: 'Peringkat Berbalik Saat Diganti ke IPM',
    accentTone: 'amber',
    scrollToTargetId: 'compare-bar-chart',
    scrollBlock: 'center',
    actions: [{ type: 'compare:set-bar-metric', metricId: 'ipm' }],
    spotlight: {
      targetId: 'compare-bar-chart',
      title: 'Badung Menyalip Morowali di Dimensi IPM',
      caption: 'Mengganti metrik dari PDRB ke IPM seketika membalik urutan puncak—bukti visual paradoks ekstraktif.',
      metricTag: 'METRIK: IPM (POIN)',
      placement: 'left',
    },
    prefetchRoutes: ['/stories/paradoks-ekstraktif'],
  },

  // =========================================================================
  // BABAK 06 — Editorial Data Journalism (/stories/paradoks-ekstraktif) — 01:27 – 01:37
  // =========================================================================
  {
    id: 'v3-ch06-story-step0',
    startSec: 87.0,
    chapterIndex: 6,
    route: '/stories/paradoks-ekstraktif',
    badgeText: 'DATA JOURNALISM · SCROLLYTELLING INTERAKTIF',
    chapterTitle: 'Esai Interaktif Paradoks Ekstraktif',
    accentTone: 'terracotta',
    actions: [{ type: 'story:scroll-step', stepIndex: 0 }],
    spotlight: {
      targetId: 'story-step-0',
      title: 'Narasi Jurnalistik Berbasis Bukti BPS',
      caption: 'Mengubah temuan statistik kompleks menjadi cerita bergulir yang mudah dicerna pembuat kebijakan & publik.',
      metricTag: '0 WEBGL2 STAGE · FCP CEPAT',
      placement: 'right',
    },
  },
  {
    id: 'v3-ch06-story-step1',
    startSec: 90.5,
    chapterIndex: 6,
    route: '/stories/paradoks-ekstraktif',
    badgeText: 'AUTO-SYNC STAGE · BABAK NARASI 02',
    chapterTitle: 'Peta & Grafik Berubah Mengikuti Guliran',
    accentTone: 'terracotta',
    actions: [{ type: 'story:scroll-step', stepIndex: 1 }],
    spotlight: {
      targetId: 'story-step-1',
      title: 'Sinkronisasi Otomatis Narasi ↔ Visual',
      caption: 'Setiap pergantian paragraf memicu pembaruan warna peta vektor dan grafik batang bukti data.',
      metricTag: 'INTERSECTION OBSERVER',
      placement: 'right',
    },
  },
  {
    id: 'v3-ch06-story-stage',
    startSec: 93.8,
    chapterIndex: 6,
    route: '/stories/paradoks-ekstraktif',
    badgeText: 'STICKY STAGE · PETA VEKTOR + ECHARTS',
    chapterTitle: 'Panggung Visual Sticky Terintegrasi',
    accentTone: 'terracotta',
    actions: [{ type: 'story:scroll-step', stepIndex: 2 }],
    spotlight: {
      targetId: 'story-sticky-stage',
      title: 'Peta Vektor 38 Provinsi + Grafik Bukti',
      caption: 'Panggung sticky tetap berada di layar saat pembaca menelusuri tiap argumen mendalam.',
      metricTag: 'SVG VEKTOR + ECHARTS',
      placement: 'left',
    },
    prefetchRoutes: ['/play'],
  },

  // =========================================================================
  // BABAK 07 — Viral & Public Interactive Hub (/play) — 01:37 – 01:48
  // =========================================================================
  {
    id: 'v3-ch07-rapor',
    startSec: 97.0,
    chapterIndex: 7,
    route: '/play?tab=rapor&code=7206',
    badgeText: 'INTERACTIVE HUB · RAPOR DAERAH 9:16',
    chapterTitle: 'Rapor Daerah 9:16 Siap Unggah',
    accentTone: 'emerald',
    scrollToTargetId: 'play-rapor-canvas',
    scrollBlock: 'center',
    actions: [{ type: 'rapor:set-theme', theme: 'paradox' }],
    spotlight: {
      targetId: 'play-rapor-canvas',
      title: 'Kartu Rapor HD 1080×1920 px',
      caption: 'Otomatis merender skor daerah, arketipe, dan caption siap bagikan ke Instagram Story maupun TikTok.',
      metricTag: 'FORMAT 9:16 · TEMA PARADOX',
      placement: 'left',
    },
  },
  {
    id: 'v3-ch07-matcher',
    startSec: 100.8,
    chapterIndex: 7,
    route: '/play?tab=matcher',
    badgeText: 'INTERACTIVE HUB · CITY MATCHER',
    chapterTitle: 'Pencari Kota Ideal Sesuai Prioritas',
    accentTone: 'emerald',
    actions: [{ type: 'matcher:select-preset', presetId: 'remote-worker' }],
    scrollToTargetId: 'play-matcher-podium',
    scrollBlock: 'center',
    spotlight: {
      targetId: 'play-matcher-podium',
      title: 'Skoring Multi-Kriteria 514 Daerah',
      caption: 'Preset Pekerja Remote langsung menyusun podium kota paling cocok berdasarkan biaya hidup, sinyal, dan IPM.',
      metricTag: 'PRESET: REMOTE WORKER',
      placement: 'left',
    },
  },
  {
    id: 'v3-ch07-quiz-load',
    startSec: 104.2,
    chapterIndex: 7,
    route: '/play?tab=quiz',
    badgeText: 'INTERACTIVE HUB · TEBAK NUSANTARA',
    chapterTitle: 'Duel Kuis Data Tebak Nusantara',
    accentTone: 'emerald',
    scrollToTargetId: 'play-quiz-arena',
    scrollBlock: 'center',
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
      title: 'Duel Data: Morowali vs Badung (IPM)',
      caption: 'Menguji intuisi publik terhadap ketimpangan nyata lewat mekanik tebak lebih tinggi atau lebih rendah.',
      metricTag: 'DUEL IPM · 7206 vs 5103',
      placement: 'top',
    },
  },
  {
    id: 'v3-ch07-quiz-reveal',
    startSec: 105.7,
    chapterIndex: 7,
    route: '/play?tab=quiz',
    badgeText: 'TEBAK NUSANTARA · HASIL TERUNGKAP',
    chapterTitle: 'Jawaban Terbuka dengan Fakta Data',
    accentTone: 'emerald',
    actions: [{ type: 'quiz:trigger-guess', direction: 'higher' }],
    spotlight: {
      targetId: 'play-quiz-arena',
      title: 'Badung Unggul IPM di Atas Morowali',
      caption: 'Setiap tebakan langsung memunculkan angka resmi BPS, streak skor, dan tautan komparasi.',
      metricTag: 'TEBAKAN BENAR · +1 STREAK',
      placement: 'top',
    },
    prefetchRoutes: ['/compare', '/methodology'],
  },

  // =========================================================================
  // BABAK 08 — Power-User & Creator Workflow (Global Modals over /compare) — 01:48 – 01:57
  // =========================================================================
  {
    id: 'v3-ch08-palette-open',
    startSec: 108.0,
    chapterIndex: 8,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'POWER-USER · COMMAND PALETTE (⌘K)',
    chapterTitle: 'Lompat Cepat ke 552 Wilayah',
    accentTone: 'cyan',
    actions: [{ type: 'shell:palette-open' }],
  },
  {
    id: 'v3-ch08-palette-type',
    startSec: 109.1,
    chapterIndex: 8,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'COMMAND PALETTE · PENCARIAN INSTAN',
    chapterTitle: 'Mencari "Morowali 7206" Tanpa Klik',
    accentTone: 'cyan',
    actions: [{ type: 'shell:palette-type', query: 'Morowali 7206' }],
  },
  {
    id: 'v3-ch08-export-16x9',
    startSec: 112.2,
    chapterIndex: 8,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'EXPORT STUDIO HD · 16:9 SLIDE',
    chapterTitle: 'Ekspor Visual HD Lengkap Sitasi BPS',
    accentTone: 'terracotta',
    actions: [
      { type: 'shell:palette-close' },
      { type: 'shell:export-preview-open', ratio: '16:9' },
    ],
  },
  {
    id: 'v3-ch08-export-9x16',
    startSec: 114.6,
    chapterIndex: 8,
    route: '/compare?codes=7206,5103,9514',
    badgeText: 'EXPORT STUDIO HD · 9:16 VERTICAL',
    chapterTitle: 'Peralihan Instan ke Format 9:16',
    accentTone: 'terracotta',
    actions: [{ type: 'shell:export-preview-ratio', ratio: '9:16' }],
    prefetchRoutes: ['/methodology', '/explorer'],
  },

  // =========================================================================
  // BABAK 09 — Engineering Credibility & Grand Finale (/methodology -> /explorer) — 01:57 – 02:08.5
  // =========================================================================
  {
    id: 'v3-ch09-methodology-crosswalk',
    startSec: 117.0,
    chapterIndex: 9,
    route: '/methodology',
    badgeText: 'DATA OBSERVATORY · CROSSWALK 38 & 4 DOB PAPUA',
    chapterTitle: 'Crosswalk Resmi Kemendagri ↔ BPS',
    accentTone: 'cyan',
    showProofPill: true,
    actions: [{ type: 'shell:export-preview-close' }],
    scrollToTargetId: 'methodology-crosswalk',
    scrollBlock: 'center',
    spotlight: {
      targetId: 'methodology-crosswalk',
      title: 'Validasi 38 Provinsi Termasuk 4 DOB Papua',
      caption: 'Pemetaan kode BPS 93–96 dan Kemendagri memastikan akurasi spasial 552 unit administratif.',
      metricTag: 'DOB PAPUA 93–96 · TERVERIFIKASI',
      placement: 'top',
    },
  },
  {
    id: 'v3-ch09-methodology-arch',
    startSec: 119.8,
    chapterIndex: 9,
    route: '/methodology',
    badgeText: 'ARSITEKTUR · STATIC-FIRST $0 VERCEL',
    chapterTitle: 'Isolasi WebGL2 & Arsitektur Nol Dolar',
    accentTone: 'emerald',
    showProofPill: true,
    scrollToTargetId: 'methodology-architecture',
    scrollBlock: 'center',
    spotlight: {
      targetId: 'methodology-architecture',
      title: 'Zero-WebGL Routes + Isolated 3D Sandbox',
      caption: 'Seluruh rute analitik berjalan ringan tanpa membebani GPU; konteks WebGL2 terisolasi khusus di /explorer.',
      metricTag: '0$ STATIC-FIRST ARCHITECTURE',
      placement: 'top',
    },
    prefetchRoutes: ['/explorer'],
  },
  {
    id: 'v3-ch09-finale-orbit',
    startSec: 122.2,
    chapterIndex: 9,
    route: '/explorer',
    badgeText: 'GRAND FINALE · PROYEKSI NUSANTARA 2030',
    chapterTitle: 'Nusantara Pulse 3D · Proyeksi 2030',
    accentTone: 'amber',
    orbitActive: true,
    mapState: {
      spatialLevel: 'province',
      vizMode: 'extrusion',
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
    id: 'v3-ch09-outro-card',
    startSec: 124.8,
    chapterIndex: 9,
    route: '/explorer',
    badgeText: "DIRECTOR'S CUT FINALE · 9 BABAK",
    chapterTitle: 'Membaca Denyut Indonesia Dalam Satu Pandangan',
    accentTone: 'amber',
    orbitActive: true,
    showOutroCard: true,
    mapState: {
      spatialLevel: 'province',
      vizMode: 'extrusion',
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
 * Interpolates continuous 3D camera state when Director's Cut is on /explorer (Ch 02 & Ch 09).
 * Returns null on non-WebGL routes so MapCanvas3D stays cleanly decoupled.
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

  return {
    lng: Number(lerp(start.camera.lng, end.camera.lng, localT).toFixed(4)),
    lat: Number(lerp(start.camera.lat, end.camera.lat, localT).toFixed(4)),
    zoom: Number(clamp(lerp(start.camera.zoom, end.camera.zoom, localT), 3.4, 11.5).toFixed(3)),
    pitch: Number(clamp(lerp(start.camera.pitch, end.camera.pitch, localT), 0, 62).toFixed(2)),
    bearing: Number(lerpAngleDeg(start.camera.bearing, end.camera.bearing, localT).toFixed(2)),
  };
}
