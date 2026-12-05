import { loadIndonesiaGeo } from '../data/indonesiaGeo';
import { preloadBasemapStyle } from '../components/map/MapCanvas3D';

let preloadPromise: Promise<void> | null = null;

/**
 * Eagerly preloads every lazy route chunk, analytical overlay module, both BIG/BPS GeoJSON
 * levels, the Carto dark basemap style, and web fonts so cross-route Showcase Director
 * transitions never flash RouteSkeleton or loading states.
 */
export function preloadAllShowcaseAssets(): Promise<void> {
  if (!preloadPromise) {
    const chunkJobs: Array<() => Promise<unknown>> = [
      () => import('../pages/ExplorerPage'),
      () => import('../pages/RegionDossierPage'),
      () => import('../pages/SimulatorPage'),
      () => import('../pages/RankingsPage'),
      () => import('../pages/ComparePage'),
      () => import('../pages/StoriesIndexPage'),
      () => import('../pages/StoryReaderPage'),
      () => import('../pages/InteractiveHubPage'),
      () => import('../pages/MethodologyPage'),
      () => import('../components/showcase/ShowcaseDirector'),
      () => import('../components/story/StoryTourOverlay'),
      () => import('../components/analytics/AnalyticsLab'),
      () => import('../components/analytics/DistributionTab'),
      () => import('../components/analytics/ComparePanel'),
      () => import('../components/analytics/LinkedScatterPlot'),
      () => import('../components/hud/RegionalIntelligenceDrawer'),
    ];

    const jobs: Array<Promise<unknown>> = [
      ...chunkJobs.map((load) => load().catch(() => null)),
      loadIndonesiaGeo('province').catch(() => null),
      loadIndonesiaGeo('regency').catch(() => null),
      preloadBasemapStyle(5000).catch(() => null),
    ];

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      jobs.push(document.fonts.ready.catch(() => null));
    }

    preloadPromise = Promise.all(jobs).then(() => undefined);
  }
  return preloadPromise;
}
