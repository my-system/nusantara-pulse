import type {
  AnalyticsTab,
  ArcCategory,
  CameraViewState,
  ColorScaleMode,
  DataLayerHorizon,
  DistributionBinFilter,
  IslandGroup,
  MapSurfaceMode,
  QuadrantCode,
  SpatialLevel,
  VizMode,
} from '../../types/telemetry';
import type { ShowcaseCue } from '../../data/showcaseTimeline';
import type { DirectorV2MapState } from '../../data/showcaseDirectorV2';

export const INDONESIA_DEFAULT_CAMERA: CameraViewState = {
  lng: 116.2,
  lat: -1.4,
  zoom: 4.18,
  pitch: 44,
  bearing: -4,
};

export interface MapSlice {
  spatialLevel: SpatialLevel;
  vizMode: VizMode;
  colorScaleMode: ColorScaleMode;
  mapSurfaceMode: MapSurfaceMode;
  autoRevealRegencies: boolean;
  focusedIslandGroup: IslandGroup | null;
  activeYear: number;
  timelineHorizon: DataLayerHorizon;
  primaryMetricId: string;
  secondaryMetricId: string;
  selectedRegionCode: string | null;
  hoveredRegionCode: string | null;
  highlightedCodes: string[];
  activeLegendTiers: number[];
  hoveredLegendTier: number | null;
  activeBivariateCells: string[];
  hoveredBivariateCell: string | null;
  cameraViewState: CameraViewState;
  cameraTransitionDuration: number;
  flyToNonce: number;
  arcCategoryFilter: ArcCategory | 'all';
  isMethodologyOpen: boolean;
  isSearchOpen: boolean;
  force2DFallback: boolean;
  autoRotateEnabled: boolean;

  setSpatialLevel: (level: SpatialLevel) => void;
  setVizMode: (mode: VizMode) => void;
  setColorScaleMode: (mode: ColorScaleMode) => void;
  setMapSurfaceMode: (mode: MapSurfaceMode) => void;
  setAutoRevealRegencies: (enabled: boolean) => void;
  focusIslandGroup: (island: IslandGroup | null) => void;
  zoomToRegionGeography: (code: string) => void;
  setActiveYear: (year: number) => void;
  setTimelineHorizon: (horizon: DataLayerHorizon) => void;
  setPrimaryMetricId: (id: string) => void;
  setSecondaryMetricId: (id: string) => void;
  selectRegion: (code: string | null, shouldFlyTo?: boolean) => void;
  setHoveredRegion: (code: string | null) => void;
  toggleLegendTier: (tierIndex: number) => void;
  clearLegendTiers: () => void;
  setHoveredLegendTier: (tierIndex: number | null) => void;
  toggleBivariateCell: (cellKey: string) => void;
  clearBivariateCells: () => void;
  setHoveredBivariateCell: (cellKey: string | null) => void;
  flyToCamera: (target: Partial<CameraViewState>) => void;
  resetCamera: () => void;
  togglePitch3D: () => void;
  syncCameraFromMap: (view: CameraViewState) => void;
  setArcCategoryFilter: (cat: ArcCategory | 'all') => void;
  setMethodologyOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setForce2DFallback: (fallback: boolean) => void;
  setAutoRotateEnabled: (enabled: boolean) => void;
  toggleAutoRotate: () => void;
}

export interface AnalyticsSlice {
  isAnalyticsLabOpen: boolean;
  activeAnalyticsTab: AnalyticsTab;
  scatterXMetricId: string;
  scatterYMetricId: string;
  activeQuadrantFilter: QuadrantCode | null;
  activeDistributionBin: DistributionBinFilter | null;
  compareRegionCodes: string[];

  setAnalyticsLabOpen: (open: boolean) => void;
  setActiveAnalyticsTab: (tab: AnalyticsTab) => void;
  setScatterXMetricId: (id: string) => void;
  setScatterYMetricId: (id: string) => void;
  setActiveQuadrantFilter: (q: QuadrantCode | null) => void;
  setActiveDistributionBin: (bin: DistributionBinFilter | null) => void;
  toggleCompareRegion: (code: string) => void;
  removeCompareRegion: (code: string) => void;
}

export type ShowcaseMode = 'directors-cut' | 'atlas-audio';

export interface StoryShowcaseSlice {
  isStoryMode: boolean;
  activeStoryStep: number;
  isShowcaseMode: boolean;
  showcaseMode: ShowcaseMode;
  showcaseShowDock: boolean;
  showcaseCleanBroadcast: boolean;
  showcasePausedByUser: boolean;
  showcaseActiveChapter: number;

  startStoryMode: () => void;
  exitStoryMode: () => void;
  goToStoryStep: (index: number) => void;
  nextStoryStep: () => void;
  prevStoryStep: () => void;
  startShowcaseMode: (mode?: ShowcaseMode, cleanBroadcast?: boolean) => void;
  setShowcaseMode: (mode: ShowcaseMode) => void;
  setShowcaseCleanBroadcast: (clean: boolean) => void;
  setShowcasePausedByUser: (paused: boolean) => void;
  setShowcaseActiveChapter: (chapter: number) => void;
  exitShowcaseMode: () => void;
  applyShowcaseCue: (cue: ShowcaseCue) => void;
  applyDirectorMapState: (patch: DirectorV2MapState) => void;
}

export type TelemetryState = MapSlice & AnalyticsSlice & StoryShowcaseSlice;
