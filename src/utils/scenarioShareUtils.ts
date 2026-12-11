import type { BudgetSimulationResult } from '../engine/budgetPolicyEngine';
import type { CorridorInfraType, CustomCorridorSpec } from '../engine/corridorSandboxEngine';
import { escapeCsvCell } from './bpsCsvExport';

export const BUDGET_SCENARIOS_STORAGE_KEY = 'np3d_budget_scenarios_v1';
export const CORRIDOR_PORTFOLIO_STORAGE_KEY = 'np3d_corridor_portfolio_v1';

export interface SavedBudgetScenario {
  id: string;
  label: string;
  regionCode: string;
  regionName: string;
  logisticsBudget: number;
  humanDevBudget: number;
  projectedGrp2030: number;
  projected5YrGrowthPct: number;
  cagrPct: number;
  ipm2030: number;
}

export interface ParsedBudgetShareParams {
  logisticsBudget?: number;
  humanDevBudget?: number;
  envelopeLocked?: boolean;
}

export interface ParsedCorridorShareParams {
  originCode?: string;
  destCode?: string;
  infraType?: CorridorInfraType;
}

const VALID_INFRA_TYPES = new Set<CorridorInfraType>([
  'hilirisasi',
  'tol-laut',
  'serat-optik',
  'jembatan-logistik',
]);

function getBrowserStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundToQuarter(v: number): number {
  return Math.round(v * 4) / 4;
}

export function loadSavedBudgetScenarios(
  storage?: Pick<Storage, 'getItem'> | null,
): SavedBudgetScenario[] {
  const store = storage === undefined ? getBrowserStorage() : storage;
  if (!store) return [];
  try {
    const raw = store.getItem(BUDGET_SCENARIOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedBudgetScenario => {
        if (!item || typeof item !== 'object') return false;
        const o = item as Record<string, unknown>;
        return (
          typeof o.id === 'string' &&
          typeof o.label === 'string' &&
          typeof o.regionCode === 'string' &&
          typeof o.regionName === 'string' &&
          typeof o.logisticsBudget === 'number' &&
          Number.isFinite(o.logisticsBudget) &&
          typeof o.humanDevBudget === 'number' &&
          Number.isFinite(o.humanDevBudget) &&
          typeof o.projectedGrp2030 === 'number' &&
          Number.isFinite(o.projectedGrp2030) &&
          typeof o.projected5YrGrowthPct === 'number' &&
          Number.isFinite(o.projected5YrGrowthPct) &&
          typeof o.cagrPct === 'number' &&
          Number.isFinite(o.cagrPct) &&
          typeof o.ipm2030 === 'number' &&
          Number.isFinite(o.ipm2030)
        );
      })
      .slice(0, 12);
  } catch {
    return [];
  }
}

