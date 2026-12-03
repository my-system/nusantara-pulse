import type { StateCreator } from 'zustand';
import type { AnalyticsSlice, TelemetryState } from './types';

export const createAnalyticsSlice: StateCreator<
  TelemetryState,
  [],
  [],
  AnalyticsSlice
> = (set) => ({
  isAnalyticsLabOpen: false,
  activeAnalyticsTab: 'scatter',
  scatterXMetricId: 'pdrb_per_kapita',
  scatterYMetricId: 'konektivitas',
  activeQuadrantFilter: null,
  activeDistributionBin: null,
  compareRegionCodes: ['3100', '7200', '9500'],

  setAnalyticsLabOpen: (open) => set({ isAnalyticsLabOpen: open }),

  setActiveAnalyticsTab: (tab) => set({ activeAnalyticsTab: tab }),

  setScatterXMetricId: (id) =>
    set({ scatterXMetricId: id, activeQuadrantFilter: null }),

  setScatterYMetricId: (id) =>
    set({ scatterYMetricId: id, activeQuadrantFilter: null }),

  setActiveQuadrantFilter: (q) => set({ activeQuadrantFilter: q }),

  setActiveDistributionBin: (bin) => set({ activeDistributionBin: bin }),

  toggleCompareRegion: (code) =>
    set((state) => {
      if (state.compareRegionCodes.includes(code)) {
        return {
          compareRegionCodes: state.compareRegionCodes.filter(
            (c) => c !== code,
          ),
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
});
