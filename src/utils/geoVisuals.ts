import type {
  RegionFeatureCollection,
  RegionGeoFeature,
} from '../data/indonesiaGeo';
import type { SpatialLevel } from '../types/telemetry';

export interface AtlasLabel {
  id: string;
  text: string;
  position: [number, number];
  kind: 'sea' | 'island' | 'equator';
  size: number;
}

export interface StrategicHubMarker {
  id: string;
  name: string;
  bpsCode: string;
  position: [number, number];
  role: string;
}

/**
 * Curated maritime & archipelago reference labels positioned in clean open coordinates
 * so they enhance Indonesian geographic legibility without colliding with polygons or HUD panels.
 */
export const NUSANTARA_ATLAS_LABELS: AtlasLabel[] = [
  // Seas & Oceans (subtle muted slate-blue on ocean surface)
  { id: 'sea-jawa', text: 'LAUT JAWA', position: [110.8, -5.05], kind: 'sea', size: 11 },
  { id: 'sea-makassar', text: 'SELAT MAKASSAR', position: [117.65, -3.55], kind: 'sea', size: 9.5 },
  { id: 'sea-banda', text: 'LAUT BANDA', position: [127.8, -5.85], kind: 'sea', size: 11 },
  { id: 'sea-sulawesi', text: 'LAUT SULAWESI', position: [121.8, 3.15], kind: 'sea', size: 10 },
  { id: 'sea-flores', text: 'LAUT FLORES', position: [121.8, -7.25], kind: 'sea', size: 10 },
  { id: 'sea-natuna', text: 'LAUT NATUNA', position: [106.7, 2.75], kind: 'sea', size: 10 },
  { id: 'sea-arafura', text: 'LAUT ARAFURA', position: [135.4, -8.35], kind: 'sea', size: 10 },
  { id: 'sea-hindia', text: 'SAMUDRA HINDIA', position: [104.2, -9.85], kind: 'sea', size: 12 },
  { id: 'equator-label', text: '0° KHATULISTIWA', position: [125.6, 0.28], kind: 'equator', size: 9 },

  // Major Archipelago Group Callouts (floating cleanly above 3D relief with dark SDF halo)
  { id: 'isl-sumatera', text: 'SUMATERA', position: [102.6, -2.5], kind: 'island', size: 11 },
  { id: 'isl-jawa', text: 'JAWA', position: [110.2, -8.75], kind: 'island', size: 11 },
  { id: 'isl-kalimantan', text: 'KALIMANTAN', position: [113.8, -0.6], kind: 'island', size: 11 },
  { id: 'isl-sulawesi', text: 'SULAWESI', position: [120.7, -2.0], kind: 'island', size: 10.5 },
  { id: 'isl-nusra', text: 'BALI & NUSRA', position: [118.2, -10.35], kind: 'island', size: 10 },
  { id: 'isl-maluku', text: 'MALUKU', position: [128.8, -2.65], kind: 'island', size: 10 },
  { id: 'isl-papua', text: 'PAPUA', position: [137.4, -4.3], kind: 'island', size: 11 },
];

export const STRATEGIC_HUB_MARKERS: StrategicHubMarker[] = [
  { id: 'hub-jkt', name: 'Jakarta', bpsCode: '3100', position: [106.845, -6.208], role: 'Pusat Finansial & Pelabuhan Tanjung Priok' },
  { id: 'hub-sby', name: 'Surabaya', bpsCode: '3500', position: [112.752, -7.257], role: 'Hub Logistik Indonesia Timur (Tanjung Perak)' },
  { id: 'hub-mdn', name: 'Medan', bpsCode: '1200', position: [98.672, 3.595], role: 'Gerbang Logistik Selat Malaka (Belawan)' },
  { id: 'hub-ikn', name: 'IKN / Balikpapan', bpsCode: '6400', position: [116.831, -1.237], role: 'Koridor Ibu Kota Nusantara & Energi' },
  { id: 'hub-mks', name: 'Makassar', bpsCode: '7300', position: [119.432, -5.147], role: 'Simpul Maritim Utama Kawasan Timur' },
  { id: 'hub-mrw', name: 'Morowali', bpsCode: '7200', position: [121.958, -2.548], role: 'Klaster Hilirisasi Nikel' },
  { id: 'hub-jyp', name: 'Jayapura', bpsCode: '9100', position: [140.718, -2.533], role: 'Gerbang Pasifik & Logistik Papua' },
];

function ringBoundingBoxArea(ring: number[][]): number {
  if (ring.length < 3) return 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const x = ring[i][0];
    const y = ring[i][1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return Math.max(0, (maxX - minX) * (maxY - minY));
}

/**
 * Filters out tiny offshore micro-islet rings from MultiPolygons when building the 3D extruded relief layer
 * so micro-islets don't turn into jagged floating vertical toothpick spikes in 3D,
 * while ALWAYS preserving at least the largest landmass of every province/regency.
 * (All micro-islets remain crisp and visible on the flat luminous coastal footprint layer beneath!)
 */
export function buildExtrusionGeo(
  geo: RegionFeatureCollection,
  level: SpatialLevel,
): RegionFeatureCollection {
  const minAreaThreshold = level === 'province' ? 0.018 : 0.0045;

  const features: RegionGeoFeature[] = geo.features.map((feature) => {
    if (feature.geometry.type !== 'MultiPolygon') {
      return feature;
    }

    const polys = feature.geometry.coordinates;
    if (polys.length <= 1) {
      return feature;
    }

    let largestIdx = 0;
    let largestArea = -1;
    const areas = polys.map((poly, idx) => {
      const area = ringBoundingBoxArea(poly[0] ?? []);
      if (area > largestArea) {
        largestArea = area;
        largestIdx = idx;
      }
      return area;
    });

    // Keep polygons that exceed the micro-islet threshold OR are at least 1.8% of the largest island
    const adaptiveMin = Math.min(minAreaThreshold, largestArea * 0.04);
    const filtered = polys.filter(
      (_, idx) => idx === largestIdx || areas[idx] >= adaptiveMin,
    );

    if (filtered.length === polys.length) {
      return feature;
    }

    return {
      ...feature,
      geometry: {
        type: 'MultiPolygon',
        coordinates: filtered,
      },
    };
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}
