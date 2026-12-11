import type {
  RegionFeatureCollection,
  RegionGeoFeature,
} from '../data/indonesiaGeo';
import type { IslandGroup, RegionRecord, SpatialLevel } from '../types/telemetry';

export interface AtlasLabel {
  id: string;
  text: string;
  position: [number, number];
  kind: 'sea' | 'island' | 'equator';
  size: number;
  priority: number;
}

export interface StrategicHubMarker {
  id: string;
  name: string;
  bpsCode: string;
  position: [number, number];
  role: string;
}

export interface RegencyMapLabel {
  id: string;
  bpsCode: string;
  text: string;
  position: [number, number];
  isSelected: boolean;
  isCity: boolean;
  priority: number;
}

/**
 * Curated maritime & archipelago reference labels repositioned into verified open water
 * and clear island anchors so 3D extrusion walls never slice through typography.
 */
export const NUSANTARA_ATLAS_LABELS: AtlasLabel[] = [
  // Seas & Oceans (carefully placed in open basins away from extruded walls)
  { id: 'sea-jawa', text: 'LAUT JAWA', position: [110.6, -5.25], kind: 'sea', size: 10.5, priority: 2 },
  { id: 'sea-makassar', text: 'SELAT MAKASSAR', position: [117.7, -3.15], kind: 'sea', size: 9, priority: 1 },
  { id: 'sea-banda', text: 'LAUT BANDA', position: [127.9, -5.95], kind: 'sea', size: 10.5, priority: 2 },
  { id: 'sea-sulawesi', text: 'LAUT SULAWESI', position: [122.2, 3.65], kind: 'sea', size: 10, priority: 2 },
  { id: 'sea-flores', text: 'LAUT FLORES', position: [121.6, -7.75], kind: 'sea', size: 9.5, priority: 1 },
  { id: 'sea-natuna', text: 'LAUT NATUNA UTARA', position: [105.4, 4.75], kind: 'sea', size: 9.5, priority: 1 },
  { id: 'sea-arafura', text: 'LAUT ARAFURA', position: [134.8, -8.55], kind: 'sea', size: 10, priority: 2 },
  { id: 'sea-hindia', text: 'SAMUDRA HINDIA', position: [108.4, -10.45], kind: 'sea', size: 11, priority: 2 },
  { id: 'equator-label', text: '0° KHATULISTIWA', position: [107.1, 0.28], kind: 'equator', size: 9, priority: 3 },

  // Major Archipelago Group Callouts (floating high above 3D relief with crisp dark plate backing)
  { id: 'isl-sumatera', text: 'SUMATERA', position: [101.6, -1.9], kind: 'island', size: 10.5, priority: 5 },
  { id: 'isl-jawa', text: 'JAWA', position: [110.1, -8.65], kind: 'island', size: 10.5, priority: 5 },
  { id: 'isl-kalimantan', text: 'KALIMANTAN', position: [113.5, -0.35], kind: 'island', size: 10.5, priority: 5 },
  { id: 'isl-sulawesi', text: 'SULAWESI', position: [120.5, -1.75], kind: 'island', size: 10, priority: 5 },
  { id: 'isl-nusra', text: 'BALI & NUSRA', position: [118.4, -10.25], kind: 'island', size: 9.5, priority: 4 },
  { id: 'isl-maluku', text: 'MALUKU', position: [129.4, -2.55], kind: 'island', size: 9.5, priority: 4 },
  { id: 'isl-papua', text: 'PAPUA', position: [137.4, -4.15], kind: 'island', size: 10.5, priority: 5 },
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

function formatRegencyShortLabel(name: string): string {
  return name
    .replace(/^Kabupaten\s+/i, 'Kab. ')
    .replace(/^Kepulauan\s+/i, 'Kep. ');
}

/**
 * Builds up to 24 anti-collision kabupaten/kota labels dynamically at zoom >= 5.8,
 * prioritizing the selected region, municipalities (Kota), and regions near the viewport center.
 */
export function buildRegencyLabelItems(
  records: readonly RegionRecord[],
  options: {
    zoom: number;
    selectedCode: string | null;
    provinceCode: string | null;
    islandGroup: IslandGroup | null;
    center: [number, number];
  },
): RegencyMapLabel[] {
  if (options.zoom < 5.8) return [];

  const radiusDeg = options.zoom >= 8.2 ? 3.2 : 5.5;
  const radiusSq = radiusDeg * radiusDeg;
  const minSpacingDeg = options.zoom >= 8.5 ? 0.24 : options.zoom >= 7.0 ? 0.48 : 0.78;
  const minSpacingSq = minSpacingDeg * minSpacingDeg;
  const [cLng, cLat] = options.center;

  const candidates: Array<{ label: RegencyMapLabel; distSq: number }> = [];

  for (const rec of records) {
    const isSelected = options.selectedCode === rec.bpsCode;
    const inProvince = Boolean(options.provinceCode && rec.provinceCode === options.provinceCode);
    const inIsland = Boolean(options.islandGroup && rec.islandGroup === options.islandGroup);
    const dLng = rec.centroid[0] - cLng;
    const dLat = rec.centroid[1] - cLat;
    const distSq = dLng * dLng + dLat * dLat;

    if (!isSelected && distSq > radiusSq && !inProvince) {
      continue;
    }

    const isCity = /^Kota\s/i.test(rec.name);
    let priority = 10;
    if (isSelected) priority += 100;
    if (inProvince) priority += 35;
    if (isCity) priority += 20;
    if (inIsland) priority += 10;
    priority -= Math.min(25, Math.sqrt(distSq) * 4);

    candidates.push({
      distSq,
      label: {
        id: `reg-lbl-${rec.bpsCode}`,
        bpsCode: rec.bpsCode,
        text: formatRegencyShortLabel(rec.name),
        position: rec.centroid,
        isSelected,
        isCity,
        priority,
      },
    });
  }

  candidates.sort((a, b) => b.label.priority - a.label.priority);

  const placed: RegencyMapLabel[] = [];
  for (const cand of candidates) {
    if (placed.length >= 24) break;
    if (!cand.label.isSelected) {
      const collides = placed.some((p) => {
        const dx = p.position[0] - cand.label.position[0];
        const dy = p.position[1] - cand.label.position[1];
        return dx * dx + dy * dy < minSpacingSq;
      });
      if (collides) continue;
    }
    placed.push(cand.label);
  }

  return placed;
}

