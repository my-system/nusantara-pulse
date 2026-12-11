import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowLeft, Route, X } from 'lucide-react';
import { MapCanvas3D } from '../components/map/MapCanvas3D';
import { InteractiveMapLegend } from '../components/map/InteractiveMapLegend';
import { TopTelemetryBar } from '../components/hud/TopTelemetryBar';
import { ControlDock } from '../components/hud/ControlDock';
import { useTelemetryStore } from '../store/useTelemetryStore';
import { parseExplorerSearchParams } from '../utils/urlState';
import { getIndicator } from '../data/indicators';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  CORRIDOR_INFRA_META,
  simulateCustomCorridor,
  type CorridorInfraType,
} from '../engine/corridorSandboxEngine';
import type { ArcCategory, ConnectivityArc } from '../types/telemetry';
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
const MethodologyModal = lazy(() =>
  import('../components/modals/MethodologyModal').then((m) => ({
    default: m.MethodologyModal,
  })),
);

const VALID_CORRIDOR_INFRA = new Set<CorridorInfraType>([
  'hilirisasi',
  'tol-laut',
  'serat-optik',
  'jembatan-logistik',
]);

function mapCorridorInfraToArcCategory(infra: CorridorInfraType): ArcCategory {
  if (infra === 'tol-laut') return 'maritim';
  if (infra === 'hilirisasi') return 'energi';
  return 'logistik';
}

