import type {
  AnalyticsTab,
  ArcCategory,
  CameraViewState,
  SpatialLevel,
  VizMode,
} from '../types/telemetry';

export const SHOWCASE_AUDIO_URL = '/assets/showcase-vo.mp3';

export const SHOWCASE_DURATION_SEC = 88.3;

export interface ShowcaseKpiBadge {
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'cyan' | 'amber' | 'rose' | 'emerald';
}

export interface ShowcaseCue {
  id: string;
  startSec: number;
  chapterIndex: number; // 1..6
  chapterTitle: string;
  badgeText: string;
  spatialLevel: SpatialLevel;
  vizMode: VizMode;
  activeYear: number;
  primaryMetricId: string;
  secondaryMetricId?: string;
  highlightedCodes: string[];
  selectedRegionCode?: string | null;
  arcCategoryFilter?: ArcCategory | 'all';
  showControlDock?: boolean;
  showAnalyticsLab?: boolean;
  analyticsTab?: AnalyticsTab;
  showIntroCard?: boolean;
  showOutroCard?: boolean;
  kpiHighlights?: ShowcaseKpiBadge[];
  camera?: CameraViewState;
  cameraDurationMs?: number;
}

export interface ShowcaseSubtitle {
  startSec: number;
  endSec: number;
  text: string;
}

export interface ShowcaseChapterMarker {
  chapterIndex: number;
  label: string;
  startSec: number;
}

export const SHOWCASE_CHAPTER_MARKERS: ShowcaseChapterMarker[] = [
  { chapterIndex: 1, label: '01 Pembukaan', startSec: 0 },
  { chapterIndex: 2, label: '02 38 & 514', startSec: 12.0 },
  { chapterIndex: 3, label: '03 Bivariate', startSec: 26.5 },
  { chapterIndex: 4, label: '04 Timeline', startSec: 45.0 },
  { chapterIndex: 5, label: '05 Flow & Lab', startSec: 63.0 },
  { chapterIndex: 6, label: '06 Penutup', startSec: 75.0 },
];

export const SHOWCASE_SUBTITLES: ShowcaseSubtitle[] = [
  {
    startSec: 0.0,
    endSec: 7.4,
    text: 'Indonesia bukan sekadar ribuan pulau di garis khatulistiwa—ia adalah denyut ekonomi yang terus berubah di setiap sudut wilayahnya.',
  },
  {
    startSec: 7.4,
    endSec: 12.0,
    text: 'Namun, apakah pertumbuhan ekonomi kita sudah benar-benar merata?',
  },
  {
    startSec: 12.0,
    endSec: 20.5,
    text: 'Memperkenalkan Nusantara Pulse 3D—platform pemetaan geospasial interaktif yang memvisualisasikan data pembangunan di seluruh 38 provinsi,',
  },
  {
    startSec: 20.5,
    endSec: 26.5,
    text: 'termasuk 4 DOB Papua, hingga detail 514 kabupaten dan kota.',
  },
  {
    startSec: 26.5,
    endSec: 31.2,
    text: 'Dengan tampilan Bivariate 3D, kita bisa membaca dua cerita sekaligus.',
  },
  {
    startSec: 31.2,
    endSec: 40.0,
    text: 'Di beberapa pusat hilirisasi dan energi, nilai PDRB menjulang tinggi—tetapi warna konektivitas dan indeks pembangunan manusianya masih tertinggal.',
  },
  {
    startSec: 40.0,
    endSec: 45.0,
    text: 'Inilah paradoks kemakmuran Nusantara yang kerap tersembunyi di balik tabel angka biasa.',
  },
  {
    startSec: 45.0,
    endSec: 52.8,
    text: 'Melalui timeline layer interaktif, pengguna dapat menelusuri jejak data historis dari 2022 hingga 2025,',
  },
  {
    startSec: 52.8,
    endSec: 57.5,
    text: 'lalu melompat ke lapisan proyeksi 2026 sampai 2030,',
  },
  {
    startSec: 57.5,
    endSec: 63.0,
    text: 'melihat bagaimana lintasan PDRB, IPM, dan logistik bergerak melampaui batas waktu.',
  },
  {
    startSec: 63.0,
    endSec: 68.8,
    text: 'Dari koridor maritim dan distribusi energi antarpulau, hingga Analytics Lab yang terhubung langsung ke peta.',
  },
  {
    startSec: 68.8,
    endSec: 75.0,
    text: 'Setiap klik membuka profil wilayah, tren proyeksi, hingga pemetaan kuadran secara instan.',
  },
  {
    startSec: 75.0,
    endSec: 83.2,
    text: 'Karena memahami Indonesia berarti melihat datanya secara utuh—bukan hanya angka, tetapi ruang, konektivitas, dan masa depan.',
  },
  {
    startSec: 83.2,
    endSec: 88.3,
    text: 'Nusantara Pulse 3D. Membaca denyut Nusantara dalam satu pandangan.',
  },
];

