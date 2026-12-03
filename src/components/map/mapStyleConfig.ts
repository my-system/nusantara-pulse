import type * as maplibregl from 'maplibre-gl';
import {
  AmbientLight,
  DirectionalLight,
  LightingEffect,
} from '@deck.gl/core';

/**
 * Studio Telemetry 3-Light Rig tuned for projector & Zoom readability:
 * - Controlled cool ambient keeps shaded extrusion walls legible yet distinct from top faces
 * - High-contrast warm overhead key light lifts top surfaces cleanly
 * - Grazing electric-cyan rim light sculpts vertical 3D walls against the #050914 abyssal ocean
 */
export const STUDIO_LIGHTING_EFFECT = new LightingEffect({
  ambientLight: new AmbientLight({
    color: [165, 198, 238],
    intensity: 0.54,
  }),
  keyLight: new DirectionalLight({
    color: [255, 250, 240],
    intensity: 1.32,
    direction: [-1.1, -1.8, -3.2],
  }),
  rimLight: new DirectionalLight({
    color: [56, 204, 255],
    intensity: 0.62,
    direction: [2.6, 1.4, -0.9],
  }),
});

export const DARK_VECTOR_BASEMAP_URL =
  'https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json';

export interface GraticuleLine {
  path: [number, number][];
  isEquator: boolean;
}

export const GRATICULE_LINES: GraticuleLine[] = (() => {
  const lines: GraticuleLine[] = [];
  for (let lng = 90; lng <= 150; lng += 5) {
    lines.push({
      path: [
        [lng, -18],
        [lng, 14],
      ],
      isEquator: false,
    });
  }
  for (let lat = -15; lat <= 10; lat += 5) {
    lines.push({
      path: [
        [88, lat],
        [152, lat],
      ],
      isEquator: lat === 0,
    });
  }
  return lines;
})();

export function detectWebGL2Support(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function buildLocalDarkStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    name: 'Nusantara Dark Technical Cartography',
    sources: {},
    layers: [
      {
        id: 'ocean-bg',
        type: 'background',
        paint: {
          'background-color': '#050914',
        },
      },
    ],
  };
}

/**
 * Harmonizes Carto Dark Matter basemap with our #050914 abyssal ocean and #0E182B neighbor landmasses,
 * stripping noisy third-party symbol labels so our curated anti-collision atlas labels stay crisp.
 */
export function patchCartoBasemapStyle(
  styleJson: maplibregl.StyleSpecification,
): maplibregl.StyleSpecification {
  const rawLayers = Array.isArray(styleJson.layers) ? styleJson.layers : [];
  const nextLayers = rawLayers
    .filter((lyr) => lyr.type !== 'symbol')
    .map((lyr) => {
      const layerObj = lyr as {
        id?: string;
        type?: string;
        paint?: Record<string, unknown>;
      };
      const paint = layerObj.paint ? { ...layerObj.paint } : undefined;
      if (layerObj.type === 'background' && paint) {
        paint['background-color'] = '#050914';
      }
      if (layerObj.id === 'water' && paint && 'fill-color' in paint) {
        paint['fill-color'] = '#050914';
      }
      if (
        (layerObj.id === 'landcover' ||
          layerObj.id === 'landuse' ||
          layerObj.id === 'park' ||
          layerObj.id === 'land') &&
        paint &&
        'fill-color' in paint
      ) {
        paint['fill-color'] = '#0E182B';
      }
      if (layerObj.id?.includes('boundary') && paint && 'line-color' in paint) {
        paint['line-color'] = '#23385A';
      }
      return (paint ? { ...layerObj, paint } : layerObj) as maplibregl.LayerSpecification;
    });

  return {
    ...styleJson,
    layers: nextLayers,
  };
}