export function ExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const appliedQueryRef = useRef<string | null>(null);
  const appliedCorridorRef = useRef<string | null>(null);
  const mapCaptureRef = useRef<(() => string) | null>(null);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportDataUrl, setExportDataUrl] = useState('');

  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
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
  const flyToCamera = useTelemetryStore((s) => s.flyToCamera);
  const startShowcaseMode = useTelemetryStore((s) => s.startShowcaseMode);

  // Parse optional custom corridor from Corridor Sandbox (?corridorFrom=7206&corridorTo=7371&corridorInfra=hilirisasi)
  const corridorFrom = searchParams.get('corridorFrom');
  const corridorTo = searchParams.get('corridorTo');
  const rawCorridorInfra = searchParams.get('corridorInfra');
  const corridorInfra: CorridorInfraType =
    rawCorridorInfra && VALID_CORRIDOR_INFRA.has(rawCorridorInfra as CorridorInfraType)
      ? (rawCorridorInfra as CorridorInfraType)
      : 'hilirisasi';

  const customCorridor = useMemo(() => {
    if (!corridorFrom || !corridorTo || corridorFrom === corridorTo) return null;
    const sim = simulateCustomCorridor(
      REGENCIES_DATA,
      {
        id: `custom-${corridorFrom}-${corridorTo}-${corridorInfra}`,
        originCode: corridorFrom,
        destCode: corridorTo,
        infraType: corridorInfra,
      },
      2025,
    );
    if (!sim) return null;
    const arc: ConnectivityArc = {
      id: `custom-corridor-${corridorFrom}-${corridorTo}`,
      originCode: sim.origin.bpsCode,
      destCode: sim.destination.bpsCode,
      originName: sim.origin.name,
      destName: sim.destination.name,
      originCoords: sim.origin.centroid,
      destCoords: sim.destination.centroid,
      volume: 165,
      category: mapCorridorInfraToArcCategory(corridorInfra),
      label: `Koridor Kustom: ${sim.origin.name} ↔ ${sim.destination.name} (${CORRIDOR_INFRA_META[corridorInfra].shortLabel})`,
    };
    return { sim, arc, infra: corridorInfra };
  }, [corridorFrom, corridorTo, corridorInfra]);

  const handleDismissCustomCorridor = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete('corridorFrom');
    next.delete('corridorTo');
    next.delete('corridorInfra');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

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
    if (parsed.showcase && !useTelemetryStore.getState().isShowcaseMode) {
      startShowcaseMode('atlas-audio');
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

  // Smoothly frame custom corridor in 3D Flow mode when launched from Corridor Sandbox
  useEffect(() => {
    if (!customCorridor) {
      appliedCorridorRef.current = null;
      return;
    }
    const key = customCorridor.arc.id;
    if (appliedCorridorRef.current === key) return;
    appliedCorridorRef.current = key;

    setVizMode('flow');
    setSpatialLevel('regency');

    const [lng1, lat1] = customCorridor.arc.originCoords;
    const [lng2, lat2] = customCorridor.arc.destCoords;
    const midLng = (lng1 + lng2) / 2;
    const midLat = (lat1 + lat2) / 2;
    const spanDeg = Math.hypot(lng2 - lng1, lat2 - lat1);
    const zoom = spanDeg > 16 ? 4.3 : spanDeg > 9 ? 5.1 : spanDeg > 4 ? 6.0 : 6.8;

    flyToCamera({
      lng: Number(midLng.toFixed(3)),
      lat: Number(midLat.toFixed(3)),
      zoom,
      pitch: 48,
      bearing: -8,
    });
  }, [customCorridor, setVizMode, setSpatialLevel, flyToCamera]);

  const activeIndicator = getIndicator(primaryMetricId);

  return (
    <main
      data-testid="explorer-page"
      className="editorial-workspace relative h-[100dvh] w-full overflow-hidden bg-[#F2EFE9]"
    >
      {/* Full-viewport 3D Geospatial Canvas (WebGL2 mounted EXCLUSIVELY on /explorer) */}
      <MapCanvas3D
        onRegisterCapture={handleRegisterCapture}
        customCorridorArc={customCorridor?.arc ?? null}
      />

      {/* Always-ready Primary HUD */}
      <TopTelemetryBar onExportMap={handleExportMap} />
      <ControlDock />
      <InteractiveMapLegend />

      {/* Active Custom Corridor Banner (launched from Corridor Sandbox) */}
      {customCorridor && (
        <aside
          data-testid="explorer-custom-corridor-banner"
          aria-label="Koridor kustom aktif di Peta 3D"
          className="pointer-events-auto fixed left-1/2 top-[76px] z-30 flex w-[min(92vw,580px)] -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-xl border border-[#111111]/15 bg-white/95 px-4 py-2.5 text-[#111111] shadow-[0_12px_32px_rgba(17,17,17,0.14)] backdrop-blur-md"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#B8652B] text-white">
              <Route className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8652B]">
                Koridor Kustom 3D · {CORRIDOR_INFRA_META[customCorridor.infra].shortLabel}
              </div>
              <div className="truncate text-xs font-bold text-[#111111]">
                {customCorridor.sim.origin.name} ↔ {customCorridor.sim.destination.name}
              </div>
              <div className="font-mono text-[10.5px] text-[#52525B] tabular-nums">
                {customCorridor.sim.effectiveRouteKm.toLocaleString('id-ID')} km · Capex Rp{' '}
                {customCorridor.sim.estimatedCapexTrillionRp.toFixed(1)} T · BCR{' '}
                {customCorridor.sim.benefitCostRatio.toFixed(2)}×
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              to={`/studio?tool=corridor&from=${customCorridor.arc.originCode}&to=${customCorridor.arc.destCode}&infra=${customCorridor.infra}`}
              className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-[#DCDAD3] bg-[#FAF9F6] px-2.5 text-[11px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke Sandbox</span>
            </Link>
            <button
              type="button"
              onClick={handleDismissCustomCorridor}
              aria-label="Tutup koridor kustom"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E4DF] bg-white text-[#52525B] transition-colors hover:border-[#111111] hover:text-[#111111]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>
      )}

      {/* Code-split Secondary Analytical & Presentation Modules */}
      <Suspense fallback={null}>
        {selectedRegionCode && <RegionalIntelligenceDrawer />}
        <AnalyticsLab />
        {isStoryMode && <StoryTourOverlay />}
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
