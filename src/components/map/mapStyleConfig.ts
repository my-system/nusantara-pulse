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

export const GEOGRAPHIC_BASEMAP_URL =
  'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json';

export const TERRARIUM_DEM_SOURCE_ID = 'nusantara-terrarium-dem';

export const TERRARIUM_HILLSHADE_SOURCE_ID = 'nusantara-terrarium-hillshade-dem';

export const TERRARIUM_DEM_TILES =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export const HILLSHADE_LAYER_ID = 'nusantara-relief-hillshade';

export const DRAPED_BEFORE_LAYER_ID = 'waterway';

export const HILLSHADE_BEFORE_LAYER_ID = 'waterway';

const STRIPPED_MACRO_LABEL_IDS = new Set([
  'place_continent',
  'place_country_1',
  'place_country_2',
  'place_state',
  'watername_ocean',
  'watername_sea',
  'housenumber',
]);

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

/**
 * Curates Carto Voyager vector basemap for Semantic Geographic Reveal:
 * - Preserves real rivers, lakes, national parks, residential landuse, highways/roads, rail, runways,
 *   buildings, and local town/village/suburb labels.
 * - Strips only macro continent/country/state/ocean labels that collide with NUSANTARA_ATLAS_LABELS.
 * - Harmonizes tones with Warm Alabaster Editorial (#F2EFE9) and injects free AWS Terrarium DEM hillshade.
 */
export function patchGeographicBasemapStyle(
  styleJson: maplibregl.StyleSpecification,
  surfaceMode: 'auto' | 'terrain',
): maplibregl.StyleSpecification {
  const rawLayers = Array.isArray(styleJson.layers) ? styleJson.layers : [];
  const nextLayers: maplibregl.LayerSpecification[] = [];

  for (const lyr of rawLayers) {
    const layerObj = lyr as {
      id?: string;
      type?: string;
      paint?: Record<string, unknown>;
      layout?: Record<string, unknown>;
    };
    const id = layerObj.id ?? '';
    if (STRIPPED_MACRO_LABEL_IDS.has(id)) {
      continue;
    }

    const paint = layerObj.paint ? { ...layerObj.paint } : undefined;

    if (layerObj.type === 'background' && paint) {
      paint['background-color'] = '#F2EFE9';
    } else if ((id === 'water' || id === 'water_shadow') && paint && 'fill-color' in paint) {
      paint['fill-color'] =
        id === 'water_shadow'
          ? '#D4E0E8'
          : [
              'interpolate',
              ['linear'],
              ['zoom'],
              4.8,
              '#F2EFE9',
              7.5,
              '#DDE6EC',
            ];
    } else if (id === 'waterway' && paint && 'line-color' in paint) {
      paint['line-color'] = '#9CBAD0';
    } else if (
      (id === 'landcover' ||
        id === 'park_national_park' ||
        id === 'park_nature_reserve') &&
      paint &&
      'fill-color' in paint
    ) {
      paint['fill-color'] = id === 'landcover' ? '#DDE6D8' : '#D3E0CC';
      paint['fill-opacity'] = id === 'landcover' ? 0.58 : 0.68;
    } else if (id === 'landuse_residential' && paint && 'fill-color' in paint) {
      paint['fill-color'] = '#EAE4D8';
      paint['fill-opacity'] = 0.65;
    } else if (id === 'land' && paint && 'fill-color' in paint) {
      paint['fill-color'] = '#ECE8DF';
    } else if (
      (id.startsWith('road_mot_') || id.startsWith('road_trunk_') || id.startsWith('bridge_mot_')) &&
      paint &&
      'line-color' in paint
    ) {
      paint['line-color'] = id.includes('casing') ? '#C9B39E' : '#E3B389';
    } else if (
      (id.startsWith('road_pri_') || id.startsWith('road_sec_') || id.startsWith('road_minor_')) &&
      paint &&
      'line-color' in paint
    ) {
      paint['line-color'] = id.includes('casing') ? '#D6D1C7' : '#F8F6F1';
    } else if ((id === 'building' || id === 'building-top') && paint && 'fill-color' in paint) {
      paint['fill-color'] = '#DDD7CB';
      paint['fill-opacity'] = 0.72;
    } else if (
      layerObj.type === 'symbol' &&
      (id.startsWith('place_') || id === 'waterway_label' || id.startsWith('watername_lake')) &&
      paint
    ) {
      paint['text-color'] = id.startsWith('water') ? '#3B6686' : '#1E293B';
      paint['text-halo-color'] = 'rgba(248, 250, 252, 0.92)';
      paint['text-halo-width'] = 1.6;
    }

    nextLayers.push((paint ? { ...layerObj, paint } : layerObj) as maplibregl.LayerSpecification);
  }

  // Inject Terrarium DEM hillshade cleanly right before 'waterway' using a dedicated DEM source
  // so 3D terrain (TERRARIUM_DEM_SOURCE_ID) and hillshade never contend on the same raster-dem cache
  const hillshadeLayer: maplibregl.HillshadeLayerSpecification = {
    id: HILLSHADE_LAYER_ID,
    type: 'hillshade',
    source: TERRARIUM_HILLSHADE_SOURCE_ID,
    minzoom: 4.5,
    paint: {
      'hillshade-shadow-color': '#64748B',
      'hillshade-highlight-color': '#FFFBEB',
      'hillshade-accent-color': '#94A3B8',
      'hillshade-exaggeration': surfaceMode === 'terrain' ? 0.58 : 0.38,
    },
  };

  const insertIdx = nextLayers.findIndex((l) => l.id === HILLSHADE_BEFORE_LAYER_ID);
  if (insertIdx >= 0) {
    nextLayers.splice(insertIdx, 0, hillshadeLayer);
  } else {
    nextLayers.push(hillshadeLayer);
  }

  return {
    ...styleJson,
    sources: {
      ...(styleJson.sources ?? {}),
      [TERRARIUM_HILLSHADE_SOURCE_ID]: {
        type: 'raster-dem',
        tiles: [TERRARIUM_DEM_TILES],
        tileSize: 256,
        encoding: 'terrarium',
        maxzoom: 12,
      },
      ...(surfaceMode === 'terrain'
        ? {
            [TERRARIUM_DEM_SOURCE_ID]: {
              type: 'raster-dem' as const,
              tiles: [TERRARIUM_DEM_TILES],
              tileSize: 256,
              encoding: 'terrarium' as const,
              maxzoom: 12,
            },
          }
        : {}),
    },
    layers: nextLayers,
  };
}

