import { Suspense, lazy, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { MapCanvas3D } from '../components/map/MapCanvas3D';
import { InteractiveMapLegend } from '../components/map/InteractiveMapLegend';
import { TopTelemetryBar } from '../components/hud/TopTelemetryBar';
import { ControlDock } from '../components/hud/ControlDock';
import { useTelemetryStore } from '../store/useTelemetryStore';
import { parseExplorerSearchParams } from '../utils/urlState';

// Lazy-load secondary heavy modules (ECharts Analytics Lab, Showcase Director, Story Tour, Drawer, Modal)
// so initial viewport paint skips parsing the 1.3 MB ECharts chunk until opened.
const RegionalIntelligenceDrawer = lazy(() =>
  import('../components/hud/RegionalIntelligenceDrawer').then((m) => ({
    default: m.RegionalIntelligenceDrawer,
  })),
);
const AnalyticsLab = lazy(() =>
  import('../components/analytics/AnalyticsLab').then((m) => ({
    default: m.AnalyticsLab,
  })),
);
const StoryTourOverlay = lazy(() =>
  import('../components/story/StoryTourOverlay').then((m) => ({
    default: m.StoryTourOverlay,
  })),
);
const ShowcaseDirector = lazy(() =>
  import('../components/showcase/ShowcaseDirector').then((m) => ({
    default: m.ShowcaseDirector,
  })),
);
const MethodologyModal = lazy(() =>
  import('../components/modals/MethodologyModal').then((m) => ({
    default: m.MethodologyModal,
  })),
);

export function ExplorerPage() {
  const [searchParams] = useSearchParams();
  const appliedQueryRef = useRef<string | null>(null);

  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const isMethodologyOpen = useTelemetryStore((s) => s.isMethodologyOpen);

  const setSpatialLevel = useTelemetryStore((s) => s.setSpatialLevel);
  const setVizMode = useTelemetryStore((s) => s.setVizMode);
  const setActiveYear = useTelemetryStore((s) => s.setActiveYear);
  const setPrimaryMetricId = useTelemetryStore((s) => s.setPrimaryMetricId);
  const setSecondaryMetricId = useTelemetryStore((s) => s.setSecondaryMetricId);
  const selectRegion = useTelemetryStore((s) => s.selectRegion);
  const startShowcaseMode = useTelemetryStore((s) => s.startShowcaseMode);

  // Hydrate Zustand telemetry store cleanly from URL query params (?focus, ?mode, ?year, ?metric, ?secondary, ?level, ?showcase=1)
  const rawQuery = searchParams.toString();
  useEffect(() => {
    if (!rawQuery || appliedQueryRef.current === rawQuery) return;
    appliedQueryRef.current = rawQuery;

    const parsed = parseExplorerSearchParams(rawQuery);
    if (parsed.level) setSpatialLevel(parsed.level);
    if (parsed.mode) setVizMode(parsed.mode);
    if (parsed.year) setActiveYear(parsed.year);
    if (parsed.metric) setPrimaryMetricId(parsed.metric);
    if (parsed.secondary) setSecondaryMetricId(parsed.secondary);
    if (parsed.focus) {
      selectRegion(parsed.focus, true);
    }
    if (parsed.showcase) {
      startShowcaseMode();
    }
  }, [
    rawQuery,
    setSpatialLevel,
    setVizMode,
    setActiveYear,
    setPrimaryMetricId,
    setSecondaryMetricId,
    selectRegion,
    startShowcaseMode,
  ]);

  return (
    <main
      data-testid="explorer-page"
      className="editorial-workspace relative h-[100dvh] w-full overflow-hidden bg-[#F2EFE9]"
    >
      {/* Full-viewport 3D Geospatial Canvas (WebGL2 mounted EXCLUSIVELY on /explorer) */}
      <MapCanvas3D />

      {/* Always-ready Primary HUD */}
      <TopTelemetryBar />
      <ControlDock />
      <InteractiveMapLegend />

      {/* Code-split Secondary Analytical & Presentation Modules */}
      <Suspense fallback={null}>
        {selectedRegionCode && <RegionalIntelligenceDrawer />}
        <AnalyticsLab />
        {isStoryMode && <StoryTourOverlay />}
        {isShowcaseMode && <ShowcaseDirector />}
        {isMethodologyOpen && <MethodologyModal />}
      </Suspense>
    </main>
  );
}

export default ExplorerPage;
