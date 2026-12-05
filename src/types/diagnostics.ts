export type ProblemArchetypeId =
  | 'extractive-paradox'
  | 'fiscal-dependency'
  | 'geography-logistics'
  | 'underutilized-hc'
  | 'basic-service-gap'
  | 'disaster-fragility'
  | 'balanced-growth';

export type EndowmentTag =
  | 'mineral-hilirisasi'
  | 'migas-energi'
  | 'perkebunan-ekspor'
  | 'perikanan-bahari'
  | 'pariwisata-budaya'
  | 'lumbung-pangan'
  | 'hub-logistik'
  | 'manufaktur-jasa'
  | 'ekonomi-kreatif'
  | 'kehutanan-konservasi';

export type BottleneckSeverity = 'kritis' | 'tinggi' | 'sedang' | 'rendah';

export interface BottleneckDiagnosis {
  archetypeId: ProblemArchetypeId;
  label: string;
  shortLabel: string;
  severity: BottleneckSeverity;
  triggerIndicators: string[];
  rootCauseNarrative: string;
  paradoxExplanation?: string;
}

export interface SimulatorPresetDelta {
  connectivityDelta?: number;
  internetDelta?: number;
  nonMigasDelta?: number;
  disasterMitigationDelta?: number;
}

export interface ActionRecommendation {
  id: string;
  track: 'masyarakat-umkm' | 'pemda-kebijakan';
  title: string;
  description: string;
  horizon: 'quick-win' | 'struktural';
  linkedEndowment: EndowmentTag;
  simulatorPreset?: SimulatorPresetDelta;
}

export interface CuratedRegionPlaybook {
  bpsCode: string;
  commodities: string[];
  endowments: EndowmentTag[];
  customParadoxNote: string;
  customActions: ActionRecommendation[];
  peerBenchmarkCode?: string;
  peerBenchmarkReason?: string;
}

export interface DiagnosticReport {
  bpsCode: string;
  regionName: string;
  year: number;
  primaryBottleneck: BottleneckDiagnosis;
  secondaryBottleneck?: BottleneckDiagnosis;
  endowments: EndowmentTag[];
  commodities: string[];
  communityActions: ActionRecommendation[];
  governmentActions: ActionRecommendation[];
  isDeepCurated: boolean;
  peerBenchmarkCode?: string;
  peerBenchmarkReason?: string;
  methodologyDisclaimer: string;
}

export interface ArchetypeDistributionItem {
  archetypeId: ProblemArchetypeId;
  label: string;
  shortLabel: string;
  count: number;
  sharePct: number;
  sampleCodes: string[];
}