/**
 * Frame-accurate visual choreography synced to the 88.3s VO audio.
 */
export const SHOWCASE_CUES: ShowcaseCue[] = [
  // 01: Hook — Aerial sweep across the glowing Indonesian archipelago
  {
    id: 'cue-01-hook-start',
    startSec: 0.0,
    chapterIndex: 1,
    chapterTitle: 'Denyut Ekonomi Nusantara',
    badgeText: 'PDRB PER KAPITA · 2025',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'konektivitas',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    showIntroCard: true,
    camera: { lng: 109.5, lat: -2.0, zoom: 4.45, pitch: 54, bearing: -14 },
    cameraDurationMs: 600,
  },
  {
    id: 'cue-01-hook-sweep',
    startSec: 2.2,
    chapterIndex: 1,
    chapterTitle: 'Denyut Ekonomi Nusantara',
    badgeText: 'PDRB PER KAPITA · 2025',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'konektivitas',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    showIntroCard: true,
    kpiHighlights: [
      { label: 'Cakupan Spasial', value: '38 Prov · 514 Kab', sublabel: 'Batas resmi BIG/BPS', tone: 'cyan' },
      { label: 'Rentang Waktu', value: '2022–2030', sublabel: 'Historis + Proyeksi', tone: 'amber' },
    ],
    camera: { lng: 118.2, lat: -1.6, zoom: 4.2, pitch: 46, bearing: 4 },
    cameraDurationMs: 8500,
  },

  // 02: Memperkenalkan Nusantara Pulse 3D — 38 Provinsi -> 4 DOB Papua -> 514 Kab/Kota
  {
    id: 'cue-02-intro-38',
    startSec: 12.0,
    chapterIndex: 2,
    chapterTitle: '38 Provinsi Nusantara',
    badgeText: '38 PROVINSI · BATAS BIG/BPS',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'konektivitas',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    showIntroCard: false,
    camera: { lng: 115.6, lat: -2.2, zoom: 4.35, pitch: 46, bearing: -6 },
    cameraDurationMs: 2800,
  },
  {
    id: 'cue-02-papua-dob',
    startSec: 20.4,
    chapterIndex: 2,
    chapterTitle: 'Termasuk 4 DOB Papua',
    badgeText: '4 DOB PAPUA · 9300–9600',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'konektivitas',
    highlightedCodes: ['9300', '9400', '9500', '9600'],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    kpiHighlights: [
      { label: 'Cakupan DOB Papua', value: '4 Provinsi', sublabel: 'BPS 9300–9600', tone: 'cyan' },
      { label: 'Papua Tengah (9400)', value: '142,8 Jt', sublabel: 'PDRB tinggi · Logistik 34,8', tone: 'amber' },
    ],
    camera: { lng: 136.5, lat: -4.1, zoom: 5.35, pitch: 50, bearing: -12 },
    cameraDurationMs: 2000,
  },
  {
    id: 'cue-02-regencies-514',
    startSec: 23.0,
    chapterIndex: 2,
    chapterTitle: 'Detail 514 Kabupaten & Kota',
    badgeText: '514 KABUPATEN & KOTA · 3D',
    spatialLevel: 'regency',
    vizMode: 'extrusion',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'konektivitas',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    kpiHighlights: [
      { label: 'Granularitas', value: '514 Kab/Kota', sublabel: 'Kode BPS & Kemendagri', tone: 'cyan' },
      { label: 'Median Nasional', value: '58,4 Jt Rp', sublabel: 'PDRB / Kapita 2025', tone: 'emerald' },
    ],
    camera: { lng: 115.4, lat: -3.2, zoom: 4.85, pitch: 49, bearing: -4 },
    cameraDurationMs: 2600,
  },

  // 03: Bivariate 3D — Paradoks Kemakmuran & Konektivitas
  {
    id: 'cue-03-bivariate-overview',
    startSec: 26.5,
    chapterIndex: 3,
    chapterTitle: 'Analisis Bivariate 3D',
    badgeText: 'TINGGI PDRB × WARNA KONEKTIVITAS',
    spatialLevel: 'province',
    vizMode: 'bivariate',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'konektivitas',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    kpiHighlights: [
      { label: 'Sumbu Elevasi', value: 'PDRB / Kapita', sublabel: 'Tinggi balok 3D', tone: 'amber' },
      { label: 'Sumbu Warna', value: 'Konektivitas', sublabel: 'Merah = Paradoks', tone: 'rose' },
    ],
    camera: { lng: 118.2, lat: -1.8, zoom: 4.55, pitch: 52, bearing: 8 },
    cameraDurationMs: 2200,
  },
  {
    id: 'cue-03-bivariate-hilirisasi',
    startSec: 31.2,
    chapterIndex: 3,
    chapterTitle: 'Pusat Hilirisasi & Energi',
    badgeText: 'KALTIM · SULTENG · MALUT · PAPUA TENGAH',
    spatialLevel: 'province',
    vizMode: 'bivariate',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'konektivitas',
    highlightedCodes: ['6400', '7200', '8200', '9400'],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    kpiHighlights: [
      { label: 'Kalimantan Timur', value: '224,8 Jt', sublabel: 'PDRB #2 · Logistik 73,6', tone: 'amber' },
      { label: 'Sulawesi Tengah', value: '126,4 Jt', sublabel: 'Hilirisasi Nikel · Logistik 54,8', tone: 'rose' },
    ],
    camera: { lng: 121.0, lat: -1.2, zoom: 5.25, pitch: 55, bearing: 16 },
    cameraDurationMs: 2800,
  },
  {
    id: 'cue-03-bivariate-ipm-paradox',
    startSec: 36.4,
    chapterIndex: 3,
    chapterTitle: 'Paradoks Kemakmuran Nusantara',
    badgeText: 'TINGGI PDRB × WARNA IPM',
    spatialLevel: 'province',
    vizMode: 'bivariate',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'ipm',
    highlightedCodes: ['7200', '6400', '9400'],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    kpiHighlights: [
      { label: 'Papua Tengah', value: 'IPM 60,4', sublabel: 'PDRB 142,8 Jt (Kesenjangan)', tone: 'rose' },
      { label: 'Sulawesi Tengah', value: 'IPM 72,2', sublabel: 'Di bawah median klaster kaya', tone: 'amber' },
    ],
    camera: { lng: 123.5, lat: -2.0, zoom: 4.95, pitch: 50, bearing: -8 },
    cameraDurationMs: 3600,
  },

  // 04: Timeline Layer Interaktif — Historis (2022–2025) -> Proyeksi (2026–2030)
  {
    id: 'cue-04-hist-2022',
    startSec: 45.0,
    chapterIndex: 4,
    chapterTitle: 'Timeline Historis (2022–2025)',
    badgeText: 'HISTORIS · 2022 · PDRB',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2022,
    primaryMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'konektivitas',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: true,
    showAnalyticsLab: false,
    kpiHighlights: [
      { label: 'Lapisan Data', value: '2022–2025', sublabel: 'Realisasi Historis BPS', tone: 'cyan' },
      { label: 'Fokus Indikator', value: 'PDRB / Kapita', sublabel: 'ADHB Juta Rupiah', tone: 'emerald' },
    ],
    camera: { lng: 116.2, lat: -1.4, zoom: 4.18, pitch: 44, bearing: -4 },
    cameraDurationMs: 2000,
  },
  {
    id: 'cue-04-hist-2023',
    startSec: 47.4,
    chapterIndex: 4,
    chapterTitle: 'Timeline Historis (2022–2025)',
    badgeText: 'HISTORIS · 2023 · PDRB',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2023,
    primaryMetricId: 'pdrb_per_kapita',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: true,
    showAnalyticsLab: false,
  },
  {
    id: 'cue-04-hist-2024',
    startSec: 49.2,
    chapterIndex: 4,
    chapterTitle: 'Timeline Historis (2022–2025)',
    badgeText: 'HISTORIS · 2024 · PDRB',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2024,
    primaryMetricId: 'pdrb_per_kapita',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: true,
    showAnalyticsLab: false,
  },
  {
    id: 'cue-04-hist-2025',
    startSec: 51.0,
    chapterIndex: 4,
    chapterTitle: 'Timeline Historis (2022–2025)',
    badgeText: 'HISTORIS · 2025 · PDRB',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: true,
    showAnalyticsLab: false,
  },
  {
    id: 'cue-04-proj-2026',
    startSec: 52.8,
    chapterIndex: 4,
    chapterTitle: 'Lapisan Proyeksi (2026–2030)',
    badgeText: 'PROYEKSI · 2026 · PDRB',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2026,
    primaryMetricId: 'pdrb_per_kapita',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: true,
    showAnalyticsLab: false,
  },
  {
    id: 'cue-04-proj-2028',
    startSec: 54.4,
    chapterIndex: 4,
    chapterTitle: 'Lapisan Proyeksi (2026–2030)',
    badgeText: 'PROYEKSI · 2028 · PDRB',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2028,
    primaryMetricId: 'pdrb_per_kapita',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: true,
    showAnalyticsLab: false,
  },
  {
    id: 'cue-04-proj-2030-pdrb',
    startSec: 56.0,
    chapterIndex: 4,
    chapterTitle: 'Proyeksi 2030 · Lintasan PDRB',
    badgeText: 'PROYEKSI · 2030 · PDRB',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2030,
    primaryMetricId: 'pdrb_per_kapita',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: true,
    showAnalyticsLab: false,
    kpiHighlights: [
      { label: 'Lapisan Proyeksi', value: '2026–2030', sublabel: 'Trajektori pertumbuhan', tone: 'amber' },
      { label: 'PDRB 2030', value: '+28,4% Med', sublabel: 'vs baseline 2025', tone: 'emerald' },
    ],
    camera: { lng: 117.4, lat: -1.5, zoom: 4.26, pitch: 47, bearing: 2 },
    cameraDurationMs: 2800,
  },
  {
    id: 'cue-04-proj-2030-ipm',
    startSec: 59.2,
    chapterIndex: 4,
    chapterTitle: 'Proyeksi 2030 · Lintasan IPM',
    badgeText: 'PROYEKSI · 2030 · IPM',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2030,
    primaryMetricId: 'ipm',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: true,
    showAnalyticsLab: false,
    kpiHighlights: [
      { label: 'Proyeksi IPM 2030', value: '76,8 Poin', sublabel: 'Median 38 provinsi', tone: 'cyan' },
      { label: 'Konvergensi SDM', value: '+2,6 Poin', sublabel: 'Akselerasi Kawasan Timur', tone: 'emerald' },
    ],
  },
  {
    id: 'cue-04-proj-2030-logistik',
    startSec: 61.1,
    chapterIndex: 4,
    chapterTitle: 'Proyeksi 2030 · Konektivitas Logistik',
    badgeText: 'PROYEKSI · 2030 · LOGISTIK',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2030,
    primaryMetricId: 'konektivitas',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: true,
    showAnalyticsLab: false,
    kpiHighlights: [
      { label: 'Indeks Konektivitas', value: '2030 Proyeksi', sublabel: 'Koridor Tol Laut & IKN', tone: 'amber' },
      { label: 'Target Integrasi', value: '38 Provinsi', sublabel: 'Penurunan disparitas', tone: 'cyan' },
    ],
  },

  // 05: Flow Arc & Analytics Lab + Regional Drawer
  {
    id: 'cue-05-flow-arcs',
    startSec: 63.0,
    chapterIndex: 5,
    chapterTitle: 'Koridor Maritim & Energi',
    badgeText: 'FLOW ARC · JARINGAN ANTARPULAU',
    spatialLevel: 'province',
    vizMode: 'flow',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    arcCategoryFilter: 'all',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    kpiHighlights: [
      { label: 'Koridor Aktif', value: '14 Rute', sublabel: 'Maritim · Logistik · Energi', tone: 'cyan' },
      { label: 'Simpul Utama', value: 'JKT ↔ SBY ↔ MKS', sublabel: 'Tulang punggung Tol Laut', tone: 'emerald' },
    ],
    camera: { lng: 117.8, lat: -2.4, zoom: 4.35, pitch: 51, bearing: -9 },
    cameraDurationMs: 2200,
  },
  {
    id: 'cue-05-analytics-lab',
    startSec: 66.8,
    chapterIndex: 5,
    chapterTitle: 'Analytics Lab Terhubung',
    badgeText: 'SCATTER KUADRAN · KORELASI LIVE',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: true,
    analyticsTab: 'scatter',
    camera: { lng: 118.4, lat: -0.6, zoom: 4.25, pitch: 44, bearing: 0 },
    cameraDurationMs: 1800,
  },
  {
    id: 'cue-05-regional-drawer',
    startSec: 69.5,
    chapterIndex: 5,
    chapterTitle: 'Profil Wilayah & Tren Proyeksi',
    badgeText: 'SULAWESI TENGAH · BPS 7200',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2028,
    primaryMetricId: 'pdrb_per_kapita',
    highlightedCodes: ['7200'],
    selectedRegionCode: '7200',
    showControlDock: false,
    showAnalyticsLab: true,
    analyticsTab: 'scatter',
    camera: { lng: 120.8, lat: -1.4, zoom: 5.3, pitch: 48, bearing: -6 },
    cameraDurationMs: 2200,
  },

  // 06: Cinematic Outro — Full Glowing Nusantara
  {
    id: 'cue-06-finale-pullout',
    startSec: 75.0,
    chapterIndex: 6,
    chapterTitle: 'Membaca Indonesia Secara Utuh',
    badgeText: 'NUSANTARA PULSE 3D · 2030',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2030,
    primaryMetricId: 'pdrb_per_kapita',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    showOutroCard: false,
    kpiHighlights: [
      { label: 'Visi Spasial', value: 'Nusantara 2030', sublabel: 'Ruang · Konektivitas · Masa Depan', tone: 'amber' },
    ],
    camera: { lng: 116.5, lat: -1.6, zoom: 4.12, pitch: 44, bearing: 5 },
    cameraDurationMs: 6500,
  },
  {
    id: 'cue-06-outro-card',
    startSec: 83.2,
    chapterIndex: 6,
    chapterTitle: 'Nusantara Pulse 3D',
    badgeText: 'SHOWCASE FINALE',
    spatialLevel: 'province',
    vizMode: 'extrusion',
    activeYear: 2030,
    primaryMetricId: 'pdrb_per_kapita',
    highlightedCodes: [],
    selectedRegionCode: null,
    showControlDock: false,
    showAnalyticsLab: false,
    showOutroCard: true,
    camera: { lng: 116.2, lat: -1.4, zoom: 4.05, pitch: 42, bearing: -4 },
    cameraDurationMs: 4200,
  },
];

