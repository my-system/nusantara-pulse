import type { IslandGroup, RegionRecord } from '../types/telemetry';
import { getMetricValue } from './analyticsEngine';

export type SonificationScaleId = 'slendro-nusantara' | 'harmonic-minor';

export interface SonificationSlice {
  index: number;
  lngStart: number;
  lngEnd: number;
  lngCenter: number;
  zoneLabel: string;
  dominantIsland: IslandGroup;
  regionCount: number;
  topRegionName: string;
  topRegionCode: string;
  avgIpm: number;
  avgPdrb: number;
  avgPoverty: number;
  paradoxIndex: number; // 0..100 (high PDRB dispersion / extractive contrast)
  frequencyHz: number;
  harmonyHz: number;
  noteName: string;
  velocity: number; // 0.2..1.0 loudness/energy from PDRB
  detuneCents: number; // 0..24 harmonic tension from inequality/paradox
}

export interface SonificationScore {
  year: number;
  scaleId: SonificationScaleId;
  slices: SonificationSlice[];
  minIpm: number;
  maxIpm: number;
  maxPdrb: number;
}

// Nusantara Pentatonic Slendro-inspired frequencies (C4 -> A5)
const SLENDRO_NOTES: Array<{ note: string; hz: number }> = [
  { note: 'C4', hz: 261.63 },
  { note: 'D4', hz: 293.66 },
  { note: 'E4', hz: 329.63 },
  { note: 'G4', hz: 392.0 },
  { note: 'A4', hz: 440.0 },
  { note: 'C5', hz: 523.25 },
  { note: 'D5', hz: 587.33 },
  { note: 'E5', hz: 659.25 },
  { note: 'G5', hz: 783.99 },
  { note: 'A5', hz: 880.0 },
];

