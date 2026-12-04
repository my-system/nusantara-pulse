import type * as maplibregl from 'maplibre-gl';
import {
  AmbientLight,
  DirectionalLight,
  LightingEffect,
} from '@deck.gl/core';

/**
 * Architectural Daylight 3-Light Rig tuned for crisp Monolith Swiss Light Editorial readability:
 * - Warm paper-white ambient keeps extruded walls luminous without muddy dark shadows
 * - Soft overhead directional key light defines architectural 3D relief cleanly
 * - Subtle cool-slate rim light separates province bevels against the #F2EFE9 alabaster ocean
 */
export const STUDIO_LIGHTING_EFFECT = new LightingEffect({
  ambientLight: new AmbientLight({
    color: [246, 243, 238],
    intensity: 0.56,
  }),
  keyLight: new DirectionalLight({
    color: [255, 251, 244],
    intensity: 0.94,
    direction: [-1.1, -1.8, -3.2],
  }),
  rimLight: new DirectionalLight({
    color: [180, 198, 218],
    intensity: 0.28,
    direction: [2.4, 1.4, -0.9],
  }),
});

export const DARK_VECTOR_BASEMAP_URL =
  'https://basemaps.cartocdn.com/gl/positron-nolabels-gl-style/style.json';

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
    name: 'Nusantara Light Editorial Cartography',
    sources: {},
    layers: [
      {
        id: 'ocean-bg',
        type: 'background',
        paint: {
          'background-color': '#F2EFE9',
        },
      },
    ],
  };
}

/**
 * Harmonizes Carto Positron basemap with our #F2EFE9 warm alabaster ocean and #E7E3DA neighbor landmasses,
 * stripping noisy third-party symbol labels so our curated anti-collision editorial atlas labels stay crisp.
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
        paint['background-color'] = '#F2EFE9';
      }
      if (layerObj.id === 'water' && paint && 'fill-color' in paint) {
        paint['fill-color'] = '#F2EFE9';
      }
      if (
        (layerObj.id === 'landcover' ||
          layerObj.id === 'landuse' ||
          layerObj.id === 'park' ||
          layerObj.id === 'land') &&
        paint &&
        'fill-color' in paint
      ) {
        paint['fill-color'] = '#E7E3DA';
      }
      if (layerObj.id?.includes('boundary') && paint && 'line-color' in paint) {
        paint['line-color'] = '#D4CFC4';
      }
      return (paint ? { ...layerObj, paint } : layerObj) as maplibregl.LayerSpecification;
    });

  return {
    ...styleJson,
    layers: nextLayers,
  };
}
