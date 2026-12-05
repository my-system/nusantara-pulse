import { Compass, Database, Link2, RotateCcw, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isProjectedYear } from '../../data/indicators';
import type { ShowcaseKpiBadge } from '../../data/showcaseTimeline';
import type { DirectorV2HeroStat } from '../../data/showcaseDirectorV2';

const TONE_STYLE: Record<
  NonNullable<ShowcaseKpiBadge['tone']>,
  { border: string; bg: string; label: string; sub: string }
> = {
  cyan: {
    border: 'border-[#22D3EE]/40',
    bg: 'bg-[#0B0F17]/94',
    label: 'text-[#22D3EE]',
    sub: 'text-[#CBD5E1]',
  },
  amber: {
    border: 'border-[#FBBF24]/45',
    bg: 'bg-[#0B0F17]/94',
    label: 'text-[#FBBF24]',
    sub: 'text-[#CBD5E1]',
  },
  rose: {
    border: 'border-[#FB7185]/45',
    bg: 'bg-[#0B0F17]/94',
    label: 'text-[#FDA4AF]',
    sub: 'text-[#CBD5E1]',
  },
  emerald: {
    border: 'border-[#34D399]/40',
    bg: 'bg-[#0B0F17]/94',
    label: 'text-[#34D399]',
    sub: 'text-[#CBD5E1]',
  },
};

const HERO_STAT_TONE: Record<
  NonNullable<DirectorV2HeroStat['tone']>,
  { accent: string; border: string; badge: string }
> = {
  terracotta: {
    accent: '#E39A67',
    border: 'border-[#E39A67]/45',
    badge: 'bg-[#E39A67]/15 text-[#FDBA74]',
  },
  cyan: {
    accent: '#22D3EE',
    border: 'border-[#22D3EE]/45',
    badge: 'bg-[#22D3EE]/15 text-[#67E8F9]',
  },
  emerald: {
    accent: '#34D399',
    border: 'border-[#34D399]/45',
    badge: 'bg-[#34D399]/15 text-[#6EE7B7]',
  },
  amber: {
    accent: '#FBBF24',
    border: 'border-[#FBBF24]/45',
    badge: 'bg-[#FBBF24]/15 text-[#FDE68A]',
  },
};

export function ShowcaseKpiStrip({
  cueId,
  kpiHighlights,
  hide,
}: {
  cueId: string;
  kpiHighlights?: ShowcaseKpiBadge[];
  hide?: boolean;
}) {
  if (hide || !kpiHighlights || kpiHighlights.length === 0) {
    return null;
  }

  return (
    <motion.div
      key={cueId}
      data-testid="showcase-kpi-strip"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="hidden flex-wrap gap-2 sm:flex"
    >
      {kpiHighlights.map((kpi, idx) => {
        const tone = TONE_STYLE[kpi.tone ?? 'cyan'];
        return (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22, delay: idx * 0.05, ease: 'easeOut' }}
            className={`rounded-lg border px-2.5 py-1.5 shadow-xl backdrop-blur-md ${tone.border} ${tone.bg}`}
          >
            <div className={`font-mono text-[9px] font-semibold uppercase tracking-wider ${tone.label}`}>
              {kpi.label}
            </div>
            <div className="font-mono text-xs font-bold tabular-nums text-[#F8FAFC]">
              {kpi.value}
            </div>
            {kpi.sublabel && (
              <div className={`text-[10px] ${tone.sub}`}>{kpi.sublabel}</div>
            )}
          </motion.div>
        );
      })}
    </motion.div>
  );
}

/**
 * Kinetic Floating Stat Pill rendered cleanly inside the top-left Showcase HUD stack
 * so key spoken figures pop immediately without colliding with the top-right legend.
 */
