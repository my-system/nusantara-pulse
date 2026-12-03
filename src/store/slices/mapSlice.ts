import type { StateCreator } from 'zustand';
import { findRecordByCode } from '../../data/indonesiaGeo';
import { getYearHorizon } from '../../data/indicators';
import {
  clampTimelineYear,
  resolveHorizonToggleYear,
} from '../../utils/timelineHelpers';
import {
  INDONESIA_DEFAULT_CAMERA,
  type MapSlice,
  type TelemetryState,
} from './types';

export const createMapSlice: StateCreator<TelemetryState, [], [], MapSlice> = (
  set,
) => ({
  spatialLevel: 'province',
  vizMode: 'extrusion',
  colorScaleMode: 'standard',
  activeYear: 2025,
  timelineHorizon: 'historical',
  primaryMetricId: 'pdrb_per_kapita',
  secondaryMetricId: 'konektivitas',

  selectedRegionCode: null,
  hoveredRegionCode: null,
  highlightedCodes: [],
  activeLegendTiers: [],
  hoveredLegendTier: null,
  activeBivariateCells: [],
  hoveredBivariateCell: null,

  cameraViewState: { ...INDONESIA_DEFAULT_CAMERA },
  cameraTransitionDuration: 950,
  flyToNonce: 0,

  arcCategoryFilter: 'all',

  isMethodologyOpen: false,
  isSearchOpen: false,
  force2DFallback: false,
  autoRotateEnabled: true,

  setSpatialLevel: (level) =>
    set((state) => ({
      spatialLevel: level,
      selectedRegionCode: null,
      hoveredRegionCode: null,
      activeQuadrantFilter: null,
      activeDistributionBin: null,
      activeLegendTiers: [],
      hoveredLegendTier: null,
      activeBivariateCells: [],
      hoveredBivariateCell: null,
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
        activeBivariateCells: [],
        hoveredBivariateCell: null,
        cameraViewState: shouldReframeFlow
          ? { ...INDONESIA_DEFAULT_CAMERA, pitch: 46 }
          : { ...state.cameraViewState, pitch: nextPitch },
        flyToNonce: state.flyToNonce + 1,
      };
    }),

  setColorScaleMode: (mode) =>
    set({
      colorScaleMode: mode,
      activeLegendTiers: [],
      hoveredLegendTier: null,
    }),

  setActiveYear: (year) => {
    const clamped = clampTimelineYear(year);
    set({
      activeYear: clamped,
      timelineHorizon: getYearHorizon(clamped),
      activeDistributionBin: null,
    });
  },

  setTimelineHorizon: (horizon) =>
    set((state) => {
      const nextYear = resolveHorizonToggleYear(state.activeYear, horizon);
      return {
        timelineHorizon: horizon,
        activeYear: nextYear,
        activeDistributionBin: null,
      };
    }),

  setPrimaryMetricId: (id) =>
    set({
      primaryMetricId: id,
      activeLegendTiers: [],
      hoveredLegendTier: null,
      activeBivariateCells: [],
      hoveredBivariateCell: null,
      activeDistributionBin: null,
    }),

  setSecondaryMetricId: (id) =>
    set({
      secondaryMetricId: id,
      activeLegendTiers: [],
      hoveredLegendTier: null,
      activeBivariateCells: [],
      hoveredBivariateCell: null,
    }),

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

  setHoveredRegion: (code) =>
    set((state) =>
      state.hoveredRegionCode === code ? state : { hoveredRegionCode: code },
    ),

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
    set({
      activeLegendTiers: [],
      hoveredLegendTier: null,
      activeBivariateCells: [],
      hoveredBivariateCell: null,
    }),

  setHoveredLegendTier: (tierIndex) =>
    set((state) =>
      state.hoveredLegendTier === tierIndex
        ? state
        : { hoveredLegendTier: tierIndex },
    ),

  toggleBivariateCell: (cellKey) =>
    set((state) => {
      const exists = state.activeBivariateCells.includes(cellKey);
      return {
        activeBivariateCells: exists
          ? state.activeBivariateCells.filter((k) => k !== cellKey)
          : [...state.activeBivariateCells, cellKey],
      };
    }),

  clearBivariateCells: () =>
    set({ activeBivariateCells: [], hoveredBivariateCell: null }),

  setHoveredBivariateCell: (cellKey) =>
    set((state) =>
      state.hoveredBivariateCell === cellKey
        ? state
        : { hoveredBivariateCell: cellKey },
    ),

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
        pitch:
          state.vizMode === 'choropleth' ? 0 : INDONESIA_DEFAULT_CAMERA.pitch,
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

  setArcCategoryFilter: (cat) => set({ arcCategoryFilter: cat }),

  setMethodologyOpen: (open) => set({ isMethodologyOpen: open }),

  setSearchOpen: (open) => set({ isSearchOpen: open }),

  setForce2DFallback: (fallback) => set({ force2DFallback: fallback }),

  setAutoRotateEnabled: (enabled) => set({ autoRotateEnabled: enabled }),

  toggleAutoRotate: () =>
    set((state) => ({ autoRotateEnabled: !state.autoRotateEnabled })),
});
