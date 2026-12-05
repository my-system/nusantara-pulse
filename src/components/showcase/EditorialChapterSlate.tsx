import { AnimatePresence, motion } from 'motion/react';
import { prefersReducedMotion } from '../../utils/showcaseBridge';

export interface ChapterSlateData {
  code: string;
  title: string;
  routeLabel: string;
  accentHex: string;
  nonce: number;
}

/**
 * Editorial Chapter Transition Curtain rendered cleanly above workspace transitions.
 * Replaces raw dark flashes with a brief typographic chapter slate.
 */
export function EditorialChapterSlate({ slate }: { slate: ChapterSlateData | null }) {
  if (prefersReducedMotion()) return null;

  return (
    <AnimatePresence>
      {slate && (
        <motion.div
          key={`slate-${slate.code}-${slate.nonce}`}
          data-testid="showcase-chapter-slate"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="pointer-events-none fixed inset-0 z-[75] flex items-center justify-center bg-[#05080F]/78 px-4 backdrop-blur-[5px]"
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md rounded-2xl border border-[#263042] bg-[#0B0F17]/94 px-6 py-5 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em]">
              <span style={{ color: slate.accentHex }}>BABAK {slate.code}</span>
              <span className="rounded border border-[#263042] bg-[#141B29] px-2 py-0.5 text-[#CBD5E1]">
                {slate.routeLabel}
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline gap-3">
              <span
                className="font-mono text-3xl font-bold tracking-tight"
                style={{ color: slate.accentHex }}
              >
                {slate.code}
              </span>
              <h2 className="font-display text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-xl">
                {slate.title}
              </h2>
            </div>

            <div className="mt-3.5 h-[2px] w-full overflow-hidden rounded-full bg-[#1E293B]">
              <div
                className="showcase-wipe-line h-full w-full rounded-full"
                style={{ backgroundColor: slate.accentHex }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
