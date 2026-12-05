import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';
import {
  Eye,
  EyeOff,
  Film,
  Globe2,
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
import {
  DIRECTOR_V2_AUDIO_URL,
  DIRECTOR_V2_CHAPTERS,
  DIRECTOR_V2_DURATION_SEC,
  getActiveDirectorChapter,
  getActiveDirectorCue,
  getActiveDirectorSubtitle,
  getAdjacentDirectorChapterTime,
  getDirectorChapterProgress,
  getDirectorChapterStartSec,
  interpolateDirectorCamera,
} from '../../data/showcaseDirectorV2';
import { getChapterProgress } from '../../utils/showcaseDirectorMath';
import {
  notifyShowcaseResume,
  notifyShowcaseSeek,
  publishShowcaseFrame,
  resetShowcaseRuntime,
} from '../../utils/showcaseRuntime';
import {
  dispatchShowcaseAction,
  prefersReducedMotion,
  scrollToShowcaseTarget,
} from '../../utils/showcaseBridge';
import { preloadAllShowcaseAssets } from '../../utils/showcasePreload';
import { SpotlightOverlay } from './SpotlightOverlay';
import { ShowcaseGhostCursor } from './ShowcaseGhostCursor';
import { EditorialChapterSlate, type ChapterSlateData } from './EditorialChapterSlate';
import {
  ShowcaseBpsProofCard,
  ShowcaseCenterCards,
  ShowcaseCinemaFrame,
  ShowcaseHeroStatToast,
  ShowcaseKpiStrip,
  ShowcaseSubtitleRibbon,
  ShowcaseYearWatermark,
  TelemetryProofPill,
} from './ShowcaseOverlays';

const PLAYBACK_RATES = [0.75, 1, 1.25] as const;

const ROUTE_PREFETCHERS: Record<string, () => Promise<unknown>> = {
  '/explorer': () => import('../../pages/ExplorerPage'),
  '/region/7206': () => import('../../pages/RegionDossierPage'),
  '/simulator': () => import('../../pages/SimulatorPage'),
  '/rankings': () => import('../../pages/RankingsPage'),
  '/compare': () => import('../../pages/ComparePage'),
  '/stories/paradoks-ekstraktif': () => import('../../pages/StoryReaderPage'),
  '/play': () => import('../../pages/InteractiveHubPage'),
  '/methodology': () => import('../../pages/MethodologyPage'),
};

function getRoutePathname(routeWithQuery: string): string {
  const idx = routeWithQuery.indexOf('?');
  return idx === -1 ? routeWithQuery : routeWithQuery.slice(0, idx);
}

/**
 * Persistent cross-route Cinema Director mounted at TelemetryAppShell level and portaled to document.body.
 * Supports:
 *  - 'directors-cut': 9-Chapter cross-route Showcase V4 synced to `/assets/showcase-v4-vo.wav` (03:53.14)
 *  - 'atlas-audio':   Classic 6-Chapter Atlas 3D Showcase synced to `/assets/showcase-vo.mp3` (01:28.3)
 */
export function ShowcaseDirector() {
  const location = useLocation();
  const navigate = useNavigate();

  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const showcaseMode = useTelemetryStore((s) => s.showcaseMode);
  const showcaseCleanBroadcast = useTelemetryStore((s) => s.showcaseCleanBroadcast);
  const showcasePausedByUser = useTelemetryStore((s) => s.showcasePausedByUser);
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const storeActiveYear = useTelemetryStore((s) => s.activeYear);

  const exitShowcaseMode = useTelemetryStore((s) => s.exitShowcaseMode);
  const setShowcaseMode = useTelemetryStore((s) => s.setShowcaseMode);
  const setShowcasePausedByUser = useTelemetryStore((s) => s.setShowcasePausedByUser);
  const setShowcaseActiveChapter = useTelemetryStore((s) => s.setShowcaseActiveChapter);
  const applyShowcaseCue = useTelemetryStore((s) => s.applyShowcaseCue);
  const applyDirectorMapState = useTelemetryStore((s) => s.applyDirectorMapState);

  const isDirectorsCut = showcaseMode === 'directors-cut';
  const defaultDuration = isDirectorsCut ? DIRECTOR_V2_DURATION_SEC : SHOWCASE_DURATION_SEC;
  const audioUrl = isDirectorsCut ? DIRECTOR_V2_AUDIO_URL : SHOWCASE_AUDIO_URL;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const chapterProgressFillRef = useRef<HTMLDivElement | null>(null);
  const lastCueIdRef = useRef<string | null>(null);
  const lastRouteRef = useRef<string>('');
  const lastPathRef = useRef<string>('');
  const prefetchedRef = useRef<Set<string>>(new Set());
  const actionTimersRef = useRef<number[]>([]);
  const slateTimerRef = useRef<number | null>(null);
  const slateNonceRef = useRef<number>(0);

  const rafRef = useRef<number | null>(null);
  const currentTimeRef = useRef<number>(0);
  const lastUiPaintRef = useRef<number>(0);
  const fallbackLastTickRef = useRef<number | null>(null);
  const usingFallbackClockRef = useRef<boolean>(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(defaultDuration);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [chapterSlate, setChapterSlate] = useState<ChapterSlateData | null>(null);

  const clearPendingActionTimers = useCallback(() => {
    for (const id of actionTimersRef.current) {
      window.clearTimeout(id);
    }
    actionTimersRef.current = [];
  }, []);

  const triggerChapterSlate = useCallback((chapterIndex: number) => {
    if (prefersReducedMotion()) return;
    if (slateTimerRef.current !== null) {
      window.clearTimeout(slateTimerRef.current);
    }
    const ch =
      DIRECTOR_V2_CHAPTERS.find((c) => c.index === chapterIndex) ?? DIRECTOR_V2_CHAPTERS[0];
    slateNonceRef.current += 1;
    setChapterSlate({
      code: ch.code,
      title: ch.fullTitle,
      routeLabel: ch.routeLabel,
      accentHex: ch.accentHex,
      nonce: slateNonceRef.current,
    });
    slateTimerRef.current = window.setTimeout(() => {
      setChapterSlate(null);
      slateTimerRef.current = null;
    }, 520);
  }, []);

  const handleExit = useCallback(() => {
    clearPendingActionTimers();
    dispatchShowcaseAction({ type: 'shell:palette-close' });
    dispatchShowcaseAction({ type: 'shell:export-preview-close' });
    exitShowcaseMode();
  }, [clearPendingActionTimers, exitShowcaseMode]);

  const syncCueAtTime = useCallback(
    (timeSec: number, force = false) => {
      if (showcaseMode === 'atlas-audio') {
        const cue = getActiveShowcaseCue(timeSec);
        if (force || lastCueIdRef.current !== cue.id) {
          lastCueIdRef.current = cue.id;
          if (!location.pathname.startsWith('/explorer')) {
            navigate('/explorer', { replace: true });
          }
          applyShowcaseCue(cue);
        }
        return;
      }

      // Director's Cut (9-Chapter Cross-Route Mode)
      const cue = getActiveDirectorCue(timeSec);
      if (!force && lastCueIdRef.current === cue.id) return;

      lastCueIdRef.current = cue.id;
      setShowcaseActiveChapter(cue.chapterIndex);
      clearPendingActionTimers();

      // Ensure Babak 08 global studio modals never linger when jumping/scrubbing to another chapter
      if (cue.chapterIndex !== 8) {
        dispatchShowcaseAction({ type: 'shell:palette-close' });
        dispatchShowcaseAction({ type: 'shell:export-preview-close' });
      }

      // Prefetch upcoming route chunks silently
      if (cue.prefetchRoutes) {
        for (const r of cue.prefetchRoutes) {
          if (!prefetchedRef.current.has(r) && ROUTE_PREFETCHERS[r]) {
            prefetchedRef.current.add(r);
            void ROUTE_PREFETCHERS[r]().catch(() => undefined);
          }
        }
      }

      // Apply 3D map state whenever cue provides it
      if (cue.mapState) {
        applyDirectorMapState(cue.mapState);
      }

      // Navigate if target route differs from current URL
      const currentFullUrl = `${location.pathname}${location.search}`;
      const targetPath = getRoutePathname(cue.route);
      const routeChanged = lastRouteRef.current !== cue.route || currentFullUrl !== cue.route;
      const pathnameChanged = lastPathRef.current !== targetPath && location.pathname !== targetPath;

      if (routeChanged) {
        lastRouteRef.current = cue.route;
        if (pathnameChanged) {
          lastPathRef.current = targetPath;
          triggerChapterSlate(cue.chapterIndex);
        }
        navigate(cue.route, { replace: true });
      }

      const dispatchDelayMs = pathnameChanged ? 290 : routeChanged ? 100 : 20;

      // Scroll to showcase section target after route settles
      if (cue.scrollToTargetId) {
        const scrollTimer = window.setTimeout(() => {
          const found = scrollToShowcaseTarget(cue.scrollToTargetId!, cue.scrollBlock ?? 'center');
          if (!found) {
            const retryTimer = window.setTimeout(() => {
              scrollToShowcaseTarget(cue.scrollToTargetId!, cue.scrollBlock ?? 'center');
            }, 300);
            actionTimersRef.current.push(retryTimer);
          }
        }, dispatchDelayMs);
        actionTimersRef.current.push(scrollTimer);
      }

      // Dispatch page-specific cross-route actions
      if (cue.actions && cue.actions.length > 0) {
        const actTimer = window.setTimeout(() => {
          for (const action of cue.actions!) {
            dispatchShowcaseAction(action);
          }
        }, dispatchDelayMs + 50);
        actionTimersRef.current.push(actTimer);
      }
    },
    [
      showcaseMode,
      location.pathname,
      location.search,
      navigate,
      applyShowcaseCue,
      applyDirectorMapState,
      setShowcaseActiveChapter,
      clearPendingActionTimers,
      triggerChapterSlate,
    ],
  );

  const handleSeek = useCallback(
    (targetSec: number) => {
      const clamped = Math.max(0, Math.min(duration, targetSec));
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);
      setShowcasePausedByUser(false);

      const dirCam = isDirectorsCut ? interpolateDirectorCamera(clamped) : null;
      const dirCue = isDirectorsCut ? getActiveDirectorCue(clamped) : null;
      publishShowcaseFrame(
        clamped,
        isPlaying,
        playbackRate,
        showcaseMode,
        dirCam,
        Boolean(dirCue?.orbitActive),
        Boolean(dirCue?.hideLegend),
      );
      notifyShowcaseSeek(clamped);

      if (progressFillRef.current && duration > 0) {
        progressFillRef.current.style.width = `${Math.min(100, (clamped / duration) * 100)}%`;
      }
      if (chapterProgressFillRef.current) {
        const pct = isDirectorsCut
          ? getDirectorChapterProgress(clamped).progress01 * 100
          : getChapterProgress(clamped).chapterProgress * 100;
        chapterProgressFillRef.current.style.width = `${pct.toFixed(1)}%`;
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
    [
      duration,
      isDirectorsCut,
      isPlaying,
      playbackRate,
      showcaseMode,
      setShowcasePausedByUser,
      syncCueAtTime,
    ],
  );

  const handleManualTakeover = useCallback(() => {
    setIsPlaying(false);
    setShowcasePausedByUser(true);
    const dirCam = isDirectorsCut ? interpolateDirectorCamera(currentTimeRef.current) : null;
    publishShowcaseFrame(
      currentTimeRef.current,
      false,
      playbackRate,
      showcaseMode,
      dirCam,
      false,
    );
    audioRef.current?.pause();
  }, [isDirectorsCut, playbackRate, showcaseMode, setShowcasePausedByUser]);

  const handleTogglePlay = useCallback(() => {
    const next = !isPlaying;
    setIsPlaying(next);
    setShowcasePausedByUser(!next);

    const audio = audioRef.current;
    if (next) {
      if (currentTimeRef.current >= duration - 0.25) {
        handleSeek(0);
      } else {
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
      const dirCam = isDirectorsCut ? interpolateDirectorCamera(currentTimeRef.current) : null;
      publishShowcaseFrame(
        currentTimeRef.current,
        false,
        playbackRate,
        showcaseMode,
        dirCam,
        false,
      );
      audio?.pause();
    }
  }, [
    isPlaying,
    duration,
    handleSeek,
    playbackRate,
    syncCueAtTime,
    isDirectorsCut,
    showcaseMode,
    setShowcasePausedByUser,
  ]);

  const handleCyclePlaybackRate = useCallback(() => {
    const idx = PLAYBACK_RATES.indexOf(
      playbackRate as (typeof PLAYBACK_RATES)[number],
    );
    const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
    const dirCam = isDirectorsCut ? interpolateDirectorCamera(currentTimeRef.current) : null;
    publishShowcaseFrame(
      currentTimeRef.current,
      isPlaying,
      next,
      showcaseMode,
      dirCam,
      false,
    );
  }, [playbackRate, isPlaying, isDirectorsCut, showcaseMode]);

  const handleReplay = useCallback(() => {
    handleSeek(0);
    setIsPlaying(true);
    setShowcasePausedByUser(false);
    const dirCam = isDirectorsCut ? interpolateDirectorCamera(0) : null;
    publishShowcaseFrame(0, true, playbackRate, showcaseMode, dirCam, false);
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
  }, [handleSeek, playbackRate, isDirectorsCut, showcaseMode, setShowcasePausedByUser]);

  const handleToggleMute = useCallback(() => {
    const next = !isMuted;
    setIsMuted(next);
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
  }, [isMuted, audioBlocked, isPlaying]);

  const handleSwitchMode = useCallback(
    (nextMode: 'directors-cut' | 'atlas-audio') => {
      if (nextMode === showcaseMode) return;
      clearPendingActionTimers();
      dispatchShowcaseAction({ type: 'shell:palette-close' });
      dispatchShowcaseAction({ type: 'shell:export-preview-close' });
      lastCueIdRef.current = null;
      lastRouteRef.current = '';
      lastPathRef.current = '';
      setShowcaseMode(nextMode);
    },
    [showcaseMode, clearPendingActionTimers, setShowcaseMode],
  );

  // Apply safe-area showcase CSS classes cleanly to document.body
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.body.classList.toggle('showcase-active', isShowcaseMode);
    document.body.classList.toggle('showcase-clean', isShowcaseMode && showcaseCleanBroadcast);
    return () => {
      document.body.classList.remove('showcase-active');
      document.body.classList.remove('showcase-clean');
      document.body.classList.remove('showcase-outro');
      delete document.body.dataset.showcaseTime;
      delete document.body.dataset.showcaseEnded;
    };
  }, [isShowcaseMode, showcaseCleanBroadcast]);

  // Initialize showcase playback & audio when entering Showcase Mode or switching mode
  useEffect(() => {
    if (!isShowcaseMode) {
      clearPendingActionTimers();
      lastCueIdRef.current = null;
      lastRouteRef.current = '';
      lastPathRef.current = '';
      currentTimeRef.current = 0;
      usingFallbackClockRef.current = false;
      fallbackLastTickRef.current = null;
      setHudHidden(false);
      setChapterSlate(null);
      resetShowcaseRuntime();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      return undefined;
    }

    void preloadAllShowcaseAssets();

    const nextDur =
      showcaseMode === 'directors-cut' ? DIRECTOR_V2_DURATION_SEC : SHOWCASE_DURATION_SEC;
    setDuration(nextDur);
    currentTimeRef.current = 0;
    lastUiPaintRef.current = 0;
    lastCueIdRef.current = null;
    lastRouteRef.current = '';
    lastPathRef.current = location.pathname;
    setCurrentTime(0);
    setIsPlaying(true);
    setPlaybackRate(1);
    setHudHidden(false);
    setAudioBlocked(false);
    document.body.dataset.showcaseTime = '0.000';
    document.body.dataset.showcaseEnded = '0';

    const initialDirCam =
      showcaseMode === 'directors-cut' ? interpolateDirectorCamera(0) : null;
    publishShowcaseFrame(0, true, 1, showcaseMode, initialDirCam, false, false);
    notifyShowcaseSeek(0);
    syncCueAtTime(0, true);

    const audio = audioRef.current;
    if (showcaseCleanBroadcast) {
      usingFallbackClockRef.current = true;
      fallbackLastTickRef.current = performance.now();
      setAudioBlocked(false);
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    } else if (audio) {
      audio.load();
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
      clearPendingActionTimers();
      if (slateTimerRef.current !== null) {
        window.clearTimeout(slateTimerRef.current);
      }
      resetShowcaseRuntime();
      if (audio) {
        audio.pause();
      }
    };
  }, [isShowcaseMode, showcaseMode, showcaseCleanBroadcast]); // eslint-disable-line react-hooks/exhaustive-deps

  // Master 60fps clock (audio-synced with seamless rAF fallback)
  useEffect(() => {
    if (!isShowcaseMode || !isPlaying) {
      fallbackLastTickRef.current = null;
      if (isShowcaseMode) {
        const dirCam = isDirectorsCut ? interpolateDirectorCamera(currentTimeRef.current) : null;
        const dirCue = isDirectorsCut ? getActiveDirectorCue(currentTimeRef.current) : null;
        publishShowcaseFrame(
          currentTimeRef.current,
          false,
          playbackRate,
          showcaseMode,
          dirCam,
          Boolean(dirCue?.orbitActive && !showcasePausedByUser),
          Boolean(dirCue?.hideLegend),
        );
      }
      return undefined;
    }

    const tick = (now: number) => {
      const audio = audioRef.current;
      let nextTime = currentTimeRef.current;

      if (audio && !usingFallbackClockRef.current && !audio.paused) {
        nextTime = audio.currentTime;
        if (Number.isFinite(audio.duration) && audio.duration >= defaultDuration - 5) {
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
      document.body.dataset.showcaseTime = nextTime.toFixed(3);
      document.body.dataset.showcaseEnded = nextTime >= duration ? '1' : '0';
      const dirCam = isDirectorsCut ? interpolateDirectorCamera(nextTime) : null;
      const dirCue = isDirectorsCut ? getActiveDirectorCue(nextTime) : null;
      publishShowcaseFrame(
        nextTime,
        true,
        playbackRate,
        showcaseMode,
        dirCam,
        Boolean(dirCue?.orbitActive),
        Boolean(dirCue?.hideLegend),
      );
      syncCueAtTime(nextTime);

      if (progressFillRef.current && duration > 0) {
        progressFillRef.current.style.width = `${Math.min(100, (nextTime / duration) * 100)}%`;
      }
      if (chapterProgressFillRef.current) {
        const pct = isDirectorsCut
          ? getDirectorChapterProgress(nextTime).progress01 * 100
          : getChapterProgress(nextTime).chapterProgress * 100;
        chapterProgressFillRef.current.style.width = `${pct.toFixed(1)}%`;
      }

      if (nextTime >= duration) {
        publishShowcaseFrame(
          duration,
          false,
          playbackRate,
          showcaseMode,
          dirCam,
          Boolean(dirCue?.orbitActive),
          Boolean(dirCue?.hideLegend),
        );
        setCurrentTime(duration);
        setIsPlaying(false);
        return;
      }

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
  }, [
    isShowcaseMode,
    isPlaying,
    duration,
    defaultDuration,
    playbackRate,
    isDirectorsCut,
    showcaseMode,
    syncCueAtTime,
  ]);

  // Presenter Keyboard Controls: Space, <-/->, 1-9, H, M, Esc
  useEffect(() => {
    if (!isShowcaseMode) return undefined;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT') &&
        !target.closest('[data-testid="command-palette"]');

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        handleExit();
        return;
      }

      if (isInput) return;

      if (e.key === ' ') {
        e.preventDefault();
        e.stopImmediatePropagation();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeek(
          isDirectorsCut
            ? getAdjacentDirectorChapterTime(currentTimeRef.current, 'next')
            : getAdjacentChapterTime(currentTimeRef.current, 'next'),
        );
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(
          isDirectorsCut
            ? getAdjacentDirectorChapterTime(currentTimeRef.current, 'prev')
            : getAdjacentChapterTime(currentTimeRef.current, 'prev'),
        );
      } else if (/^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const num = Number(e.key);
        if (isDirectorsCut && num <= DIRECTOR_V2_CHAPTERS.length) {
          e.preventDefault();
          handleSeek(getDirectorChapterStartSec(num));
        } else if (!isDirectorsCut && num <= SHOWCASE_CHAPTER_MARKERS.length) {
          e.preventDefault();
          const found = SHOWCASE_CHAPTER_MARKERS.find((m) => m.chapterIndex === num);
          if (found) handleSeek(found.startSec);
        }
      } else if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setHudHidden((v) => !v);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    isShowcaseMode,
    isDirectorsCut,
    handleExit,
    handleTogglePlay,
    handleSeek,
    handleToggleMute,
  ]);

  if (!isShowcaseMode || typeof document === 'undefined') return null;

  // Resolve active chapter/cue/subtitle metadata for whichever mode is active
  const directorCue = isDirectorsCut ? getActiveDirectorCue(currentTime) : null;
  const directorChapterInfo = isDirectorsCut ? getDirectorChapterProgress(currentTime) : null;
  const directorSub = isDirectorsCut ? getActiveDirectorSubtitle(currentTime) : null;

  const atlasCue = !isDirectorsCut ? getActiveShowcaseCue(currentTime) : null;
  const atlasChapterInfo = !isDirectorsCut ? getChapterProgress(currentTime) : null;
  const atlasSub = !isDirectorsCut ? getActiveSubtitle(currentTime) : '';

  const totalChapters = isDirectorsCut
    ? DIRECTOR_V2_CHAPTERS.length
    : SHOWCASE_CHAPTER_MARKERS.length;
  const activeChapterNum = isDirectorsCut
    ? (directorChapterInfo?.chapter.index ?? 1)
    : (atlasCue?.chapterIndex ?? 1);
  const activeCueId = isDirectorsCut ? (directorCue?.id ?? '') : (atlasCue?.id ?? '');
  const activeBadgeText = isDirectorsCut
    ? (directorCue?.badgeText ?? '')
    : (atlasCue?.badgeText ?? '');
  const activeTitle = isDirectorsCut
    ? (directorCue?.chapterTitle ?? '')
    : (atlasCue?.chapterTitle ?? '');
  const activeSubtitle = isDirectorsCut ? (directorSub?.text ?? '') : atlasSub;
  const activeSubtitleIdx = isDirectorsCut
    ? (directorSub?.index ?? -1)
    : (atlasChapterInfo?.subtitleIndex ?? -1);
  const activeChapterProgressPct = isDirectorsCut
    ? Math.round((directorChapterInfo?.progress01 ?? 0) * 100)
    : Math.round((atlasChapterInfo?.chapterProgress ?? 0) * 100);

  const isProjectedAtlas = atlasCue ? isProjectedYear(atlasCue.activeYear) : false;
  const accentHex = isDirectorsCut
    ? (directorChapterInfo?.chapter.accentHex ?? '#E39A67')
    : isProjectedAtlas
      ? '#FBBF24'
      : '#22D3EE';

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const showIntroCard = isDirectorsCut
    ? Boolean(directorCue?.showIntroCard)
    : Boolean(atlasCue?.showIntroCard);
  const showOutroCard = isDirectorsCut
    ? Boolean(directorCue?.showOutroCard)
    : Boolean(atlasCue?.showOutroCard);
  const activeSpotlight =
    isDirectorsCut && !showIntroCard && !showOutroCard ? (directorCue?.spotlight ?? null) : null;
  const activeCursorCue =
    isDirectorsCut && !showIntroCard && !showOutroCard ? (directorCue?.cursorTarget ?? null) : null;
  const activeHeroStat =
    isDirectorsCut && !showIntroCard && !showOutroCard ? (directorCue?.heroStat ?? null) : null;
  const showYearWatermark = isDirectorsCut
    ? Boolean(directorCue?.showYearWatermark)
    : Boolean(atlasCue && atlasCue.chapterIndex === 4);
  const watermarkYear = isDirectorsCut
    ? (directorCue?.mapState?.activeYear ?? storeActiveYear)
    : (atlasCue?.activeYear ?? 2025);
  const watermarkMetricId = isDirectorsCut
    ? (directorCue?.mapState?.primaryMetricId ?? 'pdrb_per_kapita')
    : (atlasCue?.primaryMetricId ?? 'pdrb_per_kapita');

  if (typeof document !== 'undefined') {
    document.body.classList.toggle('showcase-outro', Boolean(isDirectorsCut && directorCue?.hideLegend));
  }

  const chapterMarkers = isDirectorsCut
    ? DIRECTOR_V2_CHAPTERS.map((c) => ({
        chapterIndex: c.index,
        label: `${c.code} ${c.shortTitle}`,
        startSec: c.startSec,
      }))
    : SHOWCASE_CHAPTER_MARKERS;

  return (
    <>
      {/* SVG Mask / Frame-Only Spotlight Cutout (rendered cleanly below Cinema HUD z-[52]) */}
      <SpotlightOverlay
        spotlight={activeSpotlight}
        accentHex={accentHex}
        isPlaying={isPlaying}
        hudHidden={hudHidden}
        cleanBroadcast={showcaseCleanBroadcast}
        onManualTakeover={handleManualTakeover}
      />

      {/* Animated Virtual Director Cursor + Click Ripples */}
      <ShowcaseGhostCursor
        cursorCue={activeCursorCue}
        cueId={activeCueId}
        accentHex={accentHex}
        isPlaying={isPlaying}
        hudHidden={hudHidden}
      />

      {createPortal(
        <div
          data-testid="showcase-director"
          data-showcase-mode={showcaseMode}
          data-cue-id={activeCueId}
          data-chapter={activeChapterNum}
          data-playing={isPlaying ? 'true' : 'false'}
          data-playback-rate={playbackRate}
          className="pointer-events-none fixed inset-0 z-[58] flex flex-col justify-between text-[#F8FAFC]"
        >
          <audio
            ref={audioRef}
            src={audioUrl}
            preload="none"
            onEnded={() => {
              const endCue = isDirectorsCut ? getActiveDirectorCue(duration) : null;
              const dirCam = isDirectorsCut ? interpolateDirectorCamera(duration) : null;
              publishShowcaseFrame(
                duration,
                false,
                playbackRate,
                showcaseMode,
                dirCam,
                Boolean(endCue?.orbitActive),
                Boolean(endCue?.hideLegend),
              );
              setCurrentTime(duration);
              setIsPlaying(false);
            }}
          />

          {/* Editorial Typographic Chapter Wipe Slate (cross-route polish) */}
          <EditorialChapterSlate slate={chapterSlate} />

          {/* Clean HUD Recovery Pill when Presenter hides HUD via 'H' */}
          {hudHidden && (
            <div data-showcase-chrome="true" className="pointer-events-auto fixed right-3 top-3 z-[65]">
              <button
                type="button"
                onClick={() => setHudHidden(false)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#263042] bg-[#0B0F17]/95 px-3 font-mono text-[11px] font-semibold text-[#22D3EE] shadow-xl backdrop-blur-md hover:border-[#22D3EE]"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Tampilkan HUD (H)</span>
              </button>
            </div>
          )}

          {!hudHidden && (
            <>
              <ShowcaseCinemaFrame accentHex={accentHex} />

              {/* Top & Bottom subtle cinema gradient scrims */}
              <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-x-0 top-0 h-16 bg-gradient-to-b from-[#05080F]/68 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#05080F]/84 via-[#05080F]/38 to-transparent"
              />

              {/* TOP BROADCAST HEADER BAR (explicit dark hex tokens — zero .editorial-workspace bleed) */}
              <div
                data-showcase-chrome="true"
                className="relative z-20 flex w-full items-start justify-between gap-2 px-2.5 pt-2 sm:gap-3 sm:px-3.5 sm:pt-3"
              >
                <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-[440px]">
                  <div
                    data-testid="showcase-scene-badge"
                    className="pointer-events-auto relative overflow-hidden rounded-xl border border-[#263042] bg-[#0B0F17]/94 px-3 py-1.5 shadow-2xl backdrop-blur-md"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {/* 3-bar Audio Equalizer */}
                      <div
                        aria-hidden="true"
                        className="flex h-3.5 w-3 shrink-0 items-end justify-between"
                      >
                        {[0.65, 1, 0.78].map((h, idx) => (
                          <span
                            key={idx}
                            className={`w-[2.5px] rounded-full ${
                              isPlaying && !isMuted ? 'animate-pulse' : 'opacity-40'
                            }`}
                            style={{
                              height: `${Math.round(h * 100)}%`,
                              backgroundColor: accentHex,
                              animationDelay: `${idx * 140}ms`,
                              animationDuration: '700ms',
                            }}
                          />
                        ))}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-[#94A3B8]">
                          <span className="shrink-0 font-bold" style={{ color: accentHex }}>
                            {String(activeChapterNum).padStart(2, '0')}/
                            {String(totalChapters).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate font-medium text-[#E39A67]">
                            {activeBadgeText}
                          </span>
                        </div>
                        <motion.div
                          key={activeTitle}
                          initial={{ opacity: 0, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.16 }}
                          className="font-display truncate text-xs font-bold text-[#F8FAFC] md:text-sm"
                        >
                          {activeTitle}
                        </motion.div>
                      </div>
                    </div>

                    {/* Chapter completion hairline */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#1E293B]">
                      <div
                        ref={chapterProgressFillRef}
                        className="h-full transition-colors duration-300"
                        style={{
                          width: `${activeChapterProgressPct}%`,
                          backgroundColor: accentHex,
                        }}
                      />
                    </div>
                  </div>

                  {/* Kinetic Hero Stat Callout (spoken numbers pop cleanly without covering visuals) */}
                  <ShowcaseHeroStatToast heroStat={activeHeroStat} cueId={activeCueId} />

                  {/* Scene KPI badges (Babak 02 & Atlas Audio) */}
                  <ShowcaseKpiStrip
                    cueId={activeCueId}
                    kpiHighlights={
                      isDirectorsCut ? directorCue?.kpiHighlights : atlasCue?.kpiHighlights
                    }
                    hide={!isDirectorsCut && Boolean(atlasCue?.showControlDock)}
                  />

                  {/* Technical Credibility Proof Pill (Babak 09 Methodology) */}
                  <TelemetryProofPill
                    visible={isDirectorsCut && Boolean(directorCue?.showProofPill)}
                  />
                </div>

                {/* Top-Center Pause-then-Explore Banner (docked centered so it never covers page titles or Command Palette) */}
                {!showcaseCleanBroadcast && !isPlaying && currentTime < duration - 0.5 && (
                  <motion.div
                    key="pause-explore"
                    data-testid="showcase-pause-explore"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="pointer-events-auto hidden items-center gap-2 rounded-lg border border-[#FBBF24]/55 bg-[#1C1406]/95 px-3 py-1.5 text-[11px] font-medium text-[#FDE68A] shadow-xl backdrop-blur-md xl:inline-flex"
                  >
                    <span className="h-2 w-2 rounded-full bg-[#FBBF24]" />
                    <span>
                      {showcasePausedByUser
                        ? 'Mode Eksplorasi (Jeda)'
                        : selectedRegionCode
                          ? 'Mode Eksplorasi (Jeda)'
                          : 'Jeda — Eksplorasi bebas'}
                    </span>
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="ml-0.5 rounded bg-[#FBBF24] px-2 py-0.5 font-mono text-[10px] font-bold text-[#05080F] hover:bg-[#FCD34D]"
                    >
                      Lanjutkan
                    </button>
                  </motion.div>
                )}

                {/* Right Controls: Mode Switcher + Audio Unblock + Clean HUD + Exit */}
                {!showcaseCleanBroadcast && (
                  <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
                  {/* Dual-Mode Switcher (Desktop) */}
                  <div
                    role="group"
                    aria-label="Mode Showcase"
                    className="hidden items-center rounded-lg border border-[#263042] bg-[#0B0F17]/94 p-0.5 shadow-xl backdrop-blur-md lg:flex"
                  >
                    <button
                      type="button"
                      data-testid="showcase-mode-directors-cut"
                      onClick={() => handleSwitchMode('directors-cut')}
                      aria-pressed={isDirectorsCut}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 font-mono text-[10px] font-semibold transition-colors ${
                        isDirectorsCut
                          ? 'bg-[#E39A67] text-[#05080F]'
                          : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
                      }`}
                    >
                      <Film className="h-3 w-3" />
                      <span>Director&apos;s Cut (9)</span>
                    </button>
                    <button
                      type="button"
                      data-testid="showcase-mode-atlas-audio"
                      onClick={() => handleSwitchMode('atlas-audio')}
                      aria-pressed={!isDirectorsCut}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 font-mono text-[10px] font-semibold transition-colors ${
                        !isDirectorsCut
                          ? 'bg-[#22D3EE] text-[#05080F]'
                          : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
                      }`}
                    >
                      <Globe2 className="h-3 w-3" />
                      <span>Atlas 3D (6)</span>
                    </button>
                  </div>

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
                      className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#FBBF24]/60 bg-[#291E08]/95 px-2.5 text-xs font-semibold text-[#FDE68A] shadow-xl hover:bg-[#3A2A0A] sm:h-10 sm:px-3"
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
                    className="hidden h-10 w-10 items-center justify-center rounded-lg border border-[#263042] bg-[#0B0F17]/94 text-[#CBD5E1] shadow-xl backdrop-blur-md transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] sm:inline-flex"
                  >
                    <EyeOff className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    data-testid="showcase-exit-btn"
                    onClick={handleExit}
                    aria-label="Keluar dari animasi showcase"
                    className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#263042] bg-[#0B0F17]/94 px-2.5 text-xs font-semibold text-[#F8FAFC] shadow-xl backdrop-blur-md transition-colors hover:border-[#E39A67] hover:text-[#E39A67] sm:h-10 sm:px-3"
                  >
                    <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    <span className="hidden min-[420px]:inline sm:hidden">Keluar</span>
                    <span className="hidden sm:inline">Keluar Showcase</span>
                  </button>
                  </div>
                )}
              </div>

              {/* Broadcast Year & Horizon Watermark (Time-Travel 2022–2030 & Finale) */}
              <ShowcaseYearWatermark
                visible={showYearWatermark}
                activeYear={watermarkYear}
                primaryMetricId={watermarkMetricId}
              />

              {/* Center Cinematic Intro / Outro Cards OR Babak 08 BPS WebAPI Card */}
              {isDirectorsCut && directorCue?.showBpsProofCard ? (
                <div className="relative z-10 flex flex-1 items-center justify-center px-4">
                  <ShowcaseBpsProofCard visible />
                </div>
              ) : (
                <ShowcaseCenterCards
                  showIntroCard={showIntroCard}
                  showOutroCard={showOutroCard}
                  isDirectorsCut={isDirectorsCut}
                  cleanBroadcast={showcaseCleanBroadcast}
                  onReplay={handleReplay}
                  onExit={handleExit}
                />
              )}

              {/* BOTTOM SUBTITLE RIBBON + SLIM CINEMA CONTROL DOCK */}
              <div
                data-showcase-chrome="true"
                className={`safe-bottom relative z-20 mx-auto w-full max-w-[960px] space-y-1.5 px-2.5 sm:px-3 ${
                  showcaseCleanBroadcast ? 'pb-4 sm:pb-5' : 'pb-2 sm:pb-3'
                }`}
              >
                {/* Compact pause pill for screens narrower than xl */}
                {!showcaseCleanBroadcast && !isPlaying && currentTime < duration - 0.5 && (
                  <div className="flex justify-center xl:hidden">
                    <div className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-[#FBBF24]/55 bg-[#1C1406]/95 px-2.5 py-1 text-[10.5px] font-medium text-[#FDE68A] shadow-lg backdrop-blur-md">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FBBF24]" />
                      <span>Jeda — Eksplorasi bebas</span>
                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        className="rounded bg-[#FBBF24] px-2 py-0.5 font-mono text-[10px] font-bold text-[#05080F]"
                      >
                        Lanjutkan
                      </button>
                    </div>
                  </div>
                )}

                <ShowcaseSubtitleRibbon
                  showSubtitles={showSubtitles}
                  activeSubtitle={activeSubtitle}
                  subtitleIndex={activeSubtitleIdx}
                  accentHex={accentHex}
                />

                {!showcaseCleanBroadcast && (
                <div className="pointer-events-auto rounded-xl border border-[#263042] bg-[#0B0F17]/95 px-3 py-2 shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-md sm:px-3.5">
                  {/* Chapter Quick-Jump Strip */}
                  <div className="mb-2 flex items-center gap-1 overflow-x-auto pb-0.5 sm:justify-between sm:pb-0">
                    {chapterMarkers.map((ch) => {
                      const isActive = activeChapterNum === ch.chapterIndex;
                      const isPast = activeChapterNum > ch.chapterIndex;
                      return (
                        <button
                          key={ch.chapterIndex}
                          type="button"
                          data-testid={`showcase-chapter-btn-${ch.chapterIndex}`}
                          onClick={() => handleSeek(ch.startSec)}
                          className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 font-mono text-[10px] transition-colors sm:min-h-[24px] sm:py-0.5 ${
                            isActive
                              ? 'bg-[#141B29] font-bold text-[#F8FAFC] ring-1 ring-[#334155]'
                              : isPast
                                ? 'text-[#CBD5E1] hover:bg-[#141B29] hover:text-[#F8FAFC]'
                                : 'text-[#94A3B8] hover:bg-[#141B29] hover:text-[#F8FAFC]'
                          }`}
                        >
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: accentHex }}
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
                        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-[#1E293B]">
                          <div
                            className="h-full bg-gradient-to-r from-[#E39A67] via-[#22D3EE] to-[#34D399]"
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
                          aria-label="Timeline pemutaran animasi showcase mobile"
                          aria-valuetext={`${formatTimecode(currentTime)} dari ${formatTimecode(duration)}`}
                          className="relative z-10 h-8 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#0B0F17] [&::-moz-range-thumb]:bg-[#22D3EE] [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#0B0F17] [&::-webkit-slider-thumb]:bg-[#22D3EE]"
                        />
                      </div>
                      <div className="shrink-0 font-mono text-[10px] tabular-nums text-[#CBD5E1]">
                        {formatTimecode(currentTime)} / {formatTimecode(duration)}
                      </div>
                    </div>

                    {/* Transport Buttons Row (all >= 44x44px on mobile) */}
                    <div className="flex items-center justify-between gap-2 sm:flex-1 sm:justify-start sm:gap-2.5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-testid="showcase-play-pause-btn"
                          onClick={handleTogglePlay}
                          aria-label={isPlaying ? 'Jeda showcase' : 'Lanjutkan showcase'}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#22D3EE] text-[#05080F] transition-colors hover:bg-[#67E8F9] sm:h-9 sm:w-9"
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
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#334155] bg-[#141B29] text-[#E2E8F0] transition-colors hover:border-[#64748B] hover:text-[#FFFFFF] sm:h-9 sm:w-9"
                        >
                          <RotateCcw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                      </div>

                      {/* Desktop Inline Scrubber with Chapter Tick Notches */}
                      <div className="relative hidden flex-1 items-center sm:flex">
                        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-[#1E293B]">
                          <div
                            ref={progressFillRef}
                            className="h-full bg-gradient-to-r from-[#E39A67] via-[#22D3EE] to-[#34D399]"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        {chapterMarkers.slice(1).map((ch) => (
                          <span
                            key={ch.chapterIndex}
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 h-2.5 w-[1.5px] -translate-y-1/2 bg-[#0B0F17]"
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
                          aria-label="Timeline pemutaran animasi showcase mobile"
                          aria-valuetext={`${formatTimecode(currentTime)} dari ${formatTimecode(duration)}`}
                          className="relative z-10 h-6 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#0B0F17] [&::-moz-range-thumb]:bg-[#22D3EE] [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#0B0F17] [&::-webkit-slider-thumb]:bg-[#22D3EE]"
                        />
                      </div>

                      <div className="hidden shrink-0 font-mono text-[11px] tabular-nums text-[#E2E8F0] sm:block">
                        {formatTimecode(currentTime)}{' '}
                        <span className="text-[#94A3B8]">/ {formatTimecode(duration)}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-testid="showcase-speed-btn"
                          onClick={handleCyclePlaybackRate}
                          aria-label={`Kecepatan pemutaran ${playbackRate}x`}
                          title="Ubah Kecepatan Showcase (0.75× / 1× / 1.25×)"
                          className="flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#334155] bg-[#141B29] px-2 font-mono text-[11px] font-semibold tabular-nums text-[#F8FAFC] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] sm:h-9 sm:min-w-[42px]"
                        >
                          {playbackRate}×
                        </button>

                        <button
                          type="button"
                          onClick={handleToggleMute}
                          aria-pressed={isMuted}
                          aria-label={isMuted ? 'Nyalakan suara VO' : 'Bisukan suara VO'}
                          title="Bisukan/Nyalakan Suara (M)"
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#334155] bg-[#141B29] text-[#E2E8F0] transition-colors hover:border-[#64748B] hover:text-[#FFFFFF] sm:h-9 sm:w-9"
                        >
                          {isMuted ? (
                            <VolumeX className="h-4 w-4 text-[#FB7185]" />
                          ) : (
                            <Volume2 className="h-4 w-4 text-[#22D3EE]" />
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
                              ? 'border-[#22D3EE]/60 bg-[#141B29] text-[#22D3EE]'
                              : 'border-[#334155] bg-[#141B29] text-[#94A3B8] hover:text-[#F8FAFC]'
                          }`}
                        >
                          <Subtitles className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Desktop Presenter Shortcut Legend */}
                  <div className="mt-1.5 hidden items-center justify-between gap-3 font-mono text-[9.5px] text-[#94A3B8] sm:flex">
                    <span className="truncate text-[#CBD5E1]">
                      {isDirectorsCut
                        ? `Rute Aktif: ${getActiveDirectorChapter(currentTime).routeLabel}`
                        : 'Mode Atlas 3D · 6 Babak Audio v1'}
                    </span>
                    <div className="flex shrink-0 items-center gap-3">
                      <span>Space: Jeda</span>
                      <span>←/→: Babak</span>
                      <span>1–{totalChapters}: Lompat</span>
                      <span>H: HUD</span>
                      <span>M: Suara</span>
                      <span>Esc: Keluar</span>
                    </div>
                  </div>
                </div>
                )}
              </div>
            </>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
