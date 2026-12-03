import { create } from 'zustand';
import type {
  AnalyticsTab,
  ArcCategory,
  CameraViewState,
  DataLayerHorizon,
  QuadrantCode,
  SpatialLevel,
  VizMode,
} from '../types/telemetry';
import { STORY_CHAPTERS } from '../data/storyChapters';
import { findRecordByCode } from '../data/indonesiaGeo';
import { getYearHorizon } from '../data/indicators';
import {
  clampTimelineYear,
  resolveHorizonToggleYear,
} from '../utils/timelineHelpers';
import type { ShowcaseCue } from '../data/showcaseTimeline';

export const INDONESIA_DEFAULT_CAMERA: CameraViewState = {
  lng: 116.2,
  lat: -1.4,
  zoom: 4.18,
  pitch: 44,
  bearing: -4,
};

interface TelemetryState {
  // Core spatial & metric selectors
  spatialLevel: SpatialLevel;
  vizMode: VizMode;
  activeYear: number;
  timelineHorizon: DataLayerHorizon;
  primaryMetricId: string;
  secondaryMetricId: string;

  // Interactive selection, hover & legend tier brushing sync
  selectedRegionCode: string | null;
  hoveredRegionCode: string | null;
  highlightedCodes: string[];
  activeLegendTiers: number[];
  hoveredLegendTier: number | null;

  // Camera state
  cameraViewState: CameraViewState;
  cameraTransitionDuration: number;
  flyToNonce: number;

  // Analytics Lab state
  isAnalyticsLabOpen: boolean;
  activeAnalyticsTab: AnalyticsTab;
  scatterXMetricId: string;
  scatterYMetricId: string;
  activeQuadrantFilter: QuadrantCode | null;
  compareRegionCodes: string[];

  // Flow / Arc state
  arcCategoryFilter: ArcCategory | 'all';

  // Story Tour & Cinematic Showcase state
  isStoryMode: boolean;
  activeStoryStep: number;
  isShowcaseMode: boolean;
  showcaseShowDock: boolean;

  // Modals, mobile drawers & WebGL fallback
  isMethodologyOpen: boolean;
  isSearchOpen: boolean;
  force2DFallback: boolean;

  // Actions
  setSpatialLevel: (level: SpatialLevel) => void;
  setVizMode: (mode: VizMode) => void;
  setActiveYear: (year: number) => void;
  setTimelineHorizon: (horizon: DataLayerHorizon) => void;
  setPrimaryMetricId: (id: string) => void;
  setSecondaryMetricId: (id: string) => void;
  selectRegion: (code: string | null, shouldFlyTo?: boolean) => void;
  setHoveredRegion: (code: string | null) => void;
  toggleLegendTier: (tierIndex: number) => void;
  clearLegendTiers: () => void;
  setHoveredLegendTier: (tierIndex: number | null) => void;
  flyToCamera: (target: Partial<CameraViewState>) => void;
  resetCamera: () => void;
  togglePitch3D: () => void;
  syncCameraFromMap: (view: CameraViewState) => void;

  // Analytics actions
  setAnalyticsLabOpen: (open: boolean) => void;
  setActiveAnalyticsTab: (tab: AnalyticsTab) => void;
  setScatterXMetricId: (id: string) => void;
  setScatterYMetricId: (id: string) => void;
  setActiveQuadrantFilter: (q: QuadrantCode | null) => void;
  toggleCompareRegion: (code: string) => void;
  removeCompareRegion: (code: string) => void;

  // Flow, Story & Showcase actions
  setArcCategoryFilter: (cat: ArcCategory | 'all') => void;
  startStoryMode: () => void;
  exitStoryMode: () => void;
  goToStoryStep: (index: number) => void;
  nextStoryStep: () => void;
  prevStoryStep: () => void;
  startShowcaseMode: () => void;
  exitShowcaseMode: () => void;
  applyShowcaseCue: (cue: ShowcaseCue) => void;

  // UI actions
  setMethodologyOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setForce2DFallback: (fallback: boolean) => void;
}

