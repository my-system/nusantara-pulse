import { Suspense, lazy } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  GitCompareArrows,
  ScatterChart,
} from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import type { AnalyticsTab } from '../../types/telemetry';

const LinkedScatterPlot = lazy(() =>
  import('./LinkedScatterPlot').then((m) => ({ default: m.LinkedScatterPlot })),
);
const DistributionTab = lazy(() =>
  import('./DistributionTab').then((m) => ({ default: m.DistributionTab })),
);
const ComparePanel = lazy(() =>
  import('./ComparePanel').then((m) => ({ default: m.ComparePanel })),
);

const TABS: { id: AnalyticsTab; label: string; icon: typeof ScatterChart }[] = [
  { id: 'scatter', label: 'Korelasi X vs Y', icon: ScatterChart },
  { id: 'distribution', label: 'Distribusi & Kuadran', icon: BarChart3 },
  { id: 'compare', label: 'Bandingkan (2–4)', icon: GitCompareArrows },
];

export function AnalyticsLab() {
  const isAnalyticsLabOpen = useTelemetryStore((s) => s.isAnalyticsLabOpen);
  const activeAnalyticsTab = useTelemetryStore((s) => s.activeAnalyticsTab);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const selectedRegionCode = useTelemetryStore((s) => s.selectedRegionCode);
  const setAnalyticsLabOpen = useTelemetryStore((s) => s.setAnalyticsLabOpen);
  const setActiveAnalyticsTab = useTelemetryStore((s) => s.setActiveAnalyticsTab);

  if (isStoryMode) return null;

  // When closed: compact bottom floating trigger pill button (positioned cleanly above mobile attribution)
  if (!isAnalyticsLabOpen) {
    if (isShowcaseMode) return null;
    return (
      <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-[66px] z-20 flex justify-center px-3 md:bottom-3 md:left-[var(--rail-offset,0px)]">
        <button
          type="button"
          onClick={() => setAnalyticsLabOpen(true)}
          aria-expanded={false}
          className="hud-panel pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111]/40 hover:bg-white"
        >
          <ScatterChart className="h-4 w-4 text-[#B8652B]" />
          <span>Buka Analytics Lab</span>
          <ChevronUp className="h-4 w-4 text-[#6B6B73]" />
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Analytics Lab"
      data-testid="analytics-lab"
      data-showcase-id="explorer-analytics-scatter"
      className={`hud-panel safe-bottom fixed inset-x-0 z-30 flex max-h-[72dvh] flex-col rounded-t-2xl overscroll-contain md:rounded-xl ${
        isShowcaseMode
          ? 'bottom-[96px] md:bottom-[104px] md:left-4 md:max-h-[336px]'
          : 'bottom-[58px] md:bottom-3 md:left-[calc(var(--rail-offset,0px)+304px)] md:max-h-[360px]'
      } ${selectedRegionCode ? 'md:right-[412px]' : 'md:right-4'}`}
    >
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E4DF] px-3.5 py-2">
        <div
          role="tablist"
          aria-label="Tab analisis statistik"
          className="flex items-center gap-1 overflow-x-auto"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeAnalyticsTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveAnalyticsTab(tab.id)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors md:min-h-[34px] ${
                  active
                    ? 'bg-[#111111] text-white'
                    : 'text-[#6B6B73] hover:bg-[#F2F0EB] hover:text-[#111111]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setAnalyticsLabOpen(false)}
          aria-label="Lipat Analytics Lab"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[#6B6B73] transition-colors hover:bg-[#F2F0EB] hover:text-[#111111] md:min-h-[34px] md:min-w-0"
        >
          <span className="hidden sm:inline">Lipat</span>
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      {/* Active Tab Content */}
      <div
        className={`flex-1 overflow-y-auto overscroll-contain touch-pan-y ${
          isShowcaseMode ? 'p-2.5 sm:p-3' : 'p-3.5'
        }`}
      >
        <Suspense
          fallback={
            <div className="flex h-[195px] items-center justify-center font-mono text-xs text-slate-400">
              Memuat grafik analitik...
            </div>
          }
        >
          {activeAnalyticsTab === 'scatter' && <LinkedScatterPlot />}
          {activeAnalyticsTab === 'distribution' && <DistributionTab />}
          {activeAnalyticsTab === 'compare' && <ComparePanel />}
        </Suspense>
      </div>
    </section>
  );
}