const MINOR_NOTES: Array<{ note: string; hz: number }> = [
  { note: 'A3', hz: 220.0 },
  { note: 'C4', hz: 261.63 },
  { note: 'D4', hz: 293.66 },
  { note: 'E4', hz: 329.63 },
  { note: 'F4', hz: 349.23 },
  { note: 'G4', hz: 392.0 },
  { note: 'A4', hz: 440.0 },
  { note: 'C5', hz: 523.25 },
  { note: 'D5', hz: 587.33 },
  { note: 'E5', hz: 659.25 },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getLongitudeZoneLabel(lngCenter: number): string {
  if (lngCenter < 100.5) return 'Aceh & Sumatera Utara';
  if (lngCenter < 105.5) return 'Sumatera Tengah & Selatan';
  if (lngCenter < 109.5) return 'Banten, DKI & Jawa Barat';
  if (lngCenter < 114.5) return 'Jawa Tengah, DIY & Jawa Timur';
  if (lngCenter < 118.5) return 'Bali, NTB & Kalimantan Timur';
  if (lngCenter < 123.5) return 'Sulawesi & Nusa Tenggara Timur';
  if (lngCenter < 129.5) return 'Sulawesi Utara & Maluku';
  if (lngCenter < 135.5) return 'Papua Barat & Teluk Bintuni';
  return 'Papua Tengah, Pegunungan & Jayapura';
}

/**
 * Transforms Indonesia's 514 regencies (Sabang 95°E -> Merauke 141°E) into 24 deterministic
 * longitude musical slices for real-time audio-visual data sonification.
 */
export function buildNusantaraSonificationScore(
  records: RegionRecord[],
  options?: { year?: number; sliceCount?: number; scaleId?: SonificationScaleId },
): SonificationScore {
  const year = options?.year ?? 2025;
  const sliceCount = Math.max(12, Math.min(32, options?.sliceCount ?? 24));
  const scaleId: SonificationScaleId = options?.scaleId ?? 'slendro-nusantara';
  const scale = scaleId === 'slendro-nusantara' ? SLENDRO_NOTES : MINOR_NOTES;

  const minLng = 95.0;
  const maxLng = 141.0;
  const step = (maxLng - minLng) / sliceCount;

  const buckets: RegionRecord[][] = Array.from({ length: sliceCount }, () => []);
  for (const rec of records) {
    const lng = rec.centroid[0];
    const idx = Math.min(
      sliceCount - 1,
      Math.max(0, Math.floor((lng - minLng) / step)),
    );
    buckets[idx].push(rec);
  }

  // First pass: collect slice stats
  const rawStats = buckets.map((list, idx) => {
    const lngStart = Number((minLng + idx * step).toFixed(1));
    const lngEnd = Number((minLng + (idx + 1) * step).toFixed(1));
    const lngCenter = Number(((lngStart + lngEnd) / 2).toFixed(1));

    if (list.length === 0) {
      return {
        index: idx,
        lngStart,
        lngEnd,
        lngCenter,
        list,
        avgIpm: 72,
        avgPdrb: 55,
        avgPoverty: 10,
        paradoxIndex: 12,
        dominantIsland: 'Sulawesi' as IslandGroup,
        topRegionName: 'Perairan Nusantara',
        topRegionCode: '',
      };
    }

    const ipms = list.map((r) => getMetricValue(r, 'ipm', year)).filter(Number.isFinite);
    const pdrbs = list.map((r) => getMetricValue(r, 'pdrb_per_kapita', year)).filter(Number.isFinite);
    const povs = list.map((r) => getMetricValue(r, 'kemiskinan', year)).filter(Number.isFinite);

    const avgIpm = ipms.reduce((a, b) => a + b, 0) / Math.max(1, ipms.length);
    const avgPdrb = pdrbs.reduce((a, b) => a + b, 0) / Math.max(1, pdrbs.length);
    const avgPoverty = povs.reduce((a, b) => a + b, 0) / Math.max(1, povs.length);

    // Extractive paradox index: high max PDRB relative to slice IPM / median
    const maxSlicePdrb = pdrbs.length ? Math.max(...pdrbs) : avgPdrb;
    const spreadRatio = avgPdrb > 0 ? maxSlicePdrb / avgPdrb : 1;
    const paradoxIndex = clamp(
      (spreadRatio - 1) * 28 + (avgPdrb > 90 && avgIpm < 74 ? 26 : 0) + (avgPoverty > 15 ? 18 : 0),
      5,
      98,
    );

    // Dominant island & highest PDRB showcase region
    const islandCounts = new Map<IslandGroup, number>();
    let topRec = list[0];
    let topPdrb = -1;
    for (const r of list) {
      islandCounts.set(r.islandGroup, (islandCounts.get(r.islandGroup) ?? 0) + 1);
      const pv = getMetricValue(r, 'pdrb_per_kapita', year) || 0;
      if (pv > topPdrb) {
        topPdrb = pv;
        topRec = r;
      }
    }
    let dominantIsland: IslandGroup = topRec.islandGroup;
    let bestCount = -1;
    for (const [isl, cnt] of islandCounts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        dominantIsland = isl;
      }
    }

    return {
      index: idx,
      lngStart,
      lngEnd,
      lngCenter,
      list,
      avgIpm,
      avgPdrb,
      avgPoverty,
      paradoxIndex,
      dominantIsland,
      topRegionName: topRec.name,
      topRegionCode: topRec.bpsCode,
    };
  });

  const nonEmpty = rawStats.filter((s) => s.list.length > 0);
  const minIpm = nonEmpty.length ? Math.min(...nonEmpty.map((s) => s.avgIpm)) : 60;
  const maxIpm = nonEmpty.length ? Math.max(...nonEmpty.map((s) => s.avgIpm)) : 82;
  const maxPdrb = nonEmpty.length ? Math.max(...nonEmpty.map((s) => s.avgPdrb)) : 180;

  const slices: SonificationSlice[] = rawStats.map((s) => {
    const ipmNorm =
      maxIpm > minIpm ? clamp((s.avgIpm - minIpm) / (maxIpm - minIpm), 0, 1) : 0.5;
    const noteIdx = Math.min(
      scale.length - 1,
      Math.max(0, Math.round(ipmNorm * (scale.length - 1))),
    );
    const chosen = scale[noteIdx];
    // Perfect fifth harmony above/below
    const harmonyHz = Number((chosen.hz * (s.paradoxIndex > 55 ? 1.414 : 1.5)).toFixed(2));
    const velocity = Number(
      clamp(0.28 + (s.avgPdrb / Math.max(50, maxPdrb)) * 0.65, 0.25, 0.96).toFixed(2),
    );
    const detuneCents = Number(clamp((s.paradoxIndex / 100) * 22, 0, 22).toFixed(1));

    return {
      index: s.index,
      lngStart: s.lngStart,
      lngEnd: s.lngEnd,
      lngCenter: s.lngCenter,
      zoneLabel: getLongitudeZoneLabel(s.lngCenter),
      dominantIsland: s.dominantIsland,
      regionCount: s.list.length,
      topRegionName: s.topRegionName,
      topRegionCode: s.topRegionCode,
      avgIpm: Number(s.avgIpm.toFixed(2)),
      avgPdrb: Number(s.avgPdrb.toFixed(1)),
      avgPoverty: Number(s.avgPoverty.toFixed(2)),
      paradoxIndex: Number(s.paradoxIndex.toFixed(1)),
      frequencyHz: chosen.hz,
      harmonyHz,
      noteName: chosen.note,
      velocity,
      detuneCents,
    };
  });

  return {
    year,
    scaleId,
    slices,
    minIpm: Number(minIpm.toFixed(2)),
    maxIpm: Number(maxIpm.toFixed(2)),
    maxPdrb: Number(maxPdrb.toFixed(1)),
  };
}
