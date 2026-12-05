import type { CameraViewState } from '../types/telemetry';

export type ShowcaseRuntimeMode = 'directors-cut' | 'atlas-audio';

/**
 * Zero-rerender 60 FPS runtime bridge between ShowcaseDirector (master audio/fallback clock)
 * and MapCanvas3D (continuous cinematic camera spline + animated radar/arc pulse layers).
 * Intentionally lives outside Zustand so updating time at 60Hz triggers 0 React re-renders.
 */
export interface ShowcaseRuntimeState {
  active: boolean;
  mode: ShowcaseRuntimeMode;
  isPlaying: boolean;
  timeSec: number;
  playbackRate: number;
  seekNonce: number;
  resumeNonce: number;
  directorCamera: CameraViewState | null;
  directorOrbitActive: boolean;
  hideLegend: boolean;
}

export const showcaseRuntime: ShowcaseRuntimeState = {
  active: false,
  mode: 'directors-cut',
  isPlaying: false,
  timeSec: 0,
  playbackRate: 1,
  seekNonce: 0,
  resumeNonce: 0,
  directorCamera: null,
  directorOrbitActive: false,
  hideLegend: false,
};

export function resetShowcaseRuntime(): void {
  showcaseRuntime.active = false;
  showcaseRuntime.isPlaying = false;
  showcaseRuntime.timeSec = 0;
  showcaseRuntime.playbackRate = 1;
  showcaseRuntime.directorCamera = null;
  showcaseRuntime.directorOrbitActive = false;
  showcaseRuntime.hideLegend = false;
}

export function publishShowcaseFrame(
  timeSec: number,
  isPlaying: boolean,
  playbackRate = 1,
  mode: ShowcaseRuntimeMode = 'atlas-audio',
  directorCamera: CameraViewState | null = null,
  directorOrbitActive = false,
  hideLegend = false,
): void {
  showcaseRuntime.active = true;
  showcaseRuntime.mode = mode;
  showcaseRuntime.timeSec = timeSec;
  showcaseRuntime.isPlaying = isPlaying;
  showcaseRuntime.playbackRate = playbackRate;
  showcaseRuntime.directorCamera = directorCamera;
  showcaseRuntime.directorOrbitActive = directorOrbitActive;
  showcaseRuntime.hideLegend = hideLegend;
}

export function notifyShowcaseSeek(timeSec: number): void {
  showcaseRuntime.timeSec = timeSec;
  showcaseRuntime.seekNonce += 1;
}

export function notifyShowcaseResume(timeSec: number): void {
  showcaseRuntime.timeSec = timeSec;
  showcaseRuntime.isPlaying = true;
  showcaseRuntime.resumeNonce += 1;
}
