import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { MapCanvas3D } from '../components/map/MapCanvas3D';
import { InteractiveMapLegend } from '../components/map/InteractiveMapLegend';
import { TopTelemetryBar } from '../components/hud/TopTelemetryBar';
import { ControlDock } from '../components/hud/ControlDock';
import { useTelemetryStore } from '../store/useTelemetryStore';
import { parseExplorerSearchParams } from '../utils/urlState';
import { getIndicator } from '../data/indicators';
import { renderFallbackMapDataUrl } from '../utils/studioExport';
import { ExportStudioModal } from '../components/ui/ExportStudioModal';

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
  const mapCaptureRef = useRef<(() => string) | null>(null);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportDataUrl, setExportDataUrl] = useState('');

  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const isMethodologyOpen = useTelemetryStore((s) => s.isMethodologyOpen);
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);

  const setSpatialLevel = useTelemetryStore((s) => s.setSpatialLevel);
  const setVizMode = useTelemetryStore((s) => s.setVizMode);
  const setActiveYear = useTelemetryStore((s) => s.setActiveYear);
  const setPrimaryMetricId = useTelemetryStore((s) => s.setPrimaryMetricId);
  const setSecondaryMetricId = useTelemetryStore((s) => s.setSecondaryMetricId);
  const selectRegion = useTelemetryStore((s) => s.selectRegion);
  const startShowcaseMode = useTelemetryStore((s) => s.startShowcaseMode);

  const handleRegisterCapture = useCallback((fn: () => string) => {
    mapCaptureRef.current = fn;
  }, []);

  const handleExportMap = useCallback(() => {
    const state = useTelemetryStore.getState();
    const captured =
      mapCaptureRef.current?.() ||
      renderFallbackMapDataUrl({
        spatialLevel: state.spatialLevel,
        metricId: state.primaryMetricId,
        year: state.activeYear,
        colorScaleMode: state.colorScaleMode,
        selectedRegionCode: state.selectedRegionCode,
      });
    setExportDataUrl(captured);
    setExportModalOpen(true);
  }, []);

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

  const activeIndicator = getIndicator(primaryMetricId);

  return (
    <main
      data-testid="explorer-page"
      className="editorial-workspace relative h-[100dvh] w-full overflow-hidden bg-[#F2EFE9]"
    >
      {/* Full-viewport 3D Geospatial Canvas (WebGL2 mounted EXCLUSIVELY on /explorer) */}
      <MapCanvas3D onRegisterCapture={handleRegisterCapture} />

      {/* Always-ready Primary HUD */}
      <TopTelemetryBar onExportMap={handleExportMap} />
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

      <ExportStudioModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        sourceDataUrl={exportDataUrl}
        title={`Peta Spasial ${activeIndicator.label} (${activeYear})`}
        subtitle={`Visualisasi ${spatialLevel === 'province' ? '38 Provinsi' : '514 Kabupaten/Kota'} Indonesia · Nusantara Pulse 3D`}
        year={activeYear}
        sourceLabel={activeIndicator.source}
        filenamePrefix={`peta-${primaryMetricId}`}
        contentBg="#F2EFE9"
      />
    </main>
  );
}

export default ExplorerPage;
