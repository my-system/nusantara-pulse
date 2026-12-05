import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { DirectorV2Spotlight } from '../../data/showcaseDirectorV2';
import { prefersReducedMotion } from '../../utils/showcaseBridge';

interface SpotlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface SpotlightOverlayProps {
  spotlight: DirectorV2Spotlight | null;
  accentHex: string;
  isPlaying: boolean;
  hudHidden: boolean;
  cleanBroadcast?: boolean;
  onManualTakeover: () => void;
}

const CALLOUT_MAX_W = 316;
const CALLOUT_EST_H = 112;
const SAFE_TOP_MARGIN = 68;
const SAFE_BOTTOM_MARGIN = 114;
const CLEAN_SAFE_BOTTOM_MARGIN = 72;
const SAFE_SIDE_MARGIN = 14;

function computeCalloutPosition(
  rect: SpotlightRect,
  placement: DirectorV2Spotlight['placement'] = 'auto',
  vw: number,
  vh: number,
  safeBottom: number = SAFE_BOTTOM_MARGIN,
): { left: number; top: number } {
  const cardW = Math.min(CALLOUT_MAX_W, vw - SAFE_SIDE_MARGIN * 2);
  const gap = 14;

  // On compact mobile screens (< 640px), dock callout cleanly above the bottom control bar
  if (vw < 640) {
    return {
      left: Math.max(SAFE_SIDE_MARGIN, (vw - cardW) / 2),
      top: Math.max(SAFE_TOP_MARGIN, vh - safeBottom - CALLOUT_EST_H - 8),
    };
  }

  const candidates: Array<{ left: number; top: number }> = [];
  const centerX = rect.left + rect.width / 2 - cardW / 2;
  const centerY = rect.top + rect.height / 2 - CALLOUT_EST_H / 2;
  const wideTargetRightX = Math.round(Math.max(SAFE_SIDE_MARGIN, vw - cardW - 24));

  const byDir = {
    bottom: { left: centerX, top: rect.top + rect.height + gap },
    top: {
      left: rect.width > vw * 0.68 ? wideTargetRightX : centerX,
      top: rect.top - CALLOUT_EST_H - gap,
    },
    right: { left: rect.left + rect.width + gap, top: centerY },
    left: { left: rect.left - cardW - gap, top: centerY },
  };

  if (placement && placement !== 'auto') {
    candidates.push(byDir[placement]);
  }
  candidates.push(byDir.bottom, byDir.top, byDir.right, byDir.left);

  for (const cand of candidates) {
    const fitsX = cand.left >= SAFE_SIDE_MARGIN && cand.left + cardW <= vw - SAFE_SIDE_MARGIN;
    const fitsY = cand.top >= SAFE_TOP_MARGIN && cand.top + CALLOUT_EST_H <= vh - safeBottom;
    if (fitsX && fitsY) {
      return { left: Math.round(cand.left), top: Math.round(cand.top) };
    }
  }

  // When target is too tall/wide for any external side, dock cleanly at bottom-right
  // inside the safe zone so card headers (top) and centered subtitles (bottom-center) stay clear
  return {
    left: wideTargetRightX,
    top: Math.round(
      Math.max(SAFE_TOP_MARGIN, vh - safeBottom - CALLOUT_EST_H - 12),
    ),
  };
}

/**
 * Portal-rendered SVG <mask> Spotlight Cutout + Floating Callout Card.
 * Rendered directly into document.body with explicit hex classes so it is 100% immune
 * to `.editorial-workspace` light-theme CSS overrides.
 */
