import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import { STORY_CHAPTERS } from '../../data/storyChapters';
import { getIndicator } from '../../data/indicators';

export function StoryTourOverlay() {
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const activeStoryStep = useTelemetryStore((s) => s.activeStoryStep);
  const nextStoryStep = useTelemetryStore((s) => s.nextStoryStep);
  const prevStoryStep = useTelemetryStore((s) => s.prevStoryStep);
  const goToStoryStep = useTelemetryStore((s) => s.goToStoryStep);
  const exitStoryMode = useTelemetryStore((s) => s.exitStoryMode);

  // Full keyboard navigation in Presentation Mode
  useEffect(() => {
    if (!isStoryMode) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        nextStoryStep();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevStoryStep();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        exitStoryMode();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isStoryMode, nextStoryStep, prevStoryStep, exitStoryMode]);

  if (!isStoryMode) return null;

  const chapter = STORY_CHAPTERS[activeStoryStep] ?? STORY_CHAPTERS[0];
  const total = STORY_CHAPTERS.length;
  const primaryInd = getIndicator(chapter.activeMetricId);
  const secondaryInd = chapter.secondaryMetricId
    ? getIndicator(chapter.secondaryMetricId)
    : null;

  const vizLabel =
    chapter.vizMode === 'extrusion'
      ? '3D Extrusion'
      : chapter.vizMode === 'bivariate'
        ? 'Bivariate 3D'
        : chapter.vizMode === 'flow'
          ? 'Flow Arc'
          : '2D Choropleth';

  return (
    <section
      aria-label={`Babak Presentasi ${chapter.stepNumber} dari ${total}`}
      data-testid="story-tour-overlay"
      className="safe-bottom pointer-events-none fixed inset-x-0 bottom-[60px] z-30 p-3 md:inset-x-auto md:bottom-5 md:left-[calc(var(--rail-offset,0px)+20px)] md:p-0"
    >
      <div className="hud-panel pointer-events-auto w-full max-w-[460px] rounded-2xl p-4 shadow-2xl md:p-5">
        {/* Step Progress Bar */}
        <div className="mb-3 flex items-center gap-1.5">
          {STORY_CHAPTERS.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => goToStoryStep(idx)}
              aria-label={`Lompat ke babak ${ch.stepNumber}`}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx === activeStoryStep
                  ? 'bg-cyan-400'
                  : idx < activeStoryStep
                    ? 'bg-cyan-500/45'
                    : 'bg-slate-700/80 hover:bg-slate-600'
              }`}
            />
          ))}
        </div>

        {/* Metadata line */}
        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-400">
          <span className="font-semibold text-cyan-400">
            {String(chapter.stepNumber).padStart(2, '0')} /{' '}
            {String(total).padStart(2, '0')}
          </span>
          <span className="truncate">
            {vizLabel} · {primaryInd.shortLabel}
            {secondaryInd ? ` × ${secondaryInd.shortLabel}` : ''}
          </span>
        </div>

        {/* Action Title */}
        <h2 className="mt-2 text-base font-semibold leading-snug text-slate-100 [text-wrap:balance]">
          {chapter.actionTitle}
        </h2>

        {/* Concise Narrative */}
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {chapter.narrative}
        </p>

        {/* Navigation Controls */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/90 pt-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prevStoryStep}
              disabled={activeStoryStep === 0}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/80 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40 md:min-h-[38px]"
            >
              <ChevronLeft className="h-4 w-4" />
              Sebelumnya
            </button>

            {activeStoryStep < total - 1 ? (
              <button
                type="button"
                onClick={nextStoryStep}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-cyan-500 px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 md:min-h-[38px]"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={exitStoryMode}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-emerald-500 px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 md:min-h-[38px]"
              >
                Mulai Eksplorasi
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={exitStoryMode}
            aria-label="Keluar dari Mode Presentasi"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs text-slate-400 transition-colors hover:bg-slate-800/80 hover:text-slate-100 md:min-h-[38px]"
          >
            <X className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>

        <div className="mt-2 hidden font-mono text-[10px] text-slate-500 md:block">
          Navigasi papan ketik: ← Sebelumnya · → / Spasi Berikutnya · Esc Keluar
        </div>
      </div>
    </section>
  );
}
