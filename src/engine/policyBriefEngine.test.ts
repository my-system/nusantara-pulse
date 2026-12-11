import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  formatPolicyBriefMarkdown,
  generateExecutivePolicyBrief,
} from './policyBriefEngine';

test('generateExecutivePolicyBrief synthesizes complete multi-engine brief and valid Markdown for Kab. Morowali', () => {
  const brief = generateExecutivePolicyBrief(REGENCIES_DATA, '7206', 'pemda');
  assert.ok(brief);
  assert.equal(brief.region.bpsCode, '7206');
  assert.equal(brief.metricsTable.length, 6);
  assert.equal(brief.trendSeries.length, 9);
  assert.equal(brief.priorities.length, 3);
  assert.ok(brief.resilienceScore > 0 && brief.resilienceScore <= 100);

  const md = formatPolicyBriefMarkdown(brief);
  assert.ok(md.includes('Kab. Morowali'));
  assert.ok(md.includes('## 4. Tiga Prioritas Kebijakan 5 Tahun'));
  assert.ok(md.includes('| Indikator |'));
});

test('generateExecutivePolicyBrief adapts tone cleanly across pemda, investor, and akademik', () => {
  const inv = generateExecutivePolicyBrief(REGENCIES_DATA, '3578', 'investor');
  const akad = generateExecutivePolicyBrief(REGENCIES_DATA, '3578', 'akademik');
  assert.ok(inv && akad);
  assert.notEqual(inv.executiveHeadline, akad.executiveHeadline);
  assert.notEqual(inv.executiveSummary, akad.executiveSummary);
});
