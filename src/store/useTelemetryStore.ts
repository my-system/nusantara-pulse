import { create } from 'zustand';
import { createMapSlice } from './slices/mapSlice';
import { createAnalyticsSlice } from './slices/analyticsSlice';
import { createStoryShowcaseSlice } from './slices/storyShowcaseSlice';
import {
  INDONESIA_DEFAULT_CAMERA,
  type TelemetryState,
} from './slices/types';

export { INDONESIA_DEFAULT_CAMERA };

export const useTelemetryStore = create<TelemetryState>()((...a) => ({
  ...createMapSlice(...a),
  ...createAnalyticsSlice(...a),
  ...createStoryShowcaseSlice(...a),
}));
