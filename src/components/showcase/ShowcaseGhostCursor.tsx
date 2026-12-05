import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import type { DirectorV2CursorCue } from '../../data/showcaseDirectorV2';
import {
  prefersReducedMotion,
  useShowcaseAction,
} from '../../utils/showcaseBridge';

interface ShowcaseGhostCursorProps {
  cursorCue: DirectorV2CursorCue | null;
  cueId: string;
  accentHex: string;
  isPlaying: boolean;
  hudHidden: boolean;
}

interface CursorVisualState {
  x: number;
  y: number;
  label?: string;
  clicking: boolean;
  rippleKey: number;
  visible: boolean;
}

/**
 * Animated Virtual Director Cursor with click ripples.
 * Portaled to document.body with explicit dark-obsidian/hex styling so it is
 * immune to `.editorial-workspace` CSS variable overrides.
 */
export function ShowcaseGhostCursor({
  cursorCue,
  cueId,
  accentHex,
  isPlaying,
  hudHidden,
}: ShowcaseGhostCursorProps) {
  const [state, setState] = useState<CursorVisualState>({
    x: -120,
    y: -120,
    clicking: false,
    rippleKey: 0,
    visible: false,
  });

  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const activeTargetIdRef = useRef<string | null>(null);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const aimAtTarget = (
    targetId: string,
    click: boolean | undefined,
    label: string | undefined,
    delayMs: number,
  ) => {
    clearTimers();
    activeTargetIdRef.current = targetId;

    if (prefersReducedMotion()) {
      setState((prev) => ({ ...prev, visible: false, clicking: false }));
      return;
    }

    const startLocate = () => {
      let attempts = 0;
      const tryMeasure = () => {
        const el = document.querySelector(`[data-showcase-id="${targetId}"]`);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width >= 4 && r.height >= 4) {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const targetX = Math.max(
              24,
              Math.min(vw - 42, Math.round(r.left + r.width * 0.52)),
            );
            const targetY = Math.max(
              58,
              Math.min(vh - 122, Math.round(r.top + r.height * 0.52)),
            );

            setState((prev) => ({
              x: prev.visible ? targetX : Math.max(40, targetX - 96),
              y: prev.visible ? targetY : Math.max(70, targetY + 46),
              label,
              clicking: false,
              rippleKey: prev.rippleKey,
              visible: true,
            }));

            // Second frame moves smoothly into exact target center if freshly revealed
            const glideTimer = window.setTimeout(() => {
              const latest = document
                .querySelector(`[data-showcase-id="${targetId}"]`)
                ?.getBoundingClientRect();
              if (latest && latest.width >= 4 && latest.height >= 4) {
                const lx = Math.max(
                  24,
                  Math.min(window.innerWidth - 42, Math.round(latest.left + latest.width * 0.52)),
                );
                const ly = Math.max(
                  58,
                  Math.min(window.innerHeight - 122, Math.round(latest.top + latest.height * 0.52)),
                );
                setState((prev) => ({ ...prev, x: lx, y: ly, visible: true }));
              }
            }, 35);
            timersRef.current.push(glideTimer);

            if (click) {
              const clickTimer = window.setTimeout(() => {
                setState((prev) => ({
                  ...prev,
                  clicking: true,
                  rippleKey: prev.rippleKey + 1,
                }));
                const releaseTimer = window.setTimeout(() => {
                  setState((prev) => ({ ...prev, clicking: false }));
                }, 260);
                timersRef.current.push(releaseTimer);
              }, 520);
              timersRef.current.push(clickTimer);
            }
            return;
          }
        }
        attempts += 1;
        if (attempts < 28) {
          rafRef.current = window.requestAnimationFrame(tryMeasure);
        }
      };

      rafRef.current = window.requestAnimationFrame(tryMeasure);
    };

    if (delayMs > 0) {
      const waitId = window.setTimeout(startLocate, delayMs);
      timersRef.current.push(waitId);
    } else {
      startLocate();
    }
  };

  useShowcaseAction((event) => {
    if (event.type === 'director:cursor') {
      aimAtTarget(event.targetId, event.click, event.label, 80);
    } else if (event.type === 'director:cursor-hide') {
      clearTimers();
      activeTargetIdRef.current = null;
      setState((prev) => ({ ...prev, visible: false, clicking: false }));
    }
  });

  useEffect(() => {
    if (!isPlaying || hudHidden || prefersReducedMotion()) {
      clearTimers();
      activeTargetIdRef.current = null;
      setState((prev) => (prev.visible ? { ...prev, visible: false, clicking: false } : prev));
      return undefined;
    }

    if (!cursorCue) {
      clearTimers();
      activeTargetIdRef.current = null;
      setState((prev) => (prev.visible ? { ...prev, visible: false, clicking: false } : prev));
      return undefined;
    }

    aimAtTarget(
      cursorCue.targetId,
      cursorCue.click,
      cursorCue.label,
      cursorCue.delayMs ?? 260,
    );

    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cueId, cursorCue, isPlaying, hudHidden]);

  if (
    typeof document === 'undefined' ||
    !isPlaying ||
    hudHidden ||
    !state.visible ||
    prefersReducedMotion()
  ) {
    return null;
  }

  return createPortal(
    <div
      data-testid="showcase-ghost-cursor"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[64]"
    >
      <motion.div
        animate={{
          left: state.x,
          top: state.y,
          scale: state.clicking ? 0.84 : 1,
        }}
        transition={{
          left: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
          top: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
          scale: { duration: 0.14, ease: 'easeOut' },
        }}
        className="pointer-events-none fixed"
        style={{ left: state.x, top: state.y }}
      >
        {/* Expanding dual click ripples */}
        {state.rippleKey > 0 && (
          <div key={state.rippleKey} className="pointer-events-none absolute left-0 top-0">
            <span
              className="showcase-cursor-ripple absolute h-7 w-7 rounded-full border-2"
              style={{ borderColor: accentHex }}
            />
            <span
              className="showcase-cursor-ripple absolute h-4 w-4 rounded-full border"
              style={{
                borderColor: '#FFFFFF',
                animationDelay: '90ms',
              }}
            />
          </div>
        )}

        {/* Editorial vector cursor arrow */}
        <svg
          width="26"
          height="28"
          viewBox="0 0 26 28"
          fill="none"
          className="-translate-x-[3px] -translate-y-[3px] drop-shadow-[0_6px_14px_rgba(5,8,15,0.55)]"
        >
          <path
            d="M4.2 2.4L21.8 13.6L13.1 15.6L9.4 23.8L4.2 2.4Z"
            fill="#0B0F17"
            stroke="#F8FAFC"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="5.2" cy="4.2" r="2.1" fill={accentHex} />
        </svg>

        {/* Action pill tag beside pointer */}
        {state.label && (
          <motion.div
            key={`${cueId}-${state.label}`}
            initial={{ opacity: 0, y: 4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.18 }}
            className="ml-4 -mt-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#263042] bg-[#0B0F17]/95 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#F8FAFC] shadow-xl backdrop-blur-md"
            style={{ borderLeftWidth: 2.5, borderLeftColor: accentHex }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: accentHex }}
            />
            <span>{state.label}</span>
          </motion.div>
        )}
      </motion.div>
    </div>,
    document.body,
  );
}
