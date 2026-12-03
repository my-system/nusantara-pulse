import { MapCanvas3D } from './components/map/MapCanvas3D';
import { InteractiveMapLegend } from './components/map/InteractiveMapLegend';
import { TopTelemetryBar } from './components/hud/TopTelemetryBar';
import { ControlDock } from './components/hud/ControlDock';
import { RegionalIntelligenceDrawer } from './components/hud/RegionalIntelligenceDrawer';
import { AnalyticsLab } from './components/analytics/AnalyticsLab';
import { StoryTourOverlay } from './components/story/StoryTourOverlay';
import { ShowcaseDirector } from './components/showcase/ShowcaseDirector';
import { MethodologyModal } from './components/modals/MethodologyModal';

export default function App() {
  return (
    <main className="relative h-[100dvh] w-[100vw] overflow-hidden bg-[#060A12]">
      {/* Full-viewport 3D Geospatial Canvas (with 2D SVG WebGL fallback) */}
      <MapCanvas3D />

      {/* Floating Telemetry HUD Layers */}
      <TopTelemetryBar />
      <ControlDock />
      <InteractiveMapLegend />
      <RegionalIntelligenceDrawer />
      <AnalyticsLab />
      <StoryTourOverlay />
      <ShowcaseDirector />
      <MethodologyModal />
    </main>
  );
}
