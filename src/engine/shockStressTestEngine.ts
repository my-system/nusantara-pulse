import type { ConnectivityArc, IslandGroup, RegionRecord } from '../types/telemetry';
import { CONNECTIVITY_ARCS } from '../data/connectivityArcs';
import { getMetricValue } from './analyticsEngine';

export type ShockScenarioId =
  | 'commodity-crash'
  | 'port-disruption'
  | 'logistics-surge'
  | 'climate-disaster'
  | 'eastern-leapfrog';

export interface ShockScenarioPreset {
  id: ShockScenarioId;
  title: string;
  shortLabel: string;
  polarity: 'negative' | 'positive';
  headlineMetric: string;
  summary: string;
  triggerMechanism: string;
  epicenterProvinceCodes: string[];
  affectedArcCategories: Array<'maritim' | 'logistik' | 'energi'>;
  defaultIntensity: number; // 0.5 to 2.0
}

export type ResilienceQuad =
  | 'tangguh'
  | 'terdampak-ringan'
  | 'rentan-transisi'
  | 'kritis-prioritas';

export interface RegionShockOutcome {
  bpsCode: string;
  name: string;
  provinceCode: string;
  provinceName: string;
  islandGroup: IslandGroup;
  lng: number;
  lat: number;
  baselinePdrb: number;
  baselinePoverty: number;
  baselineIpm: number;
  directImpactPct: number;
  corridorRipplePct: number;
  totalPdrbDeltaPct: number;
  projectedPdrb: number;
  povertyDeltaPp: number;
  projectedPoverty: number;
  vulnerabilityScore: number; // 0-100 (higher = more exposed)
  resilienceScore: number; // 0-100 (higher = stronger buffer)
  quadrant: ResilienceQuad;
  primaryDriver: string;
  policyBuffer: string;
}

export interface StressedCorridorArc {
  arc: ConnectivityArc;
  stressIndex: number; // 0-100
  direction: 'disrupted' | 'uplifted';
  estimatedFlowDeltaPct: number;
}

export interface IslandShockSummary {
  islandGroup: IslandGroup;
  regionCount: number;
  avgPdrbDeltaPct: number;
  avgPovertyDeltaPp: number;
  avgResilienceScore: number;
  criticalCount: number;
}

export interface ShockStressTestResult {
  scenario: ShockScenarioPreset;
  intensity: number;
  year: number;
  nationalAvgPdrbDeltaPct: number;
  nationalAvgPovertyDeltaPp: number;
  criticalRegionCount: number;
  resilientRegionCount: number;
  avgResilienceScore: number;
  regions: RegionShockOutcome[];
  mostAffected: RegionShockOutcome[];
  mostResilient: RegionShockOutcome[];
  islandSummaries: IslandShockSummary[];
  stressedArcs: StressedCorridorArc[];
}

