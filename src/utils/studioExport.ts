import { getImmediateGeo, getRecordsByLevel } from '../data/indonesiaGeo';
import { getIndicator } from '../data/indicators';
import { computeRegionStats, getMetricValue } from '../engine/analyticsEngine';
import type { ColorScaleMode, SpatialLevel } from '../types/telemetry';
import { valueToRgba } from './colorScales';
import { drawWrappedText } from '../features/interactive/raporCanvasRenderer';

export type ExportAspectRatio = '16:9' | '9:16';

export interface StudioExportOptions {
  sourceDataUrl: string;
  aspectRatio: ExportAspectRatio;
  title: string;
  subtitle: string;
  year: number;
  sourceLabel: string;
  showWatermark: boolean;
  /** Surface tone behind the embedded chart/map image */
  contentBg?: string;
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

/**
 * Checks whether a captured canvas (e.g. WebGL canvas) is blank/single-color transparent or black.
 */
export function isCanvasMostlyBlank(canvas: HTMLCanvasElement): boolean {
  try {
    const probe = document.createElement('canvas');
    probe.width = 48;
    probe.height = 27;
    const pctx = probe.getContext('2d');
    if (!pctx) return true;
    pctx.drawImage(canvas, 0, 0, 48, 27);
    const { data } = pctx.getImageData(0, 0, 48, 27);
    let nonEmptyPixels = 0;
    let varianceSum = 0;
    const firstR = data[0];
    const firstG = data[1];
    const firstB = data[2];
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a > 12) nonEmptyPixels++;
      varianceSum +=
        Math.abs(data[i] - firstR) +
        Math.abs(data[i + 1] - firstG) +
        Math.abs(data[i + 2] - firstB);
    }
    return nonEmptyPixels < 15 || varianceSum < 900;
  } catch {
    return true;
  }
}

/**
 * Generates a guaranteed sharp, non-blank 1600×880 vector-projected Indonesia choropleth PNG
 * from the active telemetry state whenever WebGL capture is unavailable or empty.
 */
