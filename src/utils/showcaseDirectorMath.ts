import {
  SHOWCASE_CHAPTER_MARKERS,
  SHOWCASE_DURATION_SEC,
  SHOWCASE_SUBTITLES,
} from '../data/showcaseTimeline';
import type { CameraViewState, ConnectivityArc } from '../types/telemetry';

export interface ShowcaseCameraKeyframe {
  timeSec: number;
  camera: CameraViewState;
}

export interface ArcPhotonSample {
  id: string;
  position: [number, number, number];
  color: [number, number, number, number];
  radius: number;
  progress: number;
}

export interface RadarPulseSample {
  radius: number;
  alpha: number;
}

export interface ChapterProgressInfo {
  chapterIndex: number;
  chapterLabel: string;
  chapterProgress: number; // 0..1
  subtitleIndex: number;
}

/**
 * Continuous documentary camera track synced to the 88.3s Nusantara Pulse 3D voice-over.
 * Every segment blends smoothly (cubic ease + subtle organic orbital drift) so the 3D map
 * never freezes between cues and showcases dramatic parallax across all 6 chapters.
 */
export const SHOWCASE_CAMERA_KEYFRAMES: ShowcaseCameraKeyframe[] = [
  // Ch 1: Opening sweeping crane flight west -> east across Indonesia
  { timeSec: 0.0, camera: { lng: 108.8, lat: -2.2, zoom: 4.48, pitch: 55, bearing: -16 } },
  { timeSec: 6.0, camera: { lng: 114.2, lat: -1.8, zoom: 4.32, pitch: 50, bearing: -6 } },
  { timeSec: 12.0, camera: { lng: 118.4, lat: -1.5, zoom: 4.24, pitch: 46, bearing: 5 } },

  // Ch 2: 38 Provinsi -> sweep into 4 DOB Papua -> pull out for 514 Kab/Kota
  { timeSec: 17.5, camera: { lng: 116.4, lat: -2.0, zoom: 4.38, pitch: 47, bearing: -5 } },
  { timeSec: 20.4, camera: { lng: 134.8, lat: -4.0, zoom: 5.28, pitch: 51, bearing: -14 } },
  { timeSec: 22.8, camera: { lng: 137.0, lat: -4.2, zoom: 5.45, pitch: 53, bearing: -6 } },
  { timeSec: 24.4, camera: { lng: 116.0, lat: -3.1, zoom: 4.82, pitch: 49, bearing: -3 } },
  { timeSec: 26.5, camera: { lng: 115.2, lat: -2.6, zoom: 4.72, pitch: 50, bearing: 4 } },

  // Ch 3: Bivariate 3D — orbiting hilirisasi corridor (Kaltim, Sulteng, Malut, Papua Tengah)
  { timeSec: 29.8, camera: { lng: 118.8, lat: -1.7, zoom: 4.65, pitch: 53, bearing: 10 } },
  { timeSec: 32.8, camera: { lng: 120.8, lat: -1.2, zoom: 5.28, pitch: 56, bearing: 18 } },
  { timeSec: 36.4, camera: { lng: 122.4, lat: -1.6, zoom: 5.18, pitch: 54, bearing: 4 } },
  { timeSec: 41.0, camera: { lng: 123.6, lat: -2.1, zoom: 4.92, pitch: 50, bearing: -10 } },
  { timeSec: 45.0, camera: { lng: 116.2, lat: -1.4, zoom: 4.2, pitch: 45, bearing: -6 } },

  // Ch 4: Timeline 2022 -> 2025 -> 2030 continuous gentle panoramic sweep while pillars morph
  { timeSec: 51.0, camera: { lng: 116.8, lat: -1.5, zoom: 4.24, pitch: 47, bearing: 2 } },
  { timeSec: 56.5, camera: { lng: 117.6, lat: -1.6, zoom: 4.3, pitch: 49, bearing: 8 } },
  { timeSec: 63.0, camera: { lng: 117.8, lat: -2.3, zoom: 4.36, pitch: 52, bearing: -9 } },

  // Ch 5: Flow Arcs -> Analytics Lab -> Sulawesi Tengah Regional Spotlight
  { timeSec: 66.8, camera: { lng: 118.2, lat: -1.1, zoom: 4.28, pitch: 46, bearing: 2 } },
  { timeSec: 69.8, camera: { lng: 120.6, lat: -1.4, zoom: 5.25, pitch: 49, bearing: -6 } },
  { timeSec: 75.0, camera: { lng: 119.6, lat: -1.5, zoom: 4.68, pitch: 47, bearing: 3 } },

  // Ch 6: Grand Finale Pull-Out & Slow Celestial Orbit across Nusantara 2030
  { timeSec: 81.5, camera: { lng: 116.6, lat: -1.5, zoom: 4.14, pitch: 44, bearing: 7 } },
  { timeSec: SHOWCASE_DURATION_SEC, camera: { lng: 116.2, lat: -1.4, zoom: 4.04, pitch: 42, bearing: -4 } },
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngleDeg(a: number, b: number, t: number): number {
  let diff = ((b - a + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return a + diff * t;
}

/**
 * Pure continuous camera interpolator across the full Showcase timeline.
 * Adds subtle organic cinematic micro-sway so even long chapters feel alive and fluid.
 */
export function interpolateShowcaseCamera(timeSec: number): CameraViewState {
  const t = clamp(Number.isFinite(timeSec) ? timeSec : 0, 0, SHOWCASE_DURATION_SEC);
  const frames = SHOWCASE_CAMERA_KEYFRAMES;

  if (t <= frames[0].timeSec) {
    return { ...frames[0].camera };
  }
  const last = frames[frames.length - 1];
  if (t >= last.timeSec) {
    return { ...last.camera };
  }

  let idx = 0;
  for (let i = 0; i < frames.length - 1; i++) {
    if (t >= frames[i].timeSec && t <= frames[i + 1].timeSec) {
      idx = i;
      break;
    }
  }

  const start = frames[idx];
  const end = frames[idx + 1];
  const span = Math.max(1e-4, end.timeSec - start.timeSec);
  const localT = easeInOutCubic((t - start.timeSec) / span);

  // Subtle organic documentary camera breathing (zero jump at t=0 and t=duration)
  const envelope = Math.sin(clamp(t / SHOWCASE_DURATION_SEC, 0, 1) * Math.PI);
  const microBearing = Math.sin(t * 0.42) * 0.9 * envelope;
  const microPitch = Math.cos(t * 0.35) * 0.65 * envelope;

  return {
    lng: Number(lerp(start.camera.lng, end.camera.lng, localT).toFixed(4)),
    lat: Number(lerp(start.camera.lat, end.camera.lat, localT).toFixed(4)),
    zoom: Number(clamp(lerp(start.camera.zoom, end.camera.zoom, localT), 3.4, 11.5).toFixed(3)),
    pitch: Number(
      clamp(lerp(start.camera.pitch, end.camera.pitch, localT) + microPitch, 0, 62).toFixed(2),
    ),
    bearing: Number(
      (lerpAngleDeg(start.camera.bearing, end.camera.bearing, localT) + microBearing).toFixed(2),
    ),
  };
}

/**
 * Blends smoothly from an arbitrary user-explored camera back onto a target showcase camera.
 */
export function blendCameraStates(
  from: CameraViewState,
  to: CameraViewState,
  progress01: number,
): CameraViewState {
  const k = easeInOutCubic(progress01);
  return {
    lng: Number(lerp(from.lng, to.lng, k).toFixed(4)),
    lat: Number(lerp(from.lat, to.lat, k).toFixed(4)),
    zoom: Number(lerp(from.zoom, to.zoom, k).toFixed(3)),
    pitch: Number(lerp(from.pitch, to.pitch, k).toFixed(2)),
    bearing: Number(lerpAngleDeg(from.bearing, to.bearing, k).toFixed(2)),
  };
}

/**
 * Computes expanding concentric radar pulse ring radius & opacity for spotlighted 3D regions.
 */
export function computeRadarPulseRing(
  phase01: number,
  minRadius = 7,
  maxRadius = 32,
): RadarPulseSample {
  const p = ((phase01 % 1) + 1) % 1;
  const eased = 1 - Math.pow(1 - p, 2.2);
  const fadeIn = clamp(p * 5, 0, 1);
  const fadeOut = Math.pow(1 - p, 1.5);
  return {
    radius: Number((minRadius + (maxRadius - minRadius) * eased).toFixed(2)),
    alpha: Math.round(235 * fadeIn * fadeOut),
  };
}

/**
 * Samples a 3D position along a Deck.gl ArcLayer paraboloid (`greatCircle: false`, `getHeight: 0.42`)
 * so animated luminous cargo/energy photons stream seamlessly along inter-island corridors.
 */
export function sampleArcPoint(
  origin: [number, number],
  dest: [number, number],
  progress01: number,
  arcHeight = 0.42,
): [number, number, number] {
  const t = clamp(progress01, 0, 1);
  const lng = lerp(origin[0], dest[0], t);
  const lat = lerp(origin[1], dest[1], t);

  const avgLatRad = (((origin[1] + dest[1]) * 0.5) * Math.PI) / 180;
  const dx = (dest[0] - origin[0]) * 111320 * Math.cos(avgLatRad);
  const dy = (dest[1] - origin[1]) * 110540;
  const distMeters = Math.hypot(dx, dy);

  // Matches Deck.gl ArcLayer paraboloid profile: sqrt(1 - (2t - 1)^2) * 0.5 * dist * height
  const archFactor = Math.sqrt(Math.max(0, 4 * t * (1 - t)));
  const altitude = archFactor * distMeters * 0.5 * arcHeight;

  return [
    Number(lng.toFixed(4)),
    Number(lat.toFixed(4)),
    Math.round(altitude),
  ];
}

/**
 * Builds glowing traveling photon pulses along visible maritime/energy corridors.
 */
export function buildFlowArcPhotons(
  arcs: ConnectivityArc[],
  elapsedSec: number,
  pulsesPerArc = 2,
): ArcPhotonSample[] {
  const out: ArcPhotonSample[] = [];
  const safeTime = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);

  for (let i = 0; i < arcs.length; i++) {
    const arc = arcs[i];
    // Higher volume corridors stream slightly faster for kinetic hierarchy
    const speed = 0.22 + (arc.volume / 100) * 0.14;
    const baseOffset = (i * 0.37) % 1;

    for (let k = 0; k < pulsesPerArc; k++) {
      const progress = (safeTime * speed + baseOffset + k / pulsesPerArc) % 1;
      const pos = sampleArcPoint(arc.originCoords, arc.destCoords, progress, 0.42);
      const edgeFade = Math.sin(progress * Math.PI);
      const alpha = Math.round(255 * Math.pow(edgeFade, 0.45));

      // Smooth warm-amber origin -> bright cyan-white mid -> emerald destination gradient
      const r = Math.round(lerp(251, 52, progress));
      const g = Math.round(lerp(191, 245, progress));
      const b = Math.round(lerp(36, 198, progress));

      out.push({
        id: `${arc.id}-p${k}`,
        position: pos,
        color: [r, g, b, alpha],
        radius: 3.4 + (arc.volume / 100) * 2.2,
        progress,
      });
    }
  }
  return out;
}

/**
 * Returns active chapter metadata, 0..1 chapter completion progress, and active subtitle index.
 */
export function getChapterProgress(timeSec: number): ChapterProgressInfo {
  const t = clamp(Number.isFinite(timeSec) ? timeSec : 0, 0, SHOWCASE_DURATION_SEC);
  let markerIdx = 0;
  for (let i = 0; i < SHOWCASE_CHAPTER_MARKERS.length; i++) {
    if (t >= SHOWCASE_CHAPTER_MARKERS[i].startSec) {
      markerIdx = i;
    } else {
      break;
    }
  }

  const current = SHOWCASE_CHAPTER_MARKERS[markerIdx];
  const nextStart =
    markerIdx < SHOWCASE_CHAPTER_MARKERS.length - 1
      ? SHOWCASE_CHAPTER_MARKERS[markerIdx + 1].startSec
      : SHOWCASE_DURATION_SEC;

  const span = Math.max(0.1, nextStart - current.startSec);
  const chapterProgress = clamp((t - current.startSec) / span, 0, 1);

  let subtitleIndex = -1;
  for (let i = 0; i < SHOWCASE_SUBTITLES.length; i++) {
    const sub = SHOWCASE_SUBTITLES[i];
    if (t >= sub.startSec && t < sub.endSec) {
      subtitleIndex = i;
      break;
    }
  }

  return {
    chapterIndex: current.chapterIndex,
    chapterLabel: current.label,
    chapterProgress: Number(chapterProgress.toFixed(4)),
    subtitleIndex,
  };
}
