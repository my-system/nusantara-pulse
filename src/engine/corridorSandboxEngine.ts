import type { IslandGroup, RegionRecord } from '../types/telemetry';
import { getMetricValue } from './analyticsEngine';
import { haversineKm } from './spatialSpilloverEngine';

export type CorridorInfraType =
  | 'tol-laut'
  | 'serat-optik'
  | 'hilirisasi'
  | 'jembatan-logistik';

export interface CorridorInfraMeta {
  id: CorridorInfraType;
  label: string;
  shortLabel: string;
  costPer100KmTrillion: number;
  baseFixedCostTrillion: number;
  routeFactor: number; // Sea/terrain detour multiplier over great-circle km
  color: string;
  description: string;
}

export const CORRIDOR_INFRA_META: Record<CorridorInfraType, CorridorInfraMeta> = {
  'tol-laut': {
    id: 'tol-laut',
    label: 'Koridor Tol Laut & Pelabuhan Feeder',
    shortLabel: 'Tol Laut',
    costPer100KmTrillion: 0.85,
    baseFixedCostTrillion: 4.2,
    routeFactor: 1.24,
    color: '#0D9488',
    description: 'Modernisasi dermaga peti kemas dan pelayaran rutin antarpulau untuk menekan disparitas harga.',
  },
  'serat-optik': {
    id: 'serat-optik',
    label: 'Tulang Punggung Serat Optik & 5G',
    shortLabel: 'Serat Optik',
    costPer100KmTrillion: 0.42,
    baseFixedCostTrillion: 1.6,
    routeFactor: 1.15,
    color: '#2563EB',
    description: 'Kabel bawah laut berkapasitas tinggi untuk akselerasi ekonomi digital, pendidikan, dan telemedisin.',
  },
  hilirisasi: {
    id: 'hilirisasi',
    label: 'Koridor Energi & Hilirisasi Industri',
    shortLabel: 'Hilirisasi',
    costPer100KmTrillion: 1.65,
    baseFixedCostTrillion: 9.5,
    routeFactor: 1.18,
    color: '#B8652B',
    description: 'Integrasi kawasan smelter, pembangkit hijau, dan simpul manufaktur bernilai tambah.',
  },
  'jembatan-logistik': {
    id: 'jembatan-logistik',
    label: 'Jalan Strategis & Jembatan Udara',
    shortLabel: 'Logistik Darat/Udara',
    costPer100KmTrillion: 2.1,
    baseFixedCostTrillion: 6.0,
    routeFactor: 1.32,
    color: '#7C3AED',
    description: 'Menembus isolasi wilayah pegunungan dan perbatasan dengan konektivitas multimoda.',
  },
};

export interface CustomCorridorSpec {
  id: string;
  originCode: string;
  destCode: string;
  infraType: CorridorInfraType;
  label?: string;
}

export interface CorridorBeneficiary {
  bpsCode: string;
  name: string;
  provinceName: string;
  islandGroup: IslandGroup;
  role: 'origin' | 'destination' | 'transit';
  distanceToLineKm: number;
  projectedPdrbGainPct: number;
  projectedIpmGain: number;
  projectedConnGain: number;
}

export interface CorridorSimulationResult {
  spec: CustomCorridorSpec;
  origin: RegionRecord;
  destination: RegionRecord;
  infra: CorridorInfraMeta;
  straightLineKm: number;
  effectiveRouteKm: number;
  estimatedCapexTrillionRp: number;
  logisticsCostCutPct: number;
  leadTimeCutPct: number;
  originPdrbGainPct: number;
  destPdrbGainPct: number;
  avgIpmGain: number;
  benefitCostRatio: number; // BCR (>1 = economically viable)
  transitRegionCount: number;
  beneficiaries: CorridorBeneficiary[];
  strategicVerdict: string;
}

export interface CorridorPreset {
  id: string;
  title: string;
  originCode: string;
  destCode: string;
  infraType: CorridorInfraType;
}

