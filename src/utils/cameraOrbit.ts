export interface OrbitAnchor {
  lng: number;
  lat: number;
  bearing: number;
  pitch: number;
  zoom: number;
}

export interface OrbitFrame {
  lng: number;
  lat: number;
  bearing: number;
  pitch: number;
}

export interface AutoRotateEligibility {
  enabled: boolean;
  isIdle: boolean;
  isShowcaseMode: boolean;
  isStoryMode: boolean;
  isSearchOpen: boolean;
  isMethodologyOpen: boolean;
  isAnalyticsLabOpen: boolean;
  selectedRegionCode: string | null;
  isUserInteracting: boolean;
  isPageHidden: boolean;
  prefersReducedMotion: boolean;
  forceImmediate?: boolean;
}

/** Geographic focal center of the Indonesian archipelago (matches DEFAULT_CAMERA). */
export const ARCHIPELAGO_CENTER = {
  lng: 116.2,
  lat: -1.4,
  idealPitch: 45,
} as const;

/** Milliseconds of inactivity before idle cinematic auto-rotate engages automatically. */
export const IDLE_AUTO_ROTATE_DELAY_MS = 7500;

/**
 * Pure deterministic eligibility check ensuring auto-rotate ONLY runs during genuine idle states
 * and never fights Showcase Mode, Story Tour, modals, region inspection, or active user gestures.
 */
export function shouldAutoRotateRun(state: AutoRotateEligibility): boolean {
  if (!state.enabled) return false;
  if (!state.isIdle && !state.forceImmediate) return false;
  if (state.isUserInteracting) return false;
  if (state.isPageHidden) return false;
  if (state.prefersReducedMotion && !state.forceImmediate) return false;
  if (state.isShowcaseMode || state.isStoryMode) return false;
  if (state.isSearchOpen || state.isMethodologyOpen) return false;
  if (state.isAnalyticsLabOpen) return false;
  if (state.selectedRegionCode !== null) return false;
  return true;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Normalizes any bearing in degrees into [-180, 180].
 */
export function normalizeBearing(deg: number): number {
  let b = ((deg + 180) % 360 + 360) % 360 - 180;
  if (b === -180) b = 180;
  return Number(b.toFixed(3));
}

/**
 * Computes a smooth, zero-jump cinematic orbital camera frame around the center of the Indonesian
 * archipelago. Uses a bounded panoramic bearing sweep (±24°) paired with a gentle elliptical pan
 * around [116.2°E, -1.4°S] and soft 3D pitch breathing so extruded islands reveal dramatic parallax
 * while keeping Indonesia upright and readable.
 */
export function computeIdleOrbitFrame(
  origin: OrbitAnchor,
  elapsedSec: number,
): OrbitFrame {
  const t = Math.max(0, elapsedSec);

  // Smooth ease-in over first 2.2s so velocity starts cleanly at 0 with zero jump
  const easeIn = smoothstep(0, 2.2, t);
  // Gently guide camera center back toward Indonesia's archipelago center over ~8s if offset
  const recenterBlend = smoothstep(0, 8.0, t) * 0.65;

  // Angular speeds (radians/sec): full cinematic panoramic sweep ~52s
  const omega = 0.12;
  const phase = t * omega;

  // Bounded panoramic orbital sweep (±24° bearing around a damped origin bearing)
  const dampedBaseBearing = origin.bearing * (1 - recenterBlend * 0.55);
  const bearingSweep = Math.sin(phase) * 24.0 * easeIn;
  const bearing = normalizeBearing(dampedBaseBearing + bearingSweep);

  // Elliptical orbital pan around the archipelago center (wider E-W to follow Indonesia's geometry)
  const baseLng = origin.lng + (ARCHIPELAGO_CENTER.lng - origin.lng) * recenterBlend;
  const baseLat = origin.lat + (ARCHIPELAGO_CENTER.lat - origin.lat) * recenterBlend;
  const lngDrift = Math.sin(phase) * 1.65 * easeIn;
  const latDrift = (1 - Math.cos(phase * 2)) * 0.28 * easeIn;

  // Subtle 3D pitch breathing in 3D modes (keeps flat 2D Choropleth flat when origin.pitch < 5)
  const is3D = origin.pitch >= 5;
  const targetBasePitch = is3D ? Math.max(origin.pitch, 38) : origin.pitch;
  const blendedPitch =
    origin.pitch + (targetBasePitch - origin.pitch) * smoothstep(0, 3.0, t);
  const pitchBreath = is3D ? Math.sin(phase * 0.85) * 3.2 * easeIn : 0;
  const pitch = clamp(blendedPitch + pitchBreath, 0, 60);

  return {
    lng: Number(clamp(baseLng + lngDrift, 98, 136).toFixed(4)),
    lat: Number(clamp(baseLat + latDrift, -9, 4).toFixed(4)),
    bearing,
    pitch: Number(pitch.toFixed(2)),
  };
}
