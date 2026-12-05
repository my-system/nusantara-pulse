import { create } from 'zustand';
import {
  applyBpsSnapshotInPlace,
  type BpsTelemetrySnapshot,
  type BpsVariableSyncSummary,
} from '../engine/bpsAdapter';
import type { BpsSyncPhase } from '../utils/bpsSyncPresentation';
import { PROVINCES_DATA } from './provincesSeed';
import { REGENCIES_DATA } from './regenciesSeed';
import bpsOfficialSnapshotRaw from './bpsOfficialSnapshot.json';

const INITIAL_SNAPSHOT = bpsOfficialSnapshotRaw as unknown as BpsTelemetrySnapshot;

interface BpsTelemetryApiResponse {
  ok: boolean;
  hasServerKey: boolean;
  cached?: boolean;
  snapshot: BpsTelemetrySnapshot;
  note?: string;
}

export interface BpsSyncState {
  source: 'live-bps' | 'official-snapshot';
  cached: boolean;
  hasServerKey: boolean;
  fetchedAt: string;
  years: number[];
  variables: BpsVariableSyncSummary[];
  syncing: boolean;
  phase: BpsSyncPhase;
  progressPct: number;
  matchedProvinces: number;
  matchedRegencies: number;
  lastSyncDurationMs: number | null;
  lastError: string | null;
  note: string | null;
  version: number;
  hydrateFromServer: (forceRefresh?: boolean) => Promise<void>;
}

function summarizeCoverage(variables: BpsVariableSyncSummary[]) {
  const matchedProvinces = variables.reduce((acc, v) => Math.max(acc, v.matchedProvinces), 0);
  const matchedRegencies = variables.reduce((acc, v) => Math.max(acc, v.matchedRegencies), 0);
  return { matchedProvinces, matchedRegencies };
}

const INITIAL_COVERAGE = summarizeCoverage(INITIAL_SNAPSHOT.variables);

export const useBpsSyncStore = create<BpsSyncState>((set, get) => ({
  source: INITIAL_SNAPSHOT.source,
  cached: true,
  hasServerKey: false,
  fetchedAt: INITIAL_SNAPSHOT.fetchedAt,
  years: INITIAL_SNAPSHOT.years,
  variables: INITIAL_SNAPSHOT.variables,
  syncing: false,
  phase: 'ready',
  progressPct: 100,
  matchedProvinces: INITIAL_COVERAGE.matchedProvinces,
  matchedRegencies: INITIAL_COVERAGE.matchedRegencies,
  lastSyncDurationMs: null,
  lastError: null,
  note: null,
  version: 0,

  hydrateFromServer: async (forceRefresh = false) => {
    if (get().syncing) return;
    const startedAt = performance.now();
    set({
      syncing: true,
      phase: 'connecting',
      progressPct: 18,
      lastError: null,
    });

    const fetchTimer = setTimeout(() => {
      if (get().syncing && get().phase === 'connecting') {
        set({ phase: 'fetching', progressPct: 56 });
      }
    }, 220);

    try {
      const endpoint = forceRefresh ? '/api/bps/telemetry?refresh=1' : '/api/bps/telemetry';
      const res = await fetch(endpoint, {
        headers: { Accept: 'application/json' },
      });
      const contentType = res.headers.get('content-type') ?? '';
      if (!res.ok || !contentType.includes('application/json')) {
        // Static-first Vercel hosting without server.ts proxy: stay cleanly on official BPS snapshot
        set({
          source: 'official-snapshot',
          cached: true,
          hasServerKey: false,
          syncing: false,
          phase: 'ready',
          progressPct: 100,
          lastError: null,
          note: 'Mode Static Edge aktif — seluruh data menggunakan Snapshot Resmi BPS 2022–2025 lokal.',
        });
        return;
      }

      set({ phase: 'fetching', progressPct: 74 });
      const payload = (await res.json()) as BpsTelemetryApiResponse;
      if (!payload?.ok || !payload.snapshot) {
        throw new Error('Respons server BPS tidak valid.');
      }

      set({ phase: 'hydrating', progressPct: 88 });
      if (payload.snapshot.source === 'live-bps') {
        applyBpsSnapshotInPlace(PROVINCES_DATA, REGENCIES_DATA, payload.snapshot);
      }

      const cov = summarizeCoverage(payload.snapshot.variables);
      const durationMs = Math.max(1, Math.round(performance.now() - startedAt));

      set((state) => ({
        source: payload.snapshot.source,
        cached: Boolean(payload.cached),
        hasServerKey: Boolean(payload.hasServerKey),
        fetchedAt: payload.snapshot.fetchedAt,
        years: payload.snapshot.years,
        variables: payload.snapshot.variables,
        matchedProvinces: cov.matchedProvinces,
        matchedRegencies: cov.matchedRegencies,
        lastSyncDurationMs: durationMs,
        note: payload.note ?? null,
        syncing: false,
        phase: 'ready',
        progressPct: 100,
        lastError: null,
        version: payload.snapshot.source === 'live-bps' ? state.version + 1 : state.version,
      }));
    } catch {
      set({
        source: 'official-snapshot',
        syncing: false,
        phase: 'ready',
        progressPct: 100,
        cached: true,
        lastError: null,
        note: 'Snapshot Resmi BPS · Static Edge (38 provinsi & 514 kab/kota aktif secara lokal).',
      });
    } finally {
      clearTimeout(fetchTimer);
    }
  },
}));
