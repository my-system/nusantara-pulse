import type { IslandGroup, RegionRecord } from '../types/telemetry';
import { applyBpsSnapshotInPlace, type BpsTelemetrySnapshot } from '../engine/bpsAdapter';
import bpsOfficialSnapshotRaw from './bpsOfficialSnapshot.json';

interface ProvinceSeedInput {
  bpsCode: string;
  name: string;
  islandGroup: IslandGroup;
  centroid: [number, number]; // [lng, lat]
  // 2025 baseline values
  pdrb: number; // Jt Rp
  ipm: number; // 0-100
  kemiskinan: number; // %
  konektivitas: number; // 0-100
  internet: number; // %
  nonMigas: number; // %
  pengeluaran: number; // Jt Rp
  risiko: number; // 0-240
  growthBias: number; // annual PDRB growth multiplier
}

const PROVINCE_INPUTS: ProvinceSeedInput[] = [
  // SUMATERA (10)
  { bpsCode: '1100', name: 'Aceh', islandGroup: 'Sumatera', centroid: [96.74, 4.37], pdrb: 44.8, ipm: 75.38, kemiskinan: 13.85, konektivitas: 61.4, internet: 83.6, nonMigas: 88.2, pengeluaran: 10.62, risiko: 148.2, growthBias: 1.041 },
  { bpsCode: '1200', name: 'Sumatera Utara', islandGroup: 'Sumatera', centroid: [99.14, 2.11], pdrb: 72.6, ipm: 75.94, kemiskinan: 7.72, konektivitas: 74.8, internet: 89.4, nonMigas: 95.4, pengeluaran: 11.78, risiko: 139.6, growthBias: 1.053 },
  { bpsCode: '1300', name: 'Sumatera Barat', islandGroup: 'Sumatera', centroid: [100.41, -0.74], pdrb: 58.4, ipm: 76.42, kemiskinan: 5.78, konektivitas: 69.2, internet: 88.1, nonMigas: 94.8, pengeluaran: 11.64, risiko: 161.5, growthBias: 1.047 },
  { bpsCode: '1400', name: 'Riau', islandGroup: 'Sumatera', centroid: [101.71, 0.51], pdrb: 164.2, ipm: 75.65, kemiskinan: 6.45, konektivitas: 71.5, internet: 89.8, nonMigas: 74.1, pengeluaran: 12.14, risiko: 134.8, growthBias: 1.049 },
  { bpsCode: '1500', name: 'Jambi', islandGroup: 'Sumatera', centroid: [102.72, -1.61], pdrb: 86.5, ipm: 74.36, kemiskinan: 7.12, konektivitas: 66.8, internet: 86.5, nonMigas: 79.4, pengeluaran: 11.42, risiko: 126.4, growthBias: 1.048 },
  { bpsCode: '1600', name: 'Sumatera Selatan', islandGroup: 'Sumatera', centroid: [103.92, -3.19], pdrb: 76.9, ipm: 73.84, kemiskinan: 10.68, konektivitas: 70.6, internet: 87.2, nonMigas: 76.8, pengeluaran: 11.55, risiko: 131.2, growthBias: 1.052 },
  { bpsCode: '1700', name: 'Bengkulu', islandGroup: 'Sumatera', centroid: [102.27, -3.58], pdrb: 49.4, ipm: 74.88, kemiskinan: 13.15, konektivitas: 58.9, internet: 84.1, nonMigas: 91.6, pengeluaran: 11.28, risiko: 158.9, growthBias: 1.044 },
  { bpsCode: '1800', name: 'Lampung', islandGroup: 'Sumatera', centroid: [105.05, -4.85], pdrb: 51.8, ipm: 73.12, kemiskinan: 10.42, konektivitas: 73.4, internet: 88.0, nonMigas: 93.7, pengeluaran: 10.95, risiko: 138.7, growthBias: 1.049 },
  { bpsCode: '1900', name: 'Kep. Bangka Belitung', islandGroup: 'Sumatera', centroid: [106.44, -2.41], pdrb: 72.1, ipm: 74.62, kemiskinan: 4.52, konektivitas: 67.3, internet: 89.2, nonMigas: 84.5, pengeluaran: 13.52, risiko: 112.4, growthBias: 1.042 },
  { bpsCode: '2100', name: 'Kepulauan Riau', islandGroup: 'Sumatera', centroid: [104.52, 0.92], pdrb: 162.8, ipm: 79.88, kemiskinan: 5.21, konektivitas: 84.6, internet: 95.8, nonMigas: 87.4, pengeluaran: 15.18, risiko: 108.6, growthBias: 1.056 },

  // JAWA (6)
  { bpsCode: '3100', name: 'DKI Jakarta', islandGroup: 'Jawa', centroid: [106.84, -6.21], pdrb: 342.6, ipm: 84.15, kemiskinan: 4.18, konektivitas: 96.4, internet: 99.4, nonMigas: 99.6, pengeluaran: 19.95, risiko: 118.2, growthBias: 1.054 },
  { bpsCode: '3200', name: 'Jawa Barat', islandGroup: 'Jawa', centroid: [107.61, -6.92], pdrb: 56.2, ipm: 74.92, kemiskinan: 7.31, konektivitas: 88.5, internet: 95.2, nonMigas: 97.1, pengeluaran: 12.16, risiko: 152.4, growthBias: 1.052 },
  { bpsCode: '3300', name: 'Jawa Tengah', islandGroup: 'Jawa', centroid: [110.14, -7.15], pdrb: 48.9, ipm: 73.88, kemiskinan: 10.18, konektivitas: 86.2, internet: 93.8, nonMigas: 96.8, pengeluaran: 12.12, risiko: 141.3, growthBias: 1.051 },
  { bpsCode: '3400', name: 'DI Yogyakarta', islandGroup: 'Jawa', centroid: [110.42, -7.87], pdrb: 51.4, ipm: 81.62, kemiskinan: 10.52, konektivitas: 87.1, internet: 96.4, nonMigas: 99.1, pengeluaran: 15.22, risiko: 146.8, growthBias: 1.052 },
  { bpsCode: '3500', name: 'Jawa Timur', islandGroup: 'Jawa', centroid: [112.63, -7.54], pdrb: 76.4, ipm: 75.35, kemiskinan: 9.58, konektivitas: 90.4, internet: 94.6, nonMigas: 94.9, pengeluaran: 12.74, risiko: 136.5, growthBias: 1.053 },
  { bpsCode: '3600', name: 'Banten', islandGroup: 'Jawa', centroid: [106.12, -6.41], pdrb: 69.8, ipm: 76.35, kemiskinan: 5.74, konektivitas: 89.2, internet: 95.6, nonMigas: 98.7, pengeluaran: 12.88, risiko: 149.7, growthBias: 1.051 },

  // BALI-NUSRA (3)
  { bpsCode: '5100', name: 'Bali', islandGroup: 'Bali-Nusra', centroid: [115.19, -8.41], pdrb: 66.8, ipm: 78.64, kemiskinan: 3.92, konektivitas: 85.8, internet: 96.2, nonMigas: 98.9, pengeluaran: 14.84, risiko: 138.4, growthBias: 1.059 },
  { bpsCode: '5200', name: 'Nusa Tenggara Barat', islandGroup: 'Bali-Nusra', centroid: [117.36, -8.65], pdrb: 33.4, ipm: 73.11, kemiskinan: 12.68, konektivitas: 64.5, internet: 84.8, nonMigas: 78.6, pengeluaran: 11.14, risiko: 147.6, growthBias: 1.046 },
  { bpsCode: '5300', name: 'Nusa Tenggara Timur', islandGroup: 'Bali-Nusra', centroid: [121.48, -8.92], pdrb: 24.6, ipm: 69.14, kemiskinan: 19.12, konektivitas: 48.2, internet: 71.4, nonMigas: 94.2, pengeluaran: 8.34, risiko: 154.2, growthBias: 1.038 },

  // KALIMANTAN (5)
  { bpsCode: '6100', name: 'Kalimantan Barat', islandGroup: 'Kalimantan', centroid: [110.95, 0.13], pdrb: 51.8, ipm: 71.18, kemiskinan: 6.18, konektivitas: 60.8, internet: 82.4, nonMigas: 89.5, pengeluaran: 10.12, risiko: 124.5, growthBias: 1.048 },
  { bpsCode: '6200', name: 'Kalimantan Tengah', islandGroup: 'Kalimantan', centroid: [113.92, -1.68], pdrb: 82.4, ipm: 74.28, kemiskinan: 5.08, konektivitas: 59.6, internet: 83.2, nonMigas: 83.4, pengeluaran: 11.86, risiko: 129.8, growthBias: 1.051 },
  { bpsCode: '6300', name: 'Kalimantan Selatan', islandGroup: 'Kalimantan', centroid: [115.44, -2.98], pdrb: 68.5, ipm: 75.18, kemiskinan: 4.05, konektivitas: 71.9, internet: 89.6, nonMigas: 71.8, pengeluaran: 12.92, risiko: 121.6, growthBias: 1.049 },
  { bpsCode: '6400', name: 'Kalimantan Timur', islandGroup: 'Kalimantan', centroid: [116.42, 0.54], pdrb: 224.8, ipm: 78.79, kemiskinan: 5.68, konektivitas: 73.6, internet: 92.4, nonMigas: 51.2, pengeluaran: 13.74, risiko: 118.4, growthBias: 1.064 },
  { bpsCode: '6500', name: 'Kalimantan Utara', islandGroup: 'Kalimantan', centroid: [116.21, 3.07], pdrb: 206.4, ipm: 73.42, kemiskinan: 6.12, konektivitas: 52.4, internet: 80.6, nonMigas: 58.6, pengeluaran: 10.28, risiko: 119.2, growthBias: 1.058 },

  // SULAWESI (6)
  { bpsCode: '7100', name: 'Sulawesi Utara', islandGroup: 'Sulawesi', centroid: [124.65, 1.08], pdrb: 68.2, ipm: 75.68, kemiskinan: 7.12, konektivitas: 72.8, internet: 89.2, nonMigas: 93.4, pengeluaran: 11.74, risiko: 159.4, growthBias: 1.053 },
  { bpsCode: '7200', name: 'Sulawesi Tengah', islandGroup: 'Sulawesi', centroid: [120.82, -1.28], pdrb: 126.4, ipm: 72.24, kemiskinan: 11.48, konektivitas: 54.8, internet: 79.5, nonMigas: 61.5, pengeluaran: 10.18, risiko: 168.2, growthBias: 1.098 },
  { bpsCode: '7300', name: 'Sulawesi Selatan', islandGroup: 'Sulawesi', centroid: [119.95, -4.14], pdrb: 74.6, ipm: 75.18, kemiskinan: 7.92, konektivitas: 78.9, internet: 90.4, nonMigas: 93.2, pengeluaran: 12.06, risiko: 142.8, growthBias: 1.054 },
  { bpsCode: '7400', name: 'Sulawesi Tenggara', islandGroup: 'Sulawesi', centroid: [122.14, -4.18], pdrb: 69.8, ipm: 73.62, kemiskinan: 10.86, konektivitas: 57.6, internet: 81.8, nonMigas: 74.2, pengeluaran: 10.42, risiko: 151.6, growthBias: 1.059 },
  { bpsCode: '7500', name: 'Gorontalo', islandGroup: 'Sulawesi', centroid: [122.45, 0.71], pdrb: 44.6, ipm: 72.02, kemiskinan: 14.12, konektivitas: 58.2, internet: 82.6, nonMigas: 96.4, pengeluaran: 11.08, risiko: 154.8, growthBias: 1.045 },
  { bpsCode: '7600', name: 'Sulawesi Barat', islandGroup: 'Sulawesi', centroid: [119.24, -2.68], pdrb: 42.1, ipm: 70.45, kemiskinan: 10.95, konektivitas: 52.8, internet: 77.9, nonMigas: 95.8, pengeluaran: 9.74, risiko: 163.5, growthBias: 1.044 },

  // MALUKU-PAPUA (8 — termasuk 4 DOB Papua)
  { bpsCode: '8100', name: 'Maluku', islandGroup: 'Maluku-Papua', centroid: [129.42, -3.24], pdrb: 32.8, ipm: 73.41, kemiskinan: 15.64, konektivitas: 46.8, internet: 74.2, nonMigas: 93.6, pengeluaran: 9.48, risiko: 171.2, growthBias: 1.047 },
  { bpsCode: '8200', name: 'Maluku Utara', islandGroup: 'Maluku-Papua', centroid: [127.85, 0.85], pdrb: 76.2, ipm: 71.84, kemiskinan: 6.18, konektivitas: 45.4, internet: 73.8, nonMigas: 62.4, pengeluaran: 8.92, risiko: 166.8, growthBias: 1.132 },
  { bpsCode: '9100', name: 'Papua', islandGroup: 'Maluku-Papua', centroid: [139.55, -2.62], pdrb: 82.5, ipm: 73.84, kemiskinan: 16.84, konektivitas: 47.6, internet: 72.4, nonMigas: 89.2, pengeluaran: 10.24, risiko: 158.4, growthBias: 1.048 },
  { bpsCode: '9200', name: 'Papua Barat', islandGroup: 'Maluku-Papua', centroid: [133.42, -2.42], pdrb: 118.4, ipm: 67.69, kemiskinan: 20.68, konektivitas: 44.2, internet: 68.6, nonMigas: 59.4, pengeluaran: 8.76, risiko: 156.2, growthBias: 1.055 },
  { bpsCode: '9300', name: 'Papua Selatan', islandGroup: 'Maluku-Papua', centroid: [139.65, -7.24], pdrb: 61.4, ipm: 68.86, kemiskinan: 17.12, konektivitas: 38.6, internet: 61.8, nonMigas: 86.4, pengeluaran: 8.85, risiko: 149.5, growthBias: 1.046 },
  { bpsCode: '9400', name: 'Papua Tengah', islandGroup: 'Maluku-Papua', centroid: [136.55, -3.72], pdrb: 142.8, ipm: 60.44, kemiskinan: 29.18, konektivitas: 34.8, internet: 54.2, nonMigas: 38.2, pengeluaran: 7.42, risiko: 162.8, growthBias: 1.062 },
  { bpsCode: '9500', name: 'Papua Pegunungan', islandGroup: 'Maluku-Papua', centroid: [139.25, -4.15], pdrb: 21.8, ipm: 54.43, kemiskinan: 32.45, konektivitas: 24.6, internet: 38.4, nonMigas: 94.8, pengeluaran: 5.84, risiko: 169.4, growthBias: 1.031 },
  { bpsCode: '9600', name: 'Papua Barat Daya', islandGroup: 'Maluku-Papua', centroid: [131.65, -1.12], pdrb: 64.2, ipm: 69.42, kemiskinan: 17.85, konektivitas: 49.5, internet: 73.5, nonMigas: 84.6, pengeluaran: 9.18, risiko: 154.6, growthBias: 1.049 },
];