export const useTelemetryStore = create<TelemetryState>((set, get) => ({
  spatialLevel: 'province',
  vizMode: 'extrusion',
  activeYear: 2025,
  timelineHorizon: 'historical',
  primaryMetricId: 'pdrb_per_kapita',
  secondaryMetricId: 'konektivitas',

  selectedRegionCode: null,
  hoveredRegionCode: null,
  highlightedCodes: [],
  activeLegendTiers: [],
  hoveredLegendTier: null,

  cameraViewState: { ...INDONESIA_DEFAULT_CAMERA },
  cameraTransitionDuration: 950,
  flyToNonce: 0,

  isAnalyticsLabOpen: false,
  activeAnalyticsTab: 'scatter',
  scatterXMetricId: 'pdrb_per_kapita',
  scatterYMetricId: 'konektivitas',
  activeQuadrantFilter: null,
  compareRegionCodes: ['3100', '7200', '9500'],

  arcCategoryFilter: 'all',

  isStoryMode: false,
  activeStoryStep: 0,
  isShowcaseMode: false,
  showcaseShowDock: false,

  isMethodologyOpen: false,
  isSearchOpen: false,
  force2DFallback: false,

  setSpatialLevel: (level) =>
    set((state) => ({
      spatialLevel: level,
      selectedRegionCode: null,
      hoveredRegionCode: null,
      activeQuadrantFilter: null,
      activeLegendTiers: [],
      hoveredLegendTier: null,
      compareRegionCodes:
        level === 'province'
          ? ['3100', '7200', '9500']
          : ['3171', '7206', '7271', '9524'],
      flyToNonce: state.flyToNonce,
    })),

  setVizMode: (mode) =>
    set((state) => {
      const nextPitch =
        mode === 'choropleth'
          ? 0
          : Math.max(42, state.cameraViewState.pitch || 45);
      const shouldReframeFlow =
        mode === 'flow' && state.cameraViewState.zoom > 5.6;
      return {
        vizMode: mode,
        activeLegendTiers: [],
        hoveredLegendTier: null,
        cameraViewState: shouldReframeFlow
          ? { ...INDONESIA_DEFAULT_CAMERA, pitch: 46 }
          : { ...state.cameraViewState, pitch: nextPitch },
        flyToNonce: state.flyToNonce + 1,
      };
    }),

  setActiveYear: (year) => {
    const clamped = clampTimelineYear(year);
    set({
      activeYear: clamped,
      timelineHorizon: getYearHorizon(clamped),
    });
  },

  setTimelineHorizon: (horizon) =>
    set((state) => {
      const nextYear = resolveHorizonToggleYear(state.activeYear, horizon);
      return {
        timelineHorizon: horizon,
        activeYear: nextYear,
      };
    }),

  setPrimaryMetricId: (id) =>
    set({ primaryMetricId: id, activeLegendTiers: [], hoveredLegendTier: null }),

  setSecondaryMetricId: (id) =>
    set({ secondaryMetricId: id, activeLegendTiers: [], hoveredLegendTier: null }),

  selectRegion: (code, shouldFlyTo = false) =>
    set((state) => {
      if (!code) {
        return { selectedRegionCode: null };
      }
      const rec = findRecordByCode(code, state.spatialLevel);
      if (!rec) return { selectedRegionCode: code };

      const needsLevelSwitch = rec.level !== state.spatialLevel;
      const nextCompare = needsLevelSwitch
        ? rec.level === 'province'
          ? ['3100', '7200', '9500']
          : ['3171', '7206', '7271']
        : state.compareRegionCodes;

      if (shouldFlyTo) {
        return {
          spatialLevel: rec.level,
          selectedRegionCode: rec.bpsCode,
          compareRegionCodes: nextCompare,
          cameraViewState: {
            ...state.cameraViewState,
            lng: rec.centroid[0],
            lat: rec.centroid[1],
            zoom: rec.level === 'regency' ? 7.6 : 6.0,
            pitch: state.vizMode === 'choropleth' ? 0 : 48,
          },
          flyToNonce: state.flyToNonce + 1,
        };
      }

      return {
        spatialLevel: rec.level,
        selectedRegionCode: rec.bpsCode,
        compareRegionCodes: nextCompare,
      };
    }),

  setHoveredRegion: (code) => set({ hoveredRegionCode: code }),

  toggleLegendTier: (tierIndex) =>
    set((state) => {
      const exists = state.activeLegendTiers.includes(tierIndex);
      return {
        activeLegendTiers: exists
          ? state.activeLegendTiers.filter((idx) => idx !== tierIndex)
          : [...state.activeLegendTiers, tierIndex].sort((a, b) => a - b),
      };
    }),

  clearLegendTiers: () =>
    set({ activeLegendTiers: [], hoveredLegendTier: null }),

  setHoveredLegendTier: (tierIndex) => set({ hoveredLegendTier: tierIndex }),

  flyToCamera: (target) =>
    set((state) => ({
      cameraViewState: { ...state.cameraViewState, ...target },
      cameraTransitionDuration: 950,
      flyToNonce: state.flyToNonce + 1,
    })),

  resetCamera: () =>
    set((state) => ({
      cameraViewState: {
        ...INDONESIA_DEFAULT_CAMERA,
        pitch: state.vizMode === 'choropleth' ? 0 : INDONESIA_DEFAULT_CAMERA.pitch,
      },
      cameraTransitionDuration: 950,
      flyToNonce: state.flyToNonce + 1,
    })),

  togglePitch3D: () =>
    set((state) => ({
      cameraViewState: {
        ...state.cameraViewState,
        pitch: state.cameraViewState.pitch > 15 ? 0 : 48,
      },
      flyToNonce: state.flyToNonce + 1,
    })),

  syncCameraFromMap: (view) => set({ cameraViewState: view }),

  setAnalyticsLabOpen: (open) => set({ isAnalyticsLabOpen: open }),

  setActiveAnalyticsTab: (tab) => set({ activeAnalyticsTab: tab }),

  setScatterXMetricId: (id) => set({ scatterXMetricId: id, activeQuadrantFilter: null }),

  setScatterYMetricId: (id) => set({ scatterYMetricId: id, activeQuadrantFilter: null }),

  setActiveQuadrantFilter: (q) => set({ activeQuadrantFilter: q }),

  toggleCompareRegion: (code) =>
    set((state) => {
      if (state.compareRegionCodes.includes(code)) {
        return {
          compareRegionCodes: state.compareRegionCodes.filter((c) => c !== code),
        };
      }
      if (state.compareRegionCodes.length >= 4) {
        return {
          compareRegionCodes: [...state.compareRegionCodes.slice(1), code],
        };
      }
      return {
        compareRegionCodes: [...state.compareRegionCodes, code],
      };
    }),

  removeCompareRegion: (code) =>
    set((state) => ({
      compareRegionCodes: state.compareRegionCodes.filter((c) => c !== code),
    })),

  setArcCategoryFilter: (cat) => set({ arcCategoryFilter: cat }),

  startStoryMode: () => {
    const first = STORY_CHAPTERS[0];
    set((state) => ({
      isStoryMode: true,
      activeStoryStep: 0,
      isAnalyticsLabOpen: false,
      selectedRegionCode: null,
      activeQuadrantFilter: null,
      activeLegendTiers: [],
      hoveredLegendTier: null,
      spatialLevel: first.spatialLevel,
      vizMode: first.vizMode,
      primaryMetricId: first.activeMetricId,
      secondaryMetricId: first.secondaryMetricId ?? state.secondaryMetricId,
      highlightedCodes: first.highlightedCodes,
      arcCategoryFilter: first.arcFilter ?? 'all',
      cameraViewState: { ...first.camera },
      flyToNonce: state.flyToNonce + 1,
    }));
  },

  exitStoryMode: () =>
    set((state) => ({
      isStoryMode: false,
      highlightedCodes: [],
      activeLegendTiers: [],
      hoveredLegendTier: null,
      cameraViewState: { ...INDONESIA_DEFAULT_CAMERA },
      flyToNonce: state.flyToNonce + 1,
    })),

  goToStoryStep: (index) => {
    const bounded = Math.max(0, Math.min(STORY_CHAPTERS.length - 1, index));
    const chapter = STORY_CHAPTERS[bounded];
    set((state) => ({
      activeStoryStep: bounded,
      spatialLevel: chapter.spatialLevel,
      vizMode: chapter.vizMode,
      primaryMetricId: chapter.activeMetricId,
      secondaryMetricId: chapter.secondaryMetricId ?? state.secondaryMetricId,
      highlightedCodes: chapter.highlightedCodes,
      arcCategoryFilter: chapter.arcFilter ?? 'all',
      cameraViewState: { ...chapter.camera },
      flyToNonce: state.flyToNonce + 1,
    }));
  },

  nextStoryStep: () => {
    const { activeStoryStep, goToStoryStep } = get();
    if (activeStoryStep < STORY_CHAPTERS.length - 1) {
      goToStoryStep(activeStoryStep + 1);
    }
  },

  prevStoryStep: () => {
    const { activeStoryStep, goToStoryStep } = get();
    if (activeStoryStep > 0) {
      goToStoryStep(activeStoryStep - 1);
    }
  },

  startShowcaseMode: () =>
    set({
      isShowcaseMode: true,
      isStoryMode: false,
      isMethodologyOpen: false,
      isSearchOpen: false,
      activeQuadrantFilter: null,
      activeLegendTiers: [],
      hoveredLegendTier: null,
      showcaseShowDock: false,
      selectedRegionCode: null,
      isAnalyticsLabOpen: false,
    }),

  exitShowcaseMode: () =>
    set((state) => ({
      isShowcaseMode: false,
      showcaseShowDock: false,
      highlightedCodes: [],
      selectedRegionCode: null,
      isAnalyticsLabOpen: false,
      activeQuadrantFilter: null,
      spatialLevel: 'province',
      vizMode: 'extrusion',
      activeYear: 2025,
      timelineHorizon: 'historical',
      primaryMetricId: 'pdrb_per_kapita',
      secondaryMetricId: 'konektivitas',
      cameraViewState: { ...INDONESIA_DEFAULT_CAMERA },
      cameraTransitionDuration: 950,
      flyToNonce: state.flyToNonce + 1,
    })),

  applyShowcaseCue: (cue) =>
    set((state) => {
      const clampedYear = clampTimelineYear(cue.activeYear);
      const nextCamera = cue.camera ? { ...cue.camera } : state.cameraViewState;
      return {
        spatialLevel: cue.spatialLevel,
        vizMode: cue.vizMode,
        activeYear: clampedYear,
        timelineHorizon: getYearHorizon(clampedYear),
        primaryMetricId: cue.primaryMetricId,
        secondaryMetricId: cue.secondaryMetricId ?? state.secondaryMetricId,
        highlightedCodes: cue.highlightedCodes,
        selectedRegionCode:
          cue.selectedRegionCode !== undefined ? cue.selectedRegionCode : null,
        arcCategoryFilter: cue.arcCategoryFilter ?? state.arcCategoryFilter,
        showcaseShowDock: Boolean(cue.showControlDock),
        isAnalyticsLabOpen: Boolean(cue.showAnalyticsLab),
        activeAnalyticsTab: cue.analyticsTab ?? state.activeAnalyticsTab,
        cameraViewState: nextCamera,
        cameraTransitionDuration: cue.cameraDurationMs ?? 1800,
        flyToNonce: cue.camera ? state.flyToNonce + 1 : state.flyToNonce,
      };
    }),

  setMethodologyOpen: (open) => set({ isMethodologyOpen: open }),

  setSearchOpen: (open) => set({ isSearchOpen: open }),

  setForce2DFallback: (fallback) => set({ force2DFallback: fallback }),
}));