export function saveBudgetScenarios(
  scenarios: readonly SavedBudgetScenario[],
  storage?: Pick<Storage, 'setItem'> | null,
): boolean {
  const store = storage === undefined ? getBrowserStorage() : storage;
  if (!store) return false;
  try {
    store.setItem(BUDGET_SCENARIOS_STORAGE_KEY, JSON.stringify(scenarios.slice(0, 12)));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedCorridorPortfolio(
  fallback: readonly CustomCorridorSpec[],
  storage?: Pick<Storage, 'getItem'> | null,
): CustomCorridorSpec[] {
  const store = storage === undefined ? getBrowserStorage() : storage;
  if (!store) return [...fallback];
  try {
    const raw = store.getItem(CORRIDOR_PORTFOLIO_STORAGE_KEY);
    if (!raw) return [...fallback];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...fallback];
    const valid = parsed.filter((item): item is CustomCorridorSpec => {
      if (!item || typeof item !== 'object') return false;
      const o = item as Record<string, unknown>;
      return (
        typeof o.id === 'string' &&
        typeof o.originCode === 'string' &&
        typeof o.destCode === 'string' &&
        o.originCode !== o.destCode &&
        typeof o.infraType === 'string' &&
        VALID_INFRA_TYPES.has(o.infraType as CorridorInfraType)
      );
    });
    return valid.slice(0, 10);
  } catch {
    return [...fallback];
  }
}

export function saveCorridorPortfolio(
  portfolio: readonly CustomCorridorSpec[],
  storage?: Pick<Storage, 'setItem'> | null,
): boolean {
  const store = storage === undefined ? getBrowserStorage() : storage;
  if (!store) return false;
  try {
    store.setItem(CORRIDOR_PORTFOLIO_STORAGE_KEY, JSON.stringify(portfolio.slice(0, 10)));
    return true;
  } catch {
    return false;
  }
}

export function buildBudgetShareQuery(params: {
  targetCode: string;
  logisticsBudget: number;
  humanDevBudget: number;
  envelopeLocked: boolean;
}): string {
  const sp = new URLSearchParams();
  sp.set('target', params.targetCode);
  sp.set('mode', 'budget');
  sp.set('log', String(clamp(roundToQuarter(params.logisticsBudget), 0, 20)));
  sp.set('hum', String(clamp(roundToQuarter(params.humanDevBudget), 0, 20)));
  if (params.envelopeLocked) {
    sp.set('lock', '1');
  }
  return `?${sp.toString()}`;
}

export function parseBudgetShareParams(search: string): ParsedBudgetShareParams {
  const sp = new URLSearchParams(search);
  const out: ParsedBudgetShareParams = {};

  const rawLog = sp.get('log');
  if (rawLog !== null && rawLog.trim() !== '') {
    const n = Number(rawLog);
    if (Number.isFinite(n)) {
      out.logisticsBudget = clamp(roundToQuarter(n), 0, 20);
    }
  }

  const rawHum = sp.get('hum');
  if (rawHum !== null && rawHum.trim() !== '') {
    const n = Number(rawHum);
    if (Number.isFinite(n)) {
      out.humanDevBudget = clamp(roundToQuarter(n), 0, 20);
    }
  }

  const rawLock = sp.get('lock');
  if (rawLock === '1' || rawLock === 'true') {
    out.envelopeLocked = true;
  } else if (rawLock === '0' || rawLock === 'false') {
    out.envelopeLocked = false;
  }

  return out;
}

export function buildCorridorShareQuery(params: {
  originCode: string;
  destCode: string;
  infraType: CorridorInfraType;
}): string {
  const sp = new URLSearchParams();
  sp.set('tool', 'corridor');
  sp.set('from', params.originCode);
  sp.set('to', params.destCode);
  sp.set('infra', params.infraType);
  return `?${sp.toString()}`;
}

export function parseCorridorShareParams(
  search: string,
  validCodes?: ReadonlySet<string>,
): ParsedCorridorShareParams {
  const sp = new URLSearchParams(search);
  const out: ParsedCorridorShareParams = {};

  const from = sp.get('from')?.trim();
  const to = sp.get('to')?.trim();
  const infra = sp.get('infra')?.trim();

  if (from && (!validCodes || validCodes.has(from))) {
    out.originCode = from;
  }
  if (to && (!validCodes || validCodes.has(to)) && to !== out.originCode) {
    out.destCode = to;
  }
  if (infra && VALID_INFRA_TYPES.has(infra as CorridorInfraType)) {
    out.infraType = infra as CorridorInfraType;
  }

  return out;
}

const BUDGET_CSV_HEADER = [
  'Kode_BPS',
  'Wilayah',
  'Provinsi',
  'Anggaran_Logistik_5Th_Rp_T',
  'Anggaran_IPM_5Th_Rp_T',
  'Total_Anggaran_5Th_Rp_T',
  'Tahun',
  'PDRB_Baseline_Jt_Rp',
  'Kontribusi_Logistik_Jt_Rp',
  'Kontribusi_IPM_Jt_Rp',
  'Kontribusi_Sinergi_Jt_Rp',
  'Total_Tambahan_Kebijakan_Jt_Rp',
  'PDRB_Simulasi_Jt_Rp',
  'Uplift_Kebijakan_Pct',
  'IPM_Baseline_Poin',
  'IPM_Simulasi_Poin',
  'Kemiskinan_Baseline_Pct',
  'Kemiskinan_Simulasi_Pct',
];

export function buildBudgetProjectionCsv(result: BudgetSimulationResult): string {
  const lines = [BUDGET_CSV_HEADER.map(escapeCsvCell).join(',')];

  for (const row of result.yearly) {
    lines.push(
      [
        result.region.bpsCode,
        result.region.name,
        result.region.provinceName,
        result.input.logisticsBudgetTrillion,
        result.input.humanDevBudgetTrillion,
        result.totalBudgetTrillion,
        row.year,
        row.baselineGrp,
        row.logisticsGainGrp,
        row.humanDevGainGrp,
        row.synergyGainGrp,
        row.totalPolicyGainGrp,
        row.simulatedGrp,
        row.policyUpliftPct,
        row.baselineIpm,
        row.simulatedIpm,
        row.baselinePoverty,
        row.simulatedPoverty,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildBudgetProjectionCsvFilename(result: BudgetSimulationResult): string {
  const slug = result.region.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const logStr = result.input.logisticsBudgetTrillion.toFixed(1).replace('.', 'p');
  const humStr = result.input.humanDevBudgetTrillion.toFixed(1).replace('.', 'p');
  return `simulasi-pdrb-5th-${result.region.bpsCode}-${slug || 'wilayah'}-log${logStr}T-ipm${humStr}T.csv`;
}

export interface ParsedBudgetCompareParams {
  compareMode?: boolean;
  logA?: number;
  humA?: number;
  logB?: number;
  humB?: number;
}

export function buildBudgetCompareShareQuery(params: {
  targetCode: string;
  logA: number;
  humA: number;
  logB: number;
  humB: number;
}): string {
  const sp = new URLSearchParams();
  sp.set('target', params.targetCode);
  sp.set('mode', 'budget');
  sp.set('view', 'compare');
  sp.set('logA', String(clamp(roundToQuarter(params.logA), 0, 20)));
  sp.set('humA', String(clamp(roundToQuarter(params.humA), 0, 20)));
  sp.set('logB', String(clamp(roundToQuarter(params.logB), 0, 20)));
  sp.set('humB', String(clamp(roundToQuarter(params.humB), 0, 20)));
  return `?${sp.toString()}`;
}

export function parseBudgetCompareParams(search: string): ParsedBudgetCompareParams {
  const sp = new URLSearchParams(search);
  const out: ParsedBudgetCompareParams = {};
  if (sp.get('view') === 'compare') {
    out.compareMode = true;
  }

  const parseNum = (key: string): number | undefined => {
    const raw = sp.get(key);
    if (raw === null || raw.trim() === '') return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? clamp(roundToQuarter(n), 0, 20) : undefined;
  };

  out.logA = parseNum('logA');
  out.humA = parseNum('humA');
  out.logB = parseNum('logB');
  out.humB = parseNum('humB');
  return out;
}

const COMPARE_CSV_HEADER = [
  'Kode_BPS',
  'Wilayah',
  'Provinsi',
  'Tahun',
  'PDRB_Baseline_Jt_Rp',
  'Kebijakan_A_PDRB_Jt_Rp',
  'Kebijakan_B_PDRB_Jt_Rp',
  'Selisih_PDRB_B_Minus_A_Jt_Rp',
  'Kebijakan_A_IPM',
  'Kebijakan_B_IPM',
  'Selisih_IPM_B_Minus_A',
  'A_Logistik_Rp_T',
  'A_IPM_Rp_T',
  'B_Logistik_Rp_T',
  'B_IPM_Rp_T',
];

export function buildBudgetComparisonCsv(
  comparison: import('../engine/budgetPolicyEngine').BudgetPolicyComparisonResult,
): string {
  const lines = [COMPARE_CSV_HEADER.map(escapeCsvCell).join(',')];

  for (const row of comparison.yearlyComparison) {
    lines.push(
      [
        comparison.region.bpsCode,
        comparison.region.name,
        comparison.region.provinceName,
        row.year,
        row.baselineGrp,
        row.policyAGrp,
        row.policyBGrp,
        row.gapBMinusAGrp,
        row.policyAIpm,
        row.policyBIpm,
        row.gapBMinusAIpm,
        comparison.policyA.input.logisticsBudgetTrillion,
        comparison.policyA.input.humanDevBudgetTrillion,
        comparison.policyB.input.logisticsBudgetTrillion,
        comparison.policyB.input.humanDevBudgetTrillion,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