export const SHOCK_SCENARIOS: ShockScenarioPreset[] = [
  {
    id: 'commodity-crash',
    title: 'Anjloknya Harga Nikel, Batu Bara & Migas (-40%)',
    shortLabel: 'Krisis Komoditas',
    polarity: 'negative',
    headlineMetric: '-40% Harga Ekspor Primer',
    summary:
      'Menguji efek domino jatuhnya harga komoditas global terhadap daerah berbasis ekstraktif dan koridor energi antarpulau.',
    triggerMechanism:
      'Menghantam langsung daerah dengan porsi PDRB non-migas rendah lalu menjalar lewat koridor energi ke simpul manufaktur.',
    epicenterProvinceCodes: ['7200', '6400', '8200', '9200', '9400', '1400', '1600'],
    affectedArcCategories: ['energi'],
    defaultIntensity: 1.0,
  },
  {
    id: 'port-disruption',
    title: 'Gangguan Pelabuhan Utama (Priok–Perak–Makassar)',
    shortLabel: 'Disrupsi Pelabuhan',
    polarity: 'negative',
    headlineMetric: '-55% Kapasitas Hub Utama',
    summary:
      'Simulasi kemacetan atau penutupan sementara simpul pelabuhan gerbang barat–tengah yang memutus pasokan Kawasan Timur.',
    triggerMechanism:
      'Gelombang gangguan merambat 2-hop melalui jaringan Tol Laut dan koridor logistik dari Jawa ke Sulawesi, Maluku, dan Papua.',
    epicenterProvinceCodes: ['3100', '3500', '7300'],
    affectedArcCategories: ['maritim', 'logistik'],
    defaultIntensity: 1.0,
  },
  {
    id: 'logistics-surge',
    title: 'Lonjakan Biaya Angkut Maritim & BBM (+35%)',
    shortLabel: 'Inflasi Logistik',
    polarity: 'negative',
    headlineMetric: '+35% Tarif Angkut Laut',
    summary:
      'Mengukur seberapa cepat kenaikan ongkos distribusi memperlebar disparitas harga dan tekanan kemiskinan di kepulauan terluar.',
    triggerMechanism:
      'Daerah dengan indeks konektivitas rendah dan jarak jauh dari sentra manufaktur Jawa menerima tekanan daya beli tertinggi.',
    epicenterProvinceCodes: ['5300', '8100', '9100', '9300', '9500'],
    affectedArcCategories: ['maritim', 'logistik'],
    defaultIntensity: 1.0,
  },
  {
    id: 'climate-disaster',
    title: 'El Niño Panjang & Bencana Multihazard Serentak',
    shortLabel: 'Guncangan Iklim',
    polarity: 'negative',
    headlineMetric: 'IRBI × Kerentanan Pangan',
    summary:
      'Menguji ketahanan 514 daerah saat risiko bencana hidrometeorologi (IRBI) bertemu dengan bantalan IPM dan infrastruktur digital.',
    triggerMechanism:
      'Dampak dikalibrasi oleh skor IRBI BNPB dan diredam oleh tingkat diversifikasi ekonomi serta kapasitas fiskal/IPM lokal.',
    epicenterProvinceCodes: ['5300', '7200', '8100', '9500', '1100'],
    affectedArcCategories: ['logistik', 'maritim'],
    defaultIntensity: 1.0,
  },
  {
    id: 'eastern-leapfrog',
    title: 'Percepatan Tol Laut & Serat Optik KTI (+100%)',
    shortLabel: 'Akselerasi Timur',
    polarity: 'positive',
    headlineMetric: '+18 Poin Konektivitas KTI',
    summary:
      'Skenario guncangan positif: modernisasi pelabuhan, tol laut, dan internet merata di Sulawesi, Maluku, Papua, dan Nusa Tenggara.',
    triggerMechanism:
      'Mengurangi biaya logistik dan menyebarkan efek limpahan pertumbuhan ke seluruh koridor maritim Kawasan Timur Indonesia.',
    epicenterProvinceCodes: ['7300', '7100', '9600', '9100', '5300', '8100', '8200'],
    affectedArcCategories: ['maritim', 'logistik'],
    defaultIntensity: 1.0,
  },
];

