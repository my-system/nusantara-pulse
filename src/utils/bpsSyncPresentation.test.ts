import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveBpsSyncStatusView, getPhaseLabel } from './bpsSyncPresentation';

test('deriveBpsSyncStatusView reports live syncing progress and phase label', () => {
  const view = deriveBpsSyncStatusView({
    source: 'official-snapshot',
    cached: true,
    hasServerKey: true,
    syncing: true,
    phase: 'fetching',
    progressPct: 62,
    lastError: null,
    note: null,
    matchedProvinces: 38,
    matchedRegencies: 514,
  });

  assert.equal(view.mode, 'syncing');
  assert.equal(view.shortLabel, 'Sync 62%');
  assert.equal(view.badgeLabel, 'MENYINKRONKAN');
  assert.equal(view.progressPct, 62);
  assert.equal(view.dotTone, 'amber');
  assert.equal(view.phaseLabel, getPhaseLabel('fetching'));
});

test('deriveBpsSyncStatusView distinguishes fresh live BPS API from server-cached BPS data', () => {
  const liveView = deriveBpsSyncStatusView({
    source: 'live-bps',
    cached: false,
    hasServerKey: true,
    syncing: false,
    phase: 'ready',
    progressPct: 100,
    lastError: null,
    note: null,
    matchedProvinces: 38,
    matchedRegencies: 514,
  });

  assert.equal(liveView.mode, 'live');
  assert.equal(liveView.badgeLabel, 'LIVE API');
  assert.equal(liveView.dotTone, 'emerald');
  assert.match(liveView.detail, /38 prov, 514 kab\/kota/);

  const cachedView = deriveBpsSyncStatusView({
    source: 'live-bps',
    cached: true,
    hasServerKey: true,
    syncing: false,
    phase: 'ready',
    progressPct: 100,
    lastError: null,
    note: null,
    matchedProvinces: 38,
    matchedRegencies: 514,
  });

  assert.equal(cachedView.mode, 'cached');
  assert.equal(cachedView.badgeLabel, 'CACHED LIVE');
  assert.equal(cachedView.dotTone, 'terracotta');
});

test('deriveBpsSyncStatusView handles local snapshot and fallback error states cleanly', () => {
  const snapView = deriveBpsSyncStatusView({
    source: 'official-snapshot',
    cached: true,
    hasServerKey: false,
    syncing: false,
    phase: 'ready',
    progressPct: 100,
    lastError: null,
    note: null,
    matchedProvinces: 38,
    matchedRegencies: 514,
  });
  assert.equal(snapView.mode, 'snapshot');
  assert.equal(snapView.badgeLabel, 'CACHED SNAPSHOT');

  const errView = deriveBpsSyncStatusView({
    source: 'official-snapshot',
    cached: true,
    hasServerKey: true,
    syncing: false,
    phase: 'error',
    progressPct: 100,
    lastError: 'Server proxy BPS belum merespons.',
    note: null,
    matchedProvinces: 38,
    matchedRegencies: 514,
  });
  assert.equal(errView.mode, 'error');
  assert.equal(errView.dotTone, 'rose');
  assert.equal(errView.detail, 'Server proxy BPS belum merespons.');
});
