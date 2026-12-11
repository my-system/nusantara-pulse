import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { PROVINCES_DATA } from '../data/provincesSeed';
import {
  compareBudgetPolicies,
  findOptimalBudgetSplit,
  POLICY_MATCHUP_PRESETS,
  simulateFiveYearBudgetPolicy,
} from './budgetPolicyEngine';

test('zero budget allocation reproduces exact BPS 2025-2030 baseline with zero policy uplift', () => {
  const res = simulateFiveYearBudgetPolicy(REGENCIES_DATA, '7206', {
    logisticsBudgetTrillion: 0,
    humanDevBudgetTrillion: 0,
  });
  assert.ok(res, 'Expected valid result for Kab. Morowali (7206)');
  assert.equal(res.yearly.length, 6);
  assert.equal(res.policyGrpGain2030, 0);
  assert.equal(res.policyGrowthBonusPp, 0);
  assert.equal(res.cagrBonusPp, 0);
  assert.equal(res.projectedGrp2030, res.baselineGrp2030);
  assert.equal(res.ipmGain2030, 0);
});

test('increasing logistics and human development budgets increases 5-year GRP growth with diminishing returns', () => {
  const low = simulateFiveYearBudgetPolicy(REGENCIES_DATA, '9502', {
    logisticsBudgetTrillion: 2,
    humanDevBudgetTrillion: 2,
  });
  const mid = simulateFiveYearBudgetPolicy(REGENCIES_DATA, '9502', {
    logisticsBudgetTrillion: 6,
    humanDevBudgetTrillion: 6,
  });
  const high = simulateFiveYearBudgetPolicy(REGENCIES_DATA, '9502', {
    logisticsBudgetTrillion: 12,
    humanDevBudgetTrillion: 12,
  });

  assert.ok(low && mid && high);
  assert.ok(low.projectedGrp2030 > low.baselineGrp2030);
  assert.ok(mid.projectedGrp2030 > low.projectedGrp2030);
  assert.ok(high.projectedGrp2030 > mid.projectedGrp2030);
  // Diminishing marginal returns: GRP gain per Rp 1T decreases as total budget scales up
  assert.ok(
    low.grpGainPerTrillion > high.grpGainPerTrillion,
    `Expected diminishing marginal return (${low.grpGainPerTrillion} > ${high.grpGainPerTrillion})`,
  );
});

test('balanced allocation generates positive cross-sector synergy while single-sector allocation has zero synergy', () => {
  const logOnly = simulateFiveYearBudgetPolicy(REGENCIES_DATA, '9524', {
    logisticsBudgetTrillion: 6,
    humanDevBudgetTrillion: 0,
  });
  const balanced = simulateFiveYearBudgetPolicy(REGENCIES_DATA, '9524', {
    logisticsBudgetTrillion: 3,
    humanDevBudgetTrillion: 3,
  });

  assert.ok(logOnly && balanced);
  assert.equal(logOnly.yearly[5].synergyGainGrp, 0);
  assert.ok(balanced.yearly[5].synergyGainGrp > 0);
  // Balanced split outperforms single-sector extremes at equal Rp 6T budget
  assert.ok(
    balanced.projectedGrp2030 > logOnly.projectedGrp2030,
    'Balanced 50/50 split should outperform 100/0 due to concavity + synergy',
  );
});

test('logistics delivers higher early Year 1 share whereas human development accelerates later years', () => {
  const logOnly = simulateFiveYearBudgetPolicy(REGENCIES_DATA, '7371', {
    logisticsBudgetTrillion: 5,
    humanDevBudgetTrillion: 0,
  });
  const humOnly = simulateFiveYearBudgetPolicy(REGENCIES_DATA, '7371', {
    logisticsBudgetTrillion: 0,
    humanDevBudgetTrillion: 5,
  });

  assert.ok(logOnly && humOnly);
  const logY1Ratio = logOnly.yearly[1].logisticsGainGrp / logOnly.yearly[5].logisticsGainGrp;
  const humY1Ratio = humOnly.yearly[1].humanDevGainGrp / humOnly.yearly[5].humanDevGainGrp;
  assert.ok(
    logY1Ratio > humY1Ratio,
    `Logistics Year 1 ramp (${logY1Ratio}) should exceed Human Dev Year 1 ramp (${humY1Ratio})`,
  );
});

