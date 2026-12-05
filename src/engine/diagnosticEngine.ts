import {
  CURATED_PLAYBOOK_BY_CODE,
  ENDOWMENT_META,
  PROBLEM_ARCHETYPE_META,
  getDefaultEndowmentsForRegion,
} from '../data/regionalEndowments';
import { computeRegionStats, getMetricValue } from './analyticsEngine';
import type {
  ActionRecommendation,
  ArchetypeDistributionItem,
  BottleneckDiagnosis,
  BottleneckSeverity,
  DiagnosticReport,
  EndowmentTag,
  ProblemArchetypeId,
} from '../types/diagnostics';
import type { RegionRecord, RegionStats } from '../types/telemetry';

export const DIAGNOSTIC_METHODOLOGY_DISCLAIMER =
  'Diagnosa ini dihasilkan oleh kerangka Growth Diagnostics (adaptasi Hausmann–Rodrik–Velasco) berbasis data makro BPS 2022–2025 dan indikator kalibrasi struktural. Hasilnya ditujukan sebagai radar prioritas awal dan eksplorasi kebijakan—bukan pengganti kajian kelayakan lapangan atau RPJMD resmi daerah.';

interface PopulationStatsBundle {
  pdrb: RegionStats;
  ipm: RegionStats;
  kemiskinan: RegionStats;
  konektivitas: RegionStats;
  internet: RegionStats;
  nonMigas: RegionStats;
  pengeluaran: RegionStats;
  risiko: RegionStats;
}

function buildPopulationStats(allRecords: RegionRecord[], year: number): PopulationStatsBundle {
  return {
    pdrb: computeRegionStats(allRecords, 'pdrb_per_kapita', year),
    ipm: computeRegionStats(allRecords, 'ipm', year),
    kemiskinan: computeRegionStats(allRecords, 'kemiskinan', year),
    konektivitas: computeRegionStats(allRecords, 'konektivitas', year),
    internet: computeRegionStats(allRecords, 'internet_listrik', year),
    nonMigas: computeRegionStats(allRecords, 'pdrb_non_migas', year),
    pengeluaran: computeRegionStats(allRecords, 'pengeluaran_kapita', year),
    risiko: computeRegionStats(allRecords, 'risiko_bencana', year),
  };
}

function zScore(value: number, stats: RegionStats): number {
  return stats.stdDev > 1e-9 ? (value - stats.mean) / stats.stdDev : 0;
}

function fmt(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return '0';
  return val.toFixed(decimals).replace('.', ',');
}

function fmtSignedZ(z: number): string {
  return `${z >= 0 ? '+' : ''}${z.toFixed(2)}σ`;
}

interface CandidateArchetype {
  archetypeId: ProblemArchetypeId;
  score: number;
  severity: BottleneckSeverity;
  triggerIndicators: string[];
  rootCauseNarrative: string;
  paradoxExplanation?: string;
}

/**
 * Layer 1: Deterministic HRV-inspired structural bottleneck classifier.
 */