export function getShockScenario(id: ShockScenarioId): ShockScenarioPreset {
  return SHOCK_SCENARIOS.find((s) => s.id === id) ?? SHOCK_SCENARIOS[0];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Multi-hop corridor graph propagation (0-hop epicenter -> 1-hop & 2-hop damped ripple)
 * across Indonesia's 24 maritime/logistics/energy corridors.
 */
function propagateProvinceCorridorStress(
  scenario: ShockScenarioPreset,
  arcs: ConnectivityArc[],
): Map<string, number> {
  const stress = new Map<string, number>();
  for (const prov of scenario.epicenterProvinceCodes) {
    stress.set(prov, 1.0);
  }

  const relevantArcs = arcs.filter((a) =>
    scenario.affectedArcCategories.includes(a.category),
  );

  // Two damped propagation hops along bidirectional corridor adjacency
  const hopDecay = [0.58, 0.34];
  for (const decay of hopDecay) {
    const nextUpdates = new Map<string, number>();
    for (const arc of relevantArcs) {
      const volWeight = clamp(arc.volume / 100, 0.25, 1.0);
      const fromStress = stress.get(arc.originCode) ?? 0;
      const toStress = stress.get(arc.destCode) ?? 0;

      if (fromStress > 0) {
        const propagated = fromStress * decay * volWeight;
        nextUpdates.set(
          arc.destCode,
          Math.max(nextUpdates.get(arc.destCode) ?? 0, propagated),
        );
      }
      if (toStress > 0) {
        const propagated = toStress * decay * volWeight * 0.85;
        nextUpdates.set(
          arc.originCode,
          Math.max(nextUpdates.get(arc.originCode) ?? 0, propagated),
        );
      }
    }
    for (const [code, val] of nextUpdates.entries()) {
      stress.set(code, Math.max(stress.get(code) ?? 0, val));
    }
  }

  return stress;
}

export function runShockStressTest(
  records: RegionRecord[],
  scenarioId: ShockScenarioId,
  options?: { year?: number; intensity?: number; arcs?: ConnectivityArc[] },
): ShockStressTestResult {
  const scenario = getShockScenario(scenarioId);
  const year = options?.year ?? 2025;
  const intensity = clamp(options?.intensity ?? scenario.defaultIntensity, 0.5, 2.0);
  const arcs = options?.arcs ?? CONNECTIVITY_ARCS;

  const provCorridorStress = propagateProvinceCorridorStress(scenario, arcs);
  const sign = scenario.polarity === 'positive' ? 1 : -1;

  const outcomes: RegionShockOutcome[] = [];

  for (const rec of records) {
    const pdrb = getMetricValue(rec, 'pdrb_per_kapita', year);
    const ipm = getMetricValue(rec, 'ipm', year);
    const poverty = getMetricValue(rec, 'kemiskinan', year);
    const conn = getMetricValue(rec, 'konektivitas', year);
    const internet = getMetricValue(rec, 'internet_listrik', year);
    const nonMigas = getMetricValue(rec, 'pdrb_non_migas', year);
    const disaster = getMetricValue(rec, 'risiko_bencana', year);

    if (!Number.isFinite(pdrb) || !Number.isFinite(ipm)) continue;

    const safeNonMigas = Number.isFinite(nonMigas) ? nonMigas : 75;
    const safeConn = Number.isFinite(conn) ? conn : 60;
    const safeInternet = Number.isFinite(internet) ? internet : 70;
    const safeDisaster = Number.isFinite(disaster) ? disaster : 120;
    const safePoverty = Number.isFinite(poverty) ? poverty : 10;

    // Structural resilience buffer (0-100): high diversification, strong IPM, connectivity & digital access
    const diversificationFactor = clamp((safeNonMigas - 25) / 70, 0, 1);
    const humanCapFactor = clamp((ipm - 52) / 34, 0, 1);
    const infraFactor = clamp((safeConn + safeInternet) / 190, 0, 1);
    const disasterResilience = clamp(1 - safeDisaster / 240, 0.1, 1);
    const resilienceScore = clamp(
      (diversificationFactor * 0.34 +
        humanCapFactor * 0.28 +
        infraFactor * 0.24 +
        disasterResilience * 0.14) *
        100,
      8,
      97,
    );

    const corridorExposure = provCorridorStress.get(rec.provinceCode) ?? 0.12;
    const isEastern =
      rec.islandGroup === 'Maluku-Papua' ||
      rec.islandGroup === 'Bali-Nusra' ||
      rec.islandGroup === 'Sulawesi';

    let rawDirectMag = 0;
    let rawRippleMag = 0;
    let primaryDriver = '';
    let policyBuffer = '';

    if (scenario.id === 'commodity-crash') {
      const extractiveShare = clamp((100 - safeNonMigas) / 100, 0.04, 0.92);
      rawDirectMag = (extractiveShare * 19.5 + (pdrb > 160 ? 2.4 : 0)) * intensity;
      rawRippleMag = corridorExposure * 3.8 * intensity;
      primaryDriver =
        extractiveShare > 0.35
          ? `Ketergantungan ekstraktif ${(extractiveShare * 100).toFixed(0)}%`
          : 'Efek rambatan koridor energi & belanja daerah';
      policyBuffer = 'Dana stabilisasi hilirisasi & percepatan manufaktur non-tambang';
    } else if (scenario.id === 'port-disruption') {
      const portDependency = clamp((100 - safeConn) / 85, 0.12, 1.0);
      const isEpicenter = scenario.epicenterProvinceCodes.includes(rec.provinceCode);
      rawDirectMag = (isEpicenter ? 7.5 : portDependency * 4.8) * intensity;
      rawRippleMag =
        (corridorExposure * 8.2 + (isEastern ? 3.2 : 0.6)) * intensity;
      primaryDriver = isEpicenter
        ? 'Simpul pelabuhan hub nasional terdampak langsung'
        : `Ketergantungan pasokan koridor laut (${Math.round(corridorExposure * 100)}%)`;
      policyBuffer = 'Buffer stok pangan regional & rute alternatif pelabuhan sekunder';
    } else if (scenario.id === 'logistics-surge') {
      const remoteness = clamp((92 - safeConn) / 70, 0.08, 1.0);
      rawDirectMag = (remoteness * 11.4 + (isEastern ? 2.8 : 0.4)) * intensity;
      rawRippleMag = corridorExposure * 4.1 * intensity;
      primaryDriver = `Biaya logistik tinggi (indeks konektivitas ${safeConn.toFixed(1)})`;
      policyBuffer = 'Subsidi angkutan Tol Laut tepat sasaran & gudang dingin daerah';
    } else if (scenario.id === 'climate-disaster') {
      const hazardRatio = clamp(safeDisaster / 210, 0.18, 1.0);
      rawDirectMag =
        (hazardRatio * 12.6 * (1.15 - humanCapFactor * 0.42)) * intensity;
      rawRippleMag = corridorExposure * 2.9 * intensity;
      primaryDriver = `Skor risiko bencana IRBI ${safeDisaster.toFixed(1)}`;
      policyBuffer = 'Infrastruktur adaptif iklim, asuransi tani & cadangan darurat';
    } else {
      // Positive shock: eastern-leapfrog
      const gapBonus = clamp((88 - safeConn) / 65, 0.15, 1.0);
      const digitalGap = clamp((92 - safeInternet) / 65, 0.1, 1.0);
      const easternBoost =
        rec.islandGroup === 'Maluku-Papua'
          ? 1.45
          : rec.islandGroup === 'Sulawesi' || rec.islandGroup === 'Bali-Nusra'
            ? 1.25
            : rec.islandGroup === 'Kalimantan'
              ? 1.05
              : 0.55;
      rawDirectMag = (gapBonus * 7.8 + digitalGap * 4.4) * easternBoost * intensity;
      rawRippleMag = corridorExposure * 4.2 * easternBoost * intensity;
      primaryDriver = `Penutupan celah konektivitas (${safeConn.toFixed(1)}) & internet (${safeInternet.toFixed(0)}%)`;
      policyBuffer = 'Sinkronisasi pelatihan SDM & kawasan industri pelabuhan';
    }

    // Resilience dampens negative shocks but amplifies positive infrastructure shocks
    const damping =
      sign < 0
        ? clamp(1.25 - (resilienceScore / 100) * 0.58, 0.55, 1.18)
        : clamp(0.85 + (resilienceScore / 100) * 0.3, 0.85, 1.2);

    const directImpactPct = sign * rawDirectMag * damping;
    const corridorRipplePct = sign * rawRippleMag * damping;
    const totalPdrbDeltaPct = clamp(directImpactPct + corridorRipplePct, -35, 32);
    const projectedPdrb = Math.max(5, pdrb * (1 + totalPdrbDeltaPct / 100));

    // Poverty response: negative PDRB hits poverty proportionally harder where baseline poverty is elevated
    const povertySensitivity = 0.16 + clamp(safePoverty / 45, 0.05, 0.48);
    const povertyDeltaPp = clamp(-totalPdrbDeltaPct * povertySensitivity, -6.5, 7.5);
    const projectedPoverty = clamp(safePoverty + povertyDeltaPp, 0.4, 48);

    const vulnerabilityScore =
      sign < 0
        ? clamp(Math.abs(totalPdrbDeltaPct) * 4.4 + povertyDeltaPp * 6.5, 4, 99)
        : clamp(100 - Math.abs(totalPdrbDeltaPct) * 3.8, 5, 95);

    let quadrant: ResilienceQuad;
    if (sign < 0) {
      if (vulnerabilityScore >= 52 && resilienceScore < 55) {
        quadrant = 'kritis-prioritas';
      } else if (vulnerabilityScore >= 52 && resilienceScore >= 55) {
        quadrant = 'rentan-transisi';
      } else if (vulnerabilityScore < 52 && resilienceScore >= 55) {
        quadrant = 'tangguh';
      } else {
        quadrant = 'terdampak-ringan';
      }
    } else {
      quadrant =
        totalPdrbDeltaPct >= 9
          ? 'tangguh'
          : totalPdrbDeltaPct >= 5
            ? 'terdampak-ringan'
            : 'rentan-transisi';
    }

    outcomes.push({
      bpsCode: rec.bpsCode,
      name: rec.name,
      provinceCode: rec.provinceCode,
      provinceName: rec.provinceName,
      islandGroup: rec.islandGroup,
      lng: rec.centroid[0],
      lat: rec.centroid[1],
      baselinePdrb: pdrb,
      baselinePoverty: safePoverty,
      baselineIpm: ipm,
      directImpactPct: Number(directImpactPct.toFixed(2)),
      corridorRipplePct: Number(corridorRipplePct.toFixed(2)),
      totalPdrbDeltaPct: Number(totalPdrbDeltaPct.toFixed(2)),
      projectedPdrb: Number(projectedPdrb.toFixed(1)),
      povertyDeltaPp: Number(povertyDeltaPp.toFixed(2)),
      projectedPoverty: Number(projectedPoverty.toFixed(2)),
      vulnerabilityScore: Number(vulnerabilityScore.toFixed(1)),
      resilienceScore: Number(resilienceScore.toFixed(1)),
      quadrant,
      primaryDriver,
      policyBuffer,
    });
  }

  const count = Math.max(1, outcomes.length);
  const nationalAvgPdrbDeltaPct =
    outcomes.reduce((acc, r) => acc + r.totalPdrbDeltaPct, 0) / count;
  const nationalAvgPovertyDeltaPp =
    outcomes.reduce((acc, r) => acc + r.povertyDeltaPp, 0) / count;
  const avgResilienceScore =
    outcomes.reduce((acc, r) => acc + r.resilienceScore, 0) / count;

  const criticalRegionCount = outcomes.filter(
    (r) => r.quadrant === 'kritis-prioritas',
  ).length;
  const resilientRegionCount = outcomes.filter(
    (r) => r.quadrant === 'tangguh',
  ).length;

  const mostAffected = [...outcomes]
    .sort((a, b) =>
      sign < 0
        ? a.totalPdrbDeltaPct - b.totalPdrbDeltaPct
        : b.totalPdrbDeltaPct - a.totalPdrbDeltaPct,
    )
    .slice(0, 15);

  const mostResilient = [...outcomes]
    .sort((a, b) => b.resilienceScore - a.resilienceScore)
    .slice(0, 10);

  // Island-level summaries
  const islandOrder: IslandGroup[] = [
    'Sumatera',
    'Jawa',
    'Bali-Nusra',
    'Kalimantan',
    'Sulawesi',
    'Maluku-Papua',
  ];
  const islandSummaries: IslandShockSummary[] = islandOrder.map((island) => {
    const list = outcomes.filter((o) => o.islandGroup === island);
    const n = Math.max(1, list.length);
    return {
      islandGroup: island,
      regionCount: list.length,
      avgPdrbDeltaPct: Number(
        (list.reduce((a, b) => a + b.totalPdrbDeltaPct, 0) / n).toFixed(2),
      ),
      avgPovertyDeltaPp: Number(
        (list.reduce((a, b) => a + b.povertyDeltaPp, 0) / n).toFixed(2),
      ),
      avgResilienceScore: Number(
        (list.reduce((a, b) => a + b.resilienceScore, 0) / n).toFixed(1),
      ),
      criticalCount: list.filter((o) => o.quadrant === 'kritis-prioritas').length,
    };
  });

  // Corridor stress list
  const stressedArcs: StressedCorridorArc[] = arcs
    .map((arc) => {
      const catMatch = scenario.affectedArcCategories.includes(arc.category);
      const nodeStress = Math.max(
        provCorridorStress.get(arc.originCode) ?? 0,
        provCorridorStress.get(arc.destCode) ?? 0,
      );
      const rawStress = (catMatch ? 0.55 : 0.18) + nodeStress * 0.45;
      const stressIndex = clamp(rawStress * intensity * 72, 8, 100);
      const estimatedFlowDeltaPct =
        sign * clamp((stressIndex / 100) * 42, 3, 52);
      return {
        arc,
        stressIndex: Number(stressIndex.toFixed(1)),
        direction: (sign < 0 ? 'disrupted' : 'uplifted') as 'disrupted' | 'uplifted',
        estimatedFlowDeltaPct: Number(estimatedFlowDeltaPct.toFixed(1)),
      };
    })
    .sort((a, b) => b.stressIndex - a.stressIndex);

  return {
    scenario,
    intensity,
    year,
    nationalAvgPdrbDeltaPct: Number(nationalAvgPdrbDeltaPct.toFixed(2)),
    nationalAvgPovertyDeltaPp: Number(nationalAvgPovertyDeltaPp.toFixed(2)),
    criticalRegionCount,
    resilientRegionCount,
    avgResilienceScore: Number(avgResilienceScore.toFixed(1)),
    regions: outcomes,
    mostAffected,
    mostResilient,
    islandSummaries,
    stressedArcs,
  };
}