export function SpotlightOverlay({
  spotlight,
  accentHex,
  isPlaying,
  hudHidden,
  cleanBroadcast = false,
  onManualTakeover,
}: SpotlightOverlayProps) {
  const maskId = useId();
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState({ w: 1440, h: 900 });
  const targetElRef = useRef<Element | null>(null);

  useEffect(() => {
    if (!spotlight || hudHidden || typeof document === 'undefined') {
      setRect(null);
      targetElRef.current = null;
      return undefined;
    }

    const pad = spotlight.padding ?? 10;
    let rafId: number | null = null;
    let resizeObs: ResizeObserver | null = null;
    let mutationObs: MutationObserver | null = null;

    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });

      const el = document.querySelector(`[data-showcase-id="${spotlight.targetId}"]`);
      if (!el) {
        targetElRef.current = null;
        setRect(null);
        return;
      }

      if (targetElRef.current !== el) {
        if (resizeObs && targetElRef.current) {
          resizeObs.unobserve(targetElRef.current);
        }
        targetElRef.current = el;
        resizeObs?.observe(el);
      }

      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) {
        setRect(null);
        return;
      }

      const left = Math.max(4, r.left - pad);
      const top = Math.max(4, r.top - pad);
      const right = Math.min(vw - 4, r.right + pad);
      const bottom = Math.min(vh - 4, r.bottom + pad);
      const width = Math.max(12, right - left);
      const height = Math.max(12, bottom - top);

      setRect((prev) => {
        if (
          prev &&
          Math.abs(prev.left - left) < 1 &&
          Math.abs(prev.top - top) < 1 &&
          Math.abs(prev.width - width) < 1 &&
          Math.abs(prev.height - height) < 1
        ) {
          return prev;
        }
        return { left, top, width, height };
      });
    };

    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measure();
      });
    };

    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(scheduleMeasure);
    }

    if (typeof MutationObserver !== 'undefined') {
      mutationObs = new MutationObserver(scheduleMeasure);
      mutationObs.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-showcase-id', 'class', 'style'],
      });
    }

    measure();
    // Continuously track bounding box over 1100ms while smooth scroll & charts settle
    let trackRafId: number | null = null;
    const trackStart = performance.now();
    const trackDuringSettle = (now: number) => {
      measure();
      if (now - trackStart < 1100) {
        trackRafId = window.requestAnimationFrame(trackDuringSettle);
      } else {
        trackRafId = null;
      }
    };
    trackRafId = window.requestAnimationFrame(trackDuringSettle);

    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('scroll', scheduleMeasure, { passive: true, capture: true });

    return () => {
      if (trackRafId !== null) window.cancelAnimationFrame(trackRafId);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObs?.disconnect();
      mutationObs?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [spotlight, hudHidden]);

  // Safe Manual Takeover: clicking inside the spotlight cutout while playing pauses the Director cleanly
  useEffect(() => {
    if (!spotlight || !rect || !isPlaying || hudHidden) return undefined;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-showcase-chrome="true"]')) return;
      const x = e.clientX;
      const y = e.clientY;
      if (
        x >= rect.left &&
        x <= rect.left + rect.width &&
        y >= rect.top &&
        y <= rect.top + rect.height
      ) {
        onManualTakeover();
      }
    };

    window.addEventListener('pointerdown', onPointerDown, true);
    return () => window.removeEventListener('pointerdown', onPointerDown, true);
  }, [spotlight, rect, isPlaying, hudHidden, onManualTakeover]);

  if (!spotlight || hudHidden || !rect || typeof document === 'undefined') {
    return null;
  }

  const reduced = prefersReducedMotion();
  const isFrameOnly = spotlight.mode === 'frame-only';
  const safeBottom = cleanBroadcast ? CLEAN_SAFE_BOTTOM_MARGIN : SAFE_BOTTOM_MARGIN;
  const calloutPos = computeCalloutPosition(
    rect,
    spotlight.placement,
    viewport.w,
    viewport.h,
    safeBottom,
  );
  const transitionStyle = reduced ? 'none' : 'all 180ms cubic-bezier(0.22, 1, 0.36, 1)';

  return createPortal(
    <div
      data-testid="showcase-spotlight"
      data-spotlight-target={spotlight.targetId}
      data-spotlight-mode={isFrameOnly ? 'frame-only' : 'dim'}
      className="pointer-events-none fixed inset-0 z-[52]"
      aria-hidden="true"
    >
      {/* Dimmed SVG <mask> cutout ONLY when mode !== 'frame-only' so 3D maps & split stages stay 100% bright */}
      {!isFrameOnly && (
        <svg
          width={viewport.w}
          height={viewport.h}
          viewBox={`0 0 ${viewport.w} ${viewport.h}`}
          className="pointer-events-none fixed inset-0 h-full w-full"
        >
          <defs>
            <mask id={maskId}>
              <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="white" />
              <rect
                x={rect.left}
                y={rect.top}
                width={rect.width}
                height={rect.height}
                rx={14}
                ry={14}
                fill="black"
                style={{ transition: transitionStyle }}
              />
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width={viewport.w}
            height={viewport.h}
            fill="rgba(5, 8, 15, 0.42)"
            mask={`url(#${maskId})`}
          />
        </svg>
      )}

      {/* Crisp accent highlight ring + editorial viewfinder corner ticks */}
      <div
        className="pointer-events-none fixed rounded-[14px]"
        style={{
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
          border: `1.5px solid ${accentHex}`,
          boxShadow: isFrameOnly
            ? `0 0 0 1px rgba(248, 250, 252, 0.25), 0 0 24px ${accentHex}55`
            : `0 0 0 1px rgba(248, 250, 252, 0.16), 0 0 28px ${accentHex}44`,
          transition: transitionStyle,
        }}
      >
        <span
          className="absolute -left-[2px] -top-[2px] h-2.5 w-2.5 rounded-tl-[12px] border-l-2 border-t-2"
          style={{ borderColor: accentHex }}
        />
        <span
          className="absolute -right-[2px] -top-[2px] h-2.5 w-2.5 rounded-tr-[12px] border-r-2 border-t-2"
          style={{ borderColor: accentHex }}
        />
        <span
          className="absolute -bottom-[2px] -left-[2px] h-2.5 w-2.5 rounded-bl-[12px] border-b-2 border-l-2"
          style={{ borderColor: accentHex }}
        />
        <span
          className="absolute -bottom-[2px] -right-[2px] h-2.5 w-2.5 rounded-br-[12px] border-b-2 border-r-2"
          style={{ borderColor: accentHex }}
        />
      </div>

      {/* Floating viewport-clamped Telemetry Callout Card (explicit dark hex tokens) */}
      <div
        data-testid="showcase-spotlight-callout"
        data-showcase-chrome="true"
        className="pointer-events-none fixed w-[calc(100vw-28px)] max-w-[316px] rounded-xl border border-[#263042] bg-[#0B0F17]/95 px-3.5 py-2.5 text-[#F8FAFC] shadow-[0_18px_48px_rgba(0,0,0,0.68)] backdrop-blur-md"
        style={{
          left: calloutPos.left,
          top: calloutPos.top,
          borderLeftWidth: 3,
          borderLeftColor: accentHex,
          transition: transitionStyle,
        }}
      >
        {spotlight.metricTag && (
          <div
            className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: accentHex }}
          >
            {spotlight.metricTag}
          </div>
        )}
        <div className="mt-0.5 font-display text-xs font-bold leading-snug text-[#F8FAFC] sm:text-[13px]">
          {spotlight.title}
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
          {spotlight.caption}
        </p>
      </div>
    </div>,
    document.body,
  );
}
