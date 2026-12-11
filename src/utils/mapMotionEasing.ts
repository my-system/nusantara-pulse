import type { CameraViewState } from '../types/telemetry';

export type EasingFunction = (t: number) => number;

export type EasingPresetName =
  | 'linear'
  | 'easeOutCubic'
  | 'easeInOutCubic'
  | 'easeInOutQuart'
  | 'easeInOutQuint'
  | 'easeOutExpo'
  | 'smootherstep'
  | 'editorialGlide'
  | 'extrusionRise';

export interface MotionKeyframe {
  /** Normalized progress timestamp in [0, 1] */
  at: number;
  /** Output value at this keyframe */
  value: number;
  /** Easing applied from the previous keyframe into this keyframe */
  easing?: EasingPresetName;
}

export interface CameraTransitionPlan {
  mode: 'easeTo' | 'flyTo';
  duration: number;
  curve: number;
  easing: EasingFunction;
}

export type ExtrusionTransitionReason =
  | 'mode-switch'
  | 'metric-or-year'
  | 'zoom-lod';

export interface ExtrusionTransitionProfile {
  elevationDuration: number;
  colorDuration: number;
  elevationEasing: EasingFunction;
  colorEasing: EasingFunction;
}

export function clamp01(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(1, t));
}

/** C2-continuous quintic Hermite curve (zero velocity & acceleration at both ends). */
export function smootherstep(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeInOutQuart(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

export function easeInOutQuint(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2;
}

export function easeOutExpo(t: number): number {
  const x = clamp01(t);
  if (x === 0) return 0;
  if (x === 1) return 1;
  return 1 - Math.pow(2, -10 * x);
}

/**
 * Creates a deterministic cubic-bezier easing function matching CSS/Motion cubic-bezier(x1, y1, x2, y2).
 * Uses Newton-Raphson refinement with bisection fallback for guaranteed accuracy across [0, 1].
 */
export function createCubicBezierEasing(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): EasingFunction {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sampleY = (u: number) => ((ay * u + by) * u + cy) * u;
  const sampleDerivativeX = (u: number) => (3 * ax * u + 2 * bx) * u + cx;

  return (t: number): number => {
    const x = clamp01(t);
    if (x <= 0) return 0;
    if (x >= 1) return 1;

    let u = x;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(u) - x;
      if (Math.abs(err) < 1e-6) {
        return sampleY(u);
      }
      const d = sampleDerivativeX(u);
      if (Math.abs(d) < 1e-6) break;
      u -= err / d;
    }

    let lo = 0;
    let hi = 1;
    u = x;
    for (let i = 0; i < 14; i++) {
      const val = sampleX(u);
      if (Math.abs(val - x) < 1e-6) break;
      if (val < x) lo = u;
      else hi = u;
      u = (lo + hi) * 0.5;
    }
    return sampleY(u);
  };
}

/** Expressive architectural glide curve for camera flights & fitBounds. */
export const easeEditorialGlide: EasingFunction = createCubicBezierEasing(
  0.22,
  1,
  0.36,
  1,
);

/** Velvet S-curve for 3D monolith rise & morphing without abrupt starts or harsh stops. */
export const easeExtrusionRise: EasingFunction = createCubicBezierEasing(
  0.32,
  0.04,
  0.18,
  1,
);

const EASING_REGISTRY: Record<EasingPresetName, EasingFunction> = {
  linear: clamp01,
  easeOutCubic,
  easeInOutCubic,
  easeInOutQuart,
  easeInOutQuint,
  easeOutExpo,
  smootherstep,
  editorialGlide: easeEditorialGlide,
  extrusionRise: easeExtrusionRise,
};

export function getEasingPreset(name: EasingPresetName): EasingFunction {
  return EASING_REGISTRY[name] ?? smootherstep;
}

/**
 * Evaluates a multi-keyframe normalized easing track across t in [0, 1].
 * Allows composing multi-stage acceleration, glide, and settle segments deterministically.
 */
export function evaluateKeyframeTrack(
  keyframes: readonly MotionKeyframe[],
  t: number,
): number {
  if (keyframes.length === 0) return clamp01(t);
  if (keyframes.length === 1) return keyframes[0].value;

  const x = clamp01(t);
  if (x <= keyframes[0].at) return keyframes[0].value;
  const last = keyframes[keyframes.length - 1];
  if (x >= last.at) return last.value;

  for (let i = 0; i < keyframes.length - 1; i++) {
    const k0 = keyframes[i];
    const k1 = keyframes[i + 1];
    if (x >= k0.at && x <= k1.at) {
      const span = Math.max(1e-6, k1.at - k0.at);
      const localT = (x - k0.at) / span;
      const easeFn = getEasingPreset(k1.easing ?? 'smootherstep');
      const eased = easeFn(localT);
      return k0.value + (k1.value - k0.value) * eased;
    }
  }

  return last.value;
}

/**
 * 3-stage cinematic camera keyframe curve:
 * - 0.00 -> 0.24: gentle cinematic lift-off (easeInOutCubic)
 * - 0.24 -> 0.72: steady expressive cruise across the archipelago (editorialGlide)
 * - 0.72 -> 1.00: velvet micro-deceleration settle into the destination frame (easeOutCubic)
 */
export const CAMERA_FLIGHT_KEYFRAMES: readonly MotionKeyframe[] = [
  { at: 0, value: 0 },
  { at: 0.24, value: 0.22, easing: 'easeInOutCubic' },
  { at: 0.72, value: 0.88, easing: 'editorialGlide' },
  { at: 1, value: 1, easing: 'easeOutCubic' },
];

/**
 * 3-stage architectural 3D extrusion keyframe curve:
 * - 0.00 -> 0.18: poised architectural anticipation (easeInOutQuart)
 * - 0.18 -> 0.76: fluid vertical rise / morph (extrusionRise)
 * - 0.76 -> 1.00: soft damped settle into exact BPS metric height (easeOutCubic)
 */
export const EXTRUSION_MORPH_KEYFRAMES: readonly MotionKeyframe[] = [
  { at: 0, value: 0 },
  { at: 0.18, value: 0.14, easing: 'easeInOutQuart' },
  { at: 0.76, value: 0.92, easing: 'extrusionRise' },
  { at: 1, value: 1, easing: 'easeOutCubic' },
];

export const cameraKeyframeEasing: EasingFunction = (t: number) =>
  evaluateKeyframeTrack(CAMERA_FLIGHT_KEYFRAMES, t);

export const extrusionKeyframeEasing: EasingFunction = (t: number) =>
  evaluateKeyframeTrack(EXTRUSION_MORPH_KEYFRAMES, t);

export const fitBoundsKeyframeEasing: EasingFunction = (t: number) =>
  easeInOutQuint(t);

export const zoomStepEasing: EasingFunction = (t: number) => easeOutExpo(t);

function shortestAngleDeltaDeg(fromDeg: number, toDeg: number): number {
  let diff = ((toDeg - fromDeg + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return Math.abs(diff);
}

/**
 * Plans the optimal MapLibre camera transition (easeTo vs flyTo, adaptive duration,
 * flight arc curve, and keyframe easing function) based on angular distance, zoom span,
 * pitch/bearing delta, and user reduced-motion preference.
 */
export function planMapCameraTransition(
  from: CameraViewState,
  to: CameraViewState,
  options: {
    baseDurationMs?: number;
    prefersReducedMotion?: boolean;
  } = {},
): CameraTransitionPlan {
  const { baseDurationMs = 1050, prefersReducedMotion = false } = options;

  const dLng = Math.abs(to.lng - from.lng);
  const dLat = Math.abs(to.lat - from.lat);
  const geoDistDeg = Math.hypot(dLng, dLat);
  const dZoom = Math.abs(to.zoom - from.zoom);
  const dPitch = Math.abs(to.pitch - from.pitch);
  const dBearing = shortestAngleDeltaDeg(from.bearing, to.bearing);

  // In-place pitch/bearing/zoom adjustments should NEVER apply a parabolic flyTo zoom-out arc
  const isInPlaceAdjustment = geoDistDeg < 0.35 && dZoom < 1.1;

  if (prefersReducedMotion) {
    return {
      mode: 'easeTo',
      duration: 180,
      curve: 1,
      easing: easeOutCubic,
    };
  }

  if (isInPlaceAdjustment) {
    const rawDuration = 420 + dPitch * 7.5 + dBearing * 3.5 + dZoom * 180;
    const duration = Math.round(Math.max(460, Math.min(920, rawDuration)));
    return {
      mode: 'easeTo',
      duration,
      curve: 1,
      easing: easeInOutQuint,
    };
  }

  // Distance-calibrated cinematic flight across the archipelago (short island hop vs cross-Nusantara)
  const distScale = Math.min(1, geoDistDeg / 26);
  const zoomScale = Math.min(1, dZoom / 5.0);
  const blendedSpan = Math.max(distScale, zoomScale * 0.85);
  const targetDuration = Math.max(
    baseDurationMs * 0.82,
    820 + blendedSpan * 760,
  );
  const duration = Math.round(Math.max(780, Math.min(1620, targetDuration)));

  // Gentler parabolic curve for short hops; graceful arc for long cross-archipelago flights
  const curve = Number((1.16 + distScale * 0.26).toFixed(2));

  return {
    mode: 'flyTo',
    duration,
    curve,
    easing: cameraKeyframeEasing,
  };
}

/**
 * Returns calibrated Deck.gl GPU transition durations and keyframe easing curves
 * for 3D extrusion elevation and polygon color fills depending on what triggered the change.
 */
export function getExtrusionTransitionConfig(
  reason: ExtrusionTransitionReason,
  prefersReducedMotion = false,
): ExtrusionTransitionProfile {
  if (prefersReducedMotion) {
    return {
      elevationDuration: 150,
      colorDuration: 150,
      elevationEasing: easeOutCubic,
      colorEasing: easeOutCubic,
    };
  }

  switch (reason) {
    case 'mode-switch':
      return {
        elevationDuration: 960,
        colorDuration: 620,
        elevationEasing: extrusionKeyframeEasing,
        colorEasing: easeEditorialGlide,
      };
    case 'zoom-lod':
      return {
        elevationDuration: 240,
        colorDuration: 220,
        elevationEasing: easeOutCubic,
        colorEasing: easeOutCubic,
      };
    case 'metric-or-year':
    default:
      return {
        elevationDuration: 880,
        colorDuration: 640,
        elevationEasing: extrusionKeyframeEasing,
        colorEasing: easeEditorialGlide,
      };
  }
}
