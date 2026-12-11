import { Suspense, lazy, useCallback, useEffect, useState, type CSSProperties } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  BookOpen,
  Compass,
  FileCode2,
  GitCompareArrows,
  Globe2,
  HelpCircle,
  Home,
  Layers,
  Maximize2,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Search,
  SlidersHorizontal,
  Sparkles,
  TableProperties,
  X,
} from 'lucide-react';
import { useTelemetryStore } from '../store/useTelemetryStore';
import { safeGetStorage, safeSetStorage } from '../utils/urlState';
import { CommandPalette } from '../components/ui/CommandPalette';
import { ShortcutsModal } from '../components/ui/ShortcutsModal';
import { BpsSyncStatusIndicator } from '../components/ui/BpsSyncStatusIndicator';
import { ExportStudioModal } from '../components/ui/ExportStudioModal';
import { useShowcaseAction, type ShowcaseActionEvent } from '../utils/showcaseBridge';
import { preloadAllShowcaseAssets } from '../utils/showcasePreload';
import { renderFallbackMapDataUrl, type ExportAspectRatio } from '../utils/studioExport';

const ShowcaseDirector = lazy(() =>
  import('../components/showcase/ShowcaseDirector').then((m) => ({
    default: m.ShowcaseDirector,
  })),
);

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: typeof Home;
  end?: boolean;
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/', label: 'Command Portal', shortLabel: 'Beranda', icon: Home, end: true },
  { to: '/explorer', label: '3D Explorer', shortLabel: 'Peta 3D', icon: Globe2 },
  { to: '/intelligence', label: 'Intelligence Lab', shortLabel: 'Intel Lab', icon: Radar },
  { to: '/studio', label: 'Innovation Studio', shortLabel: 'Studio', icon: Layers },
  { to: '/rankings', label: 'Telemetry Matrix', shortLabel: 'Peringkat', icon: TableProperties },
  { to: '/play', label: 'Interactive', shortLabel: 'Interactive', icon: Sparkles },
  { to: '/stories', label: 'Data Stories', shortLabel: 'Cerita', icon: BookOpen },
  { to: '/simulator', label: 'Policy Simulator', shortLabel: 'Simulasi', icon: SlidersHorizontal },
  { to: '/compare', label: 'Benchmarking', shortLabel: 'Banding', icon: GitCompareArrows },
  { to: '/methodology', label: 'Data Observatory', shortLabel: 'Metodologi', icon: FileCode2 },
];

const MOBILE_CORE_TABS: NavItem[] = PRIMARY_NAV.slice(0, 4);
const MOBILE_MORE_TABS: NavItem[] = PRIMARY_NAV.slice(4);

const RAIL_STORAGE_KEY = 'np3d_rail_expanded';