export function ShowcaseHeroStatToast({
  heroStat,
  cueId,
}: {
  heroStat?: DirectorV2HeroStat | null;
  cueId: string;
}) {
  if (!heroStat) return null;
  const tone = HERO_STAT_TONE[heroStat.tone ?? 'terracotta'];

  return (
    <motion.div
      key={`${cueId}-${heroStat.value}`}
      data-testid="showcase-hero-stat"
      initial={{ opacity: 0, y: 6, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className={`pointer-events-none inline-flex max-w-full flex-wrap items-center gap-2 rounded-lg border bg-[#0B0F17]/95 px-3 py-1.5 shadow-xl backdrop-blur-md ${tone.border}`}
      style={{ borderLeftWidth: 3, borderLeftColor: tone.accent }}
    >
      <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#94A3B8]">
        {heroStat.label}
      </span>
      <span className="font-mono text-xs font-bold tabular-nums text-[#F8FAFC] sm:text-sm">
        {heroStat.value}
      </span>
      {heroStat.delta && (
        <span className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums ${tone.badge}`}>
          {heroStat.delta}
        </span>
      )}
    </motion.div>
  );
}

/**
 * Floating broadcast Year & Horizon Watermark displayed during Time-Travel morphing
 * across both Atlas Audio (Ch 4) and Director's Cut (Babak 02 Time-Travel & Babak 09 Finale).
 */
export function ShowcaseYearWatermark({
  activeYear,
  primaryMetricId,
  visible,
}: {
  activeYear: number;
  primaryMetricId: string;
  visible: boolean;
}) {
  if (!visible) return null;
  const projected = isProjectedYear(activeYear);

  return (
    <motion.div
      key="year-watermark"
      data-testid="showcase-year-watermark"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={`pointer-events-none fixed right-4 top-[156px] z-20 hidden rounded-xl border px-4 py-2.5 text-right shadow-2xl backdrop-blur-md md:block ${
        projected
          ? 'border-[#FBBF24]/50 bg-[#1A1306]/94'
          : 'border-[#22D3EE]/45 bg-[#0B0F17]/94'
      }`}
    >
      <div
        className={`font-mono text-[9px] font-semibold uppercase tracking-[0.2em] ${
          projected ? 'text-[#FBBF24]' : 'text-[#22D3EE]'
        }`}
      >
        {projected ? 'Proyeksi · Trajektori' : 'Historis · Realisasi'}
      </div>
      <div className="relative h-10 overflow-hidden">
        <motion.div
          key={activeYear}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className={`font-mono text-3xl leading-10 font-bold tabular-nums ${
            projected ? 'text-[#FDE68A]' : 'text-[#F8FAFC]'
          }`}
        >
          {activeYear}
        </motion.div>
      </div>
      <div className="mt-0.5 font-mono text-[9px] text-[#CBD5E1]">
        {primaryMetricId === 'ipm'
          ? 'IPM · Indeks Pembangunan Manusia'
          : primaryMetricId === 'konektivitas'
            ? 'Indeks Konektivitas Logistik'
            : 'PDRB per Kapita ADHB'}
      </div>
    </motion.div>
  );
}

/**
 * Floating Proof Card during Babak 08 showcasing official BPS WebAPI Sync + Shareable URLs.
 */
export function ShowcaseBpsProofCard({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <motion.div
      key="bps-proof-card"
      data-testid="showcase-bps-proof-card"
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none mx-auto w-full max-w-lg rounded-2xl border border-[#22D3EE]/45 bg-[#0B0F17]/95 p-4 text-left shadow-[0_20px_60px_rgba(0,0,0,0.72)] backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#22D3EE]">
          <Database className="h-3.5 w-3.5" />
          <span>SINKRONISASI WEBAPI BPS &amp; TAUTAN LANGSUNG</span>
        </div>
        <span className="rounded bg-[#34D399]/18 px-2 py-0.5 font-mono text-[9.5px] font-bold text-[#34D399]">
          DOMAIN 0000 · VERIFIED
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[#E2E8F0]">
        Terhubung ke proxy WebService resmi BPS (2022–2025) lengkap dengan fallback snapshot terkurasi dan URL komparasi/simulasi yang langsung bisa dibagikan.
      </p>
      <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#263042] bg-[#141B29] px-3 py-1.5 font-mono text-[10.5px] text-[#67E8F9]">
        <Link2 className="h-3.5 w-3.5 shrink-0 text-[#E39A67]" />
        <span className="truncate">
          /compare?codes=7206,5103,9514
        </span>
      </div>
    </motion.div>
  );
}

/**
 * Technical proof badge displayed in Director's Cut Babak 09 (Methodology & Architecture).
 */
export function TelemetryProofPill({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <motion.div
      key="telemetry-proof-pill"
      data-testid="showcase-proof-pill"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22 }}
      className="pointer-events-none hidden items-center gap-2 rounded-lg border border-[#34D399]/40 bg-[#0B0F17]/94 px-3 py-1.5 font-mono text-[10px] text-[#E2E8F0] shadow-xl backdrop-blur-md md:inline-flex"
    >
      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
      <span>38 Prov</span>
      <span className="text-[#475569]">·</span>
      <span>514 Kab/Kota</span>
      <span className="text-[#475569]">·</span>
      <span className="text-[#22D3EE]">4 DOB Papua (93–96)</span>
      <span className="text-[#475569]">·</span>
      <span className="text-[#34D399]">Static-First $0</span>
    </motion.div>
  );
}

/**
 * Subtle technical viewfinder corner brackets (desktop only).
 */
export function ShowcaseCinemaFrame({ accentHex }: { accentHex: string }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-3 z-0 hidden transition-colors duration-500 md:block"
    >
      <div
        className="absolute left-0 top-0 h-5 w-5 border-l border-t"
        style={{ borderColor: `${accentHex}66` }}
      />
      <div
        className="absolute right-0 top-0 h-5 w-5 border-r border-t"
        style={{ borderColor: `${accentHex}66` }}
      />
      <div
        className="absolute bottom-0 left-0 h-5 w-5 border-b border-l"
        style={{ borderColor: `${accentHex}66` }}
      />
      <div
        className="absolute bottom-0 right-0 h-5 w-5 border-b border-r"
        style={{ borderColor: `${accentHex}66` }}
      />
    </div>
  );
}

export function ShowcaseCenterCards({
  showIntroCard,
  showOutroCard,
  isDirectorsCut,
  cleanBroadcast = false,
  onReplay,
  onExit,
}: {
  showIntroCard: boolean;
  showOutroCard: boolean;
  isDirectorsCut: boolean;
  cleanBroadcast?: boolean;
  onReplay: () => void;
  onExit: () => void;
}) {
  return (
    <div className="relative z-10 flex flex-1 items-center justify-center px-4">
      <AnimatePresence>
        {showIntroCard && (
          <motion.div
            key="intro-title"
            data-testid="showcase-intro-card"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1] },
            }}
            exit={{
              opacity: 0,
              y: -10,
              scale: 0.98,
              transition: { duration: 0.18, ease: 'easeIn' },
            }}
            className="pointer-events-none rounded-2xl border border-[#263042] bg-[#0B0F17]/94 px-6 py-5 text-center shadow-[0_24px_84px_rgba(0,0,0,0.82)] backdrop-blur-md md:px-10 md:py-6"
          >
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E39A67]">
              {isDirectorsCut
                ? "DIRECTOR'S CUT · 9 BABAK LINTAS RUANG KERJA"
                : 'GEOSPATIAL ECONOMIC TELEMETRY · 38 PROVINSI & 514 KAB/KOTA'}
            </div>

            <h1 className="font-display mt-2 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl md:text-5xl">
              Nusantara Pulse{' '}
              <span className="font-mono text-[#22D3EE]">3D</span>
            </h1>

            <div
              aria-hidden="true"
              className="mx-auto my-3 h-px w-48 bg-gradient-to-r from-transparent via-[#E39A67]/80 to-transparent"
            />

            <p className="text-xs font-medium tracking-wide text-[#E2E8F0] md:text-sm">
              Paradoks Kemakmuran &amp; Konektivitas Nusantara
            </p>

            <div className="mt-3 hidden items-center justify-center gap-3 font-mono text-[10px] text-[#94A3B8] sm:flex">
              <span>WebGL2 Atlas 3D</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span>HRV Diagnostics</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span>Policy Simulator</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span>Interactive Hub</span>
            </div>
          </motion.div>
        )}

        {showOutroCard && (
          <motion.div
            key="outro-card"
            data-testid="showcase-outro-card"
            data-showcase-chrome="true"
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto w-full max-w-md rounded-2xl border border-[#263042] bg-[#0B0F17]/96 px-6 py-5 text-center shadow-[0_24px_84px_rgba(0,0,0,0.88)] backdrop-blur-md"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#22D3EE]/40 bg-[#141B29] text-[#22D3EE]">
              <Compass className="h-5 w-5" />
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold tracking-tight text-[#F8FAFC]">
              Nusantara Pulse{' '}
              <span className="font-mono text-[#22D3EE]">3D</span>
            </h2>
            <p className="mt-1.5 text-sm text-[#CBD5E1]">
              Membaca denyut Indonesia dalam satu pandangan.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 border-y border-[#263042] py-2.5 font-mono">
              <div>
                <div className="text-sm font-bold tabular-nums text-[#22D3EE]">38</div>
                <div className="text-[9px] uppercase text-[#94A3B8]">Provinsi</div>
              </div>
              <div className="border-x border-[#263042]">
                <div className="text-sm font-bold tabular-nums text-[#34D399]">514</div>
                <div className="text-[9px] uppercase text-[#94A3B8]">Kab / Kota</div>
              </div>
              <div>
                <div className="text-sm font-bold tabular-nums text-[#FBBF24]">2022–30</div>
                <div className="text-[9px] uppercase text-[#94A3B8]">Horizon</div>
              </div>
            </div>

            {cleanBroadcast ? (
              <div className="mt-4 border-t border-[#1E293B] pt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[#94A3B8]">
                NUSANTARA PULSE 3D · GEOSPATIAL ECONOMIC TELEMETRY · GITHUB.COM/MY-SYSTEM
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  data-testid="showcase-outro-exit-btn"
                  onClick={onExit}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#22D3EE] px-4 text-xs font-bold text-[#05080F] transition-colors hover:bg-[#67E8F9]"
                >
                  Mulai Eksplorasi Sendiri
                </button>
                <button
                  type="button"
                  data-testid="showcase-outro-replay-btn"
                  onClick={onReplay}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#334155] bg-[#141B29] px-4 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Ulangi Showcase
                </button>
              </div>
            )}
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
  accentHex,
}: {
  showSubtitles: boolean;
  activeSubtitle: string;
  subtitleIndex: number;
  accentHex: string;
}) {
  if (!showSubtitles) return null;

  return (
    <div className="flex min-h-[40px] items-end justify-center">
      {activeSubtitle && (
        <motion.div
          key={subtitleIndex >= 0 ? `sub-${subtitleIndex}` : activeSubtitle}
          data-testid="showcase-subtitle"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="max-w-[760px] rounded-lg border border-[#263042] bg-[#0B0F17]/95 px-3.5 py-2 text-center text-xs leading-relaxed font-medium text-[#F8FAFC] shadow-2xl backdrop-blur-md md:text-sm"
          style={{ borderLeftWidth: 3, borderLeftColor: accentHex }}
        >
          {activeSubtitle}
        </motion.div>
      )}
    </div>
  );
}