export const CORRIDOR_PRESETS: CorridorPreset[] = [
  {
    id: 'preset-ev-sulawesi',
    title: 'Morowali ↔ Makassar (Hilirisasi EV)',
    originCode: '7206',
    destCode: '7371',
    infraType: 'hilirisasi',
  },
  {
    id: 'preset-trans-papua',
    title: 'Jayapura ↔ Jayawijaya (Logistik Pegunungan)',
    originCode: '9171',
    destCode: '9502',
    infraType: 'jembatan-logistik',
  },
  {
    id: 'preset-tol-nusra',
    title: 'Surabaya ↔ Kupang (Tol Laut Pangan)',
    originCode: '3578',
    destCode: '5371',
    infraType: 'tol-laut',
  },
  {
    id: 'preset-ikn-digital',
    title: 'Balikpapan ↔ Palu (Serat Optik Selat Makassar)',
    originCode: '6471',
    destCode: '7271',
    infraType: 'serat-optik',
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Shortest distance (km) from point P to segment AB using equirectangular local approximation
 * combined with Haversine endpoint fallback.
 */
export function pointToSegmentDistanceKm(
  p: [number, number],
  a: [number, number],
  b: [number, number],
): number {
  const cosLat = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  const ax = a[0] * cosLat;
  const ay = a[1];
  const bx = b[0] * cosLat;
  const by = b[1];
  const px = p[0] * cosLat;
  const py = p[1];

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-10) return haversineKm(p, a);

  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  const projLng = (ax + t * dx) / Math.max(0.1, cosLat);
  const projLat = ay + t * dy;
  return haversineKm(p, [projLng, projLat]);
}

export function simulateCustomCorridor(
  records: RegionRecord[],
  spec: CustomCorridorSpec,
  year = 2025,
): CorridorSimulationResult | null {
  const origin = records.find((r) => r.bpsCode === spec.originCode);
  const destination = records.find((r) => r.bpsCode === spec.destCode);
  if (!origin || !destination || origin.bpsCode === destination.bpsCode) {
    return null;
  }

  const infra = CORRIDOR_INFRA_META[spec.infraType];
  const straightLineKm = Math.max(15, haversineKm(origin.centroid, destination.centroid));
  const effectiveRouteKm = straightLineKm * infra.routeFactor;
  const isCrossIsland = origin.islandGroup !== destination.islandGroup;

  // Capex scales sublinearly with distance (economies of scale on long sea routes)
  const distanceUnits = Math.pow(effectiveRouteKm / 100, 0.86);
  const crossIslandFactor = isCrossIsland ? 1.18 : 1.0;
  const estimatedCapexTrillionRp = Number(
    (
      infra.baseFixedCostTrillion +
      distanceUnits * infra.costPer100KmTrillion * crossIslandFactor
    ).toFixed(2),
  );

  const originConn = getMetricValue(origin, 'konektivitas', year) || 60;
  const destConn = getMetricValue(destination, 'konektivitas', year) || 60;
  const originPdrb = getMetricValue(origin, 'pdrb_per_kapita', year) || 60;
  const destPdrb = getMetricValue(destination, 'pdrb_per_kapita', year) || 60;
  const originIpm = getMetricValue(origin, 'ipm', year) || 72;
  const destIpm = getMetricValue(destination, 'ipm', year) || 72;

  const avgConnGap = clamp((94 - (originConn + destConn) / 2) / 60, 0.15, 1.0);
  const infraBoost =
    spec.infraType === 'tol-laut'
      ? { costCut: 26, timeCut: 34, pdrbScale: 1.05, ipmScale: 0.95 }
      : spec.infraType === 'serat-optik'
        ? { costCut: 14, timeCut: 42, pdrbScale: 0.92, ipmScale: 1.38 }
        : spec.infraType === 'hilirisasi'
          ? { costCut: 19, timeCut: 28, pdrbScale: 1.48, ipmScale: 0.85 }
          : { costCut: 24, timeCut: 46, pdrbScale: 1.12, ipmScale: 1.25 };

  const logisticsCostCutPct = Number(
    clamp(infraBoost.costCut * (0.65 + avgConnGap * 0.55), 6, 44).toFixed(1),
  );
  const leadTimeCutPct = Number(
    clamp(infraBoost.timeCut * (0.62 + avgConnGap * 0.48), 10, 58).toFixed(1),
  );

  // Gravity-style complementarity: connecting a stronger hub to a lagging region yields stronger catch-up uplift!
  const economicComplementarity = clamp(
    Math.log10(Math.max(originPdrb, destPdrb) / Math.max(12, Math.min(originPdrb, destPdrb)) + 1.2) + 0.55,
    0.7,
    1.55,
  );

  const originGap = clamp((92 - originConn) / 55, 0.25, 1.15);
  const destGap = clamp((92 - destConn) / 55, 0.25, 1.15);

  const originPdrbGainPct = Number(
    clamp(3.2 * infraBoost.pdrbScale * originGap * economicComplementarity, 1.2, 16.5).toFixed(2),
  );
  const destPdrbGainPct = Number(
    clamp(3.6 * infraBoost.pdrbScale * destGap * economicComplementarity, 1.4, 18.5).toFixed(2),
  );

  const originIpmGain = Number(
    clamp((0.55 + (86 - originIpm) / 28) * infraBoost.ipmScale, 0.25, 3.2).toFixed(2),
  );
  const destIpmGain = Number(
    clamp((0.55 + (86 - destIpm) / 28) * infraBoost.ipmScale, 0.25, 3.4).toFixed(2),
  );

  // Find intermediate transit regions within 120km buffer of corridor segment
  const transitCandidates: CorridorBeneficiary[] = [];
  for (const rec of records) {
    if (rec.bpsCode === origin.bpsCode || rec.bpsCode === destination.bpsCode) continue;
    const dist = pointToSegmentDistanceKm(rec.centroid, origin.centroid, destination.centroid);
    if (dist <= 125) {
      const proximity = clamp(1 - dist / 135, 0.15, 1);
      const recConn = getMetricValue(rec, 'konektivitas', year) || 60;
      const gap = clamp((90 - recConn) / 60, 0.2, 1);
      transitCandidates.push({
        bpsCode: rec.bpsCode,
        name: rec.name,
        provinceName: rec.provinceName,
        islandGroup: rec.islandGroup,
        role: 'transit',
        distanceToLineKm: Math.round(dist),
        projectedPdrbGainPct: Number(
          clamp(proximity * 4.4 * infraBoost.pdrbScale * (0.5 + gap * 0.6), 0.5, 9.5).toFixed(2),
        ),
        projectedIpmGain: Number(
          clamp(proximity * 0.95 * infraBoost.ipmScale, 0.15, 1.9).toFixed(2),
        ),
        projectedConnGain: Number(clamp(proximity * 9.5, 1.5, 12).toFixed(1)),
      });
    }
  }
  transitCandidates.sort((a, b) => a.distanceToLineKm - b.distanceToLineKm);

  const beneficiaries: CorridorBeneficiary[] = [
    {
      bpsCode: origin.bpsCode,
      name: origin.name,
      provinceName: origin.provinceName,
      islandGroup: origin.islandGroup,
      role: 'origin',
      distanceToLineKm: 0,
      projectedPdrbGainPct: originPdrbGainPct,
      projectedIpmGain: originIpmGain,
      projectedConnGain: Number(clamp(6.5 + originGap * 8, 4, 18).toFixed(1)),
    },
    {
      bpsCode: destination.bpsCode,
      name: destination.name,
      provinceName: destination.provinceName,
      islandGroup: destination.islandGroup,
      role: 'destination',
      distanceToLineKm: 0,
      projectedPdrbGainPct: destPdrbGainPct,
      projectedIpmGain: destIpmGain,
      projectedConnGain: Number(clamp(7.2 + destGap * 8.5, 4.5, 19.5).toFixed(1)),
    },
    ...transitCandidates.slice(0, 12),
  ];

  // Benefit-Cost Ratio (5-year discounted socio-economic return / Capex)
  const totalBenefitUnits =
    (originPdrbGainPct + destPdrbGainPct) * 1.15 +
    (originIpmGain + destIpmGain) * 3.4 +
    Math.min(10, transitCandidates.length) * 1.25;
  const benefitCostRatio = Number(
    clamp(totalBenefitUnits / Math.max(2.5, estimatedCapexTrillionRp * 0.72), 0.65, 4.8).toFixed(2),
  );

  const avgIpmGain = Number(((originIpmGain + destIpmGain) / 2).toFixed(2));
  let strategicVerdict = 'Layak secara ekonomi — memberikan dorongan logistik moderat.';
  if (benefitCostRatio >= 2.2) {
    strategicVerdict =
      'Prioritas Strategis Tinggi — rasio manfaat-biaya kuat dengan limpahan lintas kabupaten.';
  } else if (benefitCostRatio >= 1.4) {
    strategicVerdict =
      'Sangat Layak — efektif memangkas biaya angkut sekaligus membuka akses pasar daerah tertinggal.';
  } else if (benefitCostRatio < 1.0) {
    strategicVerdict =
      'Proyek Perintis (PSO) — manfaat sosial-pemerataan tinggi namun butuh skema subsidi negara.';
  }

  return {
    spec,
    origin,
    destination,
    infra,
    straightLineKm: Math.round(straightLineKm),
    effectiveRouteKm: Math.round(effectiveRouteKm),
    estimatedCapexTrillionRp,
    logisticsCostCutPct,
    leadTimeCutPct,
    originPdrbGainPct,
    destPdrbGainPct,
    avgIpmGain,
    benefitCostRatio,
    transitRegionCount: transitCandidates.length,
    beneficiaries,
    strategicVerdict,
  };
}
