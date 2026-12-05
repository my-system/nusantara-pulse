import { useEffect, useRef } from 'react';
import type { ProblemArchetypeId } from '../types/diagnostics';
import type { IslandGroup } from '../types/telemetry';
import type { ExportAspectRatio } from './studioExport';

export type ShowcaseActionEvent =
  | { type: 'overview:select-trend'; bpsCode: string }
  | { type: 'overview:set-islands'; islands: IslandGroup[] }
  | { type: 'overview:sweep-trend-year'; yearIndex: number }
  | { type: 'dossier:set-playbook-track'; track: 'masyarakat-umkm' | 'pemda-kebijakan' }
  | {
      type: 'simulator:animate-levers';
      target: {
        connectivityPct: number;
        infrastructurePct: number;
        nonMigasPct: number;
        disasterRiskPct: number;
      };
      durationMs: number;
    }
  | { type: 'simulator:sweep-chart'; dataIndex: number }
  | { type: 'rankings:set-archetype'; archetype: ProblemArchetypeId | 'all' }
  | { type: 'rankings:scroll-top'; topPx: number; durationMs?: number }
  | { type: 'compare:set-bar-metric'; metricId: string }
  | { type: 'compare:sweep-radar'; seriesIndex: number }
  | { type: 'story:scroll-step'; stepIndex: number }
  | { type: 'rapor:set-theme'; theme: 'obsidian' | 'telemetry' | 'paradox' }
  | { type: 'matcher:select-preset'; presetId: string }
  | { type: 'quiz:load-demo-round'; codeA: string; codeB: string; categoryId: 'ipm' | 'pdrb' }
  | { type: 'quiz:trigger-guess'; direction: 'higher' | 'lower' }
  | {
      type: 'quiz:reveal-demo-round';
      codeA: string;
      codeB: string;
      categoryId: 'ipm' | 'pdrb';
      direction: 'higher' | 'lower';
    }
  | { type: 'shell:palette-open' }
  | { type: 'shell:palette-type'; query: string }
  | { type: 'shell:palette-close' }
  | { type: 'shell:export-preview-open'; ratio: ExportAspectRatio }
  | { type: 'shell:export-preview-ratio'; ratio: ExportAspectRatio }
  | { type: 'shell:export-preview-close' }
  | { type: 'director:cursor'; targetId: string; click?: boolean; label?: string }
  | { type: 'director:cursor-hide' }
  | { type: 'showcase:scroll-to'; showcaseId: string; block?: ScrollLogicalPosition };

type Listener = (event: ShowcaseActionEvent) => void;

const listeners = new Set<Listener>();

export function dispatchShowcaseAction(event: ShowcaseActionEvent): void {
  for (const listener of Array.from(listeners)) {
    try {
      listener(event);
    } catch {
      // Never let a single page listener break Director choreography
    }
  }
}

export function subscribeShowcaseAction(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useShowcaseAction(
  handler: (event: ShowcaseActionEvent) => void,
  enabled = true,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return undefined;
    return subscribeShowcaseAction((evt) => handlerRef.current(evt));
  }, [enabled]);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function smoothScrollElement(
  target: Element | null,
  block: ScrollLogicalPosition = 'center',
): void {
  if (!target || typeof target.scrollIntoView !== 'function') return;
  target.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block,
    inline: 'nearest',
  });
}

export function scrollToShowcaseTarget(
  showcaseId: string,
  block: ScrollLogicalPosition = 'center',
): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.querySelector(`[data-showcase-id="${showcaseId}"]`);
  if (!el) return false;
  if (el.getClientRects().length === 0) return false;
  smoothScrollElement(el, block);
  return true;
}

/**
 * Multi-token case-insensitive query matcher: allows combining region names and BPS codes
 * (e.g. "Morowali 7206") cleanly across searchable fields.
 */
export function matchesMultiTokenQuery(
  rawQuery: string,
  fields: Array<string | undefined | null>,
): boolean {
  const tokens = rawQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = fields.filter(Boolean).join(' ').toLowerCase();
  return tokens.every((tok) => haystack.includes(tok));
}
