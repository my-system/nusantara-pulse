import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import {
  Activity,
  Compass,
  Network,
  Scale,
  TrendingUp,
} from 'lucide-react';
import { SpatialSpilloverLab } from '../features/intelligence/SpatialSpilloverLab';
import { ShockStressTestLab } from '../features/intelligence/ShockStressTestLab';
import { CapitalAllocatorLab } from '../features/intelligence/CapitalAllocatorLab';
import { ConvergenceRadarLab } from '../features/intelligence/ConvergenceRadarLab';

export type IntelligenceLabId = 'spillover' | 'shock' | 'allocator' | 'convergence';

const LAB_TABS: Array<{
  id: IntelligenceLabId;
  label: string;
  shortLabel: string;
  desc: string;
  icon: typeof Network;
}> = [
  {
    id: 'spillover',
    label: 'Spatial Spillover & Gini',
    shortLabel: 'Spillover',
    desc: 'Moran · LISA · Gini',
    icon: Network,
  },
  {
    id: 'shock',
    label: 'Shock & Resilience',
    shortLabel: 'Stress-Test',
    desc: 'Krisis Koridor',
    icon: Activity,
  },
  {
    id: 'allocator',
    label: 'Capital ROI Allocator',
    shortLabel: 'Alokator',
    desc: 'Optimasi Pareto',
    icon: Scale,
  },
  {
    id: 'convergence',
    label: 'Konvergensi 2045',
    shortLabel: 'Radar 2045',
    desc: 'Motion 514 Daerah',
    icon: TrendingUp,
  },
];

function parseLabParam(raw: string | null): IntelligenceLabId {
  if (
    raw === 'spillover' ||
    raw === 'shock' ||
    raw === 'allocator' ||
    raw === 'convergence'
  ) {
    return raw;
  }
  return 'spillover';
}

export function IntelligenceLabPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeLab = parseLabParam(searchParams.get('lab'));

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSelectLab = (labId: IntelligenceLabId) => {
    const next = new URLSearchParams(searchParams);
    next.set('lab', labId);
    setSearchParams(next, { replace: true });
  };

  return (
    <main
      data-testid="intelligence-lab-page"
      className="min-h-[100dvh] w-full bg-[#F7F6F3] text-[#111111]"
    >
      <div className="mx-auto max-w-[1360px] space-y-6 px-4 pb-14 pt-6 sm:px-6 lg:px-8 lg:py-7">
        {/* Editorial Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-[#E5E4DF] pb-5 xl:flex-row xl:items-end">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#B8652B]">
              <Compass className="h-3.5 w-3.5" />
              <span>Spatial Econometrics &amp; Decision Intelligence · 514 Kab/Kota</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#111111] sm:text-3xl">
              Nusantara Intelligence Lab
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#52525B] sm:text-sm">
              Empat laboratorium analitik tingkat lanjut untuk membedah limpahan spasial, menguji
              ketahanan krisis antarpulau, mengoptimalkan alokasi anggaran, dan melacak konvergensi
              Indonesia Emas 2045.
            </p>
          </div>

          {/* 4-Lab Segmented Switcher */}
          <nav
            role="tablist"
            aria-label="Pilih Laboratorium Analitik Nusantara"
            className="grid shrink-0 grid-cols-2 gap-1.5 rounded-xl border border-[#E5E4DF] bg-white p-1.5 sm:grid-cols-4"
          >
            {LAB_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeLab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`intelligence-tab-${tab.id}`}
                  onClick={() => handleSelectLab(tab.id)}
                  className={`flex min-h-[46px] items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors ${
                    isActive
                      ? 'bg-[#111111] text-white'
                      : 'text-[#52525B] hover:bg-[#F7F6F3] hover:text-[#111111]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#E39A67]' : 'text-[#71717A]'
                    }`}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold leading-tight">
                      {tab.shortLabel}
                    </span>
                    <span
                      className={`hidden truncate text-[10px] xl:block ${
                        isActive ? 'text-white/75' : 'text-[#71717A]'
                      }`}
                    >
                      {tab.desc}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* Active Lab Surface */}
        <section role="tabpanel" aria-label={LAB_TABS.find((t) => t.id === activeLab)?.label}>
          {activeLab === 'spillover' && <SpatialSpilloverLab />}
          {activeLab === 'shock' && <ShockStressTestLab />}
          {activeLab === 'allocator' && <CapitalAllocatorLab />}
          {activeLab === 'convergence' && <ConvergenceRadarLab />}
        </section>
      </div>
    </main>
  );
}

export default IntelligenceLabPage;
