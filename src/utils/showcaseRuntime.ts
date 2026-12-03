/**
 * Zero-rerender 60 FPS runtime bridge between ShowcaseDirector (master audio/fallback clock)
 * and MapCanvas3D (continuous cinematic camera spline + animated radar/arc pulse layers).
 * Intentionally lives outside Zustand so updating time at 60Hz triggers 0 React re-renders.
 */
export interface ShowcaseRuntimeState {
  active: boolean;
  isPlaying: boolean;
  timeSec: number;
  playbackRate: number;
  seekNonce: number;
  resumeNonce: number;
}

export const showcaseRuntime: ShowcaseRuntimeState = {
  active: false,
  isPlaying: false,
  timeSec: 0,
  playbackRate: 1,
  seekNonce: 0,
  resumeNonce: 0,
};

export function resetShowcaseRuntime(): void {
  showcaseRuntime.active = false;
  showcaseRuntime.isPlaying = false;
  showcaseRuntime.timeSec = 0;
  showcaseRuntime.playbackRate = 1;
}

export function publishShowcaseFrame(
  timeSec: number,
  isPlaying: boolean,
  playbackRate = 1,
): void {
  showcaseRuntime.active = true;
  showcaseRuntime.timeSec = timeSec;
  showcaseRuntime.isPlaying = isPlaying;
  showcaseRuntime.playbackRate = playbackRate;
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
