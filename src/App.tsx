import { Suspense, lazy } from 'react';
import { MapCanvas3D } from './components/map/MapCanvas3D';
import { InteractiveMapLegend } from './components/map/InteractiveMapLegend';
import { TopTelemetryBar } from './components/hud/TopTelemetryBar';
import { ControlDock } from './components/hud/ControlDock';
import { useTelemetryStore } from './store/useTelemetryStore';

// Lazy-load secondary heavy modules (ECharts Analytics Lab, Showcase Director, Story Tour, Drawer, Modal)
// so initial viewport paint skips parsing the 1.3 MB ECharts chunk until opened.
const RegionalIntelligenceDrawer = lazy(() =>
  import('./components/hud/RegionalIntelligenceDrawer').then((m) => ({
    default: m.RegionalIntelligenceDrawer,
  })),
);
const AnalyticsLab = lazy(() =>
  import('./components/analytics/AnalyticsLab').then((m) => ({
    default: m.AnalyticsLab,
  })),
);
const StoryTourOverlay = lazy(() =>
  import('./components/story/StoryTourOverlay').then((m) => ({
    default: m.StoryTourOverlay,
  })),
);
const ShowcaseDirector = lazy(() =>
  import('./components/showcase/ShowcaseDirector').then((m) => ({
    default: m.ShowcaseDirector,
  })),
);
const MethodologyModal = lazy(() =>
  import('./components/modals/MethodologyModal').then((m) => ({
    default: m.MethodologyModal,
  })),
);

export default function App() {
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const isMethodologyOpen = useTelemetryStore((s) => s.isMethodologyOpen);

  return (
    <main className="relative h-[100dvh] w-[100vw] overflow-hidden bg-[#060A12]">
      {/* Full-viewport 3D Geospatial Canvas (with 2D SVG WebGL fallback) */}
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
