import type { RegionRecord, SpatialLevel } from '../types/telemetry';
import { PROVINCES_DATA } from './provincesSeed';
import { REGENCIES_DATA } from './regenciesSeed';
import { bpsToKemendagriCode } from '../utils/kemendagriCodes';
import { isSafeLocalGeoUrl } from '../utils/securityHeaders';

export interface RegionFeatureProperties {
  bpsCode: string;
  kemendagriCode?: string;
  name: string;
  provinceCode: string;
  provinceName: string;
  islandGroup: string;
  level: SpatialLevel;
}

export type RegionGeometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] };

export interface RegionGeoFeature {
  type: 'Feature';
  id: string;
  properties: RegionFeatureProperties;
  geometry: RegionGeometry;
}

export interface RegionFeatureCollection {
  type: 'FeatureCollection';
  features: RegionGeoFeature[];
}

// Hand-crafted, geographically accurate multi-vertex silhouettes for all 38 Indonesian provinces
// (longitude, latitude) forming a recognizable Indonesian archipelago silhouette even without external files.
const PROVINCE_POLYGONS: Record<string, [number, number][]> = {
  // SUMATERA
  '1100': [[95.22, 5.62], [96.45, 5.28], [97.48, 5.20], [98.18, 4.38], [97.92, 3.25], [97.10, 2.85], [96.18, 3.72], [95.28, 4.88], [95.22, 5.62]],
  '1200': [[98.18, 4.38], [99.15, 3.78], [99.98, 2.95], [100.38, 1.98], [99.92, 0.95], [98.95, 0.88], [98.48, 1.85], [97.82, 2.48], [97.92, 3.25], [98.18, 4.38]],
  '1300': [[98.95, 0.88], [99.92, 0.95], [100.78, 0.20], [101.48, -0.82], [101.35, -1.88], [100.75, -2.35], [100.12, -1.18], [99.45, -0.10], [98.95, 0.88]],
  '1400': [[100.38, 1.98], [101.65, 2.18], [102.78, 1.42], [103.52, 0.35], [103.32, -0.78], [102.18, -0.95], [101.48, -0.82], [100.78, 0.20], [100.38, 1.98]],
  '1500': [[101.35, -1.88], [102.18, -0.95], [103.32, -0.78], [104.35, -1.18], [104.12, -2.08], [102.92, -2.42], [101.68, -2.32], [101.35, -1.88]],
  '1600': [[102.92, -2.42], [104.12, -2.08], [105.42, -2.38], [105.82, -3.55], [105.12, -4.35], [103.75, -4.48], [102.82, -3.52], [102.48, -2.75], [102.92, -2.42]],
  '1700': [[101.18, -2.42], [101.95, -2.38], [102.82, -3.52], [103.58, -4.68], [103.05, -4.95], [102.12, -4.05], [101.45, -3.12], [101.18, -2.42]],
  '1800': [[103.75, -4.48], [105.12, -4.35], [105.88, -4.42], [105.85, -5.78], [105.12, -5.88], [104.38, -5.58], [103.65, -4.98], [103.75, -4.48]],
  '1900': [[105.28, -1.65], [106.28, -1.78], [106.72, -2.65], [107.75, -2.65], [108.05, -3.12], [107.38, -3.28], [106.32, -3.05], [105.55, -2.45], [105.28, -1.65]],
  '2100': [[103.35, 1.38], [104.65, 1.48], [105.25, 0.85], [104.92, -0.35], [104.02, -0.42], [103.38, 0.45], [103.35, 1.38]],

  // JAWA
  '3600': [[105.25, -6.78], [105.85, -5.92], [106.68, -6.02], [106.64, -6.58], [106.15, -6.92], [105.42, -6.92], [105.25, -6.78]],
  '3100': [[106.68, -6.08], [106.98, -6.08], [106.99, -6.37], [106.69, -6.37], [106.68, -6.08]],
  '3200': [[106.64, -6.38], [107.02, -6.05], [108.12, -6.22], [108.82, -6.78], [108.62, -7.72], [107.25, -7.52], [106.38, -7.32], [106.64, -6.38]],
  '3300': [[108.82, -6.78], [110.22, -6.82], [111.08, -6.45], [111.62, -6.88], [111.35, -7.95], [110.85, -8.12], [110.65, -7.58], [109.95, -7.65], [108.95, -7.75], [108.62, -7.72], [108.82, -6.78]],
  '3400': [[110.02, -7.65], [110.62, -7.58], [110.82, -8.15], [110.12, -8.08], [110.02, -7.65]],
  '3500': [[111.62, -6.88], [112.92, -6.85], [114.08, -7.02], [114.48, -7.82], [114.42, -8.68], [113.15, -8.45], [111.98, -8.35], [111.12, -8.22], [111.35, -7.95], [111.62, -6.88]],

  // BALI-NUSRA
  '5100': [[114.45, -8.15], [115.22, -8.06], [115.70, -8.38], [115.32, -8.82], [114.68, -8.48], [114.45, -8.15]],
  '5200': [[115.85, -8.32], [116.72, -8.35], [117.65, -8.42], [118.98, -8.25], [119.15, -8.85], [117.72, -9.05], [116.25, -8.92], [115.85, -8.32]],
  '5300': [[119.82, -8.42], [121.35, -8.35], [123.12, -8.22], [124.85, -9.05], [124.55, -9.85], [123.38, -10.35], [121.75, -9.28], [120.25, -9.82], [119.45, -9.45], [119.82, -8.42]],

  // KALIMANTAN
  '6100': [[108.85, 1.98], [110.22, 1.48], [112.25, 1.52], [114.18, 1.22], [113.25, -0.35], [111.45, -1.05], [110.95, -2.92], [110.05, -2.62], [109.12, -0.65], [108.82, 0.92], [108.85, 1.98]],
  '6200': [[110.95, -2.92], [111.45, -1.05], [113.25, -0.35], [114.88, 0.65], [115.62, -0.82], [115.18, -2.18], [114.32, -3.38], [112.92, -3.32], [111.72, -3.38], [110.95, -2.92]],
  '6300': [[114.32, -3.38], [115.18, -2.18], [115.85, -1.58], [116.48, -2.42], [116.22, -3.88], [114.78, -4.15], [114.32, -3.38]],
  '6400': [[114.88, 0.65], [115.65, 1.58], [116.95, 1.88], [118.92, 1.62], [118.02, 0.25], [117.35, -0.92], [116.55, -2.25], [115.85, -1.58], [115.62, -0.82], [114.88, 0.65]],
  '6500': [[114.95, 1.58], [115.72, 4.18], [117.22, 4.32], [117.92, 3.68], [117.75, 2.35], [116.95, 1.88], [115.65, 1.58], [114.95, 1.58]],

  // SULAWESI (K-shaped peninsula split across 6 provinces)
  '7100': [[123.18, 0.88], [124.28, 1.32], [125.25, 1.75], [125.28, 1.18], [124.48, 0.45], [123.38, 0.28], [123.18, 0.88]],
  '7500': [[121.25, 0.92], [123.18, 0.88], [123.38, 0.28], [121.45, 0.35], [121.25, 0.92]],
  '7200': [[119.55, 0.72], [121.25, 0.92], [121.45, 0.35], [120.38, -0.35], [121.82, -0.78], [123.32, -0.82], [123.08, -1.52], [121.65, -1.62], [122.12, -2.68], [121.25, -2.68], [120.42, -1.92], [119.45, -1.52], [119.55, 0.72]],
  '7600': [[118.75, -1.52], [119.45, -1.52], [119.72, -2.95], [119.28, -3.55], [118.78, -3.28], [118.75, -1.52]],
  '7300': [[119.45, -1.92], [120.42, -1.92], [121.25, -2.68], [120.78, -3.28], [120.42, -4.55], [120.48, -5.65], [119.45, -5.68], [119.25, -4.22], [119.28, -3.55], [119.72, -2.95], [119.45, -1.92]],
  '7400': [[121.05, -2.75], [122.12, -2.68], [122.92, -3.95], [123.12, -5.45], [122.25, -5.58], [121.52, -4.58], [121.05, -2.75]],

  // MALUKU & PAPUA (8 provinces including 4 DOB Papua)
  '8200': [[127.25, 2.25], [128.65, 2.22], [128.92, 0.95], [128.45, -0.65], [127.45, -0.82], [127.15, 0.68], [127.25, 2.25]],
  '8100': [[126.15, -3.05], [127.35, -3.08], [128.55, -2.85], [130.72, -3.12], [130.88, -4.05], [128.25, -3.98], [126.45, -3.82], [126.15, -3.05]],
  '9600': [[130.45, -0.35], [132.35, -0.45], [132.78, -1.48], [132.02, -2.02], [130.85, -1.45], [130.45, -0.35]],
  '9200': [[132.35, -0.45], [134.25, -0.78], [134.48, -2.18], [134.95, -3.45], [133.55, -4.08], [132.12, -2.95], [132.02, -2.02], [132.78, -1.48], [132.35, -0.45]],
  '9400': [[134.95, -2.85], [136.45, -2.95], [137.75, -3.35], [137.82, -4.85], [136.05, -4.65], [134.88, -3.72], [134.95, -2.85]],
  '9100': [[135.85, -1.25], [137.65, -1.78], [139.25, -1.92], [140.98, -2.55], [140.98, -3.55], [139.15, -3.28], [137.65, -3.15], [136.45, -2.95], [135.85, -1.25]],
  '9500': [[137.75, -3.35], [139.15, -3.28], [140.98, -3.55], [140.98, -5.05], [139.55, -5.08], [137.82, -4.85], [137.75, -3.35]],
  '9300': [[137.82, -4.85], [139.55, -5.08], [140.98, -5.05], [140.98, -9.08], [139.25, -8.45], [137.95, -7.85], [137.72, -6.15], [137.82, -4.85]],
};

