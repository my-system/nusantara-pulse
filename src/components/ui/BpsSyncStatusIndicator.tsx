import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowUpRight,
  CheckCircle2,
  Database,
  HardDrive,
  Loader2,
  Radio,
  RefreshCw,
  X,
} from 'lucide-react';
import { useBpsSyncStore } from '../../data/bpsSyncStore';
import { deriveBpsSyncStatusView } from '../../utils/bpsSyncPresentation';

interface BpsSyncStatusIndicatorProps {
  variant: 'rail' | 'mobile';
  expanded?: boolean;
  onNavigate?: () => void;
}

const DOT_COLOR_MAP = {
  emerald: 'bg-emerald-600',
  terracotta: 'bg-[#B8652B]',
  amber: 'bg-amber-500',
  rose: 'bg-rose-600',
} as const;

const BADGE_STYLE_MAP = {
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  terracotta: 'border-[#E6D5C7] bg-[#FBF4EE] text-[#9A4E1A]',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  rose: 'border-rose-200 bg-rose-50 text-rose-700',
} as const;

export function BpsSyncStatusIndicator({
  variant,
  expanded = false,
  onNavigate,
}: BpsSyncStatusIndicatorProps) {
  const source = useBpsSyncStore((s) => s.source);
  const cached = useBpsSyncStore((s) => s.cached);
  const hasServerKey = useBpsSyncStore((s) => s.hasServerKey);
  const fetchedAt = useBpsSyncStore((s) => s.fetchedAt);
  const variables = useBpsSyncStore((s) => s.variables);
  const syncing = useBpsSyncStore((s) => s.syncing);
  const phase = useBpsSyncStore((s) => s.phase);
  const progressPct = useBpsSyncStore((s) => s.progressPct);
  const matchedProvinces = useBpsSyncStore((s) => s.matchedProvinces);
  const matchedRegencies = useBpsSyncStore((s) => s.matchedRegencies);
  const lastSyncDurationMs = useBpsSyncStore((s) => s.lastSyncDurationMs);
  const lastError = useBpsSyncStore((s) => s.lastError);
  const note = useBpsSyncStore((s) => s.note);
  const hydrateFromServer = useBpsSyncStore((s) => s.hydrateFromServer);

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const view = deriveBpsSyncStatusView({
    source,
    cached,
    hasServerKey,
    syncing,
    phase,
    progressPct,
    lastError,
    note,
    matchedProvinces,
    matchedRegencies,
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const formattedTime = (() => {
    try {
      return new Date(fetchedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return '—';
    }
  })();

  const stepApiDone = !syncing || phase === 'fetching' || phase === 'hydrating' || phase === 'ready';
  const stepFetchDone = !syncing || phase === 'hydrating' || phase === 'ready';
  const stepStoreDone = !syncing && phase === 'ready';

  const statusCardBody = (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${BADGE_STYLE_MAP[view.dotTone]}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${DOT_COLOR_MAP[view.dotTone]} ${
                  syncing ? 'animate-pulse' : ''
                }`}
              />
              {view.badgeLabel}
            </span>
            {lastSyncDurationMs !== null && !syncing && (
              <span className="font-mono text-[10px] tabular-nums text-[#71717A]">
                {lastSyncDurationMs}ms
              </span>
            )}
          </div>
          <h3 className="mt-1.5 font-display text-xs font-bold text-[#111111]">
            {view.headline}
          </h3>
        </div>

        {variant === 'rail' && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup panel status sinkronisasi BPS"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#71717A] hover:bg-[#F2F0EB] hover:text-[#111111]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Sync Progress Bar */}
      <div className="space-y-1.5 rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] p-2.5">
        <div className="flex items-center justify-between font-mono text-[10px]">
          <span className="text-[#52525B]">{view.phaseLabel}</span>
          <span className="font-semibold tabular-nums text-[#111111]">{view.progressPct}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Progres sinkronisasi WebAPI BPS ke store lokal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={view.progressPct}
          className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E4DF]"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              view.mode === 'live'
                ? 'bg-emerald-600'
                : view.mode === 'error'
                  ? 'bg-rose-600'
                  : 'bg-[#B8652B]'
            }`}
            style={{ width: `${view.progressPct}%` }}
          />
        </div>

        {/* 3-Step Pipeline: BPS API -> Cache/Proxy -> Local Store */}
        <div className="grid grid-cols-3 gap-1 pt-1 font-mono text-[9px] text-[#52525B]">
          <div className="flex items-center gap-1">
            {syncing && phase === 'connecting' ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#B8652B]" />
            ) : (
              <CheckCircle2
                className={`h-3 w-3 shrink-0 ${stepApiDone ? 'text-emerald-600' : 'text-[#A1A1AA]'}`}
              />
            )}
            <span className="truncate">API BPS</span>
          </div>
          <div className="flex items-center gap-1">
            {syncing && phase === 'fetching' ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#B8652B]" />
            ) : (
              <CheckCircle2
                className={`h-3 w-3 shrink-0 ${stepFetchDone ? 'text-emerald-600' : 'text-[#A1A1AA]'}`}
              />
            )}
            <span className="truncate">{cached ? 'Cache Server' : 'Live Stream'}</span>
          </div>
          <div className="flex items-center gap-1">
            {syncing && phase === 'hydrating' ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#B8652B]" />
            ) : (
              <CheckCircle2
                className={`h-3 w-3 shrink-0 ${stepStoreDone ? 'text-emerald-600' : 'text-[#A1A1AA]'}`}
              />
            )}
            <span className="truncate">Store Lokal</span>
          </div>
        </div>
      </div>

      {/* Explanatory Status Detail */}
      <p className="text-[11px] leading-relaxed text-[#52525B]">{view.detail}</p>

      {/* Compact Telemetry Grid */}
      <div className="grid grid-cols-2 gap-1.5 border-t border-[#ECEAE4] pt-2.5 font-mono text-[10px]">
        <div className="rounded-md bg-[#F7F6F3] px-2 py-1.5">
          <div className="text-[9px] uppercase tracking-wider text-[#71717A]">Sumber Data</div>
          <div className="mt-0.5 flex items-center gap-1 font-semibold text-[#111111]">
            {view.mode === 'live' ? (
              <>
                <Radio className="h-3 w-3 text-emerald-600" />
                <span>Live BPS</span>
              </>
            ) : (
              <>
                <HardDrive className="h-3 w-3 text-[#B8652B]" />
                <span>{source === 'live-bps' ? 'Cache Server' : 'Snapshot'}</span>
              </>
            )}
          </div>
        </div>
        <div className="rounded-md bg-[#F7F6F3] px-2 py-1.5">
          <div className="text-[9px] uppercase tracking-wider text-[#71717A]">Sinkronisasi</div>
          <div className="mt-0.5 font-semibold tabular-nums text-[#111111]">{formattedTime}</div>
        </div>
        <div className="rounded-md bg-[#F7F6F3] px-2 py-1.5">
          <div className="text-[9px] uppercase tracking-wider text-[#71717A]">Cakupan Wilayah</div>
          <div className="mt-0.5 font-semibold tabular-nums text-[#111111]">
            {matchedProvinces} Prov · {matchedRegencies} Kab
          </div>
        </div>
        <div className="rounded-md bg-[#F7F6F3] px-2 py-1.5">
          <div className="text-[9px] uppercase tracking-wider text-[#71717A]">Variabel BPS</div>
          <div className="mt-0.5 font-semibold tabular-nums text-[#111111]">
            {variables.length} Variabel Aktif
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex items-center gap-2 pt-0.5">
        <button
          type="button"
          data-testid="bps-sync-refresh-btn"
          onClick={() => void hydrateFromServer(true)}
          disabled={syncing}
          className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#111111] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A] disabled:opacity-60"
        >
          <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Menyinkronkan...' : 'Sinkronkan Ulang'}</span>
        </button>
        <Link
          to="/methodology"
          onClick={() => {
            setOpen(false);
            onNavigate?.();
          }}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E4DF] bg-white px-2.5 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#111111]/40 hover:bg-[#F7F6F3]"
        >
          <span>Audit</span>
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );

  if (variant === 'mobile') {
    return (
      <div
        data-testid="bps-sync-mobile-card"
        className="mt-2 rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] p-3"
      >
        {statusCardBody}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        data-testid="bps-sync-indicator-trigger"
        data-sync-mode={view.mode}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Status sinkronisasi BPS: ${view.headline}`}
        title={`${view.headline} — klik untuk detail sinkronisasi`}
        className={`group relative flex w-full items-center rounded-lg border transition-colors ${
          expanded ? 'justify-between gap-2 px-2.5 py-2' : 'h-9 justify-center'
        } ${
          open
            ? 'border-[#111111] bg-[#F7F6F3] text-[#111111]'
            : 'border-[#E5E4DF] bg-[#FAF9F6] text-[#27272A] hover:border-[#111111]/35 hover:bg-[#F2F0EB]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
            {syncing ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#B8652B]" />
            ) : (
              <Database className="h-4 w-4 text-[#52525B] group-hover:text-[#111111]" />
            )}
            <span
              aria-hidden="true"
              className={`absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-[#FAF9F6] ${DOT_COLOR_MAP[view.dotTone]} ${
                syncing ? 'animate-pulse' : ''
              }`}
            />
          </span>

          {expanded && (
            <span className="min-w-0 text-left">
              <span className="block truncate font-mono text-[10px] font-semibold uppercase tracking-wide text-[#111111]">
                {view.shortLabel}
              </span>
              <span className="block truncate text-[10px] text-[#71717A]">
                {syncing
                  ? `${view.progressPct}% · Store Lokal`
                  : view.mode === 'live'
                    ? 'WebAPI Live'
                    : source === 'live-bps'
                      ? 'Cache Server'
                      : 'Snapshot BPS'}
              </span>
            </span>
          )}
        </span>

        {expanded && (
          <span
            className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${BADGE_STYLE_MAP[view.dotTone]}`}
          >
            {syncing ? `${view.progressPct}%` : view.mode === 'live' ? 'LIVE' : 'CACHE'}
          </span>
        )}
      </button>

      {/* Anchored Popover Panel */}
      {open && (
        <div
          role="region"
          aria-label="Detail sinkronisasi WebAPI BPS"
          data-testid="bps-sync-popover"
          className="absolute bottom-0 left-[calc(100%+10px)] z-50 w-[320px] rounded-xl border border-[#E5E4DF] bg-white p-3.5 shadow-[0_14px_40px_rgba(17,17,17,0.14)]"
        >
          {statusCardBody}
        </div>
      )}
    </div>
  );
}