export function renderFallbackMapDataUrl(params: {
  spatialLevel: SpatialLevel;
  metricId: string;
  year: number;
  colorScaleMode: ColorScaleMode;
  selectedRegionCode?: string | null;
}): string {
  const W = 1600;
  const H = 880;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Clean cartographic warm alabaster ocean matching Explorer theme
  ctx.fillStyle = '#F2EFE9';
  ctx.fillRect(0, 0, W, H);

  // Subtle graticule lines
  ctx.strokeStyle = 'rgba(17, 17, 17, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 80; x < W; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 80; y < H; y += 110) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Always render crisp provincial boundaries for reliable synchronous fallback
  const geo = getImmediateGeo('province');
  const records = getRecordsByLevel('province');
  const recMap = new Map(records.map((r) => [r.bpsCode, r]));
  const indicator = getIndicator(params.metricId);
  const stats = computeRegionStats(records, params.metricId, params.year);

  const minLng = 94.5;
  const maxLng = 141.5;
  const minLat = -11.4;
  const maxLat = 6.4;

  const padX = 56;
  const padY = 86;
  const mapW = W - padX * 2;
  const mapH = H - padY * 2;
  const scale = Math.min(mapW / (maxLng - minLng), mapH / (maxLat - minLat));
  const offsetX = padX + (mapW - (maxLng - minLng) * scale) / 2;
  const offsetY = padY + (mapH - (maxLat - minLat) * scale) / 2;

  const project = (lng: number, lat: number): [number, number] => [
    offsetX + (lng - minLng) * scale,
    offsetY + (maxLat - lat) * scale,
  ];

  // Equator line (0° lat)
  const [, eqY] = project(minLng, 0);
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(184, 101, 43, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, eqY);
  ctx.lineTo(W - padX, eqY);
  ctx.stroke();
  ctx.restore();

  const drawRings = (rings: number[][][]) => {
    ctx.beginPath();
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const [px, py] = project(ring[i][0], ring[i][1]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  };

  for (const feature of geo.features) {
    const code = feature.properties?.bpsCode ?? '';
    const rec = recMap.get(code);
    const val = rec ? getMetricValue(rec, params.metricId, params.year) : NaN;
    const isSel =
      params.selectedRegionCode &&
      (code === params.selectedRegionCode ||
        code.slice(0, 2) === params.selectedRegionCode.slice(0, 2));

    const rgba = isSel
      ? [184, 101, 43, 250]
      : Number.isFinite(val)
        ? valueToRgba(
            val,
            stats.min,
            stats.max,
            indicator.polarity,
            240,
            stats,
            params.colorScaleMode,
          )
        : [203, 213, 225, 220];

    ctx.fillStyle = `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${rgba[3] / 255})`;
    ctx.strokeStyle = isSel ? '#111111' : '#FFFFFF';
    ctx.lineWidth = isSel ? 2.2 : 1.1;

    const geom = feature.geometry;
    if (geom.type === 'Polygon') {
      drawRings(geom.coordinates as number[][][]);
      ctx.fill();
      ctx.stroke();
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates as number[][][][]) {
        drawRings(poly);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Subtle legend strip at bottom-left
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  drawRoundRect(ctx, 48, H - 86, 460, 48, 10);
  ctx.fill();
  ctx.strokeStyle = '#E5E4DF';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#111111';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `${indicator.shortLabel.toUpperCase()} · ${params.year} · MEDIAN ${stats.median.toFixed(indicator.decimals)} ${indicator.unit}`,
    66,
    H - 62,
  );

  return canvas.toDataURL('image/png');
}

/**
 * Composes an HD 16:9 (1920×1080) or 9:16 (1080×1920) presentation/creator export PNG
 * with telemetry framing, aspect-preserving source media, title, BPS citation, and optional watermark.
 */
export async function composeExportImage(
  options: StudioExportOptions,
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue safely
    }
  }

  const isPortrait = options.aspectRatio === '9:16';
  const W = isPortrait ? 1080 : 1920;
  const H = isPortrait ? 1920 : 1080;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const PAD = isPortrait ? 64 : 76;
  const INNER_W = W - PAD * 2;

  // 1. Deep Dark Technical Cartography frame (#060A12 -> #0B1221)
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#060A12');
  bg.addColorStop(1, '#0B1324');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle grid texture
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.045)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let x = 0; x <= W; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Outer telemetry frame border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 2;
  drawRoundRect(ctx, 28, 28, W - 56, H - 56, 26);
  ctx.stroke();

  // 2. Header Zone
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(PAD, isPortrait ? 76 : 64, 10, isPortrait ? 28 : 26);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 ${isPortrait ? 18 : 17}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `NUSANTARA PULSE 3D // STUDIO EXPORT HD · ${options.aspectRatio}`,
    PAD + 24,
    isPortrait ? 79 : 66,
  );

  // Year badge on right
  const yrLabel = `DATA ${options.year}`;
  ctx.font = `700 ${isPortrait ? 19 : 18}px "JetBrains Mono", monospace`;
  const yrW = ctx.measureText(yrLabel).width + 36;
  const yrX = W - PAD - yrW;
  const yrY = isPortrait ? 68 : 56;
  drawRoundRect(ctx, yrX, yrY, yrW, 40, 10);
  ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#22D3EE';
  ctx.textBaseline = 'middle';
  ctx.fillText(yrLabel, yrX + 18, yrY + 20);

  // Title & Subtitle
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 ${isPortrait ? 46 : 42}px "Space Grotesk", "Plus Jakarta Sans", sans-serif`;
  const titleY = isPortrait ? 132 : 112;
  const afterTitleY = drawWrappedText(
    ctx,
    options.title,
    PAD,
    titleY,
    INNER_W,
    isPortrait ? 54 : 50,
    2,
  );

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `400 ${isPortrait ? 23 : 20}px "Plus Jakarta Sans", sans-serif`;
  const afterSubY = drawWrappedText(
    ctx,
    options.subtitle,
    PAD,
    afterTitleY + 8,
    INNER_W,
    isPortrait ? 32 : 28,
    2,
  );

  // 3. Visual Content Stage (proportional contain without distortion)
  const stageTop = Math.max(afterSubY + 24, isPortrait ? 290 : 228);
  const footerHeight = isPortrait ? 156 : 112;
  const stageHeight = H - stageTop - footerHeight - 28;

  drawRoundRect(ctx, PAD, stageTop, INNER_W, stageHeight, 22);
  ctx.fillStyle = options.contentBg ?? '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (options.sourceDataUrl) {
    try {
      const img = await loadImage(options.sourceDataUrl);
      const innerPad = isPortrait ? 26 : 24;
      const availW = INNER_W - innerPad * 2;
      const availH = stageHeight - innerPad * 2;
      const ratio = Math.min(availW / img.width, availH / img.height);
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;
      const drawX = PAD + innerPad + (availW - drawW) / 2;
      const drawY = stageTop + innerPad + (availH - drawH) / 2;

      ctx.save();
      drawRoundRect(ctx, PAD + 4, stageTop + 4, INNER_W - 8, stageHeight - 8, 18);
      ctx.clip();
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();
    } catch {
      ctx.fillStyle = '#64748B';
      ctx.font = '600 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Pratinjau visual sedang disiapkan', W / 2, stageTop + stageHeight / 2);
      ctx.textAlign = 'left';
    }
  }

  // 4. Footer Citation & Optional Watermark
  const footerTop = H - footerHeight;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD, footerTop);
  ctx.lineTo(W - PAD, footerTop);
  ctx.stroke();

  ctx.textBaseline = 'top';
  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 ${isPortrait ? 19 : 17}px "Plus Jakarta Sans", sans-serif`;
  drawWrappedText(
    ctx,
    `Sumber: ${options.sourceLabel}`,
    PAD,
    footerTop + 24,
    isPortrait ? INNER_W : INNER_W * 0.62,
    26,
    2,
  );

  if (options.showWatermark) {
    ctx.fillStyle = '#22D3EE';
    ctx.font = `700 ${isPortrait ? 21 : 18}px "JetBrains Mono", monospace`;
    if (isPortrait) {
      ctx.fillText('NUSANTARA PULSE 3D · nusantarapulse.vercel.app', PAD, footerTop + 86);
    } else {
      ctx.textAlign = 'right';
      ctx.fillText('NUSANTARA PULSE 3D · nusantarapulse.vercel.app', W - PAD, footerTop + 26);
      ctx.textAlign = 'left';
    }
  }

  return canvas;
}
