import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  ALLOCATOR_PRESETS,
  buildAllocatorPlanCsv,
  runCapitalAllocator,
} from './capitalAllocatorEngine';

test('runCapitalAllocator honors budget cap, region count, and produces 11-point Pareto frontier', () => {
  const res = runCapitalAllocator(REGENCIES_DATA, {
    budgetTrillionRp: 50,
    maxRegions: 15,
    islandFilter: 'all',
    weights: ALLOCATOR_PRESETS[0].weights,
    year: 2025,
  });

  assert.equal(res.allocations.length, 15);
  assert.ok(
    Math.abs(res.totalAllocatedTrillionRp - 50) < 0.5,
    `Expected ~50T allocated, got ${res.totalAllocatedTrillionRp}`,
  );
  assert.equal(res.paretoFrontier.length, 11);
  assert.equal(
    res.paretoFrontier.filter((p) => p.isCurrentMix).length,
    1,
    'Exactly one Pareto point should mark current mix',
  );
  assert.ok(res.comparison.efficiencyGainPct > 0);
  assert.ok(res.totalEstimatedPeopleLifted > 10000);
});

test('eastern-equity preset allocates significantly more capital to Eastern Indonesia than growth-roi preset', () => {
  const eastern = runCapitalAllocator(REGENCIES_DATA, {
    budgetTrillionRp: 60,
    maxRegions: 15,
    islandFilter: 'all',
    weights: ALLOCATOR_PRESETS.find((p) => p.id === 'eastern-equity')!.weights,
  });
  const roi = runCapitalAllocator(REGENCIES_DATA, {
    budgetTrillionRp: 60,
    maxRegions: 15,
    islandFilter: 'all',
    weights: ALLOCATOR_PRESETS.find((p) => p.id === 'growth-roi')!.weights,
  });

  assert.ok(
    eastern.easternBudgetSharePct > roi.easternBudgetSharePct,
    `Expected eastern share (${eastern.easternBudgetSharePct}%) > ROI share (${roi.easternBudgetSharePct}%)`,
  );
});

test('buildAllocatorPlanCsv outputs valid header and row count matching allocations', () => {
  const res = runCapitalAllocator(REGENCIES_DATA, {
    budgetTrillionRp: 40,
    maxRegions: 10,
    islandFilter: 'Sulawesi',
    weights: ALLOCATOR_PRESETS[1].weights,
  });
  assert.ok(res.allocations.every((a) => a.islandGroup === 'Sulawesi'));
  const csv = buildAllocatorPlanCsv(res);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, res.allocations.length + 1);
  assert.ok(lines[0].includes('Alokasi (Rp Triliun)'));
});
