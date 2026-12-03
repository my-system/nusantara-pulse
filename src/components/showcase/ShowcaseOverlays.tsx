import { Compass, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isProjectedYear } from '../../data/indicators';
import type { ShowcaseCue } from '../../data/showcaseTimeline';

const TONE_CLASSES: Record<string, string> = {
  cyan: 'border-cyan-500/40 bg-cyan-500/12 text-cyan-200',
  amber: 'border-amber-500/40 bg-amber-500/12 text-amber-200',
  rose: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
  emerald: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-200',
};

interface ShowcaseOverlaysProps {
  activeCue: ShowcaseCue;
  activeSubtitle: string;
  subtitleIndex: number;
  showSubtitles: boolean;
  onReplay: () => void;
  onExit: () => void;
}

export function ShowcaseKpiStrip({ activeCue }: { activeCue: ShowcaseCue }) {
  if (
    activeCue.showControlDock ||
    !activeCue.kpiHighlights ||
    activeCue.kpiHighlights.length === 0
  ) {
    return null;
  }

  return (
    <motion.div
      key={activeCue.id}
      data-testid="showcase-kpi-strip"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className="hidden flex-wrap gap-2 sm:flex"
    >
      {activeCue.kpiHighlights.map((kpi, idx) => (
        <motion.div
          key={kpi.label}
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.24, delay: idx * 0.06, ease: 'easeOut' }}
          className={`hud-panel rounded-lg border px-2.5 py-1.5 shadow-lg ${
            TONE_CLASSES[kpi.tone ?? 'cyan']
          }`}
        >
          <div className="font-mono text-[9px] uppercase tracking-wider opacity-80">
            {kpi.label}
          </div>
          <div className="font-mono text-xs font-bold tabular-nums text-white">
            {kpi.value}
          </div>
          {kpi.sublabel && (
            <div className="text-[10px] opacity-85">{kpi.sublabel}</div>
          )}
        </motion.div>
      ))}
    </motion.div>
  );
}

/**
 * Floating broadcast Year & Horizon Watermark displayed during Chapter 4 (2022-2030 morph)
 * so the leap from Historical (cyan) to Projected 2030 (amber) is unmistakable on screen.
 */
export function ShowcaseYearWatermark({ activeCue }: { activeCue: ShowcaseCue }) {
  if (activeCue.chapterIndex !== 4) return null;
  const projected = isProjectedYear(activeCue.activeYear);

  return (
    <motion.div
      key="year-watermark"
      data-testid="showcase-year-watermark"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={`hud-panel pointer-events-none fixed right-4 top-[156px] z-20 hidden rounded-xl border px-4 py-2.5 text-right shadow-2xl md:block ${
        projected
          ? 'border-amber-500/50 bg-[#1a1306]/85'
          : 'border-cyan-500/45 bg-slate-950/85'
      }`}
    >
      <div
        className={`font-mono text-[9px] font-semibold tracking-[0.2em] uppercase ${
          projected ? 'text-amber-300' : 'text-cyan-300'
        }`}
      >
        {projected ? 'Proyeksi · Trajektori' : 'Historis · Realisasi'}
      </div>
      <div className="relative h-10 overflow-hidden">
        <motion.div
          key={activeCue.activeYear}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className={`font-mono text-3xl leading-10 font-bold tabular-nums ${
            projected ? 'text-amber-200' : 'text-white'
          }`}
        >
          {activeCue.activeYear}
        </motion.div>
      </div>
      <div className="mt-0.5 font-mono text-[9px] text-slate-300">
        {activeCue.primaryMetricId === 'ipm'
          ? 'IPM · Indeks Pembangunan Manusia'
          : activeCue.primaryMetricId === 'konektivitas'
            ? 'Indeks Konektivitas Logistik'
            : 'PDRB per Kapita ADHB'}
      </div>
    </motion.div>
  );
}

/**
 * Subtle technical viewfinder corner brackets (desktop only) that shift from cyan to amber
 * when crossing into the 2026-2030 projected horizon.
 */
export function ShowcaseCinemaFrame({ isProjected }: { isProjected: boolean }) {
  const borderClass = isProjected
    ? 'border-amber-400/35'
    : 'border-cyan-400/30';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-3 z-0 hidden transition-colors duration-500 md:block"
    >
      <div
        className={`absolute left-0 top-0 h-5 w-5 border-l border-t transition-colors duration-500 ${borderClass}`}
      />
      <div
        className={`absolute right-0 top-0 h-5 w-5 border-r border-t transition-colors duration-500 ${borderClass}`}
      />
      <div
        className={`absolute bottom-0 left-0 h-5 w-5 border-b border-l transition-colors duration-500 ${borderClass}`}
      />
      <div
        className={`absolute bottom-0 right-0 h-5 w-5 border-b border-r transition-colors duration-500 ${borderClass}`}
      />
    </div>
  );
}

