export type BpsSyncPhase = 'idle' | 'connecting' | 'fetching' | 'hydrating' | 'ready' | 'error';

export type BpsSyncVisualMode = 'syncing' | 'live' | 'cached' | 'snapshot' | 'error';

export interface BpsSyncStatusInput {
  source: 'live-bps' | 'official-snapshot';
  cached: boolean;
  hasServerKey: boolean;
  syncing: boolean;
  phase: BpsSyncPhase;
  progressPct: number;
  lastError: string | null;
  note: string | null;
  matchedProvinces: number;
  matchedRegencies: number;
}

export interface BpsSyncStatusView {
  mode: BpsSyncVisualMode;
  shortLabel: string;
  badgeLabel: string;
  headline: string;
  detail: string;
  progressPct: number;
  phaseLabel: string;
  dotTone: 'emerald' | 'terracotta' | 'amber' | 'rose';
}

export function getPhaseLabel(phase: BpsSyncPhase): string {
  switch (phase) {
    case 'connecting':
      return 'Menghubungi proxy WebAPI BPS...';
    case 'fetching':
      return 'Mengambil 5 variabel resmi BPS (2022–2025)...';
    case 'hydrating':
      return 'Memperbarui 38 provinsi & 514 kab/kota di store lokal...';
    case 'ready':
      return 'Store lokal tersinkronisasi penuh';
    case 'error':
      return 'Gagal menghubungi proxy; memakai snapshot lokal';
    default:
      return 'Menunggu sinkronisasi';
  }
}

export function deriveBpsSyncStatusView(input: BpsSyncStatusInput): BpsSyncStatusView {
  const clampedProgress = Math.max(0, Math.min(100, Math.round(input.progressPct)));

  if (input.syncing) {
    return {
      mode: 'syncing',
      shortLabel: `Sync ${clampedProgress}%`,
      badgeLabel: 'MENYINKRONKAN',
      headline: 'Sinkronisasi WebAPI BPS',
      detail: getPhaseLabel(input.phase),
      progressPct: clampedProgress,
      phaseLabel: getPhaseLabel(input.phase),
      dotTone: 'amber',
    };
  }

  if (input.lastError) {
    return {
      mode: 'error',
      shortLabel: 'BPS Fallback',
      badgeLabel: 'SNAPSHOT FALLBACK',
      headline: 'Menggunakan Snapshot Resmi BPS',
      detail: input.lastError,
      progressPct: 100,
      phaseLabel: getPhaseLabel('error'),
      dotTone: 'rose',
    };
  }

  if (input.source === 'live-bps' && !input.cached) {
    return {
      mode: 'live',
      shortLabel: 'BPS Live',
      badgeLabel: 'LIVE API',
      headline: 'Data WebAPI BPS Live',
      detail: `Tersinkron langsung dari webapi.bps.go.id ke store lokal (${input.matchedProvinces} prov, ${input.matchedRegencies} kab/kota).`,
      progressPct: 100,
      phaseLabel: getPhaseLabel('ready'),
      dotTone: 'emerald',
    };
  }

  if (input.source === 'live-bps' && input.cached) {
    return {
      mode: 'cached',
      shortLabel: 'BPS Cache',
      badgeLabel: 'CACHED LIVE',
      headline: 'Data BPS dari Cache Server',
      detail:
        input.note ??
        `Data resmi WebAPI BPS aktif di store lokal via cache server 6 jam (${input.matchedProvinces} prov, ${input.matchedRegencies} kab/kota).`,
      progressPct: 100,
      phaseLabel: getPhaseLabel('ready'),
      dotTone: 'terracotta',
    };
  }

  return {
    mode: 'snapshot',
    shortLabel: 'BPS Lokal',
    badgeLabel: 'CACHED SNAPSHOT',
    headline: 'Snapshot Resmi BPS (Lokal)',
    detail:
      input.note ??
      `Memuat snapshot resmi BPS 2022–2025 tersimpan lokal (${input.matchedProvinces} prov, ${input.matchedRegencies} kab/kota).`,
    progressPct: 100,
    phaseLabel: getPhaseLabel('ready'),
    dotTone: 'terracotta',
  };
}
