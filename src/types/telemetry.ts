export type VizMode = 'choropleth' | 'extrusion' | 'bivariate' | 'flow';

export type SpatialLevel = 'province' | 'regency';

export type DataLayerHorizon = 'historical' | 'projected';

export type ColorScaleMode = 'standard' | 'diverging' | 'colorblind';

export type MapSurfaceMode = 'auto' | 'terrain' | 'minimal';

export type GeographicLodTier = 'macro' | 'regional' | 'local' | 'micro';

export type IslandGroup =
  | 'Sumatera'
  | 'Jawa'
  | 'Bali-Nusra'
  | 'Kalimantan'
  | 'Sulawesi'
  | 'Maluku-Papua';

export type IndicatorCategory =
  | 'ekonomi'
  | 'pembangunan'
  | 'konektivitas'
  | 'risiko';

export type IndicatorPolarity = 'higher-is-better' | 'lower-is-better';

export interface IndicatorDefinition {
  id: string;
  label: string;
  shortLabel: string;
  unit: string;
  category: IndicatorCategory;
  polarity: IndicatorPolarity;
  source: string;
  description: string;
  decimals: number;
}

export interface RegionRecord {
  bpsCode: string;
  kemendagriCode?: string;
  name: string;
  provinceCode: string;
  provinceName: string;
  islandGroup: IslandGroup;
  level: SpatialLevel;
  centroid: [number, number]; // [lng, lat]
  metricsByYear: Record<number, Record<string, number>>;
}

export type ArcCategory = 'maritim' | 'logistik' | 'energi';

export interface ConnectivityArc {
  id: string;
  originCode: string;
  destCode: string;
  originName: string;
  destName: string;
  originCoords: [number, number]; // [lng, lat]
  destCoords: [number, number]; // [lng, lat]
  volume: number; // Indeks volume muatan (ribu TEUs / ton ekivalen)
  category: ArcCategory;
  label: string;
}

export interface CameraViewState {
  lat: number;
  lng: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface StoryChapter {
  id: string;
  stepNumber: number;
  actionTitle: string;
  narrative: string;
  camera: CameraViewState;
  activeMetricId: string;
  secondaryMetricId?: string;
  vizMode: VizMode;
  spatialLevel: SpatialLevel;
  highlightedCodes: string[];
  arcFilter?: ArcCategory | 'all';
}

export interface RegionStats {
  count: number;
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  q1: number;
  q3: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
}

export type OutlierStatus = 'high-outlier' | 'low-outlier' | 'normal';

export interface RegionRanking {
  bpsCode: string;
  value: number;
  nationalRank: number;
  nationalTotal: number;
  provinceRank: number;
  provinceTotal: number;
  islandRank: number;
  islandTotal: number;
  percentile: number; // 0-100 (100 = terbaik sesuai polaritas)
  zScore: number;
  outlierStatus: OutlierStatus;
  yoyDelta: number | null;
  yoyPercent: number | null;
}

export interface CorrelationResult {
  pearsonR: number;
  spearmanRho: number;
  slope: number;
  intercept: number;
  n: number;
  strengthLabel: string;
}

export type QuadrantCode = 'HH' | 'HL' | 'LH' | 'LL';

export interface QuadrantPoint {
  record: RegionRecord;
  x: number;
  y: number;
  quadrant: QuadrantCode;
}

export interface QuadrantClassification {
  medianX: number;
  medianY: number;
  points: QuadrantPoint[];
  counts: Record<QuadrantCode, number>;
}

export interface HistogramBin {
  start: number;
  end: number;
  label: string;
  count: number;
  containsSelected: boolean;
}

export interface DistributionBinFilter {
  start: number;
  end: number;
  label: string;
}

export type AnalyticsTab = 'scatter' | 'distribution' | 'compare';
