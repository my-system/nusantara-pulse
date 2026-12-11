import type { RegionRecord } from '../types/telemetry';
import { AVAILABLE_YEARS, formatMetricValue, getIndicator } from '../data/indicators';
import { getMetricValue } from './analyticsEngine';
import {
  LISA_CLUSTER_META,
  computeSpatialSpilloverAnalysis,
  type LisaClusterCode,
} from './spatialSpilloverEngine';
import { runShockStressTest } from './shockStressTestEngine';
import {
  TRAJECTORY_META,
  calculateCatchUpTimeline,
  computeConvergenceRadar,
  type ConvergenceTrajectoryClass,
} from './convergenceRadarEngine';

export type BriefAudienceTone = 'pemda' | 'investor' | 'akademik';

export interface PolicyBriefPriority {
  number: string;
  title: string;
  rationale: string;
  targetKpi: string;
  estimatedBudgetBand: string;
  horizon: string;
}

export interface PolicyBriefMetricRow {
  metricId: string;
  label: string;
  unit: string;
  value2022: number;
  value2025: number;
  value2030: number;
  nationalMedian2025: number;
  statusNote: string;
}

export interface ExecutivePolicyBrief {
  generatedDateIso: string;
  documentId: string;
  audience: BriefAudienceTone;
  region: RegionRecord;
  executiveHeadline: string;
  executiveSummary: string;
  lisaCluster: LisaClusterCode;
  lisaLabel: string;
  neighborPdrbMean: number;
  resilienceScore: number;
  topRiskScenarioLabel: string;
  topRiskPdrbDeltaPct: number;
  trajectoryClass: ConvergenceTrajectoryClass;
  trajectoryLabel: string;
  catchUpPdrbYear: number | null;
  catchUpIpmYear: number | null;
  catchUpVerdict: string;
  metricsTable: PolicyBriefMetricRow[];
  trendSeries: Array<{ year: number; pdrb: number; ipm: number }>;
  priorities: PolicyBriefPriority[];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

export function generateExecutivePolicyBrief(
  records: RegionRecord[],
  regionCode: string,
  audience: BriefAudienceTone = 'pemda',
): ExecutivePolicyBrief | null {
  const region = records.find((r) => r.bpsCode === regionCode);
  if (!region) return null;

  // Cross-engine synthesis
  const spillover = computeSpatialSpilloverAnalysis(records, 'pdrb_per_kapita', 2025);
  const lisaNode = spillover.nodes.find((n) => n.bpsCode === regionCode);
  const lisaCluster: LisaClusterCode = lisaNode?.cluster ?? 'LL';
  const lisaLabel = LISA_CLUSTER_META[lisaCluster].label;
  const neighborPdrbMean = Number((lisaNode?.spatialLagValue ?? spillover.median).toFixed(1));

  // Stress-test across commodity & port disruption to find dominant vulnerability
  const commodityShock = runShockStressTest(records, 'commodity-crash', { year: 2025, intensity: 1.0 });
  const portShock = runShockStressTest(records, 'port-disruption', { year: 2025, intensity: 1.0 });
  const commReg = commodityShock.regions.find((r) => r.bpsCode === regionCode);
  const portReg = portShock.regions.find((r) => r.bpsCode === regionCode);

  const commHit = commReg?.totalPdrbDeltaPct ?? -4;
  const portHit = portReg?.totalPdrbDeltaPct ?? -4;
  const worstIsCommodity = commHit < portHit;
  const topRiskScenarioLabel = worstIsCommodity
    ? 'Anjloknya Harga Komoditas Global (-40%)'
    : 'Gangguan Pelabuhan Utama & Logistik Laut';
  const topRiskPdrbDeltaPct = worstIsCommodity ? commHit : portHit;
  const resilienceScore = Number((commReg?.resilienceScore ?? 65).toFixed(1));

  // 2045 Convergence analysis
  const radar = computeConvergenceRadar(records);
  const profile = radar.profiles.find((p) => p.bpsCode === regionCode);
  const trajectoryClass: ConvergenceTrajectoryClass = profile?.trajectory ?? 'steady-climber';
  const trajectoryLabel = TRAJECTORY_META[trajectoryClass].label;
  const catchUp = profile
    ? calculateCatchUpTimeline(profile, radar.profiles, 'emas-2045')
    : null;

  // Core 6 metrics table
  const coreIds = [
    'pdrb_per_kapita',
    'ipm',
    'kemiskinan',
    'konektivitas',
    'internet_listrik',
    'pdrb_non_migas',
  ];
  const metricsTable: PolicyBriefMetricRow[] = coreIds.map((id) => {
    const ind = getIndicator(id);
    const v22 = getMetricValue(region, id, 2022) || 0;
    const v25 = getMetricValue(region, id, 2025) || 0;
    const v30 = getMetricValue(region, id, 2030) || 0;
    const med = median(
      records.map((r) => getMetricValue(r, id, 2025)).filter((v) => Number.isFinite(v)),
    );
    const isBetter =
      ind.polarity === 'lower-is-better' ? v25 <= med : v25 >= med;
    return {
      metricId: id,
      label: ind.label,
      unit: ind.unit,
      value2022: Number(v22.toFixed(ind.decimals)),
      value2025: Number(v25.toFixed(ind.decimals)),
      value2030: Number(v30.toFixed(ind.decimals)),
      nationalMedian2025: Number(med.toFixed(ind.decimals)),
      statusNote: isBetter ? 'Di atas median nasional' : 'Perlu akselerasi',
    };
  });

  const pdrb25 = getMetricValue(region, 'pdrb_per_kapita', 2025) || 0;
  const ipm25 = getMetricValue(region, 'ipm', 2025) || 0;
  const pov25 = getMetricValue(region, 'kemiskinan', 2025) || 0;
  const conn25 = getMetricValue(region, 'konektivitas', 2025) || 0;
  const nonMigas25 = getMetricValue(region, 'pdrb_non_migas', 2025) || 75;

  // Tailored Executive Headline & Summary by Audience Tone
  const audiencePrefix =
    audience === 'investor'
      ? `Prospektus Peluang & Risiko Regional: ${region.name}`
      : audience === 'akademik'
        ? `Kajian Ekonometrika Spasial & Konvergensi: ${region.name}`
        : `Policy Brief Prioritas Pembangunan: ${region.name}`;

  const executiveSummary =
    audience === 'investor'
      ? `${region.name} (${region.provinceName}) mencatat PDRB per kapita Rp ${pdrb25.toFixed(1)} Jt dan IPM ${ipm25.toFixed(2)} pada 2025 dengan status spasial ${lisaLabel}. Skor ketahanan struktural berada pada ${resilienceScore}/100, sementara risiko makro terbesar berasal dari ${topRiskScenarioLabel} (dampak simulasi ${topRiskPdrbDeltaPct.toFixed(1)}% PDRB).`
      : audience === 'akademik'
        ? `Berdasarkan evaluasi 514 kabupaten/kota BPS 2022–2030, ${region.name} terklasifikasi pada klaster LISA ${lisaCluster} (rata-rata tetangga Rp ${neighborPdrbMean.toFixed(1)} Jt) dan lintasan konvergensi ${trajectoryLabel}. ${catchUp?.verdict ?? ''}`
        : `Sebagai bagian dari gugus ${region.islandGroup}, ${region.name} berada pada posisi strategis ${lisaLabel} dengan tingkat kemiskinan ${pov25.toFixed(2)}% dan konektivitas ${conn25.toFixed(1)}. Diperlukan sinkronisasi kebijakan 5 tahun untuk memperlebar limpahan ekonomi ke kabupaten sekitar sekaligus menjaga ketahanan (${resilienceScore}/100) dari guncangan eksternal.`;

  // 3 Data-Driven Policy Priorities
  const priorities: PolicyBriefPriority[] = [];

  if (nonMigas25 < 65 || lisaCluster === 'HL') {
    priorities.push({
      number: '01',
      title: 'Transformasi Enklave ke Rantai Pasok Lokal (Spillover Policy)',
      rationale: `Porsi ekonomi non-migas/tambang baru ${nonMigas25.toFixed(1)}% dengan kontras tajam terhadap rata-rata tetangga (Rp ${neighborPdrbMean.toFixed(1)} Jt). Diperlukan integrasi UMKM lokal, pelatihan vokasi, dan koridor logistik sub-regional.`,
      targetKpi: 'Naikkan porsi non-migas +8 pp & serap tenaga kerja lokal +15%',
      estimatedBudgetBand: 'Rp 2,5T – Rp 4,0T (Kemitraan APBD + Industri)',
      horizon: '2026–2029',
    });
  } else {
    priorities.push({
      number: '01',
      title: 'Penguatan Konektivitas Simpul Pelabuhan & Pasar Regional',
      rationale: `Indeks konektivitas saat ini ${conn25.toFixed(1)} menjadi tuas utama untuk menekan biaya angkut dan mengurangi eksposur dari ${topRiskScenarioLabel}.`,
      targetKpi: 'Tingkatkan konektivitas +10 poin & pangkas biaya logistik -18%',
      estimatedBudgetBand: 'Rp 1,8T – Rp 3,2T (DAK Fisik + Tol Laut)',
      horizon: '2026–2028',
    });
  }

  if (ipm25 < 75 || pov25 > 11) {
    priorities.push({
      number: '02',
      title: 'Akselerasi Modal Manusia (IPM) & Pengentasan Kemiskinan Terarah',
      rationale: `IPM ${ipm25.toFixed(2)} poin dan kemiskinan ${pov25.toFixed(2)}% membutuhkan belanja layanan dasar presisi pada pendidikan vokasi, puskesmas rujukan, dan akses internet sekolah.`,
      targetKpi: `Turunkan kemiskinan -2,0 pp & percepat IPM menuju 80+`,
      estimatedBudgetBand: 'Rp 1,2T – Rp 2,4T (Belanja Wajib SDM & Bansos Produktif)',
      horizon: '2026–2030',
    });
  } else {
    priorities.push({
      number: '02',
      title: 'Ekonomi Digital, Inovasi Jasa & Produktivitas Tenaga Kerja',
      rationale: `Dengan basis IPM kuat (${ipm25.toFixed(2)}), fokus kebijakan dapat bergeser ke hilirisasi jasa bernilai tinggi, pusat riset daerah, dan digitalisasi logistik UMKM.`,
      targetKpi: 'Pertumbuhan produktivitas sektor jasa & manufaktur +6,5%/tahun',
      estimatedBudgetBand: 'Rp 1,0T – Rp 2,0T (Insentif Fiskal & Ekosistem Digital)',
      horizon: '2026–2030',
    });
  }

  priorities.push({
    number: '03',
    title: 'Bantalan Ketahanan Fiskal & Mitigasi Guncangan Antarpulau',
    rationale: `Simulasi stress-test menunjukkan sensitivitas terhadap ${topRiskScenarioLabel} sebesar ${topRiskPdrbDeltaPct.toFixed(1)}% PDRB (skor ketahanan ${resilienceScore}/100).`,
    targetKpi: 'Tingkatkan skor ketahanan struktural ke ≥ 80/100 sebelum 2030',
    estimatedBudgetBand: 'Rp 0,8T – Rp 1,5T (Cadangan Stabilisasi & Infrastruktur Adaptif)',
    horizon: '2026–2029',
  });

  const trendSeries = AVAILABLE_YEARS.map((yr) => ({
    year: yr,
    pdrb: Number((getMetricValue(region, 'pdrb_per_kapita', yr) || 0).toFixed(1)),
    ipm: Number((getMetricValue(region, 'ipm', yr) || 0).toFixed(2)),
  }));

  return {
    generatedDateIso: '2026-12-08',
    documentId: `NP-BRIEF-${region.bpsCode}-${audience.toUpperCase()}`,
    audience,
    region,
    executiveHeadline: audiencePrefix,
    executiveSummary,
    lisaCluster,
    lisaLabel,
    neighborPdrbMean,
    resilienceScore,
    topRiskScenarioLabel,
    topRiskPdrbDeltaPct,
    trajectoryClass,
    trajectoryLabel,
    catchUpPdrbYear: catchUp?.pdrbCatchUpYear ?? null,
    catchUpIpmYear: catchUp?.ipmCatchUpYear ?? null,
    catchUpVerdict: catchUp?.verdict ?? '',
    metricsTable,
    trendSeries,
    priorities,
  };
}

export function formatPolicyBriefMarkdown(brief: ExecutivePolicyBrief): string {
  const lines: string[] = [
    `# ${brief.executiveHeadline}`,
    `> Dokumen ID: ${brief.documentId} | Wilayah: ${brief.region.name}, ${brief.region.provinceName} (${brief.region.islandGroup}) | Sumber: BPS 2022–2025 & Proyeksi 2026–2030`,
    '',
    '## 1. Ringkasan Eksekutif',
    brief.executiveSummary,
    '',
    '## 2. Diagnosis Lintas-Engine',
    `- **Klaster Spasial LISA (PDRB):** ${brief.lisaLabel} (rata-rata 6 tetangga terdekat: Rp ${brief.neighborPdrbMean.toFixed(1)} Jt)`,
    `- **Ketahanan Struktural:** ${brief.resilienceScore}/100 (Risiko dominan: ${brief.topRiskScenarioLabel}, estimasi dampak ${brief.topRiskPdrbDeltaPct.toFixed(1)}% PDRB)`,
    `- **Lintasan Konvergensi 2045:** ${brief.trajectoryLabel} — ${brief.catchUpVerdict}`,
    '',
    '## 3. Matriks Indikator Utama (2022–2030)',
    '| Indikator | 2022 | 2025 | Proyeksi 2030 | Median Nasional 2025 | Status |',
    '|---|---:|---:|---:|---:|---|',
    ...brief.metricsTable.map((m) => {
      const ind = getIndicator(m.metricId);
      return `| ${m.label} (${m.unit}) | ${formatMetricValue(m.value2022, ind)} | ${formatMetricValue(m.value2025, ind)} | ${formatMetricValue(m.value2030, ind)} | ${formatMetricValue(m.nationalMedian2025, ind)} | ${m.statusNote} |`;
    }),
    '',
    '## 4. Tiga Prioritas Kebijakan 5 Tahun',
    ...brief.priorities.flatMap((p) => [
      `### ${p.number}. ${p.title} (${p.horizon})`,
      p.rationale,
      `- **Target KPI:** ${p.targetKpi}`,
      `- **Indikasi Anggaran:** ${p.estimatedBudgetBand}`,
      '',
    ]),
  ];
  return lines.join('\n');
}
