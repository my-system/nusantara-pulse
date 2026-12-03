import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import { isProjectedYear } from '../../data/indicators';
import {
  SHOWCASE_AUDIO_URL,
  SHOWCASE_CHAPTER_MARKERS,
  SHOWCASE_DURATION_SEC,
  formatTimecode,
  getActiveShowcaseCue,
  getActiveSubtitle,
  getAdjacentChapterTime,
} from '../../data/showcaseTimeline';
import { getChapterProgress } from '../../utils/showcaseDirectorMath';
import {
  notifyShowcaseResume,
  notifyShowcaseSeek,
  publishShowcaseFrame,
  resetShowcaseRuntime,
} from '../../utils/showcaseRuntime';
import {
  ShowcaseCenterCards,
  ShowcaseCinemaFrame,
  ShowcaseKpiStrip,
  ShowcaseSubtitleRibbon,
  ShowcaseYearWatermark,
} from './ShowcaseOverlays';

const PLAYBACK_RATES = [0.75, 1, 1.25] as const;

export function ShowcaseDirector() {
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const exitShowcaseMode = useTelemetryStore((s) => s.exitShowcaseMode);
  const applyShowcaseCue = useTelemetryStore((s) => s.applyShowcaseCue);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const chapterProgressFillRef = useRef<HTMLDivElement | null>(null);
  const lastCueIdRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const currentTimeRef = useRef<number>(0);
  const lastUiPaintRef = useRef<number>(0);
  const fallbackLastTickRef = useRef<number | null>(null);
  const usingFallbackClockRef = useRef<boolean>(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(SHOWCASE_DURATION_SEC);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);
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
      notifyShowcaseSeek(clamped);

      if (progressFillRef.current && duration > 0) {
        progressFillRef.current.style.width = `${Math.min(100, (clamped / duration) * 100)}%`;
      }
      if (chapterProgressFillRef.current) {
        const ch = getChapterProgress(clamped);
        chapterProgressFillRef.current.style.width = `${Math.round(ch.chapterProgress * 100)}%`;
      }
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
        } else {
          // Smoothly blend camera from Pause-then-Explore back onto documentary spline
          notifyShowcaseResume(currentTimeRef.current);
          syncCueAtTime(currentTimeRef.current, true);
        }
        if (audio) {
          audio.playbackRate = playbackRate;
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
        publishShowcaseFrame(currentTimeRef.current, false, playbackRate);
        audio?.pause();
      }
      return next;
    });
  }, [duration, handleSeek, playbackRate, syncCueAtTime]);

  const handleCyclePlaybackRate = useCallback(() => {
    setPlaybackRate((prev) => {
      const idx = PLAYBACK_RATES.indexOf(prev as (typeof PLAYBACK_RATES)[number]);
      const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
      if (audioRef.current) {
        audioRef.current.playbackRate = next;
      }
      publishShowcaseFrame(currentTimeRef.current, isPlaying, next);
      return next;
    });
  }, [isPlaying]);

  const handleReplay = useCallback(() => {
    handleSeek(0);
    setIsPlaying(true);
    publishShowcaseFrame(0, true, playbackRate);
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      audio.playbackRate = playbackRate;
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
  }, [handleSeek, playbackRate]);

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

  // Initialize showcase playback & runtime bridge when entering Showcase Mode
  useEffect(() => {
    if (!isShowcaseMode) {
      lastCueIdRef.current = null;
      currentTimeRef.current = 0;
      usingFallbackClockRef.current = false;
      fallbackLastTickRef.current = null;
      setHudHidden(false);
      resetShowcaseRuntime();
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
    setPlaybackRate(1);
    setHudHidden(false);
    setAudioBlocked(false);
    publishShowcaseFrame(0, true, 1);
    notifyShowcaseSeek(0);
    syncCueAtTime(0, true);

    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      audio.muted = isMuted;
      audio.playbackRate = 1;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            usingFallbackClockRef.current = false;
            setAudioBlocked(false);
          })
          .catch(() => {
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
      resetShowcaseRuntime();
      if (audio) {
        audio.pause();
      }
    };
  }, [isShowcaseMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Low-overhead 60fps master clock: drives MapCanvas3D spline & progress bars via DOM/runtime refs,
  // while throttling React HUD state to 10Hz for rock-solid WebGL2 frame rates
  useEffect(() => {
    if (!isShowcaseMode || !isPlaying) {
      fallbackLastTickRef.current = null;
      if (isShowcaseMode) {
        publishShowcaseFrame(currentTimeRef.current, false, playbackRate);
      }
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
        if (fallbackLastTickRef.current === null) {
          fallbackLastTickRef.current = now;
        }
        const dt = ((now - fallbackLastTickRef.current) / 1000) * playbackRate;
        fallbackLastTickRef.current = now;
        nextTime = Math.min(duration, currentTimeRef.current + Math.max(0, dt));
      }

      currentTimeRef.current = nextTime;
      publishShowcaseFrame(nextTime, true, playbackRate);
      syncCueAtTime(nextTime);

      if (progressFillRef.current && duration > 0) {
        progressFillRef.current.style.width = `${Math.min(100, (nextTime / duration) * 100)}%`;
      }
      if (chapterProgressFillRef.current) {
        const ch = getChapterProgress(nextTime);
        chapterProgressFillRef.current.style.width = `${(ch.chapterProgress * 100).toFixed(1)}%`;
      }

      if (nextTime >= duration) {
        publishShowcaseFrame(duration, false, playbackRate);
        setCurrentTime(duration);
        setIsPlaying(false);
        return;
      }

      // Throttle React text/subtitle updates to 10Hz
      if (now - lastUiPaintRef.current >= 100) {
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
  }, [isShowcaseMode, isPlaying, duration, playbackRate, syncCueAtTime]);

  // Presenter Keyboard Controls: Space (Play/Pause), <-/-> (Chapters), H (Clean HUD), M (Mute), Esc (Exit)
  useEffect(() => {
    if (!isShowcaseMode) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        if (e.key === 'Escape') exitShowcaseMode();
        return;
      }

      if (e.key === 'Escape') {
        exitShowcaseMode();
      } else if (e.key === ' ') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeek(getAdjacentChapterTime(currentTimeRef.current, 'next'));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(getAdjacentChapterTime(currentTimeRef.current, 'prev'));
      } else if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setHudHidden((v) => !v);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isShowcaseMode, exitShowcaseMode, handleTogglePlay, handleSeek, handleToggleMute]);

  if (!isShowcaseMode) return null;

  const activeCue = getActiveShowcaseCue(currentTime);
  const activeSubtitle = getActiveSubtitle(currentTime);
  const chapterInfo = getChapterProgress(currentTime);
  const isProjected = isProjectedYear(activeCue.activeYear);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      data-testid="showcase-director"
      data-cue-id={activeCue.id}
      data-chapter={activeCue.chapterIndex}
      data-playing={isPlaying ? 'true' : 'false'}
      data-playback-rate={playbackRate}
      className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between"
    >
      <audio
        ref={audioRef}
        src={SHOWCASE_AUDIO_URL}
        preload="auto"
        onEnded={() => {
          publishShowcaseFrame(duration, false, playbackRate);
          setCurrentTime(duration);
          setIsPlaying(false);
        }}
      />

      {/* Clean HUD Recovery Pill when Presenter hides HUD via 'H' */}
      {hudHidden && (
        <div className="pointer-events-auto fixed right-3 top-3 z-50">
          <button
            type="button"
            onClick={() => setHudHidden(false)}
            className="hud-panel inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 font-mono text-[11px] text-cyan-300 shadow-xl"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Tampilkan HUD (H)</span>
          </button>
        </div>
      )}

      {!hudHidden && (
        <>
          {/* Subtle Cinema Viewfinder Corner Brackets & Edge Vignettes */}
          <ShowcaseCinemaFrame isProjected={isProjected} />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-0 h-24 bg-gradient-to-b from-[#040710]/85 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#040710]/92 via-[#040710]/50 to-transparent"
          />

          {/* Top Cinema Header Bar (Strict 360px safe — never clips right button!) */}
          <div className="relative z-10 flex w-full items-start justify-between gap-2 p-2.5 sm:gap-3 sm:p-4">
            <div className="min-w-0 flex-1 space-y-2 sm:max-w-[460px]">
              {/* Broadcast Scene Telemetry Badge with live chapter progress hairline & VO equalizer */}
              <div
                data-testid="showcase-scene-badge"
                className="hud-panel pointer-events-auto relative overflow-hidden rounded-xl px-3 py-2 shadow-2xl"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {/* Live 3-bar Broadcast Audio Equalizer */}
                  <div
                    aria-hidden="true"
                    className="flex h-3.5 w-3 shrink-0 items-end justify-between"
                  >
                    {[0.65, 1, 0.78].map((h, idx) => (
                      <span
                        key={idx}
                        className={`w-[2.5px] rounded-full transition-colors ${
                          isProjected ? 'bg-amber-400' : 'bg-cyan-400'
                        } ${
                          isPlaying && !isMuted
                            ? 'animate-pulse'
                            : 'opacity-40'
                        }`}
                        style={{
                          height: `${Math.round(h * 100)}%`,
                          animationDelay: `${idx * 140}ms`,
                          animationDuration: '700ms',
                        }}
                      />
                    ))}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-slate-400">
                      <span
                        className={`shrink-0 font-semibold ${
                          isProjected ? 'text-amber-300' : 'text-cyan-300'
                        }`}
                      >
                        0{activeCue.chapterIndex}/06
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate text-amber-300/90">
                        {activeCue.badgeText}
                      </span>
                    </div>
                    <motion.div
                      key={activeCue.chapterTitle}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className="font-display truncate text-xs font-semibold text-slate-100 md:text-sm"
                    >
                      {activeCue.chapterTitle}
                    </motion.div>
                  </div>
                </div>

                {/* Razor-thin Live Chapter Completion Hairline */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-slate-800/70">
                  <div
                    ref={chapterProgressFillRef}
                    className={`h-full transition-colors duration-300 ${
                      isProjected
                        ? 'bg-gradient-to-r from-amber-500 to-amber-300'
                        : 'bg-gradient-to-r from-cyan-500 to-emerald-300'
                    }`}
                    style={{ width: `${Math.round(chapterInfo.chapterProgress * 100)}%` }}
                  />
                </div>
              </div>

              {/* Staggered Scene KPI Telemetry Evidence Badges (auto-hides when ControlDock is open) */}
              <ShowcaseKpiStrip activeCue={activeCue} />

              {/* Explicit Pause-then-Explore Indicator (shifts to top-center if ControlDock is open) */}
              {!isPlaying && currentTime < duration - 0.5 && (
                <motion.div
                  key="pause-explore"
                  data-testid="showcase-pause-explore"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={`hud-panel pointer-events-auto inline-flex items-center gap-2 rounded-lg border-amber-500/45 bg-amber-500/15 px-2.5 py-1.5 text-[11px] text-amber-200 ${
                    activeCue.showControlDock
                      ? 'fixed left-1/2 top-4 z-30 hidden -translate-x-1/2 md:inline-flex'
                      : ''
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  <span>
                    {selectedRegionCode
                      ? 'Mode Eksplorasi (Jeda) · Klik Lanjutkan untuk kembali ke narasi'
                      : 'Jeda — Geser atau klik wilayah peta untuk eksplorasi bebas'}
                  </span>
                </motion.div>
              )}
            </div>

            {/* Right Controls: Audio Unblock + Clean HUD + Exit Showcase (Guaranteed >=44px & zero right-clip) */}
            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
              {audioBlocked && (
                <button
                  type="button"
                  onClick={() => {
                    if (audioRef.current) {
                      audioRef.current.currentTime = currentTime;
                      audioRef.current.muted = false;
                      audioRef.current.playbackRate = playbackRate;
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
                  aria-label="Aktifkan Suara Voice-Over"
                  className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-amber-500/60 bg-amber-500/20 px-2.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/30 sm:h-10 sm:px-3"
                >
                  <Volume2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span className="hidden sm:inline">Aktifkan VO</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setHudHidden(true)}
                aria-label="Sembunyikan HUD Showcase (tombol H)"
                title="Sembunyikan HUD (H)"
                className="hud-panel hidden h-10 w-10 items-center justify-center rounded-lg text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 sm:inline-flex"
              >
                <EyeOff className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={exitShowcaseMode}
                aria-label="Keluar dari animasi showcase"
                className="hud-panel inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 sm:h-10 sm:px-3"
              >
                <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden min-[420px]:inline sm:hidden">Keluar</span>
                <span className="hidden sm:inline">Keluar Showcase</span>
              </button>
            </div>
          </div>

          {/* Chapter 4 Floating Animated Year & Horizon Watermark */}
          <ShowcaseYearWatermark activeCue={activeCue} />

          {/* Center Cinematic Intro & Outro Title Overlays */}
          <ShowcaseCenterCards
            activeCue={activeCue}
            onReplay={handleReplay}
            onExit={exitShowcaseMode}
          />

          {/* Bottom Crossfading Subtitle Ribbon + Broadcast Playback Transport Deck */}
          <div className="safe-bottom relative z-10 mx-auto w-full max-w-[920px] space-y-2 px-2.5 pb-2.5 sm:px-3 sm:pb-4">
            <ShowcaseSubtitleRibbon
              showSubtitles={showSubtitles}
              activeSubtitle={activeSubtitle}
              subtitleIndex={chapterInfo.subtitleIndex}
              isProjected={isProjected}
            />

            <div className="hud-panel pointer-events-auto rounded-xl px-3 py-2.5 shadow-2xl sm:px-3.5">
              {/* Chapter Quick-Jump Strip */}
              <div className="mb-2 flex items-center gap-1 overflow-x-auto pb-0.5 sm:justify-between sm:overflow-visible sm:pb-0">
                {SHOWCASE_CHAPTER_MARKERS.map((ch) => {
                  const isActive = activeCue.chapterIndex === ch.chapterIndex;
                  const isPast = activeCue.chapterIndex > ch.chapterIndex;
                  return (
                    <button
                      key={ch.chapterIndex}
                      type="button"
                      onClick={() => handleSeek(ch.startSec)}
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-2 font-mono text-[10px] transition-colors sm:min-h-[24px] sm:py-0.5 ${
                        isActive
                          ? isProjected
                            ? 'bg-amber-500/20 font-semibold text-amber-300'
                            : 'bg-cyan-500/20 font-semibold text-cyan-300'
                          : isPast
                            ? 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                            : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                      }`}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            isProjected ? 'bg-amber-400' : 'bg-cyan-400'
                          }`}
                        />
                      )}
                      <span>{ch.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Scrubber & Transport Controls */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
                {/* Mobile full-width scrubber */}
                <div className="flex items-center gap-2 sm:hidden">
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
                      className="relative z-10 h-8 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-slate-950 [&::-moz-range-thumb]:bg-cyan-300 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-slate-950 [&::-webkit-slider-thumb]:bg-cyan-300"
                    />
                  </div>
                  <div className="shrink-0 font-mono text-[10px] tabular-nums text-slate-300">
                    {formatTimecode(currentTime)} / {formatTimecode(duration)}
                  </div>
                </div>

                {/* Transport Buttons Row (all >=44x44px on mobile) */}
                <div className="flex items-center justify-between gap-2 sm:flex-1 sm:justify-start sm:gap-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      aria-label={isPlaying ? 'Jeda showcase' : 'Lanjutkan showcase'}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-cyan-500 text-slate-950 transition-colors hover:bg-cyan-400 sm:h-9 sm:w-9"
                    >
                      {isPlaying ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4 fill-current" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleReplay}
                      aria-label="Ulangi showcase dari awal"
                      title="Ulangi dari 00:00"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-300 transition-colors hover:border-slate-500 hover:text-white sm:h-9 sm:w-9"
                    >
                      <RotateCcw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                  </div>

                  {/* Desktop Inline Scrubber with 6-Act Chapter Tick Notches */}
                  <div className="relative hidden flex-1 items-center sm:flex">
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        ref={progressFillRef}
                        className="h-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-400"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    {/* Subtle chapter notch markers */}
                    {SHOWCASE_CHAPTER_MARKERS.slice(1).map((ch) => (
                      <span
                        key={ch.chapterIndex}
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 h-2.5 w-[1.5px] -translate-y-1/2 bg-slate-950/90"
                        style={{
                          left: `${Math.min(99, (ch.startSec / Math.max(1, duration)) * 100)}%`,
                        }}
                      />
                    ))}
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

                  <div className="hidden shrink-0 font-mono text-[11px] tabular-nums text-slate-300 sm:block">
                    {formatTimecode(currentTime)}{' '}
                    <span className="text-slate-500">/ {formatTimecode(duration)}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="showcase-speed-btn"
                      onClick={handleCyclePlaybackRate}
                      aria-label={`Kecepatan pemutaran ${playbackRate}x`}
                      title="Ubah Kecepatan Showcase (0.75× / 1× / 1.25×)"
                      className="flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 px-2 font-mono text-[11px] font-semibold tabular-nums text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 sm:h-9 sm:min-w-[42px]"
                    >
                      {playbackRate}×
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-pressed={isMuted}
                      aria-label={isMuted ? 'Nyalakan suara VO' : 'Bisukan suara VO'}
                      title="Bisukan/Nyalakan Suara (M)"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-300 transition-colors hover:border-slate-500 hover:text-white sm:h-9 sm:w-9"
                    >
                      {isMuted ? (
                        <VolumeX className="h-4 w-4 text-rose-400" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-cyan-300" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowSubtitles((v) => !v)}
                      aria-pressed={showSubtitles}
                      aria-label={showSubtitles ? 'Sembunyikan subtitle' : 'Tampilkan subtitle'}
                      title={showSubtitles ? 'Sembunyikan Subtitle' : 'Tampilkan Subtitle'}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors sm:h-9 sm:w-9 ${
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

              {/* Subtle Desktop Presenter Shortcut Legend */}
              <div className="mt-1.5 hidden items-center justify-end gap-3 font-mono text-[9px] text-slate-500 sm:flex">
                <span>Space: Jeda/Eksplorasi</span>
                <span>←/→: Babak</span>
                <span>H: HUD Bersih</span>
                <span>M: Suara</span>
                <span>Esc: Keluar</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
