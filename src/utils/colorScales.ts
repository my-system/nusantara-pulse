import type {
  ColorScaleMode,
  IndicatorPolarity,
  RegionStats,
} from '../types/telemetry';

export type RGBA = [number, number, number, number];

// Distinct neutral slate for missing / null / NaN data so absent BPS cells NEVER render as cyan median!
export const NO_DATA_RGBA: RGBA = [34, 44, 62, 195];
export const NO_DATA_CSS = 'rgba(34, 44, 62, 0.85)';

// Standard Sequential Dark Cartography Ramp:
// Deep Sapphire -> Ocean Cerulean -> Electric Cyan -> Mint Emerald -> Warm Gold -> Luminous Amber
const SEQUENTIAL_STOPS: [number, [number, number, number]][] = [
  [0.0, [23, 56, 102]],    // #173866 Rich abyssal sapphire
  [0.22, [16, 106, 148]],  // #106A94 Deep cerulean
  [0.46, [12, 165, 206]],  // #0CA5CE Crisp technical cyan
  [0.7, [45, 212, 166]],   // #2DD4A6 Luminous seafoam emerald
  [0.88, [240, 192, 64]],  // #F0C040 Warm cartographic gold
  [1.0, [249, 142, 22]],   // #F98E16 Radiant amber peak
];

// Alert ramp for lower-is-better indicators (Kemiskinan, Risiko Bencana)
const ALERT_STOPS: [number, [number, number, number]][] = [
  [0.0, [16, 185, 129]],   // #10B981 Emerald
  [0.32, [14, 165, 215]],  // #0EA5D7 Crisp cyan
  [0.64, [245, 168, 28]],  // #F5A81C Warm amber
  [1.0, [244, 63, 94]],    // #F43F5E Rose-500
];

// Diverging Ramp centered on National Median (0.5):
// Below Median: Deep Indigo/Violet-Rose -> Neutral Slate Center -> Above Median: Cyan -> Luminous Gold
// Colorblind-friendly Blue-Orange-Gold diverging spectrum!
const DIVERGING_STOPS: [number, [number, number, number]][] = [
  [0.0, [225, 92, 118]],   // #E15C76 Warm coral-rose (far below median / unfavorable)
  [0.25, [156, 78, 126]],  // #9C4E7E Muted magenta-plum
  [0.5, [56, 74, 102]],    // #384A66 Neutral telemetry slate (at national median)
  [0.75, [20, 178, 210]],  // #14B2D2 Crisp cyan (above median)
  [1.0, [245, 186, 46]],   // #F5BA2E Luminous gold (far above median / top performer)
];

// Cividis / Okabe-Ito inspired Perceptually Uniform Colorblind-Safe Ramp (Deuteranopia / Protanopia / Tritanopia safe)
const COLORBLIND_STOPS: [number, [number, number, number]][] = [
  [0.0, [20, 48, 94]],     // #14305E Deep Navy
  [0.28, [56, 98, 148]],   // #386294 Steel Blue
  [0.55, [118, 146, 152]], // #769298 Neutral Sage-Blue
  [0.8, [202, 182, 92]],   // #CAB65C Warm Ochre
  [1.0, [252, 224, 68]],   // #FCE044 High-visibility Solar Yellow
];

/**
 * 3x3 Bivariate Palette (row = Height/Primary tier 0..2, col = Color/Secondary tier 0..2)
 * Designed for dark ocean contrast & instant "Prosperity Paradox" detection:
 * - High Height + Low Secondary (row=2, col=0): Vibrant Coral-Amber (#F45B69) -> Paradox Alert!
 * - High Height + High Secondary (row=2, col=2): Luminous Emerald-Gold (#34D399 / #F0C040) -> Balanced Leader!
 * - Low Height + High Secondary (row=0, col=2): Electric Cyan (#22D3EE) -> High Quality / Modest Output
 * - Low Height + Low Secondary (row=0, col=0): Deep Sapphire (#1E3A66) -> Dual Lagging
 */