export function TelemetryAppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);

  const [railExpanded, setRailExpanded] = useState<boolean>(() => {
    const saved = safeGetStorage(RAIL_STORAGE_KEY, '0');
    return saved === '1';
  });
  const [zenMode, setZenMode] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [showcaseExportOpen, setShowcaseExportOpen] = useState(false);
  const [showcaseExportRatio, setShowcaseExportRatio] = useState<ExportAspectRatio>('16:9');
  const [showcaseExportDataUrl, setShowcaseExportDataUrl] = useState('');

  const isExplorerRoute = location.pathname.startsWith('/explorer');
  const hideChrome = isShowcaseMode || zenMode;

  const toggleRailExpanded = useCallback(() => {
    setRailExpanded((prev) => {
      const next = !prev;
      safeSetStorage(RAIL_STORAGE_KEY, next ? '1' : '0');
      return next;
    });
  }, []);

  const toggleZenMode = useCallback(() => {
    setZenMode((prev) => !prev);
  }, []);

  // Babak 08 Director's Cut bridge: opens/closes global CommandPalette & ExportStudioModal (idempotent for seeks)
  const handleShellShowcaseAction = useCallback((event: ShowcaseActionEvent) => {
    if (event.type === 'shell:palette-open' || event.type === 'shell:palette-type') {
      setShortcutsOpen(false);
      setShowcaseExportOpen(false);
      setPaletteOpen(true);
    } else if (event.type === 'shell:palette-close') {
      setPaletteOpen(false);
    } else if (
      event.type === 'shell:export-preview-open' ||
      event.type === 'shell:export-preview-ratio'
    ) {
      setPaletteOpen(false);
      setShowcaseExportRatio(event.ratio);
      setShowcaseExportDataUrl((prev) =>
        prev
          ? prev
          : renderFallbackMapDataUrl({
              spatialLevel: 'regency',
              metricId: 'pdrb_per_kapita',
              year: 2025,
              colorScaleMode: 'standard',
              selectedRegionCode: '7206',
            }),
      );
      setShowcaseExportOpen(true);
    } else if (event.type === 'shell:export-preview-close') {
      setShowcaseExportOpen(false);
    }
  }, []);

  useShowcaseAction(handleShellShowcaseAction);

  useEffect(() => {
    if (!isShowcaseMode) {
      setShowcaseExportOpen(false);
    }
  }, [isShowcaseMode]);

  useEffect(() => {
    setMobileMoreOpen(false);
  }, [location.pathname, location.search]);

  // Clean Broadcast Recording Mode (?record=1) & CDP Automation Hook
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('record') === '1') {
      void preloadAllShowcaseAssets();
      const st = useTelemetryStore.getState();
      if (params.get('autostart') !== '0' && !st.isShowcaseMode) {
        st.startShowcaseMode('directors-cut', true);
      } else if (!st.showcaseCleanBroadcast) {
        st.setShowcaseCleanBroadcast(true);
      }
    }
  }, [location.search]);

  useEffect(() => {
    const win = window as unknown as {
      __SHOWCASE_RECORD_API__?: {
        preloadAll: () => Promise<void>;
        start: (cleanBroadcast?: boolean) => void;
        stop: () => void;
        navigateTo: (path: string) => void;
        getState: () => {
          isShowcaseMode: boolean;
          showcaseCleanBroadcast: boolean;
          showcaseActiveChapter: number;
          spatialLevel: string;
          vizMode: string;
          selectedRegionCode: string | null;
          pathname: string;
        };
      };
    };
    const isRecordMode = new URLSearchParams(location.search).get('record') === '1';
    if (!isRecordMode) {
      delete win.__SHOWCASE_RECORD_API__;
      return undefined;
    }

    win.__SHOWCASE_RECORD_API__ = {
      preloadAll: () => preloadAllShowcaseAssets(),
      start: (cleanBroadcast = true) => {
        useTelemetryStore.getState().startShowcaseMode('directors-cut', cleanBroadcast);
      },
      stop: () => {
        useTelemetryStore.getState().exitShowcaseMode();
      },
      navigateTo: (path: string) => {
        navigate(path);
      },
      getState: () => {
        const st = useTelemetryStore.getState();
        return {
          isShowcaseMode: st.isShowcaseMode,
          showcaseCleanBroadcast: st.showcaseCleanBroadcast,
          showcaseActiveChapter: st.showcaseActiveChapter,
          spatialLevel: st.spatialLevel,
          vizMode: st.vizMode,
          selectedRegionCode: st.selectedRegionCode,
          pathname: window.location.pathname,
        };
      },
    };
    return () => {
      delete win.__SHOWCASE_RECORD_API__;
    };
  }, [navigate, location.search]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isShowcaseMode) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsOpen(false);
        setPaletteOpen((v) => !v);
        return;
      }

      if (isTyping) return;

      if (e.key === '?') {
        e.preventDefault();
        setPaletteOpen(false);
        setShortcutsOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'z' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setZenMode((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isShowcaseMode]);

  const railWidthPx = hideChrome ? 0 : railExpanded ? 220 : 64;
  const shellStyle = {
    '--rail-offset': `${railWidthPx}px`,
  } as CSSProperties;

  const darkChrome = false;

  return (
    <div
      style={shellStyle}
      className="editorial-workspace relative min-h-[100dvh] w-full bg-[#F7F6F3] text-[#111111]"
    >
      {/* Desktop Left Navigation Rail */}
      {!hideChrome && (
        <nav
          data-shell-nav="true"
          data-testid="desktop-nav-rail"
          aria-label="Navigasi Ruang Kerja Nusantara Pulse"
          style={{ width: `${railWidthPx}px` }}
          className={`no-print fixed bottom-0 left-0 top-0 z-40 hidden flex-col border-r transition-[width] duration-200 md:flex ${
            darkChrome
              ? 'border-slate-800/80 bg-[#070C17]/95 backdrop-blur-xl'
              : 'border-[#E5E4DF] bg-white'
          }`}
        >
          {/* Brand Header */}
          <div
            className={`flex h-16 items-center justify-between border-b px-3 ${
              darkChrome ? 'border-slate-800/70' : 'border-[#ECEAE4]'
            }`}
          >
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-none"
              title="Nusantara Pulse 3D — Executive Command Portal"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                  darkChrome
                    ? 'border-cyan-500/40 bg-cyan-500/12 text-cyan-400'
                    : 'border-[#111111] bg-[#111111] text-white'
                }`}
              >
                <Compass className="h-4.5 w-4.5" />
              </span>
              {railExpanded && (
                <div className="min-w-0">
                  <div
                    className={`font-display truncate text-xs font-bold tracking-tight ${
                      darkChrome ? 'text-slate-100' : 'text-[#111111]'
                    }`}
                  >
                    NUSANTARA{' '}
                    <span className={darkChrome ? 'font-mono text-cyan-400' : 'font-mono text-[#B8652B]'}>
                      3D
                    </span>
                  </div>
                  <div
                    className={`font-mono text-[9px] uppercase tracking-wider ${
                      darkChrome ? 'text-slate-500' : 'text-[#71717A]'
                    }`}
                  >
                    Spatial BI
                  </div>
                </div>
              )}
            </button>
          </div>

          {/* Quick Command Palette Trigger */}
          <div className="p-2.5">
            <button
              type="button"
              data-testid="open-command-palette-btn"
              onClick={() => setPaletteOpen(true)}
              aria-label="Buka Command Palette (Ctrl+K)"
              title="Cari wilayah & halaman (⌘K)"
              className={`flex h-10 w-full items-center rounded-lg border transition-colors ${
                railExpanded ? 'justify-between px-3' : 'justify-center'
              } ${
                darkChrome
                  ? 'border-slate-800 bg-slate-900/75 text-slate-400 hover:border-cyan-500/50 hover:text-cyan-200'
                  : 'border-[#E5E4DF] bg-[#F7F6F3] text-[#52525B] hover:border-[#111111]/40 hover:text-[#111111]'
              }`}
            >
              <span className="flex items-center gap-2">
                <Search
                  className={`h-4 w-4 shrink-0 ${
                    darkChrome ? 'text-cyan-400' : 'text-[#B8652B]'
                  }`}
                />
                {railExpanded && <span className="text-xs">Cari cepat...</span>}
              </span>
              {railExpanded && (
                <kbd
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                    darkChrome
                      ? 'border-slate-700 bg-slate-950 text-slate-400'
                      : 'border-[#DCDAD3] bg-white text-[#71717A]'
                  }`}
                >
                  ⌘K
                </kbd>
              )}
            </button>
          </div>

          {/* Primary 7 Workspace Links */}
          <div className="flex-1 space-y-1 overflow-y-auto px-2 py-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={!railExpanded ? item.label : undefined}
                  className={({ isActive }) =>
                    `group relative flex h-10 items-center rounded-lg transition-colors ${
                      railExpanded ? 'gap-3 px-3' : 'justify-center'
                    } ${
                      darkChrome
                        ? isActive
                          ? 'bg-cyan-500/15 text-cyan-200'
                          : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                        : isActive
                          ? 'bg-[#111111] text-white'
                          : 'text-[#52525B] hover:bg-[#F2F0EB] hover:text-[#111111]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && darkChrome && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-cyan-400"
                        />
                      )}
                      <Icon
                        className={`h-4.5 w-4.5 shrink-0 ${
                          darkChrome
                            ? isActive
                              ? 'text-cyan-300'
                              : 'text-slate-400 group-hover:text-slate-200'
                            : isActive
                              ? 'text-white'
                              : 'text-[#71717A] group-hover:text-[#111111]'
                        }`}
                      />
                      {railExpanded && (
                        <span className="truncate text-xs font-medium">{item.label}</span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>

          {/* Bottom Utility Controls: BPS Sync Status, Shortcuts (?), Zen Mode (Z), Collapse/Expand */}
          <div
            className={`space-y-1 border-t p-2 ${
              darkChrome ? 'border-slate-800/70' : 'border-[#ECEAE4]'
            }`}
          >
            <div className="pb-1">
              <BpsSyncStatusIndicator variant="rail" expanded={railExpanded} />
            </div>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              title="Pintasan Keyboard (?)"
              aria-label="Pintasan Keyboard"
              className={`flex h-9 w-full items-center rounded-lg transition-colors ${
                railExpanded ? 'justify-between px-3' : 'justify-center'
              } ${
                darkChrome
                  ? 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                  : 'text-[#52525B] hover:bg-[#F2F0EB] hover:text-[#111111]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <HelpCircle className="h-4 w-4 shrink-0" />
                {railExpanded && <span className="text-xs">Pintasan</span>}
              </span>
              {railExpanded && (
                <kbd
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                    darkChrome ? 'border-slate-700' : 'border-[#DCDAD3] text-[#71717A]'
                  }`}
                >
                  ?
                </kbd>
              )}
            </button>

            <button
              type="button"
              onClick={toggleZenMode}
              title="Mode Zen — Sembunyikan Sidebar (Z)"
              aria-label="Aktifkan Zen Mode"
              className={`flex h-9 w-full items-center rounded-lg transition-colors ${
                railExpanded ? 'justify-between px-3' : 'justify-center'
              } ${
                darkChrome
                  ? 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                  : 'text-[#52525B] hover:bg-[#F2F0EB] hover:text-[#111111]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Maximize2 className="h-4 w-4 shrink-0" />
                {railExpanded && <span className="text-xs">Zen Mode</span>}
              </span>
              {railExpanded && (
                <kbd
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                    darkChrome ? 'border-slate-700' : 'border-[#DCDAD3] text-[#71717A]'
                  }`}
                >
                  Z
                </kbd>
              )}
            </button>

            <button
              type="button"
              onClick={toggleRailExpanded}
              title={railExpanded ? 'Ciutkan sidebar' : 'Bentangkan sidebar'}
              aria-label={railExpanded ? 'Ciutkan sidebar' : 'Bentangkan sidebar'}
              className={`flex h-9 w-full items-center rounded-lg transition-colors ${
                railExpanded ? 'gap-2.5 px-3' : 'justify-center'
              } ${
                darkChrome
                  ? 'text-slate-400 hover:bg-slate-800/60 hover:text-cyan-300'
                  : 'text-[#52525B] hover:bg-[#F2F0EB] hover:text-[#111111]'
              }`}
            >
              {railExpanded ? (
                <>
                  <PanelLeftClose className="h-4 w-4 shrink-0" />
                  <span className="text-xs">Ciutkan</span>
                </>
              ) : (
                <PanelLeftOpen className="h-4 w-4 shrink-0" />
              )}
            </button>
          </div>
        </nav>
      )}

      {/* Floating Zen Mode Exit Button */}
      {zenMode && !isShowcaseMode && (
        <button
          type="button"
          onClick={() => setZenMode(false)}
          className={`no-print fixed bottom-4 left-4 z-50 hidden min-h-[40px] items-center gap-2 rounded-lg border px-3 font-mono text-[11px] shadow-md transition-colors md:inline-flex ${
            darkChrome
              ? 'hud-panel border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/15'
              : 'border-[#E5E4DF] bg-white text-[#111111] hover:border-[#111111]'
          }`}
        >
          <PanelLeftOpen className="h-3.5 w-3.5" />
          <span>Tampilkan Navigasi (Z)</span>
        </button>
      )}

      {/* Main Content Area */}
      <div
        className={
          isExplorerRoute
            ? 'relative h-[100dvh] w-full overflow-hidden'
            : 'print-container min-h-[100dvh] w-full pb-[74px] transition-[padding-left] duration-200 md:pb-0 md:pl-[var(--rail-offset,0px)]'
        }
      >
        <Outlet />
      </div>

      {/* Mobile Bottom Tab Navigation (< 768px) */}
      {!hideChrome && (
        <nav
          data-shell-nav="true"
          data-testid="mobile-bottom-nav"
          aria-label="Navigasi Mobile"
          className={`no-print fixed inset-x-0 bottom-0 z-40 border-t md:hidden ${
            darkChrome
              ? 'border-slate-800/90 bg-[#070C17]/95 backdrop-blur-xl'
              : 'border-[#E5E4DF] bg-white/95 backdrop-blur-md'
          }`}
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="grid h-14 grid-cols-5 items-center">
            {MOBILE_CORE_TABS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                      darkChrome
                        ? isActive
                          ? 'text-cyan-300'
                          : 'text-slate-400'
                        : isActive
                          ? 'text-[#111111] font-semibold'
                          : 'text-[#71717A]'
                    }`
                  }
                >
                  <Icon className="h-4.5 w-4.5" />
                  <span className="truncate">{item.shortLabel}</span>
                </NavLink>
              );
            })}

            <button
              type="button"
              onClick={() => setMobileMoreOpen((v) => !v)}
              aria-expanded={mobileMoreOpen}
              aria-label="Menu ruang kerja lainnya"
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                darkChrome
                  ? mobileMoreOpen
                    ? 'text-cyan-300'
                    : 'text-slate-400'
                  : mobileMoreOpen
                    ? 'text-[#111111] font-semibold'
                    : 'text-[#71717A]'
              }`}
            >
              {mobileMoreOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
              <span>Lainnya</span>
            </button>
          </div>
        </nav>
      )}

      {/* Mobile "Lainnya" Bottom Sheet */}
      {mobileMoreOpen && !hideChrome && (
        <div className="no-print fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Tutup menu lainnya"
            onClick={() => setMobileMoreOpen(false)}
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
          />
          <div
            className={`safe-bottom absolute inset-x-3 bottom-[68px] rounded-2xl border p-3 shadow-2xl ${
              darkChrome
                ? 'hud-panel border-slate-700/80'
                : 'border-[#E5E4DF] bg-white text-[#111111]'
            }`}
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span
                className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${
                  darkChrome ? 'text-slate-400' : 'text-[#71717A]'
                }`}
              >
                Ruang Kerja & Utilitas
              </span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Tutup"
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  darkChrome
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                    : 'text-[#71717A] hover:bg-[#F2F0EB] hover:text-[#111111]'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1">
              {MOBILE_MORE_TABS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-xs font-medium ${
                        darkChrome
                          ? isActive
                            ? 'bg-cyan-500/15 text-cyan-200'
                            : 'text-slate-200 hover:bg-slate-800/70'
                          : isActive
                            ? 'bg-[#111111] text-white'
                            : 'text-[#27272A] hover:bg-[#F2F0EB]'
                      }`
                    }
                  >
                    <Icon
                      className={`h-4 w-4 ${darkChrome ? 'text-cyan-400' : 'text-[#B8652B]'}`}
                    />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setPaletteOpen(true);
                }}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3 text-xs font-medium ${
                  darkChrome
                    ? 'border-slate-800 bg-slate-900/70 text-cyan-200'
                    : 'border-[#E5E4DF] bg-[#F7F6F3] text-[#111111]'
                }`}
              >
                <Search className={`h-4 w-4 ${darkChrome ? 'text-cyan-400' : 'text-[#B8652B]'}`} />
                <span>Pencarian Global (514 Wilayah)</span>
              </button>

              <BpsSyncStatusIndicator
                variant="mobile"
                expanded
                onNavigate={() => setMobileMoreOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Global Overlays */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onToggleZenMode={toggleZenMode}
      />
      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
      <ExportStudioModal
        open={showcaseExportOpen}
        onClose={() => setShowcaseExportOpen(false)}
        sourceDataUrl={showcaseExportDataUrl}
        title="Peta Spasial PDRB per Kapita · Kab. Morowali (2025)"
        subtitle="Visualisasi 514 Kabupaten/Kota Indonesia · Nusantara Pulse 3D"
        year={2025}
        sourceLabel="BPS — Produk Domestik Regional Bruto per Kapita ADHB (2025)"
        filenamePrefix="peta-pdrb-morowali-7206"
        defaultRatio={showcaseExportRatio}
        contentBg="#F2EFE9"
      />

      {/* Persistent Cross-Route Showcase Director (portaled to document.body) */}
      <Suspense fallback={null}>
        {isShowcaseMode && <ShowcaseDirector />}
      </Suspense>
    </div>
  );
}