function createHexPolygon(
  center: [number, number],
  radiusLng: number,
  radiusLat: number,
  rotationOffset = 0,
): [number, number][] {
  const ring: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i + rotationOffset;
    ring.push([
      Number((center[0] + Math.cos(angle) * radiusLng).toFixed(4)),
      Number((center[1] + Math.sin(angle) * radiusLat).toFixed(4)),
    ]);
  }
  ring.push(ring[0]);
  return ring;
}

export function buildProceduralProvincesGeo(): RegionFeatureCollection {
  const features: RegionGeoFeature[] = PROVINCES_DATA.map((prov) => {
    const coords =
      PROVINCE_POLYGONS[prov.bpsCode] ??
      createHexPolygon(prov.centroid, 0.85, 0.55);

    return {
      type: 'Feature',
      id: prov.bpsCode,
      properties: {
        bpsCode: prov.bpsCode,
        kemendagriCode: bpsToKemendagriCode(prov.bpsCode),
        name: prov.name,
        provinceCode: prov.provinceCode,
        provinceName: prov.provinceName,
        islandGroup: prov.islandGroup,
        level: 'province',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [coords],
      },
    };
  });

  return { type: 'FeatureCollection', features };
}

export function buildProceduralRegenciesGeo(): RegionFeatureCollection {
  const features: RegionGeoFeature[] = REGENCIES_DATA.map((reg, idx) => {
    const isJavaOrBali =
      reg.islandGroup === 'Jawa' || reg.islandGroup === 'Bali-Nusra';
    const isDki = reg.provinceCode === '3100';
    const radiusLng = isDki ? 0.065 : isJavaOrBali ? 0.16 : 0.28;
    const radiusLat = isDki ? 0.058 : isJavaOrBali ? 0.135 : 0.24;
    const ring = createHexPolygon(
      reg.centroid,
      radiusLng,
      radiusLat,
      (idx % 3) * 0.22,
    );

    return {
      type: 'Feature',
      id: reg.bpsCode,
      properties: {
        bpsCode: reg.bpsCode,
        kemendagriCode: bpsToKemendagriCode(reg.bpsCode),
        name: reg.name,
        provinceCode: reg.provinceCode,
        provinceName: reg.provinceName,
        islandGroup: reg.islandGroup,
        level: 'regency',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [ring],
      },
    };
  });

  return { type: 'FeatureCollection', features };
}

