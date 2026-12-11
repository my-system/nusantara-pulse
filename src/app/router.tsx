import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { TelemetryAppShell } from '../layouts/TelemetryAppShell';
import OverviewPage from '../pages/OverviewPage';

const ExplorerPage = lazy(() => import('../pages/ExplorerPage'));
const RegionDossierPage = lazy(() => import('../pages/RegionDossierPage'));
const StoriesIndexPage = lazy(() => import('../pages/StoriesIndexPage'));
const StoryReaderPage = lazy(() => import('../pages/StoryReaderPage'));
const RankingsPage = lazy(() => import('../pages/RankingsPage'));
const SimulatorPage = lazy(() => import('../pages/SimulatorPage'));
const ComparePage = lazy(() => import('../pages/ComparePage'));
const MethodologyPage = lazy(() => import('../pages/MethodologyPage'));
const InteractiveHubPage = lazy(() => import('../pages/InteractiveHubPage'));
const IntelligenceLabPage = lazy(() => import('../pages/IntelligenceLabPage'));
const InnovationStudioPage = lazy(() => import('../pages/InnovationStudioPage'));

function RouteSkeleton() {
  return (
    <div className="flex min-h-[70dvh] w-full items-center justify-center bg-[#F7F6F3] px-4">
      <div className="flex items-center gap-3 rounded-xl border border-[#E5E4DF] bg-white px-4 py-3 font-mono text-xs text-[#111111] shadow-xs">
        <span className="h-2.5 w-2.5 rounded-full bg-[#B8652B]" />
        <span>Memuat ruang kerja telemetri...</span>
      </div>
    </div>
  );
}

export function AppRouter() {
  return (
    <Routes>
      <Route element={<TelemetryAppShell />}>
        <Route
          index
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <OverviewPage />
            </Suspense>
          }
        />
        <Route
          path="explorer"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <ExplorerPage />
            </Suspense>
          }
        />
        <Route
          path="region/:code"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <RegionDossierPage />
            </Suspense>
          }
        />
        <Route
          path="stories"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <StoriesIndexPage />
            </Suspense>
          }
        />
        <Route
          path="stories/:slug"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <StoryReaderPage />
            </Suspense>
          }
        />
        <Route
          path="rankings"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <RankingsPage />
            </Suspense>
          }
        />
        <Route
          path="simulator"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <SimulatorPage />
            </Suspense>
          }
        />
        <Route
          path="compare"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <ComparePage />
            </Suspense>
          }
        />
        <Route
          path="play"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <InteractiveHubPage />
            </Suspense>
          }
        />
        <Route
          path="intelligence"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <IntelligenceLabPage />
            </Suspense>
          }
        />
        <Route
          path="studio"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <InnovationStudioPage />
            </Suspense>
          }
        />
        <Route
          path="methodology"
          element={
            <Suspense fallback={<RouteSkeleton />}>
              <MethodologyPage />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
