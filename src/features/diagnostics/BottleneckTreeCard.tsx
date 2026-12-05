import {
  AlertOctagon,
  ArrowRight,
  Compass,
  GitBranch,
  Layers,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { ENDOWMENT_META } from '../../data/regionalEndowments';
import type { DiagnosticReport } from '../../types/diagnostics';
import { ARCHETYPE_TONE, SEVERITY_STYLE } from './archetypeStyles';

interface BottleneckTreeCardProps {
  report: DiagnosticReport;
}

export function BottleneckTreeCard({ report }: BottleneckTreeCardProps) {
  const { primaryBottleneck, secondaryBottleneck, endowments, commodities, isDeepCurated } = report;
  const tone = ARCHETYPE_TONE[primaryBottleneck.archetypeId];
  const severity = SEVERITY_STYLE[primaryBottleneck.severity];

  return (
    <div
      data-testid="bottleneck-tree-card"
      data-showcase-id="dossier-bottleneck-tree"
      className="break-inside-avoid rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECEAE4] pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B8652B]">
              <GitBranch className="h-3.5 w-3.5" />
              <span>DIAGNOSA AKAR MASALAH · HRV GROWTH DIAGNOSTICS</span>
            </span>
            {isDeepCurated && (
              <span
                data-testid="deep-curated-badge"
                className="inline-flex items-center gap-1 rounded-md border border-[#111111]/15 bg-[#111111] px-2 py-0.5 font-mono text-[10px] font-semibold text-white"
              >
                <Sparkles className="h-3 w-3 text-[#FBBF24]" />
                <span>Curated Deep Analysis</span>
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h3 className="font-display text-lg font-bold tracking-tight text-[#111111] sm:text-xl">
              {primaryBottleneck.label}
            </h3>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${severity.badgeClass}`}
            >
              {severity.label}
            </span>
          </div>
        </div>

        {secondaryBottleneck && (
          <div className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-3 py-2 text-left sm:text-right">
            <div className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[#71717A]">
              Sumbatan Sekunder
            </div>
            <div className="mt-0.5 font-mono text-xs font-semibold text-[#111111]">
              {secondaryBottleneck.shortLabel}
            </div>
          </div>
        )}
      </div>

      {/* 3-Step Causal Chain Diagram: Gejala -> Akar Sumbatan -> Potensi Lokal */}
      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* Step 1: Gejala Indikator (Rose / Coral) */}
        <div className="relative rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#BE123C]">
              <AlertOctagon className="h-3.5 w-3.5" />
              <span>1. Gejala Indikator ({report.year})</span>
            </span>
            <ArrowRight
              aria-hidden="true"
              className="hidden h-4 w-4 text-[#BE123C]/50 lg:block"
            />
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {primaryBottleneck.triggerIndicators.map((trig) => (
              <li
                key={trig}
                className="flex items-start gap-2 rounded-lg border border-[#FECDD3]/80 bg-white px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#111111] tabular-nums"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E11D48]" />
                <span>{trig}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Step 2: Akar Sumbatan (Amber / Terracotta) */}
        <div className="relative rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>2. Akar Sumbatan Struktural</span>
            </span>
            <ArrowRight
              aria-hidden="true"
              className="hidden h-4 w-4 text-[#B45309]/50 lg:block"
            />
          </div>
          <div className="mt-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${tone.badgeBg} ${tone.badgeBorder} ${tone.badgeText}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${tone.dotBg}`} />
              {primaryBottleneck.shortLabel}
            </span>
            <p className="mt-2 text-xs leading-relaxed text-[#27272A]">
              {primaryBottleneck.rootCauseNarrative}
            </p>
          </div>
        </div>

        {/* Step 3: Potensi Lokal / Endowment (Teal / Cyan) */}
        <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA]/80 p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
            <Compass className="h-3.5 w-3.5" />
            <span>3. Modal &amp; Potensi Lokal</span>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {endowments.map((tag) => {
              const meta = ENDOWMENT_META[tag];
              return (
                <span
                  key={tag}
                  title={meta.label}
                  className="inline-flex items-center rounded-md border border-[#99F6E4] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0F766E]"
                >
                  {meta.shortLabel}
                </span>
              );
            })}
          </div>

          {commodities.length > 0 && (
            <div className="mt-3 border-t border-[#99F6E4]/70 pt-2.5">
              <div className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[#0F766E]/80">
                Komoditas &amp; Sektor Unggulan
              </div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {commodities.map((c) => (
                  <span
                    key={c}
                    className="rounded bg-[#CCFBF1]/70 px-2 py-0.5 text-[11px] font-medium text-[#115E59]"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Optional Paradox Highlight Callout */}
      {primaryBottleneck.paradoxExplanation && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#E5E4DF] border-l-4 border-l-[#B8652B] bg-[#FAF9F6] px-4 py-3">
          <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#B8652B]" />
          <div className="min-w-0">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9A4E1C]">
              Analisis Paradoks Wilayah
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-[#3F3F46]">
              {primaryBottleneck.paradoxExplanation}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