export const BIVARIATE_MATRIX_RGB: [number, number, number][][] = [
  // Row 0: Primary Rendah
  [
    [28, 56, 102],   // [0,0] Rendah × Rendah (Deep Sapphire)
    [26, 108, 154],  // [0,1] Rendah × Menengah (Ocean Blue)
    [24, 178, 214],  // [0,2] Rendah × Tinggi (Electric Cyan)
  ],
  // Row 1: Primary Menengah
  [
    [138, 72, 126],  // [1,0] Menengah × Rendah (Plum)
    [82, 134, 156],  // [1,1] Menengah × Menengah (Slate Teal)
    [45, 206, 168],  // [1,2] Menengah × Tinggi (Mint Emerald)
  ],
  // Row 2: Primary Tinggi
  [
    [244, 91, 105],  // [2,0] Tinggi × Rendah (Coral Paradox Alert!)
    [245, 166, 38],  // [2,1] Tinggi × Menengah (Warm Amber)
    [250, 214, 72],  // [2,2] Tinggi × Tinggi (Radiant Gold Leader)
  ],
];

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function sampleStops(
  stops: [number, [number, number, number]][],
  tRaw: number,
  alpha: number,
): RGBA {
  const t = Math.min(1, Math.max(0, Number.isFinite(tRaw) ? tRaw : 0));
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

export function interpolateRamp(
  tRaw: number,
  polarity: IndicatorPolarity = 'higher-is-better',
  alpha = 238,
  scaleMode: ColorScaleMode = 'standard',
): RGBA {
  if (!Number.isFinite(tRaw)) {
    return [NO_DATA_RGBA[0], NO_DATA_RGBA[1], NO_DATA_RGBA[2], alpha];
  }

  if (scaleMode === 'diverging') {
    const oriented = polarity === 'lower-is-better' ? 1 - tRaw : tRaw;
    return sampleStops(DIVERGING_STOPS, oriented, alpha);
  }

  if (scaleMode === 'colorblind') {
    const oriented = polarity === 'lower-is-better' ? 1 - tRaw : tRaw;
    return sampleStops(COLORBLIND_STOPS, oriented, alpha);
  }

  const stops = polarity === 'lower-is-better' ? ALERT_STOPS : SEQUENTIAL_STOPS;
  return sampleStops(stops, tRaw, alpha);
}

export function valueToRatio(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return Number.NaN;
  if (max - min <= 1e-9) return 0.5;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/**
 * Robust IQR-damped perceptual normalizer (0..1) so extreme high outliers (like DKI Jakarta PDRB)
 * don't crush 85% of Indonesian provinces into a flat monochrome bottom color stop,
 * while strictly returning NaN for null/missing values so No-Data regions are never miscolored!
 */
export function valueToPerceptualRatio(
  value: number,
  stats: Pick<RegionStats, 'min' | 'max' | 'median' | 'q1' | 'q3' | 'iqr'>,
): number {
  if (!Number.isFinite(value)) return Number.NaN;
  if (stats.max - stats.min <= 1e-9) return 0.5;
  const clamped = Math.min(stats.max, Math.max(stats.min, value));

  const upperFence = Math.max(
    stats.q3 + 1.5 * stats.iqr,
    stats.median + (stats.max - stats.min) * 0.25,
  );

  if (stats.max <= upperFence * 1.12 || upperFence <= stats.min + 1e-9) {
    return valueToRatio(clamped, stats.min, stats.max);
  }

  if (clamped <= upperFence) {
    const coreT = (clamped - stats.min) / (upperFence - stats.min);
    return Math.pow(coreT, 0.88) * 0.84;
  }

  const tailT = (clamped - upperFence) / Math.max(1e-9, stats.max - upperFence);
  return 0.84 + Math.pow(tailT, 0.75) * 0.16;
}

/**
 * Diverging ratio centered strictly on the national median (0.5 = median, 0 = min/lower fence, 1 = upper fence/max).
 */
export function valueToDivergingRatio(
  value: number,
  stats: Pick<RegionStats, 'min' | 'max' | 'median' | 'q1' | 'q3' | 'iqr'>,
): number {
  if (!Number.isFinite(value)) return Number.NaN;
  const halfSpan = Math.max(
    stats.iqr * 1.25,
    Math.abs(stats.q3 - stats.median),
    Math.abs(stats.median - stats.q1),
    (stats.max - stats.min) * 0.18,
    1e-6,
  );
  const delta = (value - stats.median) / (halfSpan * 1.6);
  const clamped = Math.max(-1, Math.min(1, delta));
  return 0.5 + clamped * 0.5;
}

/**
 * Map a 0..1 ratio into a 3-class Bivariate index (0 = Rendah, 1 = Menengah, 2 = Tinggi).
 */
export function ratioToBivariateClass(ratio: number): number {
  if (!Number.isFinite(ratio)) return -1;
  if (ratio < 1 / 3) return 0;
  if (ratio < 2 / 3) return 1;
  return 2;
}

export function getBivariateCellRgba(
  primaryRatio: number,
  secondaryRatio: number,
  secondaryPolarity: IndicatorPolarity = 'higher-is-better',
  alpha = 240,
): RGBA {
  if (!Number.isFinite(primaryRatio) || !Number.isFinite(secondaryRatio)) {
    return [NO_DATA_RGBA[0], NO_DATA_RGBA[1], NO_DATA_RGBA[2], alpha];
  }
  const row = ratioToBivariateClass(primaryRatio);
  const orientedSec =
    secondaryPolarity === 'lower-is-better'
      ? 1 - secondaryRatio
      : secondaryRatio;
  const col = ratioToBivariateClass(orientedSec);
  const rgb = BIVARIATE_MATRIX_RGB[row]?.[col] ?? [82, 134, 156];
  return [rgb[0], rgb[1], rgb[2], alpha];
}

export function valueToRgba(
  value: number,
  min: number,
  max: number,
  polarity: IndicatorPolarity = 'higher-is-better',
  alpha = 238,
  stats?: Pick<RegionStats, 'min' | 'max' | 'median' | 'q1' | 'q3' | 'iqr'>,
  scaleMode: ColorScaleMode = 'standard',
): RGBA {
  if (!Number.isFinite(value)) {
    return [NO_DATA_RGBA[0], NO_DATA_RGBA[1], NO_DATA_RGBA[2], alpha];
  }

  let ratio: number;
  if (scaleMode === 'diverging' && stats) {
    ratio = valueToDivergingRatio(value, stats);
  } else if (stats) {
    ratio = valueToPerceptualRatio(value, stats);
  } else {
    ratio = valueToRatio(value, min, max);
  }
  return interpolateRamp(ratio, polarity, alpha, scaleMode);
}

export function rgbaToCss(rgba: RGBA): string {
  return `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${(rgba[3] / 255).toFixed(2)})`;
}

export function getLegendGradientCss(
  polarity: IndicatorPolarity,
  scaleMode: ColorScaleMode = 'standard',
): string {
  if (scaleMode === 'diverging') {
    if (polarity === 'lower-is-better') {
      return 'linear-gradient(90deg, #F5BA2E 0%, #14B2D2 25%, #384A66 50%, #9C4E7E 75%, #E15C76 100%)';
    }
    return 'linear-gradient(90deg, #E15C76 0%, #9C4E7E 25%, #384A66 50%, #14B2D2 75%, #F5BA2E 100%)';
  }
  if (scaleMode === 'colorblind') {
    if (polarity === 'lower-is-better') {
      return 'linear-gradient(90deg, #FCE044 0%, #CAB65C 20%, #769298 45%, #386294 72%, #14305E 100%)';
    }
    return 'linear-gradient(90deg, #14305E 0%, #386294 28%, #769298 55%, #CAB65C 80%, #FCE044 100%)';
  }
  if (polarity === 'lower-is-better') {
    return 'linear-gradient(90deg, #10B981 0%, #0EA5D7 32%, #F5A81C 64%, #F43F5E 100%)';
  }
  return 'linear-gradient(90deg, #173866 0%, #106A94 22%, #0CA5CE 46%, #2DD4A6 70%, #F0C040 88%, #F98E16 100%)';
}
