import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import {
  FileText,
  Fingerprint,
  Layers,
  Music2,
  Route,
} from 'lucide-react';
import { CorridorSandboxView } from '../features/studio/CorridorSandboxView';
import { RegionalTwinView } from '../features/studio/RegionalTwinView';
import { PolicyBriefView } from '../features/studio/PolicyBriefView';
import { DataSonificationView } from '../features/studio/DataSonificationView';

export type StudioToolId = 'corridor' | 'twin' | 'brief' | 'sonify';

const STUDIO_TABS: Array<{
  id: StudioToolId;
  label: string;
  shortLabel: string;
  desc: string;
  icon: typeof Route;
}> = [
  {
    id: 'corridor',
    label: 'Custom Corridor Sandbox',
    shortLabel: 'Koridor Kustom',
    desc: 'Gambar Jalur',
    icon: Route,
  },
  {
    id: 'twin',
    label: 'Nusantara Twin & 8D DNA',
    shortLabel: 'Kembaran DNA',
    desc: 'DNA 8 Dimensi',
    icon: Fingerprint,
  },
  {
    id: 'brief',
    label: 'Executive Policy Brief',
    shortLabel: 'Policy Brief',
    desc: 'Laporan 1-Klik',
    icon: FileText,
  },
  {
    id: 'sonify',
    label: 'Suara Kesenjangan Nusantara',
    shortLabel: 'Sonifikasi Audio',
    desc: 'Audio Sabang–Merauke',
    icon: Music2,
  },
];

function parseToolParam(raw: string | null): StudioToolId {
  if (raw === 'corridor' || raw === 'twin' || raw === 'brief' || raw === 'sonify') {
    return raw;
  }
  return 'corridor';
}

export function InnovationStudioPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTool = parseToolParam(searchParams.get('tool'));

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSelectTool = (toolId: StudioToolId) => {
    const next = new URLSearchParams(searchParams);
    next.set('tool', toolId);
    setSearchParams(next, { replace: true });
  };

  return (
    <main
      data-testid="innovation-studio-page"
      className="min-h-[100dvh] w-full bg-[#F7F6F3] text-[#111111]"
    >
      <div className="mx-auto max-w-[1360px] space-y-6 px-4 pb-14 pt-6 sm:px-6 lg:px-8 lg:py-7">
        {/* Editorial Header (hidden in print so Policy Brief prints cleanly) */}
        <header className="no-print flex flex-col justify-between gap-4 border-b border-[#E5E4DF] pb-5 xl:flex-row xl:items-end">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#B8652B]">
              <Layers className="h-3.5 w-3.5" />
              <span>Decision Design, DNA Matching &amp; Audio-Visual Telemetry</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#111111] sm:text-3xl">
              Nusantara Innovation Studio
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#52525B] sm:text-sm">
              Empat studio eksplorasi interaktif: rancang koridor megaproyek kustom, temukan
              kembaran DNA 8 dimensi, susun policy brief cetak 1-klik, dan dengarkan sonifikasi
              kesenjangan Sabang hingga Merauke.
            </p>
          </div>

          {/* 4-Tool Segmented Switcher */}
          <nav
            role="tablist"
            aria-label="Pilih Studio Inovasi Nusantara"
            className="grid shrink-0 grid-cols-2 gap-1.5 rounded-xl border border-[#E5E4DF] bg-white p-1.5 sm:grid-cols-4"
          >
            {STUDIO_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTool === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`studio-tab-${tab.id}`}
                  onClick={() => handleSelectTool(tab.id)}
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
                      className={`hidden whitespace-nowrap text-[10px] xl:block ${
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

        {/* Active Studio Surface */}
        <section role="tabpanel" aria-label={STUDIO_TABS.find((t) => t.id === activeTool)?.label}>
          {activeTool === 'corridor' && <CorridorSandboxView />}
          {activeTool === 'twin' && <RegionalTwinView />}
          {activeTool === 'brief' && <PolicyBriefView />}
          {activeTool === 'sonify' && <DataSonificationView />}
        </section>
      </div>
    </main>
  );
}

export default InnovationStudioPage;
