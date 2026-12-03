import type { IndicatorPolarity, RegionStats } from '../types/telemetry';

export type RGBA = [number, number, number, number];

// Vibrant Colorblind-Safe Dark Cartography Ramp:
// Deep Sapphire -> Ocean Cerulean -> Electric Cyan -> Mint Emerald -> Warm Gold -> Luminous Amber
const SEQUENTIAL_STOPS: [number, [number, number, number]][] = [
  [0.0, [23, 56, 102]],    // #173866 Rich abyssal sapphire (distinct from #050A15 sea)
  [0.22, [16, 106, 148]],  // #106A94 Deep cerulean
  [0.46, [12, 165, 206]],  // #0CA5CE Crisp technical cyan
  [0.7, [45, 212, 166]],   // #2DD4A6 Luminous seafoam emerald
  [0.88, [240, 192, 64]],  // #F0C040 Warm cartographic gold
  [1.0, [249, 142, 22]],   // #F98E16 Radiant amber peak
];

// Alert ramp for lower-is-better indicators (e.g. Kemiskinan, Risiko Bencana)
// Low value (good) -> Emerald/Cyan; High value (alert) -> Warm Gold/Amber/Coral Rose
const ALERT_STOPS: [number, [number, number, number]][] = [
  [0.0, [16, 185, 129]],   // #10B981 Emerald-500
  [0.32, [14, 165, 215]],  // #0EA5D7 Crisp cyan
  [0.64, [245, 168, 28]],  // #F5A81C Warm amber
  [1.0, [244, 63, 94]],    // #F43F5E Rose-500
];

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

export function interpolateRamp(
  tRaw: number,
  polarity: IndicatorPolarity = 'higher-is-better',
  alpha = 235,
): RGBA {
  const t = Math.min(1, Math.max(0, Number.isFinite(tRaw) ? tRaw : 0));
  const stops = polarity === 'lower-is-better' ? ALERT_STOPS : SEQUENTIAL_STOPS;

  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (t >= t0 && t <= t1) {
      const localT = (t - t0) / Math.max(1e-6, t1 - t0);
      return [
        lerp(c0[0], c1[0], localT),
        lerp(c0[1], c1[1], localT),
        lerp(c0[2], c1[2], localT),
        alpha,
      ];
    }
  }
  const last = stops[stops.length - 1][1];
  return [last[0], last[1], last[2], alpha];
}

export function valueToRatio(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || max - min <= 1e-9) return 0.5;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/**
 * Robust IQR-damped perceptual normalizer (0..1) so extreme high outliers (like DKI Jakarta PDRB)
 * don't crush 85% of Indonesian provinces into a flat monochrome bottom color stop,
 * while strictly preserving monotonic rank order and highlighting true outliers at 0.88..1.0.
 */
export function valueToPerceptualRatio(
  value: number,
  stats: Pick<RegionStats, 'min' | 'max' | 'median' | 'q1' | 'q3' | 'iqr'>,
): number {
  if (!Number.isFinite(value) || stats.max - stats.min <= 1e-9) return 0.5;
  const clamped = Math.min(stats.max, Math.max(stats.min, value));

  const upperFence = Math.max(
    stats.q3 + 1.5 * stats.iqr,
    stats.median + (stats.max - stats.min) * 0.25,
  );

  // If the distribution isn't strongly right-skewed, use a clean gently contrasted linear scale
  if (stats.max <= upperFence * 1.12 || upperFence <= stats.min + 1e-9) {
    return valueToRatio(clamped, stats.min, stats.max);
  }

  // Piecewise monotonic mapping:
  // [min .. upperFence] -> [0.00 .. 0.84] with subtle perceptual curve
  // (upperFence .. max] -> (0.84 .. 1.00] so extreme outliers still clearly top the scale
  if (clamped <= upperFence) {
    const coreT = (clamped - stats.min) / (upperFence - stats.min);
    return Math.pow(coreT, 0.88) * 0.84;
  }

  const tailT = (clamped - upperFence) / Math.max(1e-9, stats.max - upperFence);
  return 0.84 + Math.pow(tailT, 0.75) * 0.16;
}

export function valueToRgba(
  value: number,
  min: number,
  max: number,
  polarity: IndicatorPolarity = 'higher-is-better',
  alpha = 235,
  stats?: Pick<RegionStats, 'min' | 'max' | 'median' | 'q1' | 'q3' | 'iqr'>,
): RGBA {
  const ratio = stats
    ? valueToPerceptualRatio(value, stats)
    : valueToRatio(value, min, max);
  return interpolateRamp(ratio, polarity, alpha);
}

export function rgbaToCss(rgba: RGBA): string {
  return `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${(rgba[3] / 255).toFixed(2)})`;
}

export function getLegendGradientCss(polarity: IndicatorPolarity): string {
  if (polarity === 'lower-is-better') {
    return 'linear-gradient(90deg, #10B981 0%, #0EA5D7 32%, #F5A81C 64%, #F43F5E 100%)';
  }
  return 'linear-gradient(90deg, #173866 0%, #106A94 22%, #0CA5CE 46%, #2DD4A6 70%, #F0C040 88%, #F98E16 100%)';
}
