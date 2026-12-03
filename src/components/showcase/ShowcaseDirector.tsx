import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  Pause,
  Play,
  RotateCcw,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import {
  SHOWCASE_AUDIO_URL,
  SHOWCASE_CHAPTER_MARKERS,
  SHOWCASE_DURATION_SEC,
  formatTimecode,
  getActiveShowcaseCue,
  getActiveSubtitle,
} from '../../data/showcaseTimeline';

export function ShowcaseDirector() {
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const exitShowcaseMode = useTelemetryStore((s) => s.exitShowcaseMode);
  const applyShowcaseCue = useTelemetryStore((s) => s.applyShowcaseCue);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastCueIdRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const currentTimeRef = useRef<number>(0);
  const lastUiPaintRef = useRef<number>(0);
  const fallbackLastTickRef = useRef<number | null>(null);
  const usingFallbackClockRef = useRef<boolean>(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(SHOWCASE_DURATION_SEC);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const syncCueAtTime = useCallback(
    (timeSec: number, force = false) => {
      const cue = getActiveShowcaseCue(timeSec);
      if (force || lastCueIdRef.current !== cue.id) {
        lastCueIdRef.current = cue.id;
        applyShowcaseCue(cue);
      }
    },
    [applyShowcaseCue],
  );

  const handleSeek = useCallback(
    (targetSec: number) => {
      const clamped = Math.max(0, Math.min(duration, targetSec));
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);
      if (audioRef.current) {
        try {
          audioRef.current.currentTime = clamped;
        } catch {
          // ignore if audio metadata not yet loaded
        }
      }
      fallbackLastTickRef.current = performance.now();
      syncCueAtTime(clamped, true);
    },
    [duration, syncCueAtTime],
  );

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      const audio = audioRef.current;
      if (next) {
        if (currentTimeRef.current >= duration - 0.25) {
          handleSeek(0);
        }
        if (audio) {
          audio
            .play()
            .then(() => {
              usingFallbackClockRef.current = false;
              setAudioBlocked(false);
            })
            .catch(() => {
              usingFallbackClockRef.current = true;
              fallbackLastTickRef.current = performance.now();
            });
        }
      } else {
        audio?.pause();
      }
      return next;
    });
  }, [duration, handleSeek]);

  const handleReplay = useCallback(() => {
    handleSeek(0);
    setIsPlaying(true);
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      audio
        .play()
        .then(() => {
          usingFallbackClockRef.current = false;
          setAudioBlocked(false);
        })
        .catch(() => {
          usingFallbackClockRef.current = true;
          fallbackLastTickRef.current = performance.now();
        });
    }
  }, [handleSeek]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
        if (!next && audioBlocked && isPlaying) {
          audioRef.current
            .play()
            .then(() => {
              usingFallbackClockRef.current = false;
              setAudioBlocked(false);
            })
            .catch(() => undefined);
        }
      }
      return next;
    });
  }, [audioBlocked, isPlaying]);

  // Initialize showcase playback when entering Showcase Mode
  useEffect(() => {
    if (!isShowcaseMode) {
      lastCueIdRef.current = null;
      currentTimeRef.current = 0;
      usingFallbackClockRef.current = false;
      fallbackLastTickRef.current = null;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      return undefined;
    }

    currentTimeRef.current = 0;
    lastUiPaintRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(true);
    setAudioBlocked(false);
    syncCueAtTime(0, true);

    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      audio.muted = isMuted;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            usingFallbackClockRef.current = false;
            setAudioBlocked(false);
          })
          .catch(() => {
            // Headless or browser autoplay guard: keep animation playing via fallback clock
            usingFallbackClockRef.current = true;
            fallbackLastTickRef.current = performance.now();
            setAudioBlocked(true);
          });
      }
    } else {
      usingFallbackClockRef.current = true;
      fallbackLastTickRef.current = performance.now();
    }

    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, [isShowcaseMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Frame-accurate playback & cue synchronization loop (ref-backed, zero effect churn)
  useEffect(() => {
    if (!isShowcaseMode || !isPlaying) {
      fallbackLastTickRef.current = null;
      return undefined;
    }

    const tick = (now: number) => {
      const audio = audioRef.current;
      let nextTime = currentTimeRef.current;

      if (audio && !usingFallbackClockRef.current && !audio.paused) {
        nextTime = audio.currentTime;
        if (
          Number.isFinite(audio.duration) &&
          audio.duration >= SHOWCASE_DURATION_SEC - 5
        ) {
          setDuration(audio.duration);
        }
      } else {
        // Fallback high-resolution timer when audio is muted/blocked
        if (fallbackLastTickRef.current === null) {
          fallbackLastTickRef.current = now;
        }
        const dt = (now - fallbackLastTickRef.current) / 1000;
        fallbackLastTickRef.current = now;
        nextTime = Math.min(duration, currentTimeRef.current + Math.max(0, dt));
      }

      currentTimeRef.current = nextTime;
      syncCueAtTime(nextTime);

      if (nextTime >= duration) {
        setCurrentTime(duration);
        setIsPlaying(false);
        return;
      }

      // Update React timeline UI at ~20fps so scrubber stays fluid without starving WebGL
      if (now - lastUiPaintRef.current >= 50) {
        lastUiPaintRef.current = now;
        setCurrentTime(nextTime);
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [isShowcaseMode, isPlaying, duration, syncCueAtTime]);

  // ESC exits Showcase Mode cleanly; Space toggles play/pause
  useEffect(() => {
    if (!isShowcaseMode) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        exitShowcaseMode();
      } else if (e.key === ' ') {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isShowcaseMode, exitShowcaseMode, handleTogglePlay]);

  if (!isShowcaseMode) return null;

  const activeCue = getActiveShowcaseCue(currentTime);
  const activeSubtitle = getActiveSubtitle(currentTime);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      data-testid="showcase-director"
      data-cue-id={activeCue.id}
      data-chapter={activeCue.chapterIndex}
      className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between"
    >
      {/* Synced Voice-Over Audio Element */}
      <audio
        ref={audioRef}
        src={SHOWCASE_AUDIO_URL}
        preload="auto"
        onEnded={() => {
          setCurrentTime(duration);
          setIsPlaying(false);
        }}
      />

      {/* Subtle Cinema Top & Bottom Vignettes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-24 bg-gradient-to-b from-[#040710]/80 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#040710]/90 via-[#040710]/45 to-transparent"
      />

      {/* Top Cinema Header Bar */}
      <div className="relative z-10 flex items-start justify-between gap-3 p-3 md:p-4">
        {/* Scene Telemetry Callout */}
        <div
          data-testid="showcase-scene-badge"
          className="hud-panel pointer-events-auto flex items-center gap-3 rounded-xl px-3.5 py-2 shadow-2xl"
        >
          <span className="flex h-2 w-2 shrink-0 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-wider text-slate-400">
              <span className="font-semibold text-cyan-300">
                SHOWCASE · 0{activeCue.chapterIndex} / 06
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate text-amber-300/90">
                {activeCue.badgeText}
              </span>
            </div>
            <div className="truncate text-xs font-semibold text-slate-100 md:text-sm">
              {activeCue.chapterTitle}
            </div>
          </div>
        </div>

        {/* Exit & Audio Unblock Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          {audioBlocked && (
            <button
              type="button"
              onClick={() => {
                if (audioRef.current) {
                  audioRef.current.currentTime = currentTime;
                  audioRef.current.muted = false;
                  audioRef.current
                    .play()
                    .then(() => {
                      usingFallbackClockRef.current = false;
                      setAudioBlocked(false);
                      setIsMuted(false);
                    })
                    .catch(() => undefined);
                }
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-amber-500/60 bg-amber-500/20 px-3 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/30"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Aktifkan Suara VO</span>
            </button>
          )}
          <button
            type="button"
            onClick={exitShowcaseMode}
            aria-label="Keluar dari animasi showcase"
            className="hud-panel inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
          >
            <X className="h-3.5 w-3.5" />
            <span>Keluar Showcase</span>
          </button>
        </div>
      </div>

      {/* Center Cinematic Title Overlays (Opening Intro & Grand Finale Outro) */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-4">
        <AnimatePresence mode="wait">
          {activeCue.showIntroCard && (
            <motion.div
              key="intro-title"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="pointer-events-none -mt-36 text-center md:-mt-48"
            >
              <div className="font-mono text-[10px] tracking-[0.26em] text-cyan-300/90 uppercase drop-shadow">
                Geospatial Economic Telemetry · 38 Provinsi & 514 Kab/Kota
              </div>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-white drop-shadow-[0_4px_24px_rgba(4,10,24,0.9)] md:text-5xl">
                Nusantara Pulse <span className="font-mono text-cyan-400">3D</span>
              </h1>
              <p className="mt-2 text-xs font-medium tracking-wide text-slate-200/90 drop-shadow md:text-sm">
                Paradoks Kemakmuran & Konektivitas Nusantara
              </p>
            </motion.div>
          )}

          {activeCue.showOutroCard && (
            <motion.div
              key="outro-card"
              data-testid="showcase-outro-card"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="hud-panel pointer-events-auto max-w-md rounded-2xl border-cyan-500/35 px-7 py-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
            >
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/15 text-cyan-300">
                <Compass className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-white">
                Nusantara Pulse <span className="font-mono text-cyan-400">3D</span>
              </h2>
              <p className="mt-1.5 text-sm text-slate-300">
                Membaca denyut Nusantara dalam satu pandangan.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleReplay}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-cyan-500 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Putar Ulang Showcase
                </button>
                <button
                  type="button"
                  onClick={exitShowcaseMode}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/90 px-4 text-xs font-medium text-slate-100 transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
                >
                  Eksplorasi Peta Interaktif
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Subtitle Ribbon + Cinema Playback Controller */}
      <div className="relative z-10 mx-auto w-full max-w-[920px] space-y-2 px-3 pb-3 md:pb-4">
        {/* Synced Voice-Over Subtitle */}
        {showSubtitles && activeSubtitle && (
          <div className="flex justify-center">
            <div
              data-testid="showcase-subtitle"
              className="max-w-[740px] rounded-lg border border-slate-800/80 bg-[#050914]/88 px-4 py-2 text-center text-xs leading-relaxed font-medium text-slate-100 shadow-2xl backdrop-blur-md md:text-sm"
            >
              {activeSubtitle}
            </div>
          </div>
        )}

        {/* Cinema Transport & Chapter Scrubber */}
        <div className="hud-panel pointer-events-auto rounded-xl px-3.5 py-2.5 shadow-2xl">
          {/* Chapter Quick-Jump Row */}
          <div className="mb-2 hidden items-center justify-between gap-1 sm:flex">
            {SHOWCASE_CHAPTER_MARKERS.map((ch) => {
              const isActive = activeCue.chapterIndex === ch.chapterIndex;
              return (
                <button
                  key={ch.chapterIndex}
                  type="button"
                  onClick={() => handleSeek(ch.startSec)}
                  className={`rounded px-2 py-0.5 font-mono text-[10px] transition-colors ${
                    isActive
                      ? 'bg-cyan-500/20 font-semibold text-cyan-300'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                  }`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            {/* Play / Pause */}
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Jeda showcase' : 'Lanjutkan showcase'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500 text-slate-950 transition-colors hover:bg-cyan-400"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
            </button>

            {/* Replay */}
            <button
              type="button"
              onClick={handleReplay}
              aria-label="Ulangi showcase dari awal"
              title="Ulangi dari 00:00"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            {/* Scrubber Track */}
            <div className="relative flex flex-1 items-center">
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-400"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={duration}
                step={0.1}
                value={currentTime}
                onChange={(e) => handleSeek(Number(e.target.value))}
                aria-label="Timeline pemutaran animasi showcase"
                aria-valuetext={`${formatTimecode(currentTime)} dari ${formatTimecode(duration)}`}
                className="relative z-10 h-6 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-slate-950 [&::-moz-range-thumb]:bg-cyan-300 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-slate-950 [&::-webkit-slider-thumb]:bg-cyan-300"
              />
            </div>

            {/* Timecode */}
            <div className="shrink-0 font-mono text-[11px] text-slate-300 tabular-nums">
              {formatTimecode(currentTime)}{' '}
              <span className="text-slate-500">/ {formatTimecode(duration)}</span>
            </div>

            {/* Mute / Unmute */}
            <button
              type="button"
              onClick={handleToggleMute}
              aria-pressed={isMuted}
              aria-label={isMuted ? 'Nyalakan suara VO' : 'Bisukan suara VO'}
              title={isMuted ? 'Nyalakan Suara' : 'Bisukan Suara'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-cyan-300" />
              )}
            </button>

            {/* Subtitles Toggle */}
            <button
              type="button"
              onClick={() => setShowSubtitles((v) => !v)}
              aria-pressed={showSubtitles}
              aria-label={showSubtitles ? 'Sembunyikan subtitle' : 'Tampilkan subtitle'}
              title={showSubtitles ? 'Sembunyikan Subtitle' : 'Tampilkan Subtitle'}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                showSubtitles
                  ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-700/80 bg-slate-900/70 text-slate-400 hover:text-white'
              }`}
            >
              <Subtitles className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
