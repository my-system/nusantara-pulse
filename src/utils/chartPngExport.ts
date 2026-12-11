/**
 * High-resolution PNG export utilities for ECharts canvases and inline SVG maps.
 */

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Serializes an inline SVG element into a crisp 2x PNG download on a warm white
 * editorial background with an optional caption header.
 */
export async function exportSvgElementToPng(
  svgEl: SVGSVGElement,
  filename: string,
  options?: { title?: string; subtitle?: string; scale?: number },
): Promise<boolean> {
  try {
    const scale = options?.scale ?? 2;
    const viewBox = svgEl.viewBox?.baseVal;
    const rect = svgEl.getBoundingClientRect();
    const width = Math.max(320, Math.round(viewBox?.width || rect.width || 760));
    const height = Math.max(200, Math.round(viewBox?.height || rect.height || 310));
    const headerHeight = options?.title ? 54 : 16;
    const padX = 24;
    const padBottom = 20;

    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));

    const serializer = new XMLSerializer();
    const svgText = serializer.serializeToString(clone);
    const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.decoding = 'async';

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to render SVG image'));
      img.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = (width + padX * 2) * scale;
    canvas.height = (height + headerHeight + padBottom) * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      URL.revokeObjectURL(svgUrl);
      return false;
    }

    ctx.scale(scale, scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width + padX * 2, height + headerHeight + padBottom);

    if (options?.title) {
      ctx.fillStyle = '#111111';
      ctx.font = '600 15px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
      ctx.fillText(options.title, padX, 26);

      if (options.subtitle) {
        ctx.fillStyle = '#6E6D68';
        ctx.font = '400 11px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
        ctx.fillText(options.subtitle, padX, 43);
      }
    }

    ctx.drawImage(img, padX, headerHeight, width, height);
    URL.revokeObjectURL(svgUrl);

    const pngUrl = canvas.toDataURL('image/png');
    downloadDataUrl(pngUrl, filename);
    return true;
  } catch {
    return false;
  }
}