export function ShowcaseCenterCards({
  activeCue,
  onReplay,
  onExit,
}: Pick<ShowcaseOverlaysProps, 'activeCue' | 'onReplay' | 'onExit'>) {
  return (
    <div className="relative z-10 flex flex-1 items-center justify-center px-4">
      <AnimatePresence>
        {activeCue.showIntroCard && (
          <motion.div
            key="intro-title"
            data-testid="showcase-intro-card"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] },
            }}
            exit={{
              opacity: 0,
              y: -12,
              scale: 0.98,
              transition: { duration: 0.2, ease: 'easeIn' },
            }}
            className="pointer-events-none -mt-44 rounded-2xl border border-cyan-500/25 bg-[#050914]/82 px-5 py-4 text-center shadow-[0_20px_72px_rgba(4,8,20,0.9)] backdrop-blur-md md:-mt-64 md:px-9 md:py-5"
          >
            <motion.div
              initial={{ opacity: 0, letterSpacing: '0.14em' }}
              animate={{ opacity: 1, letterSpacing: '0.22em' }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              className="font-mono text-[10px] text-cyan-300/95 uppercase"
            >
              Geospatial Economic Telemetry · 38 Provinsi & 514 Kab/Kota
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
              className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-4xl md:text-5xl"
            >
              Nusantara Pulse{' '}
              <span className="font-mono text-cyan-400">3D</span>
            </motion.h1>

            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.2, ease: 'easeOut' }}
              className="mx-auto my-2.5 h-px w-48 origin-center bg-gradient-to-r from-transparent via-cyan-400/75 to-transparent"
            />

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.26 }}
              className="text-xs font-medium tracking-wide text-slate-200/95 md:text-sm"
            >
              Paradoks Kemakmuran & Konektivitas Nusantara
            </motion.p>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.36 }}
              className="mt-2.5 hidden items-center justify-center gap-3 font-mono text-[10px] text-slate-400 sm:flex"
            >
              <span>WebGL2 Deck.gl</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>Bivariate 3D</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>Historis & Proyeksi 2022–2030</span>
            </motion.div>
          </motion.div>
        )}

        {activeCue.showOutroCard && (
          <motion.div
            key="outro-card"
            data-testid="showcase-outro-card"
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="hud-panel pointer-events-auto max-w-md rounded-2xl border-cyan-500/35 px-6 py-5 text-center shadow-[0_24px_84px_rgba(0,0,0,0.85)]"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 shadow-[0_0_24px_rgba(6,182,212,0.28)]">
              <Compass className="h-5 w-5" />
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold tracking-tight text-white">
              Nusantara Pulse{' '}
              <span className="font-mono text-cyan-400">3D</span>
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Membaca denyut Nusantara dalam satu pandangan.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 border-y border-slate-800/80 py-2.5 font-mono">
              <div>
                <div className="text-sm font-bold text-cyan-300 tabular-nums">38</div>
                <div className="text-[9px] uppercase text-slate-400">Provinsi</div>
              </div>
              <div className="border-x border-slate-800/80">
                <div className="text-sm font-bold text-emerald-300 tabular-nums">514</div>
                <div className="text-[9px] uppercase text-slate-400">Kab / Kota</div>
              </div>
              <div>
                <div className="text-sm font-bold text-amber-300 tabular-nums">2022–30</div>
                <div className="text-[9px] uppercase text-slate-400">Horizon</div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onReplay}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-500 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Putar Ulang Showcase
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/90 px-4 text-xs font-medium text-slate-100 transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
              >
                Eksplorasi Peta Interaktif
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ShowcaseSubtitleRibbon({
  showSubtitles,
  activeSubtitle,
  subtitleIndex,
  isProjected,
}: {
  showSubtitles: boolean;
  activeSubtitle: string;
  subtitleIndex: number;
  isProjected: boolean;
}) {
  if (!showSubtitles) return null;

  return (
    <div className="flex min-h-[44px] items-end justify-center">
      {activeSubtitle && (
        <motion.div
          key={subtitleIndex >= 0 ? `sub-${subtitleIndex}` : activeSubtitle}
          data-testid="showcase-subtitle"
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className={`max-w-[740px] rounded-lg border border-slate-800/85 bg-[#050914]/92 px-3.5 py-2 text-center text-xs leading-relaxed font-medium text-slate-100 shadow-2xl backdrop-blur-md md:text-sm ${
            isProjected
              ? 'border-l-2 border-l-amber-400/80'
              : 'border-l-2 border-l-cyan-400/80'
          }`}
        >
          {activeSubtitle}
        </motion.div>
      )}
    </div>
  );
}