function detectBottlenecks(
  record: RegionRecord,
  stats: PopulationStatsBundle,
  year: number,
): { primary: BottleneckDiagnosis; secondary?: BottleneckDiagnosis } {
  const pdrb = getMetricValue(record, 'pdrb_per_kapita', year);
  const ipm = getMetricValue(record, 'ipm', year);
  const pov = getMetricValue(record, 'kemiskinan', year);
  const conn = getMetricValue(record, 'konektivitas', year);
  const inet = getMetricValue(record, 'internet_listrik', year);
  const nonMigas = getMetricValue(record, 'pdrb_non_migas', year);
  const exp = getMetricValue(record, 'pengeluaran_kapita', year);
  const risk = getMetricValue(record, 'risiko_bencana', year);

  const zPdrb = zScore(pdrb, stats.pdrb);
  const zIpm = zScore(ipm, stats.ipm);
  const zPov = zScore(pov, stats.kemiskinan);
  const zConn = zScore(conn, stats.konektivitas);
  const zInet = zScore(inet, stats.internet);
  const zNonMigas = zScore(nonMigas, stats.nonMigas);
  const zRisk = zScore(risk, stats.risiko);

  const candidates: CandidateArchetype[] = [];

  // 1. Extractive Paradox: high PDRB/capita (Z > +0.85 or > Q3 * 1.35), but non-migas low or IPM/poverty/connectivity lagging
  const isHighPdrb = zPdrb > 0.85 || pdrb > q3Of(stats.pdrb) * 1.35;
  const hasSocialOrDiversificationLag =
    nonMigas < stats.nonMigas.q1 ||
    ipm < stats.ipm.median + 1.5 ||
    pov > stats.kemiskinan.median ||
    conn < stats.konektivitas.median;

  if (isHighPdrb && hasSocialOrDiversificationLag) {
    const gapScore =
      Math.max(0, zPdrb) * 1.15 +
      Math.max(0, -zNonMigas) * 0.95 +
      Math.max(0, -zIpm) * 0.7 +
      Math.max(0, zPov) * 0.65;
    const severity: BottleneckSeverity =
      zPdrb > 1.5 && (nonMigas < 72 || pov > stats.kemiskinan.median) ? 'kritis' : 'tinggi';

    candidates.push({
      archetypeId: 'extractive-paradox',
      score: 4.5 + gapScore,
      severity,
      triggerIndicators: [
        `PDRB/Kapita ${fmt(pdrb, 1)} Jt (${fmtSignedZ(zPdrb)})`,
        `Non-Migas ${fmt(nonMigas, 1)}% (Med ${fmt(stats.nonMigas.median, 1)}%)`,
        `IPM ${fmt(ipm, 2)} · Kemiskinan ${fmt(pov, 2)}%`,
      ],
      rootCauseNarrative: `${record.name} mencatat PDRB per kapita tinggi (${fmt(pdrb, 1)} Jt Rp, ${fmtSignedZ(zPdrb)}), tetapi porsi ekonomi non-ekstraktif hanya ${fmt(nonMigas, 1)}% dengan pengeluaran riil ${fmt(exp, 2)} Jt Rp/thn. Sumbatan utamanya bukan kurangnya output, melainkan lemahnya limpahan nilai tambah (linkage) sektor padat modal ke ekonomi rumah tangga lokal.`,
      paradoxExplanation: `Output PDRB korporasi (${fmt(pdrb, 1)} Jt/kap) tidak otomatis berkonversi menjadi penurunan kemiskinan (${fmt(pov, 2)}%) karena rantai pasok, konektivitas (${fmt(conn, 1)}), dan tenaga kerja lokal belum terintegrasi penuh.`,
    });
  }

  // 2. Basic Service Gap: IPM, internet/utility, and connectivity simultaneously in bottom quartile
  const lowIpm = ipm <= stats.ipm.q1;
  const lowInet = inet <= stats.internet.q1;
  const lowConn = conn <= stats.konektivitas.q1;
  if (lowIpm && (lowInet || lowConn) && (zIpm < -0.8 || pov >= stats.kemiskinan.q3)) {
    const severity: BottleneckSeverity =
      zIpm < -1.6 || (lowIpm && lowInet && lowConn) ? 'kritis' : 'tinggi';
    candidates.push({
      archetypeId: 'basic-service-gap',
      score: 4.2 + Math.max(0, -zIpm) * 1.2 + Math.max(0, -zInet) * 0.9 + Math.max(0, -zConn) * 0.8,
      severity,
      triggerIndicators: [
        `IPM ${fmt(ipm, 2)} (Q1 ${fmt(stats.ipm.q1, 2)})`,
        `Akses Internet ${fmt(inet, 1)}% (Q1 ${fmt(stats.internet.q1, 1)}%)`,
        `Kemiskinan ${fmt(pov, 2)}%`,
      ],
      rootCauseNarrative: `Kesenjangan layanan dasar bersifat simultan di ${record.name}: IPM (${fmt(ipm, 2)}), penetrasi internet/utilitas (${fmt(inet, 1)}%), dan konektivitas (${fmt(conn, 1)}) sama-sama tertahan di kuartil bawah nasional. Rendahnya modal manusia dan infrastruktur dasar saling mengunci produktivitas rumah tangga.`,
    });
  }

  // 3. Geography & Logistics Burden: poor connectivity/internet + high poverty or low purchasing power
  if ((conn < stats.konektivitas.q1 || zConn < -0.65) && (pov > stats.kemiskinan.median || exp < stats.pengeluaran.median)) {
    const severity: BottleneckSeverity = zConn < -1.25 && pov > stats.kemiskinan.q3 ? 'kritis' : 'tinggi';
    candidates.push({
      archetypeId: 'geography-logistics',
      score: 3.4 + Math.max(0, -zConn) * 1.15 + Math.max(0, zPov) * 0.85 + Math.max(0, -zInet) * 0.45,
      severity,
      triggerIndicators: [
        `Konektivitas ${fmt(conn, 1)} (${fmtSignedZ(zConn)})`,
        `Kemiskinan ${fmt(pov, 2)}% (Med ${fmt(stats.kemiskinan.median, 2)}%)`,
        `Pengeluaran ${fmt(exp, 2)} Jt/thn`,
      ],
      rootCauseNarrative: `Hambatan geografis dan biaya angkut menekan daya saing ${record.name}: indeks konektivitas logistik (${fmt(conn, 1)}) berada jauh di bawah median nasional (${fmt(stats.konektivitas.median, 1)}), sehingga harga input mahal dan komoditas rakyat kalah margin sebelum mencapai pasar regional.`,
    });
  }

  // 4. Disaster Fragility: IRBI in top quartile + connectivity/poverty vulnerability
  if (risk >= stats.risiko.q3 || zRisk > 0.85) {
    const vulnBoost = conn < stats.konektivitas.median ? 0.9 : 0.35;
    const severity: BottleneckSeverity = zRisk > 1.35 && conn < stats.konektivitas.median ? 'tinggi' : 'sedang';
    candidates.push({
      archetypeId: 'disaster-fragility',
      score: 2.9 + Math.max(0, zRisk) * 1.15 + vulnBoost,
      severity,
      triggerIndicators: [
        `Risiko Bencana IRBI ${fmt(risk, 1)} (${fmtSignedZ(zRisk)})`,
        `Konektivitas ${fmt(conn, 1)}`,
        `Kemiskinan ${fmt(pov, 2)}%`,
      ],
      rootCauseNarrative: `${record.name} menghadapi paparan multihazard tinggi (IRBI ${fmt(risk, 1)} vs median ${fmt(stats.risiko.median, 1)}). Tanpa infrastruktur jalan, irigasi, dan drainase tahan bencana, guncangan hidrometeorologi/geologi berulang langsung menggerus akumulasi aset UMKM dan memicu kemiskinan rentan.`,
    });
  }

  // 5. Underutilized Human Capital: IPM above median, but PDRB/capita below median
  if (ipm >= stats.ipm.median && pdrb < stats.pdrb.median) {
    const severity: BottleneckSeverity = zIpm > 0.7 && pdrb < stats.pdrb.q1 * 1.25 ? 'tinggi' : 'sedang';
    candidates.push({
      archetypeId: 'underutilized-hc',
      score: 3.1 + Math.max(0, zIpm) * 1.05 + Math.max(0, -zPdrb) * 0.9,
      severity,
      triggerIndicators: [
        `IPM ${fmt(ipm, 2)} (Med ${fmt(stats.ipm.median, 2)})`,
        `PDRB/Kapita ${fmt(pdrb, 1)} Jt (Med ${fmt(stats.pdrb.median, 1)} Jt)`,
        `Non-Migas ${fmt(nonMigas, 1)}%`,
      ],
      rootCauseNarrative: `Kualitas SDM ${record.name} sudah melampaui median nasional (IPM ${fmt(ipm, 2)}), tetapi output ekonomi per kapita (${fmt(pdrb, 1)} Jt Rp) belum mengimbangi potensi tersebut. Masalah utamanya adalah kurangnya sektor usaha formal bernilai tambah tinggi untuk menyerap angkatan kerja terdidik.`,
      paradoxExplanation: `Berbeda dari wilayah tertinggal, hambatan di ${record.name} bukan pada pendidikan dasar melainkan penciptaan lapangan kerja terampil dan ekspansi industri kreatif/jasa modern.`,
    });
  }

  // 6. Fiscal Dependency Proxy: low PDRB/capita + low diversification/expenditure base
  // (Uses cross-sectional fiscal capacity proxy from PDRB per capita, non-migas share & real expenditure)
  const fiscalCapacityProxy =
    (pdrb / Math.max(1, stats.pdrb.median)) * 0.5 +
    (exp / Math.max(1, stats.pengeluaran.median)) * 0.5;
  if (fiscalCapacityProxy < 0.82 && pdrb < stats.pdrb.median) {
    const severity: BottleneckSeverity = fiscalCapacityProxy < 0.65 ? 'tinggi' : 'sedang';
    candidates.push({
      archetypeId: 'fiscal-dependency',
      score: 2.7 + (0.85 - fiscalCapacityProxy) * 3.2 + Math.max(0, zPov) * 0.4,
      severity,
      triggerIndicators: [
        `PDRB/Kapita ${fmt(pdrb, 1)} Jt (${Math.round((pdrb / Math.max(1, stats.pdrb.median)) * 100)}% median)`,
        `Pengeluaran ${fmt(exp, 2)} Jt/thn`,
        `Kemiskinan ${fmt(pov, 2)}%`,
      ],
      rootCauseNarrative: `Basis ekonomi domestik ${record.name} masih relatif sempit (PDRB ${fmt(pdrb, 1)} Jt/kap; daya beli ${fmt(exp, 2)} Jt/thn), menandakan kapasitas PAD terbatas dan ketergantungan tinggi pada dana transfer pusat. Belanja pemerintah perlu digeser dari konsumtif ke pemicu sentra produksi unggulan.`,
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  if (candidates.length === 0) {
    const balancedMeta = PROBLEM_ARCHETYPE_META['balanced-growth'];
    return {
      primary: {
        archetypeId: 'balanced-growth',
        label: balancedMeta.label,
        shortLabel: balancedMeta.shortLabel,
        severity: 'rendah',
        triggerIndicators: [
          `PDRB/Kapita ${fmt(pdrb, 1)} Jt`,
          `IPM ${fmt(ipm, 2)}`,
          `Konektivitas ${fmt(conn, 1)}`,
        ],
        rootCauseNarrative: `${record.name} menunjukkan keseimbangan indikator makro di atas median nasional tanpa sumbatan layanan dasar akut (PDRB ${fmt(pdrb, 1)} Jt Rp, IPM ${fmt(ipm, 2)}, konektivitas ${fmt(conn, 1)}). Agenda utama adalah menjaga ketahanan iklim, produktivitas UMKM naik kelas, dan inovasi sektor jasa/manufaktur.`,
      },
    };
  }

  const toDiagnosis = (c: CandidateArchetype): BottleneckDiagnosis => {
    const meta = PROBLEM_ARCHETYPE_META[c.archetypeId];
    return {
      archetypeId: c.archetypeId,
      label: meta.label,
      shortLabel: meta.shortLabel,
      severity: c.severity,
      triggerIndicators: c.triggerIndicators,
      rootCauseNarrative: c.rootCauseNarrative,
      paradoxExplanation: c.paradoxExplanation,
    };
  };

  const primary = toDiagnosis(candidates[0]);
  const secondary = candidates[1] && candidates[1].score >= 3.2 ? toDiagnosis(candidates[1]) : undefined;
  return { primary, secondary };
}

function q3Of(st: RegionStats): number {
  return st.q3 > 0 ? st.q3 : st.median;
}

/**
 * Layer 2: Dual-Track Playbook Matrix mapping ProblemArchetype × EndowmentTag
 * to grounded Community/UMKM actions and Local Government Policy actions.
 */
function buildMatrixRecommendations(
  archetypeId: ProblemArchetypeId,
  endowments: EndowmentTag[],
  regionName: string,
): { community: ActionRecommendation[]; government: ActionRecommendation[] } {
  const primaryEnd = endowments[0] ?? 'lumbung-pangan';
  const secondaryEnd = endowments[1] ?? endowments[0] ?? 'ekonomi-kreatif';
  const endLabel1 = ENDOWMENT_META[primaryEnd].shortLabel;
  const endLabel2 = ENDOWMENT_META[secondaryEnd].shortLabel;

  const community: ActionRecommendation[] = [];
  const government: ActionRecommendation[] = [];

  switch (archetypeId) {
    case 'extractive-paradox':
      community.push(
        {
          id: `l2-${archetypeId}-c1`,
          track: 'masyarakat-umkm',
          title: `Koperasi Pemasok Rantai Pasok Lokal (${endLabel2})`,
          description: `Konsolidasikan pelaku UMKM ${regionName} di bidang ${endLabel2.toLowerCase()} untuk memenuhi standar pasok rutin pekerja dan perusahaan besar di koridor industri.`,
          horizon: 'quick-win',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { nonMigasDelta: 16, connectivityDelta: 10 },
        },
        {
          id: `l2-${archetypeId}-c2`,
          track: 'masyarakat-umkm',
          title: `Usaha Jasa Penunjang & Hilirisasi Non-Ekstraktif (${endLabel1})`,
          description: `Bangun bengkel teknik, logistik lokal, dan pengolahan turunan komoditas agar perputaran uang tetap tinggal di ekonomi rumah tangga lokal.`,
          horizon: 'struktural',
          linkedEndowment: primaryEnd,
          simulatorPreset: { nonMigasDelta: 20, internetDelta: 12 },
        },
      );
      government.push(
        {
          id: `l2-${archetypeId}-g1`,
          track: 'pemda-kebijakan',
          title: 'Skema Kemitraan Wajib Vendor Lokal & Vokasi Industri',
          description: `Arahkan DBH dan CSR korporasi di ${regionName} untuk sertifikasi tenaga kerja lokal serta pembiayaan infrastruktur akses desa penopang industri.`,
          horizon: 'struktural',
          linkedEndowment: primaryEnd,
          simulatorPreset: { nonMigasDelta: 24, connectivityDelta: 20, internetDelta: 16 },
        },
        {
          id: `l2-${archetypeId}-g2`,
          track: 'pemda-kebijakan',
          title: `Dana Diversifikasi Ekonomi Non-Tambang Berbasis ${endLabel2}`,
          description: `Siapkan insentif kawasan pengolahan non-migas dan pelabuhan/jalan produksi agar daerah tangguh saat siklus komoditas melandai.`,
          horizon: 'struktural',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { nonMigasDelta: 22, connectivityDelta: 16 },
        },
      );
      break;

    case 'basic-service-gap':
      community.push(
        {
          id: `l2-${archetypeId}-c1`,
          track: 'masyarakat-umkm',
          title: `Kelompok Produksi Komoditas Bernilai Tinggi per Kg (${endLabel1})`,
          description: `Fokuskan pengolahan pascapanen (pengeringan, sortasi mutu, pengemasan tahan lama) di ${regionName} agar produk rakyat tetap menguntungkan meski akses masih terbatas.`,
          horizon: 'quick-win',
          linkedEndowment: primaryEnd,
          simulatorPreset: { nonMigasDelta: 12, connectivityDelta: 15 },
        },
        {
          id: `l2-${archetypeId}-c2`,
          track: 'masyarakat-umkm',
          title: 'BUMDes Pengelola Listrik Mikro & Akses Internet Komunitas',
          description: `Kelola titik Wi-Fi desa, koperasi simpan pinjam mikro, dan kios pemasaran kolektif berbasis BUMDes.`,
          horizon: 'quick-win',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { internetDelta: 20, connectivityDelta: 14 },
        },
      );
      government.push(
        {
          id: `l2-${archetypeId}-g1`,
          track: 'pemda-kebijakan',
          title: 'Akselerasi Layanan Dasar Terpadu (IPM, Internet 4G/Satelit & Listrik)',
          description: `Konvergensikan DAK fisik pendidikan, kesehatan ibu-anak, dan titik internet puskesmas/sekolah di distrik tertinggal ${regionName}.`,
          horizon: 'struktural',
          linkedEndowment: primaryEnd,
          simulatorPreset: { internetDelta: 32, connectivityDelta: 30, disasterMitigationDelta: -12 },
        },
        {
          id: `l2-${archetypeId}-g2`,
          track: 'pemda-kebijakan',
          title: 'Jalan Penghubung Sentra Produksi & Subsidi Angkutan Perintis',
          description: `Buka keterisolasian desa produktif menuju pasar kecamatan agar disparitas harga bahan pokok dan biaya pendidikan turun.`,
          horizon: 'struktural',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { connectivityDelta: 34, nonMigasDelta: 14 },
        },
      );
      break;

    case 'geography-logistics':
      community.push(
        {
          id: `l2-${archetypeId}-c1`,
          track: 'masyarakat-umkm',
          title: `Konsolidasi Muatan & Pengolahan Ringkas (${endLabel1})`,
          description: `Gabungkan pengiriman hasil ${endLabel1.toLowerCase()} antar-kelompok tani/nelayan ${regionName} dan olah setengah jadi untuk memangkas volume angkut hingga 40%.`,
          horizon: 'quick-win',
          linkedEndowment: primaryEnd,
          simulatorPreset: { connectivityDelta: 16, nonMigasDelta: 14 },
        },
        {
          id: `l2-${archetypeId}-c2`,
          track: 'masyarakat-umkm',
          title: `Pemasaran Digital Berbasis Asal-Usul (${endLabel2})`,
          description: `Bangun merek komoditas khas kepulauan/pedalaman dengan cerita asal-usul untuk masuk pasar premium nasional.`,
          horizon: 'quick-win',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { internetDelta: 16, nonMigasDelta: 12 },
        },
      );
      government.push(
        {
          id: `l2-${archetypeId}-g1`,
          track: 'pemda-kebijakan',
          title: 'Integrasi Dermaga/Jalan Pengumpan & Gudang Rantai Dingin',
          description: `Sinkronkan jadwal angkutan perintis/tol laut dengan fasilitas cold-storage dan jalan produksi di ${regionName}.`,
          horizon: 'struktural',
          linkedEndowment: primaryEnd,
          simulatorPreset: { connectivityDelta: 28, internetDelta: 18 },
        },
        {
          id: `l2-${archetypeId}-g2`,
          track: 'pemda-kebijakan',
          title: 'Perluasan Jaringan Telekomunikasi & Stabilisasi Harga Logistik',
          description: `Bangun backbone serat optik/BTS di simpul perdagangan kecamatan serta sistem informasi stok pangan antar-wilayah.`,
          horizon: 'struktural',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { internetDelta: 24, connectivityDelta: 20 },
        },
      );
      break;

    case 'underutilized-hc':
      community.push(
        {
          id: `l2-${archetypeId}-c1`,
          track: 'masyarakat-umkm',
          title: `Studio Jasa Digital & Produk Kreatif Bernilai Tinggi (${endLabel1})`,
          description: `Konversikan kualitas SDM terdidik ${regionName} menjadi usaha jasa digital, desain, konsultansi, atau merek produk D2C berorientasi pasar luar daerah.`,
          horizon: 'quick-win',
          linkedEndowment: primaryEnd,
          simulatorPreset: { nonMigasDelta: 14, internetDelta: 10 },
        },
        {
          id: `l2-${archetypeId}-c2`,
          track: 'masyarakat-umkm',
          title: `Upgrade Hilirisasi & Sertifikasi Pasar Ekspor (${endLabel2})`,
          description: `Dampingi UMKM lokal menembus standar ritel modern dan ekspor melalui kemasan, perizinan BPOM/SNI, dan pembiayaan KUR klaster.`,
          horizon: 'struktural',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { nonMigasDelta: 16, connectivityDelta: 10 },
        },
      );
      government.push(
        {
          id: `l2-${archetypeId}-g1`,
          track: 'pemda-kebijakan',
          title: 'Insentif Investasi Industri Jasa, Kreatif & Manufaktur Bersih',
          description: `Sederhanakan perizinan usaha dan bangun inkubator/co-working bisnis berbasis kampus untuk menyerap talenta lokal ${regionName}.`,
          horizon: 'struktural',
          linkedEndowment: primaryEnd,
          simulatorPreset: { nonMigasDelta: 18, connectivityDelta: 14 },
        },
        {
          id: `l2-${archetypeId}-g2`,
          track: 'pemda-kebijakan',
          title: 'Penguatan Akses Pasar Regional & Ekosistem Pembiayaan Skala Menengah',
          description: `Hubungkan sentra usaha lokal dengan hub logistik provinsi dan fasilitasi temu bisnis pembeli nasional.`,
          horizon: 'quick-win',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { connectivityDelta: 14, internetDelta: 10 },
        },
      );
      break;

    case 'disaster-fragility':
      community.push(
        {
          id: `l2-${archetypeId}-c1`,
          track: 'masyarakat-umkm',
          title: `Diversifikasi Komoditas & Asuransi Usaha Tani/Nelayan (${endLabel1})`,
          description: `Adopsi varietas adaptif iklim, lumbung pangan kelompok, dan asuransi pertanian/nelayan agar UMKM ${regionName} cepat pulih pasca-bencana.`,
          horizon: 'quick-win',
          linkedEndowment: primaryEnd,
          simulatorPreset: { disasterMitigationDelta: -15, nonMigasDelta: 10 },
        },
        {
          id: `l2-${archetypeId}-c2`,
          track: 'masyarakat-umkm',
          title: `Ekowisata & Pengolahan Komoditas Berkelanjutan (${endLabel2})`,
          description: `Kembangkan usaha jasa dan produk berbasis konservasi DAS/pesisir yang sekaligus menjaga daya dukung lingkungan.`,
          horizon: 'struktural',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { disasterMitigationDelta: -18, nonMigasDelta: 12 },
        },
      );
      government.push(
        {
          id: `l2-${archetypeId}-g1`,
          track: 'pemda-kebijakan',
          title: 'Infrastruktur Logistik, Irigasi & Drainase Tahan Bencana',
          description: `Integrasikan peta risiko IRBI dalam desain jembatan, jalan utama, dan tanggul di ${regionName} guna memutus siklus kerusakan aset tahunan.`,
          horizon: 'struktural',
          linkedEndowment: primaryEnd,
          simulatorPreset: { disasterMitigationDelta: -25, connectivityDelta: 18 },
        },
        {
          id: `l2-${archetypeId}-g2`,
          track: 'pemda-kebijakan',
          title: 'Sistem Peringatan Dini Digital & Pemulihan Ekonomi Cepat',
          description: `Perluas sensor peringatan dini berbasis jaringan 4G desa serta dana kontingensi rehabilitasi sarana usaha rakyat.`,
          horizon: 'quick-win',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { disasterMitigationDelta: -20, internetDelta: 14 },
        },
      );
      break;

    case 'fiscal-dependency':
      community.push(
        {
          id: `l2-${archetypeId}-c1`,
          track: 'masyarakat-umkm',
          title: `Klaster Pengolahan Komoditas Unggulan Daerah (${endLabel1})`,
          description: `Alihkan penjualan bahan mentah menjadi produk olahan terstandar di ${regionName} untuk memperluas basis transaksi ekonomi lokal.`,
          horizon: 'quick-win',
          linkedEndowment: primaryEnd,
          simulatorPreset: { nonMigasDelta: 16, connectivityDelta: 12 },
        },
        {
          id: `l2-${archetypeId}-c2`,
          track: 'masyarakat-umkm',
          title: `Digitalisasi Pemasaran & Pembayaran UMKM (${endLabel2})`,
          description: `Perluas adopsi QRIS dan katalog daring agar usaha rakyat terhubung ke akses perbankan serta pasar lintas kabupaten.`,
          horizon: 'quick-win',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { internetDelta: 16, nonMigasDelta: 12 },
        },
      );
      government.push(
        {
          id: `l2-${archetypeId}-g1`,
          track: 'pemda-kebijakan',
          title: 'Realokasi Belanja Modal ke Sentra Produksi & Kemudahan Investasi',
          description: `Fokuskan APBD pada infrastruktur produktif (pasar, jalan tani, air baku) dan digitalisasi layanan pajak/retribusi daerah tanpa membebani UMKM.`,
          horizon: 'struktural',
          linkedEndowment: primaryEnd,
          simulatorPreset: { connectivityDelta: 20, nonMigasDelta: 18, internetDelta: 14 },
        },
        {
          id: `l2-${archetypeId}-g2`,
          track: 'pemda-kebijakan',
          title: 'Optimalisasi BUMD Agribisnis/Logistik & Kemitraan Swasta',
          description: `Dorong skema KPBU skala daerah pada rantai pasok ${endLabel1.toLowerCase()} untuk menumbuhkan PAD organik.`,
          horizon: 'struktural',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { nonMigasDelta: 20, connectivityDelta: 16 },
        },
      );
      break;

    case 'balanced-growth':
    default:
      community.push(
        {
          id: `l2-${archetypeId}-c1`,
          track: 'masyarakat-umkm',
          title: `Ekspansi Ekspor & Digitalisasi Rantai Pasok (${endLabel1})`,
          description: `Dorong UMKM mapan di ${regionName} naik kelas ke pasar ekspor regional melalui sertifikasi mutu dan integrasi logistik digital.`,
          horizon: 'quick-win',
          linkedEndowment: primaryEnd,
          simulatorPreset: { nonMigasDelta: 10, internetDelta: 8 },
        },
        {
          id: `l2-${archetypeId}-c2`,
          track: 'masyarakat-umkm',
          title: `Inovasi Produk Hijau & Ekonomi Sirkular (${endLabel2})`,
          description: `Tangkap premi pasar hijau dengan kemasan berkelanjutan dan efisiensi energi di klaster usaha lokal.`,
          horizon: 'struktural',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { nonMigasDelta: 12, disasterMitigationDelta: -10 },
        },
      );
      government.push(
        {
          id: `l2-${archetypeId}-g1`,
          track: 'pemda-kebijakan',
          title: 'Eskalasi Produktivitas, Riset Terapan & Konektivitas Hijau',
          description: `Pertahankan daya saing ${regionName} melalui transportasi publik efisien, energi bersih industri, dan kemitraan vokasi-universitas.`,
          horizon: 'struktural',
          linkedEndowment: primaryEnd,
          simulatorPreset: { connectivityDelta: 12, nonMigasDelta: 12, disasterMitigationDelta: -12 },
        },
        {
          id: `l2-${archetypeId}-g2`,
          track: 'pemda-kebijakan',
          title: 'Pemerataan Layanan Antar-Kecamatan & Resiliensi Iklim',
          description: `Pastikan pertumbuhan ekonomi merata hingga wilayah pinggiran disertai perlindungan drainase dan ruang terbuka hijau.`,
          horizon: 'quick-win',
          linkedEndowment: secondaryEnd,
          simulatorPreset: { disasterMitigationDelta: -14, internetDelta: 8 },
        },
      );
      break;
  }

  return { community, government };
}

function diagnoseWithPrecomputedStats(
  record: RegionRecord,
  stats: PopulationStatsBundle,
  year: number,
): DiagnosticReport {
  const { primary, secondary } = detectBottlenecks(record, stats, year);
  const curated = CURATED_PLAYBOOK_BY_CODE.get(record.bpsCode);
  const defaults = getDefaultEndowmentsForRegion(record);

  const endowments = curated ? curated.endowments : defaults.endowments;
  const commodities = curated ? curated.commodities : defaults.commodities;

  const matrix = buildMatrixRecommendations(primary.archetypeId, endowments, record.name);

  let communityActions = matrix.community;
  let governmentActions = matrix.government;
  let primaryBottleneck = primary;

  if (curated) {
    primaryBottleneck = {
      ...primary,
      paradoxExplanation: curated.customParadoxNote,
    };

    const curatedCommunity = curated.customActions.filter((a) => a.track === 'masyarakat-umkm');
    const curatedGovernment = curated.customActions.filter((a) => a.track === 'pemda-kebijakan');

    communityActions = [
      ...curatedCommunity,
      ...matrix.community.slice(0, Math.max(0, 2 - curatedCommunity.length)),
    ];
    governmentActions = [
      ...curatedGovernment,
      ...matrix.government.slice(0, Math.max(0, 2 - curatedGovernment.length)),
    ];
  }

  return {
    bpsCode: record.bpsCode,
    regionName: record.name,
    year,
    primaryBottleneck,
    secondaryBottleneck: secondary,
    endowments,
    commodities,
    communityActions,
    governmentActions,
    isDeepCurated: Boolean(curated),
    peerBenchmarkCode: curated?.peerBenchmarkCode,
    peerBenchmarkReason: curated?.peerBenchmarkReason,
    methodologyDisclaimer: DIAGNOSTIC_METHODOLOGY_DISCLAIMER,
  };
}

/**
 * Diagnoses a single region against its peer population (38 provinces or 514 regencies) in < 2 ms.
 */
export function diagnoseRegion(
  record: RegionRecord,
  allRecords: RegionRecord[],
  year = 2025,
): DiagnosticReport {
  const stats = buildPopulationStats(allRecords, year);
  return diagnoseWithPrecomputedStats(record, stats, year);
}

/**
 * Batch-diagnoses all regions in O(N) using shared population statistics (< 15 ms for 514 regencies).
 */
export function diagnoseAllRegions(
  allRecords: RegionRecord[],
  year = 2025,
): Map<string, DiagnosticReport> {
  const stats = buildPopulationStats(allRecords, year);
  const map = new Map<string, DiagnosticReport>();
  for (const rec of allRecords) {
    map.set(rec.bpsCode, diagnoseWithPrecomputedStats(rec, stats, year));
  }
  return map;
}

/**
 * Computes national distribution of primary structural problem archetypes across a population.
 */
export function getArchetypeDistribution(
  allRecords: RegionRecord[],
  year = 2025,
): ArchetypeDistributionItem[] {
  const reports = diagnoseAllRegions(allRecords, year);
  const buckets = new Map<ProblemArchetypeId, string[]>();

  for (const id of Object.keys(PROBLEM_ARCHETYPE_META) as ProblemArchetypeId[]) {
    buckets.set(id, []);
  }

  for (const report of reports.values()) {
    const id = report.primaryBottleneck.archetypeId;
    buckets.get(id)?.push(report.bpsCode);
  }

  const total = Math.max(1, allRecords.length);

  return ([...buckets.entries()] as Array<[ProblemArchetypeId, string[]]>)
    .map(([archetypeId, codes]) => {
      const meta = PROBLEM_ARCHETYPE_META[archetypeId];
      return {
        archetypeId,
        label: meta.label,
        shortLabel: meta.shortLabel,
        count: codes.length,
        sharePct: Number(((codes.length / total) * 100).toFixed(1)),
        sampleCodes: codes.slice(0, 5),
      };
    })
    .sort((a, b) => b.count - a.count);
}