const geoCache: Partial<Record<SpatialLevel, RegionFeatureCollection>> = {};
const loadedRemoteGeo: Partial<Record<SpatialLevel, RegionFeatureCollection>> = {};
const inflightGeo: Partial<Record<SpatialLevel, Promise<RegionFeatureCollection>>> = {};

export function getImmediateGeo(level: SpatialLevel): RegionFeatureCollection {
  if (loadedRemoteGeo[level]) {
    geoCache[level] = loadedRemoteGeo[level]!;
    return loadedRemoteGeo[level]!;
  }
  if (!geoCache[level]) {
    geoCache[level] =
      level === 'province'
        ? buildProceduralProvincesGeo()
        : buildProceduralRegenciesGeo();
  }
  return geoCache[level]!;
}

interface GeoManifest {
  provincesUrl?: string | null;
  regenciesUrl?: string | null;
}

let manifestPromise: Promise<GeoManifest | null> | null = null;

function fetchGeoManifest(): Promise<GeoManifest | null> {
  if (!manifestPromise) {
    manifestPromise = fetch('/data/geo-manifest.json', {
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res.ok ? (res.json() as Promise<GeoManifest>) : null))
      .catch(() => null);
  }
  return manifestPromise;
}

/**
 * Loads production GeoJSON configured in /data/geo-manifest.json (e.g. mapshaper-simplified BIG/BPS boundaries).
 * Falls back cleanly to the built-in procedural Indonesian archipelago polygons without network 404s.
 */
