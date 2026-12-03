import type { StateCreator } from 'zustand';
import { STORY_CHAPTERS } from '../../data/storyChapters';
import { getYearHorizon } from '../../data/indicators';
import { clampTimelineYear } from '../../utils/timelineHelpers';
import {
  INDONESIA_DEFAULT_CAMERA,
  type StoryShowcaseSlice,
  type TelemetryState,
} from './types';

export const createStoryShowcaseSlice: StateCreator<
  TelemetryState,
  [],
  [],
  StoryShowcaseSlice
> = (set, get) => ({
  isStoryMode: false,
  activeStoryStep: 0,
  isShowcaseMode: false,
  showcaseShowDock: false,

  startStoryMode: () => {
    const first = STORY_CHAPTERS[0];
    set((state) => ({
      isStoryMode: true,
      activeStoryStep: 0,
      isAnalyticsLabOpen: false,
      isSearchOpen: false,
      selectedRegionCode: null,
      activeQuadrantFilter: null,
      activeDistributionBin: null,
      activeLegendTiers: [],
      hoveredLegendTier: null,
      activeBivariateCells: [],
      hoveredBivariateCell: null,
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
      activeBivariateCells: [],
      hoveredBivariateCell: null,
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
      activeDistributionBin: null,
      activeLegendTiers: [],
      hoveredLegendTier: null,
      activeBivariateCells: [],
      hoveredBivariateCell: null,
      showcaseShowDock: false,
      selectedRegionCode: null,
      isAnalyticsLabOpen: false,
    }),

  exitShowcaseMode: () =>
    set((state) => ({
      isShowcaseMode: false,
      showcaseShowDock: false,
      isSearchOpen: false,
      highlightedCodes: [],
      selectedRegionCode: null,
      hoveredRegionCode: null,
      isAnalyticsLabOpen: false,
      activeQuadrantFilter: null,
      activeDistributionBin: null,
      activeLegendTiers: [],
      hoveredLegendTier: null,
      activeBivariateCells: [],
      hoveredBivariateCell: null,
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
});