test('optimal split solver works across both regencies and provinces and reflects structural deficits', () => {
  const jayawijaya = REGENCIES_DATA.find((r) => r.bpsCode === '9502');
  const morowali = REGENCIES_DATA.find((r) => r.bpsCode === '7206');
  const provPapua = PROVINCES_DATA[0];

  assert.ok(jayawijaya && morowali && provPapua);
  const optJayawijaya = findOptimalBudgetSplit(jayawijaya, 8);
  const optMorowali = findOptimalBudgetSplit(morowali, 8);
  const provSim = simulateFiveYearBudgetPolicy(PROVINCES_DATA, provPapua.bpsCode, {
    logisticsBudgetTrillion: 4,
    humanDevBudgetTrillion: 4,
  });

  assert.equal(optJayawijaya.logisticsSharePct + optJayawijaya.humanDevSharePct, 100);
  assert.equal(optMorowali.logisticsSharePct + optMorowali.humanDevSharePct, 100);
  assert.ok(provSim && provSim.projected5YrGrowthPct > provSim.baseline5YrGrowthPct);
  assert.equal(simulateFiveYearBudgetPolicy(REGENCIES_DATA, 'INVALID', {
    logisticsBudgetTrillion: 3,
    humanDevBudgetTrillion: 3,
  }), null);
});

test('compareBudgetPolicies detects tie on identical allocations and winner on asymmetric budgets', () => {
  const tie = compareBudgetPolicies(
    REGENCIES_DATA,
    '7206',
    { logisticsBudgetTrillion: 3, humanDevBudgetTrillion: 3 },
    { logisticsBudgetTrillion: 3, humanDevBudgetTrillion: 3 },
  );
  assert.ok(tie);
  assert.equal(tie.grp2030Winner, 'tie');
  assert.equal(tie.ipmWinner, 'tie');
  assert.equal(tie.grp2030Diff, 0);
  assert.equal(tie.yearlyComparison.length, 6);

  const scaled = compareBudgetPolicies(
    REGENCIES_DATA,
    '7206',
    { logisticsBudgetTrillion: 2, humanDevBudgetTrillion: 2 },
    { logisticsBudgetTrillion: 6, humanDevBudgetTrillion: 6 },
  );
  assert.ok(scaled);
  assert.equal(scaled.grp2030Winner, 'B');
  assert.equal(scaled.ipmWinner, 'B');
  // Diminishing returns: smaller Rp 4T Policy A has higher fiscal efficiency per Rp 1T than Rp 12T Policy B
  assert.equal(scaled.efficiencyWinner, 'A');
  assert.ok(scaled.efficiencyDiff < 0);
});

test('compareBudgetPolicies captures logistics vs human-capital trade-off and works across all presets', () => {
  const matchup = compareBudgetPolicies(
    REGENCIES_DATA,
    '7206',
    { logisticsBudgetTrillion: 4.5, humanDevBudgetTrillion: 1.5 },
    { logisticsBudgetTrillion: 1.5, humanDevBudgetTrillion: 4.5 },
  );
  assert.ok(matchup);
  // Policy B (Human Dev focused) always beats Policy A (Logistics focused) on IPM & poverty drop
  assert.equal(matchup.ipmWinner, 'B');
  assert.ok(matchup.ipm2030Diff > 0);
  // Policy A (Logistics focused) leads in early Year 1 (2026) due to faster ramp
  assert.ok(matchup.yearlyComparison[1].gapBMinusAGrp < 0);

  for (const preset of POLICY_MATCHUP_PRESETS) {
    const res = compareBudgetPolicies(
      REGENCIES_DATA,
      '9502',
      preset.policyA,
      preset.policyB,
    );
    assert.ok(res, `Expected valid comparison for preset ${preset.id}`);
    assert.ok(res.comparisonVerdict.length > 20);
  }
});