export async function loadIndonesiaGeo(
  level: SpatialLevel,
): Promise<RegionFeatureCollection> {
  if (loadedRemoteGeo[level]) {
    geoCache[level] = loadedRemoteGeo[level]!;
    return loadedRemoteGeo[level]!;
  }
  if (inflightGeo[level]) {
    return inflightGeo[level]!;
  }

  const job = (async (): Promise<RegionFeatureCollection> => {
    const manifest = await fetchGeoManifest();
    const url =
      level === 'province' ? manifest?.provincesUrl : manifest?.regenciesUrl;

    if (!url || !isSafeLocalGeoUrl(url)) {
      const immediate = getImmediateGeo(level);
      loadedRemoteGeo[level] = immediate;
      geoCache[level] = immediate;
      return immediate;
    }

    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) {
        return getImmediateGeo(level);
      }
      const data = (await response.json()) as RegionFeatureCollection;
      if (
        data?.type === 'FeatureCollection' &&
        Array.isArray(data.features) &&
        data.features.length > 0
      ) {
        const enriched: RegionFeatureCollection = {
          type: 'FeatureCollection',
          features: data.features.map((f) => ({
            ...f,
            properties: {
              ...f.properties,
              kemendagriCode:
                f.properties.kemendagriCode ??
                bpsToKemendagriCode(f.properties.bpsCode),
            },
          })),
        };
        loadedRemoteGeo[level] = enriched;
        geoCache[level] = enriched;
        return enriched;
      }
    } catch {
      // Graceful fallback to built-in silhouettes
    }

    return getImmediateGeo(level);
  })().finally(() => {
    delete inflightGeo[level];
  });

  inflightGeo[level] = job;
  return job;
}

const ENRICHED_PROVINCES: RegionRecord[] = PROVINCES_DATA.map((r) => ({
  ...r,
  kemendagriCode: r.kemendagriCode ?? bpsToKemendagriCode(r.bpsCode),
}));

const ENRICHED_REGENCIES: RegionRecord[] = REGENCIES_DATA.map((r) => ({
  ...r,
  kemendagriCode: r.kemendagriCode ?? bpsToKemendagriCode(r.bpsCode),
}));

export function getRecordsByLevel(level: SpatialLevel): RegionRecord[] {
  return level === 'province' ? ENRICHED_PROVINCES : ENRICHED_REGENCIES;
}

export function findRecordByCode(
  bpsCode: string,
  preferredLevel?: SpatialLevel,
): RegionRecord | undefined {
  if (preferredLevel === 'province') {
    return (
      ENRICHED_PROVINCES.find((r) => r.bpsCode === bpsCode) ??
      ENRICHED_REGENCIES.find((r) => r.bpsCode === bpsCode)
    );
  }
  if (preferredLevel === 'regency') {
    return (
      ENRICHED_REGENCIES.find((r) => r.bpsCode === bpsCode) ??
      ENRICHED_PROVINCES.find((r) => r.bpsCode === bpsCode)
    );
  }
  return (
    ENRICHED_PROVINCES.find((r) => r.bpsCode === bpsCode) ??
    ENRICHED_REGENCIES.find((r) => r.bpsCode === bpsCode)
  );
}
