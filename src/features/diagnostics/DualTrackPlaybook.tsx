import { useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowRight,
  Building2,
  Clock,
  SlidersHorizontal,
  Store,
  Zap,
} from 'lucide-react';
import { ENDOWMENT_META } from '../../data/regionalEndowments';
import type { ActionRecommendation, DiagnosticReport } from '../../types/diagnostics';
import { buildSimulatorPresetUrl } from './archetypeStyles';
import { useShowcaseAction } from '../../utils/showcaseBridge';

interface DualTrackPlaybookProps {
  report: DiagnosticReport;
}

function formatPresetSummary(action: ActionRecommendation): string[] {
  const p = action.simulatorPreset;
  if (!p) return [];
  const parts: string[] = [];
  if (p.connectivityDelta) parts.push(`Konektivitas +${p.connectivityDelta}%`);
  if (p.internetDelta) parts.push(`Internet +${p.internetDelta}%`);
  if (p.nonMigasDelta) parts.push(`Non-Migas +${p.nonMigasDelta}%`);
  if (p.disasterMitigationDelta) parts.push(`Risiko ${p.disasterMitigationDelta}%`);
  return parts;
}

export function DualTrackPlaybook({ report }: DualTrackPlaybookProps) {
  const [activeTrack, setActiveTrack] = useState<ActionRecommendation['track']>('masyarakat-umkm');

  useShowcaseAction((event) => {
    if (event.type === 'dossier:set-playbook-track') {
      setActiveTrack(event.track);
    }
  });

  const isCommunity = activeTrack === 'masyarakat-umkm';
  const activeActions = isCommunity ? report.communityActions : report.governmentActions;

  return (
    <div
      data-testid="dual-track-playbook"
      data-showcase-id="dossier-dual-playbook"
      className="break-inside-avoid rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
    >
      {/* Header & Track Segmented Tabs */}
      <div className="flex flex-col gap-3 border-b border-[#ECEAE4] pb-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#047857]">
            DUAL-TRACK ACTION PLAYBOOK · {report.regionName.toUpperCase()}
          </div>
          <h3 className="mt-1 font-display text-lg font-bold tracking-tight text-[#111111]">
            Playbook Peluang Aksi &amp; Intervensi Kebijakan
          </h3>
          <p className="mt-0.5 text-xs text-[#52525B]">
            Rekomendasi terpisah untuk pelaku usaha lokal dan prioritas belanja pemerintah daerah,
            terhubung langsung ke Simulator What-If.
          </p>
        </div>

        {/* Accessible Tabs (≥44px tap targets) */}
        <div
          role="tablist"
          aria-label="Jalur Playbook Aksi"
          className="no-print grid grid-cols-2 gap-1.5 rounded-xl border border-[#E5E4DF] bg-[#F7F6F3] p-1 sm:inline-flex"
        >
          <button
            type="button"
            role="tab"
            id="tab-community"
            data-showcase-id="dossier-tab-umkm"
            aria-selected={isCommunity}
            aria-controls="panel-playbook"
            onClick={() => setActiveTrack('masyarakat-umkm')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              isCommunity
                ? 'bg-[#047857] text-white shadow-xs'
                : 'text-[#52525B] hover:bg-white hover:text-[#111111]'
            }`}
          >
            <Store className="h-4 w-4 shrink-0" />
            <span>Masyarakat &amp; UMKM ({report.communityActions.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-government"
            data-showcase-id="dossier-tab-pemda"
            aria-selected={!isCommunity}
            aria-controls="panel-playbook"
            onClick={() => setActiveTrack('pemda-kebijakan')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              !isCommunity
                ? 'bg-[#0F766E] text-white shadow-xs'
                : 'text-[#52525B] hover:bg-white hover:text-[#111111]'
            }`}
          >
            <Building2 className="h-4 w-4 shrink-0" />
            <span>Kebijakan Pemda ({report.governmentActions.length})</span>
          </button>
        </div>
      </div>

      {/* Track Active Panel */}
      <div
        id="panel-playbook"
        role="tabpanel"
        aria-labelledby={isCommunity ? 'tab-community' : 'tab-government'}
        className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        {activeActions.map((action, idx) => {
          const endowmentMeta = ENDOWMENT_META[action.linkedEndowment];
          const isQuickWin = action.horizon === 'quick-win';
          const presetChips = formatPresetSummary(action);
          const simUrl = buildSimulatorPresetUrl(report.bpsCode, action);

          return (
            <article
              key={action.id}
              data-testid={`playbook-action-${idx}`}
              className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                isCommunity
                  ? 'border-[#A7F3D0] bg-[#ECFDF5]/45 hover:border-[#059669]/60'
                  : 'border-[#99F6E4] bg-[#F0FDFA]/55 hover:border-[#0F766E]/60'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      isQuickWin
                        ? 'border-[#A7F3D0] bg-white text-[#047857]'
                        : 'border-[#E5E4DF] bg-white text-[#52525B]'
                    }`}
                  >
                    {isQuickWin ? (
                      <Zap className="h-3 w-3 text-[#059669]" />
                    ) : (
                      <Clock className="h-3 w-3 text-[#B8652B]" />
                    )}
                    <span>{isQuickWin ? 'Quick Win · 6–12 bln' : 'Struktural · 2–5 thn'}</span>
                  </span>

                  <span className="rounded-md border border-[#99F6E4] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F766E]">
                    {endowmentMeta.shortLabel}
                  </span>
                </div>

                <h4 className="mt-3 font-display text-sm font-bold leading-snug text-[#111111]">
                  {action.title}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-[#3F3F46]">
                  {action.description}
                </p>

                {presetChips.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {presetChips.map((chip) => (
                      <span
                        key={chip}
                        className="rounded border border-[#E5E4DF] bg-white px-2 py-0.5 font-mono text-[10px] text-[#52525B] tabular-nums"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="no-print mt-4 border-t border-[#E5E4DF]/80 pt-3">
                <Link
                  to={simUrl}
                  data-testid={`test-in-simulator-btn-${idx}`}
                  data-showcase-id={idx === 0 ? 'dossier-playbook-sim-cta' : undefined}
                  className="inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg bg-[#111111] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#FBBF24]" />
                    <span>Uji Dampak di Simulator</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