export function getActiveShowcaseCue(timeSec: number): ShowcaseCue {
  const t = Math.max(0, timeSec);
  let active = SHOWCASE_CUES[0];
  for (let i = 0; i < SHOWCASE_CUES.length; i++) {
    if (t >= SHOWCASE_CUES[i].startSec) {
      active = SHOWCASE_CUES[i];
    } else {
      break;
    }
  }
  return active;
}

export function getActiveSubtitle(timeSec: number): string {
  const t = Math.max(0, timeSec);
  for (let i = 0; i < SHOWCASE_SUBTITLES.length; i++) {
    const sub = SHOWCASE_SUBTITLES[i];
    if (t >= sub.startSec && t < sub.endSec) {
      return sub.text;
    }
  }
  return '';
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getAdjacentChapterTime(
  currentSec: number,
  direction: 'prev' | 'next',
): number {
  const active = getActiveShowcaseCue(currentSec);
  const currentIdx = SHOWCASE_CHAPTER_MARKERS.findIndex(
    (m) => m.chapterIndex === active.chapterIndex,
  );
  if (currentIdx === -1) return 0;
  if (direction === 'next') {
    const next = SHOWCASE_CHAPTER_MARKERS[Math.min(SHOWCASE_CHAPTER_MARKERS.length - 1, currentIdx + 1)];
    return next.startSec;
  }
  const currentMarker = SHOWCASE_CHAPTER_MARKERS[currentIdx];
  if (currentSec - currentMarker.startSec > 2.2) {
    return currentMarker.startSec;
  }
  const prev = SHOWCASE_CHAPTER_MARKERS[Math.max(0, currentIdx - 1)];
  return prev.startSec;
}