function roundTo(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

function buildMetricsByYear(p: ProvinceSeedInput): Record<number, Record<string, number>> {
  const years = [2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030];
  const result: Record<number, Record<string, number>> = {};

  for (const year of years) {
    if (year <= 2025) {
      const dt = 2025 - year; // 3, 2, 1, 0
      const pdrbFactor = Math.pow(1 / p.growthBias, dt);
      const ipmDelta = dt * 0.56;
      const povertyDelta = dt * (p.kemiskinan > 15 ? 0.55 : 0.28);
      const connDelta = dt * (p.konektivitas < 55 ? 1.85 : 1.15);
      const inetDelta = dt * (p.internet < 75 ? 2.4 : 1.05);
      const nonMigasDelta = dt * (p.nonMigas < 70 ? 0.85 : -0.15);
      const expFactor = Math.pow(0.968, dt);
      const riskDelta = dt * 1.45;

      result[year] = {
        pdrb_per_kapita: roundTo(Math.max(12, p.pdrb * pdrbFactor), 1),
        ipm: roundTo(Math.min(99, Math.max(45, p.ipm - ipmDelta)), 2),
        kemiskinan: roundTo(Math.min(48, Math.max(1.5, p.kemiskinan + povertyDelta)), 2),
        konektivitas: roundTo(Math.min(99, Math.max(15, p.konektivitas - connDelta)), 1),
        internet_listrik: roundTo(Math.min(99.9, Math.max(25, p.internet - inetDelta)), 1),
        pdrb_non_migas: roundTo(Math.min(99.8, Math.max(28, p.nonMigas + nonMigasDelta)), 1),
        pengeluaran_kapita: roundTo(Math.max(4.2, p.pengeluaran * expFactor), 2),
        risiko_bencana: roundTo(Math.min(235, Math.max(65, p.risiko + riskDelta)), 1),
      };
    } else {
      // Deterministic medium-term 2026-2030 projection (RPJMN / Bappenas convergence trajectory)
      const dtProj = year - 2025; // 1, 2, 3, 4, 5
      const projGrowthRate = 1 + (p.growthBias - 1) * 0.92;
      const pdrbFactor = Math.pow(projGrowthRate, dtProj);
      const ipmCatchupRate = 0.44 + Math.max(0, 86 - p.ipm) * 0.016;
      const ipmDelta = dtProj * ipmCatchupRate;
      const povertyReduction = dtProj * (p.kemiskinan > 15 ? 0.62 : 0.26);
      const connGain = dtProj * (p.konektivitas < 60 ? 2.15 : 1.05);
      const inetGain = dtProj * (p.internet < 80 ? 2.6 : 0.65);
      const nonMigasGain = dtProj * (p.nonMigas < 75 ? 1.1 : 0.22);
      const expFactor = Math.pow(1.031, dtProj);
      const riskReduction = dtProj * 1.35;

      result[year] = {
        pdrb_per_kapita: roundTo(Math.max(12, p.pdrb * pdrbFactor), 1),
        ipm: roundTo(Math.min(93.5, Math.max(45, p.ipm + ipmDelta)), 2),
        kemiskinan: roundTo(Math.min(48, Math.max(1.5, p.kemiskinan - povertyReduction)), 2),
        konektivitas: roundTo(Math.min(99, Math.max(15, p.konektivitas + connGain)), 1),
        internet_listrik: roundTo(Math.min(99.9, Math.max(25, p.internet + inetGain)), 1),
        pdrb_non_migas: roundTo(Math.min(99.8, Math.max(28, p.nonMigas + nonMigasGain)), 1),
        pengeluaran_kapita: roundTo(Math.max(4.2, p.pengeluaran * expFactor), 2),
        risiko_bencana: roundTo(Math.min(235, Math.max(60, p.risiko - riskReduction)), 1),
      };
    }
  }

  return result;
}

export const PROVINCES_DATA: RegionRecord[] = PROVINCE_INPUTS.map((p) => ({
  bpsCode: p.bpsCode,
  name: p.name,
  provinceCode: p.bpsCode,
  provinceName: p.name,
  islandGroup: p.islandGroup,
  level: 'province',
  centroid: p.centroid,
  metricsByYear: buildMetricsByYear(p),
}));

const BPS_SNAPSHOT = bpsOfficialSnapshotRaw as unknown as BpsTelemetrySnapshot;
applyBpsSnapshotInPlace(PROVINCES_DATA, [], BPS_SNAPSHOT);

export const PROVINCE_BY_CODE: Record<string, RegionRecord> = Object.fromEntries(
  PROVINCES_DATA.map((p) => [p.bpsCode, p]),
);
