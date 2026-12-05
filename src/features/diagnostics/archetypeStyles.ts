import type {
  ActionRecommendation,
  BottleneckSeverity,
  ProblemArchetypeId,
} from '../../types/diagnostics';

export interface ArchetypeVisualTone {
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  dotBg: string;
  accentBar: string;
}

export const ARCHETYPE_TONE: Record<ProblemArchetypeId, ArchetypeVisualTone> = {
  'extractive-paradox': {
    badgeBg: 'bg-[#FFFBEB]',
    badgeBorder: 'border-[#FCD34D]',
    badgeText: 'text-[#9A4E1C]',
    dotBg: 'bg-[#B8652B]',
    accentBar: 'bg-[#B8652B]',
  },
  'basic-service-gap': {
    badgeBg: 'bg-[#FFF1F2]',
    badgeBorder: 'border-[#FECDD3]',
    badgeText: 'text-[#BE123C]',
    dotBg: 'bg-[#E11D48]',
    accentBar: 'bg-[#E11D48]',
  },
  'geography-logistics': {
    badgeBg: 'bg-[#FFF7ED]',
    badgeBorder: 'border-[#FDBA74]',
    badgeText: 'text-[#C2410C]',
    dotBg: 'bg-[#EA580C]',
    accentBar: 'bg-[#EA580C]',
  },
  'disaster-fragility': {
    badgeBg: 'bg-[#FEF2F2]',
    badgeBorder: 'border-[#FCA5A5]',
    badgeText: 'text-[#B91C1C]',
    dotBg: 'bg-[#DC2626]',
    accentBar: 'bg-[#DC2626]',
  },
  'underutilized-hc': {
    badgeBg: 'bg-[#F0FDFA]',
    badgeBorder: 'border-[#99F6E4]',
    badgeText: 'text-[#0F766E]',
    dotBg: 'bg-[#0D9488]',
    accentBar: 'bg-[#0D9488]',
  },
  'fiscal-dependency': {
    badgeBg: 'bg-[#FAF5FF]',
    badgeBorder: 'border-[#DDD6FE]',
    badgeText: 'text-[#6D28D9]',
    dotBg: 'bg-[#7C3AED]',
    accentBar: 'bg-[#7C3AED]',
  },
  'balanced-growth': {
    badgeBg: 'bg-[#ECFDF5]',
    badgeBorder: 'border-[#A7F3D0]',
    badgeText: 'text-[#047857]',
    dotBg: 'bg-[#059669]',
    accentBar: 'bg-[#059669]',
  },
};

export const SEVERITY_STYLE: Record<
  BottleneckSeverity,
  { label: string; badgeClass: string }
> = {
  kritis: {
    label: 'PRIORITAS KRITIS',
    badgeClass: 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]',
  },
  tinggi: {
    label: 'SUMBATAN TINGGI',
    badgeClass: 'border-[#FCD34D] bg-[#FFFBEB] text-[#9A4E1C]',
  },
  sedang: {
    label: 'PERLU PENGUATAN',
    badgeClass: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  },
  rendah: {
    label: 'RELATIF SEIMBANG',
    badgeClass: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
  },
};

export function buildSimulatorPresetUrl(
  bpsCode: string,
  action: ActionRecommendation,
): string {
  const params = new URLSearchParams();
  params.set('target', bpsCode);
  const preset = action.simulatorPreset ?? {};
  params.set('conn', String(preset.connectivityDelta ?? 0));
  params.set('net', String(preset.internetDelta ?? 0));
  params.set('nonmigas', String(preset.nonMigasDelta ?? 0));
  params.set('disaster', String(preset.disasterMitigationDelta ?? 0));
  params.set('playbook', action.title);
  return `/simulator?${params.toString()}`;
}
