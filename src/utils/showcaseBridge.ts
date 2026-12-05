import { useEffect } from 'react';
import type { ProblemArchetypeId } from '../types/diagnostics';
import type { ExportAspectRatio } from './studioExport';

export type ShowcaseActionEvent =
  | { type: 'overview:select-trend'; bpsCode: string }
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
  | { type: 'rankings:set-archetype'; archetype: ProblemArchetypeId | 'all' }
  | { type: 'rankings:scroll-top'; topPx: number }
  | { type: 'compare:set-bar-metric'; metricId: string }
  | { type: 'story:scroll-step'; stepIndex: number }
  | { type: 'rapor:set-theme'; theme: 'obsidian' | 'telemetry' | 'paradox' }
  | { type: 'matcher:select-preset'; presetId: string }
  | { type: 'quiz:load-demo-round'; codeA: string; codeB: string; categoryId: 'ipm' | 'pdrb' }
  | { type: 'quiz:trigger-guess'; direction: 'higher' | 'lower' }
  | { type: 'shell:palette-open' }
  | { type: 'shell:palette-type'; query: string }
  | { type: 'shell:palette-close' }
  | { type: 'shell:export-preview-open'; ratio: ExportAspectRatio }
  | { type: 'shell:export-preview-ratio'; ratio: ExportAspectRatio }
  | { type: 'shell:export-preview-close' }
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
  useEffect(() => {
    if (!enabled) return undefined;
    return subscribeShowcaseAction(handler);
  }, [handler, enabled]);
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
  smoothScrollElement(el, block);
  return true;
}
