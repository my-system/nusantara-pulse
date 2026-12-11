import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  compareBudgetPolicies,
  simulateFiveYearBudgetPolicy,
} from '../engine/budgetPolicyEngine';
import {
  buildBudgetCompareShareQuery,
  buildBudgetComparisonCsv,
  buildBudgetProjectionCsv,
  buildBudgetProjectionCsvFilename,
  buildBudgetShareQuery,
  buildCorridorShareQuery,
  loadSavedBudgetScenarios,
  loadSavedCorridorPortfolio,
  parseBudgetCompareParams,
  parseBudgetShareParams,
  parseCorridorShareParams,
  saveBudgetScenarios,
  saveCorridorPortfolio,
  type SavedBudgetScenario,
} from './scenarioShareUtils';
import type { CustomCorridorSpec } from '../engine/corridorSandboxEngine';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key: string, value: string): void {
      map.set(key, value);
    },
  };
}

test('budget share query round-trips logistics, human dev, and lock state safely', () => {
  const query = buildBudgetShareQuery({
    targetCode: '7206',
    logisticsBudget: 4.25,
    humanDevBudget: 2.75,
    envelopeLocked: true,
  });

  assert.ok(query.includes('target=7206'));
  assert.ok(query.includes('mode=budget'));
  assert.ok(query.includes('lock=1'));

  const parsed = parseBudgetShareParams(query);
  assert.equal(parsed.logisticsBudget, 4.25);
  assert.equal(parsed.humanDevBudget, 2.75);
  assert.equal(parsed.envelopeLocked, true);

  // Out-of-bounds values clamp cleanly and invalid strings are ignored
  const clamped = parseBudgetShareParams('?log=99&hum=-5&lock=0');
  assert.equal(clamped.logisticsBudget, 20);
  assert.equal(clamped.humanDevBudget, 0);
  assert.equal(clamped.envelopeLocked, false);

  const invalid = parseBudgetShareParams('?log=abc&hum=');
  assert.equal(invalid.logisticsBudget, undefined);
  assert.equal(invalid.humanDevBudget, undefined);
});

test('corridor share query round-trips origin, destination, and infra type with code validation', () => {
  const validCodes = new Set(REGENCIES_DATA.map((r) => r.bpsCode));
  const query = buildCorridorShareQuery({
    originCode: '7206',
    destCode: '7371',
    infraType: 'tol-laut',
  });

  const parsed = parseCorridorShareParams(query, validCodes);
  assert.equal(parsed.originCode, '7206');
  assert.equal(parsed.destCode, '7371');
  assert.equal(parsed.infraType, 'tol-laut');

  // Reject identical origin/dest and invalid infra types
  const invalid = parseCorridorShareParams('?from=7206&to=7206&infra=teleport', validCodes);
  assert.equal(invalid.originCode, '7206');
  assert.equal(invalid.destCode, undefined);
  assert.equal(invalid.infraType, undefined);
});

test('localStorage persistence helpers save, reload, and recover from corrupt JSON', () => {
  const storage = createMemoryStorage();
  const sample: SavedBudgetScenario[] = [
    {
      id: 'sc-1',
      label: 'Logistik 4T / IPM 2T',
      regionCode: '7206',
      regionName: 'Kab. Morowali',
      logisticsBudget: 4,
      humanDevBudget: 2,
      projectedGrp2030: 295.4,
      projected5YrGrowthPct: 32.1,
      cagrPct: 5.7,
      ipm2030: 76.8,
    },
  ];

  assert.equal(saveBudgetScenarios(sample, storage), true);
  const reloaded = loadSavedBudgetScenarios(storage);
  assert.equal(reloaded.length, 1);
  assert.equal(reloaded[0].regionCode, '7206');

  // Corrupt JSON returns empty array gracefully
  storage.setItem('np3d_budget_scenarios_v1', '{not valid json');
  assert.deepEqual(loadSavedBudgetScenarios(storage), []);

  // Corridor portfolio round-trip + fallback
  const fallback: CustomCorridorSpec[] = [
    { id: 'f1', originCode: '7206', destCode: '7371', infraType: 'hilirisasi' },
  ];
  assert.deepEqual(loadSavedCorridorPortfolio(fallback, storage), fallback);

  const customPortfolio: CustomCorridorSpec[] = [
    { id: 'c1', originCode: '9502', destCode: '9171', infraType: 'jembatan-logistik' },
  ];
  assert.equal(saveCorridorPortfolio(customPortfolio, storage), true);
  const loadedPortfolio = loadSavedCorridorPortfolio(fallback, storage);
  assert.equal(loadedPortfolio.length, 1);
  assert.equal(loadedPortfolio[0].originCode, '9502');
});

test('5-year budget CSV export produces UTF-8 BOM, 6 yearly rows (2025-2030), and safe filename', () => {
  const res = simulateFiveYearBudgetPolicy(REGENCIES_DATA, '7206', {
    logisticsBudgetTrillion: 3.5,
    humanDevBudgetTrillion: 2.5,
  });
  assert.ok(res);

  const csv = buildBudgetProjectionCsv(res);
  assert.ok(csv.startsWith('\uFEFF'), 'Expected UTF-8 BOM for Excel compatibility');
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 7, 'Expected 1 header row + 6 yearly rows (2025..2030)');
  assert.ok(lines[0].includes('PDRB_Simulasi_Jt_Rp'));
  assert.ok(lines[1].includes('2025'));
  assert.ok(lines[6].includes('2030'));

  const filename = buildBudgetProjectionCsvFilename(res);
  assert.ok(filename.endsWith('.csv'));
  assert.ok(filename.includes('7206'));
  assert.ok(filename.includes('log3p5T'));
});

test('side-by-side comparison share query and CSV export round-trip cleanly', () => {
  const query = buildBudgetCompareShareQuery({
    targetCode: '7206',
    logA: 4.5,
    humA: 1.5,
    logB: 1.5,
    humB: 4.5,
  });
  assert.ok(query.includes('view=compare'));
  const parsed = parseBudgetCompareParams(query);
  assert.equal(parsed.compareMode, true);
  assert.equal(parsed.logA, 4.5);
  assert.equal(parsed.humA, 1.5);
  assert.equal(parsed.logB, 1.5);
  assert.equal(parsed.humB, 4.5);

  const comp = compareBudgetPolicies(
    REGENCIES_DATA,
    '7206',
    { logisticsBudgetTrillion: 4.5, humanDevBudgetTrillion: 1.5 },
    { logisticsBudgetTrillion: 1.5, humanDevBudgetTrillion: 4.5 },
  );
  assert.ok(comp);
  const csv = buildBudgetComparisonCsv(comp);
  assert.ok(csv.startsWith('\uFEFF'));
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 7);
  assert.ok(lines[0].includes('Selisih_PDRB_B_Minus_A_Jt_Rp'));
});

