import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { Compass, Gamepad2, Image as ImageIcon, Sparkles } from 'lucide-react';
import { RaporDaerahTab } from '../features/interactive/RaporDaerahTab';
import { CityMatcherTab } from '../features/interactive/CityMatcherTab';
import { TebakNusantaraTab } from '../features/interactive/TebakNusantaraTab';

type InteractiveTabId = 'rapor' | 'matcher' | 'quiz';

const TABS: Array<{
  id: InteractiveTabId;
  label: string;
  shortLabel: string;
  desc: string;
  icon: typeof ImageIcon;
}> = [
  {
    id: 'rapor',
    label: 'Rapor Daerah',
    shortLabel: 'Rapor',
    desc: 'Kartu Story 9:16',
    icon: ImageIcon,
  },
  {
    id: 'matcher',
    label: 'Cari Kota Ideal',
    shortLabel: 'Kota Ideal',
    desc: 'Cocokkan 514 daerah',
    icon: Compass,
  },
  {
    id: 'quiz',
    label: 'Tebak Nusantara',
    shortLabel: 'Tebak',
    desc: 'Higher or Lower',
    icon: Gamepad2,
  },
];

function parseTab(raw: string | null): InteractiveTabId {
  if (raw === 'matcher' || raw === 'quiz' || raw === 'rapor') return raw;
  return 'rapor';
}

export function InteractiveHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseTab(searchParams.get('tab'));
  const selectedCode = searchParams.get('code')?.trim() || '7206';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSelectTab = (tabId: InteractiveTabId) => {
    const next = new URLSearchParams();
    next.set('tab', tabId);
    if (tabId === 'rapor') {
      const currentCode = searchParams.get('code')?.trim();
      if (currentCode) {
        next.set('code', currentCode);
      }
    }
    setSearchParams(next, { replace: true });
  };

  const handleSelectRaporCode = (code: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'rapor');
    next.set('code', code);
    setSearchParams(next, { replace: true });
  };

  return (
    <main
      data-testid="interactive-hub-page"
      className="min-h-[100dvh] w-full bg-[#F7F6F3] text-[#111111]"
    >
      <div className="mx-auto max-w-[1360px] space-y-6 px-4 pb-12 pt-6 sm:px-6 lg:px-8 lg:py-7">
        {/* Compact Editorial Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-[#E5E4DF] pb-5 lg:flex-row lg:items-end">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B8652B]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>PUBLIC ENGAGEMENT SUITE · 514 KAB/KOTA &amp; 38 PROVINSI</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#111111] sm:text-3xl">
              Studio Interaktif Nusantara
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#52525B] sm:text-sm">
              Ubah data makro resmi BPS menjadi kartu rapor siap bagikan, temukan kota paling cocok
              dengan prioritas hidupmu, atau uji insting datamu lewat duel antardaerah.
            </p>
          </div>

          {/* URL-Synced 3-Tab Navigation */}
          <nav
            role="tablist"
            aria-label="Fitur Interaktif Nusantara"
            className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#E5E4DF] bg-white p-1.5 shadow-[0_1px_2px_rgba(17,17,17,0.03)] sm:inline-grid"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`interactive-tab-${tab.id}`}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-left transition-colors sm:gap-2 sm:px-4 ${
                    isActive
                      ? 'bg-[#111111] text-white shadow-xs'
                      : 'text-[#52525B] hover:bg-[#F7F6F3] hover:text-[#111111]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#E39A67]' : 'text-[#71717A]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="whitespace-nowrap text-xs font-semibold">
                      <span className="hidden sm:inline">{tab.label}</span>
                      <span className="sm:hidden">{tab.shortLabel}</span>
                    </div>
                    <div
                      className={`hidden whitespace-nowrap font-mono text-[9.5px] md:block ${
                        isActive ? 'text-white/70' : 'text-[#71717A]'
                      }`}
                    >
                      {tab.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </header>

        {/* Active Tab Workspace (Zero WebGL2 mounted!) */}
        <div role="tabpanel">
          {activeTab === 'rapor' && (
            <RaporDaerahTab
              selectedCode={selectedCode}
              onSelectCode={handleSelectRaporCode}
            />
          )}
          {activeTab === 'matcher' && <CityMatcherTab />}
          {activeTab === 'quiz' && <TebakNusantaraTab />}
        </div>
      </div>
    </main>
  );
}

export default InteractiveHubPage;
