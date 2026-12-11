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
  mapSurfaceMode: 'auto',
  autoRevealRegencies: true,
  focusedIslandGroup: null,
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
      focusedIslandGroup: null,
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

  setMapSurfaceMode: (mode) =>
    set((state) => {
      if (mode === 'terrain' && state.cameraViewState.pitch < 38) {
        return {
          mapSurfaceMode: mode,
          cameraViewState: {
            ...state.cameraViewState,
            pitch: 48,
          },
          cameraTransitionDuration: 850,
          flyToNonce: state.flyToNonce + 1,
        };
      }
      return { mapSurfaceMode: mode };
    }),

  setAutoRevealRegencies: (enabled) => set({ autoRevealRegencies: enabled }),

  focusIslandGroup: (island) =>
    set((state) => {
      if (!island) {
        return { focusedIslandGroup: null };
      }
      const ISLAND_CAMERAS: Record<string, { lng: number; lat: number; zoom: number }> = {
        Sumatera: { lng: 101.2, lat: -0.2, zoom: 5.9 },
        Jawa: { lng: 110.2, lat: -7.2, zoom: 6.7 },
        'Bali-Nusra': { lng: 119.5, lat: -8.8, zoom: 6.4 },
        Kalimantan: { lng: 114.6, lat: 0.2, zoom: 6.0 },
        Sulawesi: { lng: 121.0, lat: -1.8, zoom: 6.2 },
        'Maluku-Papua': { lng: 134.5, lat: -3.5, zoom: 5.8 },
      };
      const target = ISLAND_CAMERAS[island];
      return {
        focusedIslandGroup: island,
        cameraViewState: target
          ? {
              ...state.cameraViewState,
              lng: target.lng,
              lat: target.lat,
              zoom: target.zoom,
              pitch: state.vizMode === 'choropleth' ? 0 : 42,
            }
          : state.cameraViewState,
        cameraTransitionDuration: 1050,
        flyToNonce: state.flyToNonce + 1,
      };
    }),

  zoomToRegionGeography: (code) =>
    set((state) => {
      const rec = findRecordByCode(code, state.spatialLevel);
      if (!rec) return state;
      const needsLevelSwitch = rec.level !== state.spatialLevel;
      const nextCompare = needsLevelSwitch
        ? rec.level === 'province'
          ? ['3100', '7200', '9500']
          : ['3171', '7206', '7271']
        : state.compareRegionCodes;
      return {
        spatialLevel: rec.level,
        selectedRegionCode: rec.bpsCode,
        focusedIslandGroup: rec.islandGroup,
        compareRegionCodes: nextCompare,
        cameraViewState: {
          ...state.cameraViewState,
          lng: rec.centroid[0],
          lat: rec.centroid[1],
          zoom: rec.level === 'regency' ? 8.8 : 6.4,
          pitch: state.vizMode === 'choropleth' ? 0 : 42,
        },
        cameraTransitionDuration: 1150,
        flyToNonce: state.flyToNonce + 1,
      };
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
        return { selectedRegionCode: null, focusedIslandGroup: null };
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
        const geographicZoom =
          state.mapSurfaceMode === 'minimal'
            ? rec.level === 'regency'
              ? 7.6
              : 6.0
            : rec.level === 'regency'
              ? 8.5
              : 6.3;
        return {
          spatialLevel: rec.level,
          selectedRegionCode: rec.bpsCode,
          focusedIslandGroup: rec.islandGroup,
          compareRegionCodes: nextCompare,
          cameraViewState: {
            ...state.cameraViewState,
            lng: rec.centroid[0],
            lat: rec.centroid[1],
            zoom: geographicZoom,
            pitch: state.vizMode === 'choropleth' ? 0 : 44,
          },
          cameraTransitionDuration: 1100,
          flyToNonce: state.flyToNonce + 1,
        };
      }

      return {
        spatialLevel: rec.level,
        selectedRegionCode: rec.bpsCode,
        focusedIslandGroup: rec.islandGroup,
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
      focusedIslandGroup: null,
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
