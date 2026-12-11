import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Compass,
  FileText,
  Film,
  Fingerprint,
  GitCompareArrows,
  Globe2,
  Home,
  MapPin,
  Music2,
  Network,
  Route,
  Scale,
  Search,
  SlidersHorizontal,
  TableProperties,
  TrendingUp,
  X,
} from 'lucide-react';
import { PROVINCES_DATA } from '../../data/provincesSeed';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import { INDICATORS } from '../../data/indicators';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import {
  matchesMultiTokenQuery,
  prefersReducedMotion,
  useShowcaseAction,
  type ShowcaseActionEvent,
} from '../../utils/showcaseBridge';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onToggleZenMode: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Ruang Kerja' | 'Wilayah (38 Prov & 514 Kab/Kota)' | 'Indikator' | 'Aksi Cepat';
  title: string;
  subtitle: string;
  badge?: string;
  icon: typeof Compass;
  onSelect: () => void;
  secondaryAction?: {
    label: string;
    onSelect: () => void;
  };
}

export function CommandPalette({
  open,
  onClose,
  onToggleZenMode,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const setPrimaryMetricId = useTelemetryStore((s) => s.setPrimaryMetricId);
  const selectRegion = useTelemetryStore((s) => s.selectRegion);
  const startShowcaseMode = useTelemetryStore((s) => s.startShowcaseMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const typewriterTimerRef = useRef<number | null>(null);
  const pendingTypeQueryRef = useRef<string | null>(null);

  const runTypewriter = (text: string) => {
    if (typewriterTimerRef.current !== null) {
      window.clearInterval(typewriterTimerRef.current);
      typewriterTimerRef.current = null;
    }
    if (prefersReducedMotion()) {
      setQuery(text);
      return;
    }
    let idx = 0;
    setQuery('');
    typewriterTimerRef.current = window.setInterval(() => {
      idx += 1;
      setQuery(text.slice(0, idx));
      if (idx >= text.length && typewriterTimerRef.current !== null) {
        window.clearInterval(typewriterTimerRef.current);
        typewriterTimerRef.current = null;
      }
    }, 55);
  };

  useEffect(() => {
    if (!open) {
      if (typewriterTimerRef.current !== null) {
        window.clearInterval(typewriterTimerRef.current);
        typewriterTimerRef.current = null;
      }
      return;
    }
    if (pendingTypeQueryRef.current !== null) {
      const qPending = pendingTypeQueryRef.current;
      pendingTypeQueryRef.current = null;
      runTypewriter(qPending);
    } else {
      setQuery('');
    }
    setActiveIndex(0);
    const t = window.setTimeout(() => {
      if (!useTelemetryStore.getState().isShowcaseMode) {
        inputRef.current?.focus();
      }
    }, 20);
    return () => window.clearTimeout(t);
  }, [open]);

  // Babak 08 Director's Cut live typewriter demo (handles open+type in same tick or direct seek)
  useShowcaseAction((event: ShowcaseActionEvent) => {
    if (event.type !== 'shell:palette-type') return;
    if (!open) {
      pendingTypeQueryRef.current = event.query;
      return;
    }
    pendingTypeQueryRef.current = null;
    runTypewriter(event.query);
  }, open || isShowcaseMode);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();

    const workspaceItems: PaletteItem[] = [
      {
        id: 'ws-overview',
        group: 'Ruang Kerja',
        title: 'Executive Command Portal',
        subtitle: 'Ringkasan makro nasional, anomali strategis & peta vektor',
        badge: '/',
        icon: Home,
        onSelect: () => navigate('/'),
      },
      {
        id: 'ws-explorer',
        group: 'Ruang Kerja',
        title: '3D Geospatial Explorer',
        subtitle: 'Atlas WebGL2 3D, Bivariate, Flow Arc, Analytics Lab & Showcase',
        badge: '/explorer',
        icon: Globe2,
        onSelect: () => navigate('/explorer'),
      },
      {
        id: 'ws-intel-spillover',
        group: 'Ruang Kerja',
        title: 'Intelligence Lab · Spatial Spillover & Gini',
        subtitle: "Global Moran's I, klaster LISA 514 daerah, kurva Lorenz & Theil",
        badge: '/intelligence?lab=spillover',
        icon: Network,
        onSelect: () => navigate('/intelligence?lab=spillover'),
      },
      {
        id: 'ws-intel-shock',
        group: 'Ruang Kerja',
        title: 'Intelligence Lab · Shock & Resilience Stress-Test',
        subtitle: 'Simulator krisis komoditas, gangguan pelabuhan & efek domino koridor',
        badge: '/intelligence?lab=shock',
        icon: Activity,
        onSelect: () => navigate('/intelligence?lab=shock'),
      },
      {
        id: 'ws-intel-allocator',
        group: 'Ruang Kerja',
        title: 'Intelligence Lab · Capital & Policy ROI Allocator',
        subtitle: 'Optimasi anggaran Rp X Triliun, kurva Pareto Frontier & CSV alokasi',
        badge: '/intelligence?lab=allocator',
        icon: Scale,
        onSelect: () => navigate('/intelligence?lab=allocator'),
      },
      {
        id: 'ws-intel-convergence',
        group: 'Ruang Kerja',
        title: 'Intelligence Lab · Konvergensi & Radar 2045',
        subtitle: 'Beta/Sigma konvergensi, Motion Bubble 514 daerah & kalkulator 2045',
        badge: '/intelligence?lab=convergence',
        icon: TrendingUp,
        onSelect: () => navigate('/intelligence?lab=convergence'),
      },
      {
        id: 'ws-studio-corridor',
        group: 'Ruang Kerja',
        title: 'Innovation Studio · Custom Corridor Sandbox',
        subtitle: 'Gambar jalur koridor antarpulau kustom, hitung Capex, logistik & BCR',
        badge: '/studio?tool=corridor',
        icon: Route,
        onSelect: () => navigate('/studio?tool=corridor'),
      },
      {
        id: 'ws-studio-twin',
        group: 'Ruang Kerja',
        title: 'Innovation Studio · Nusantara Twin & 8D DNA',
        subtitle: 'Temukan kembaran struktural & role model masa depan dengan radar 8 dimensi',
        badge: '/studio?tool=twin',
        icon: Fingerprint,
        onSelect: () => navigate('/studio?tool=twin'),
      },
      {
        id: 'ws-studio-brief',
        group: 'Ruang Kerja',
        title: 'Innovation Studio · Executive Policy Brief Generator',
        subtitle: 'Sintesis otomatis policy brief siap cetak PDF & ekspor Markdown 1-klik',
        badge: '/studio?tool=brief',
        icon: FileText,
        onSelect: () => navigate('/studio?tool=brief'),
      },
      {
        id: 'ws-studio-sonify',
        group: 'Ruang Kerja',
        title: 'Innovation Studio · Suara Kesenjangan Nusantara',
        subtitle: 'Sonifikasi audio Web Audio API Sabang 95° BT hingga Merauke 141° BT',
        badge: '/studio?tool=sonify',
        icon: Music2,
        onSelect: () => navigate('/studio?tool=sonify'),
      },
      {
        id: 'ws-rankings',
        group: 'Ruang Kerja',
        title: 'National Telemetry Matrix',
        subtitle: 'Tabel peringkat 514 Kab/Kota & 38 Provinsi dengan ekspor CSV',
        badge: '/rankings',
        icon: TableProperties,
        onSelect: () => navigate('/rankings'),
      },
      {
        id: 'ws-stories',
        group: 'Ruang Kerja',
        title: 'Data Journalism Stories',
        subtitle: 'Esai scrollytelling interaktif paradoks pembangunan Indonesia',
        badge: '/stories',
        icon: BookOpen,
        onSelect: () => navigate('/stories'),
      },
      {
        id: 'ws-simulator',
        group: 'Ruang Kerja',
        title: 'Regional Policy Simulator · 5-Year Budget & GRP Growth',
        subtitle: 'Atur alokasi anggaran Logistik & Pembangunan Manusia untuk proyeksi pertumbuhan PDRB/GRP 5 tahun',
        badge: '/simulator',
        icon: SlidersHorizontal,
        onSelect: () => navigate('/simulator'),
      },
      {
        id: 'ws-compare',
        group: 'Ruang Kerja',
        title: 'Benchmarking Studio',
        subtitle: 'Komparasi radar, bar & matriks polaritas 2–6 wilayah',
        badge: '/compare',
        icon: GitCompareArrows,
        onSelect: () => navigate('/compare'),
      },
      {
        id: 'ws-methodology',
        group: 'Ruang Kerja',
        title: 'Data Observatory & Metodologi',
        subtitle: 'Kamus indikator, crosswalk Kemendagri↔BPS 4 DOB Papua & rumus',
        badge: '/methodology',
        icon: FileText,
        onSelect: () => navigate('/methodology'),
      },
    ];

    const quickActions: PaletteItem[] = [
      {
        id: 'act-showcase-directors-cut',
        group: 'Aksi Cepat',
        title: "Putar Director's Cut Showcase (9 Babak · Audio VO)",
        subtitle: 'Tur otomatis sinematik lintas 9 ruang kerja dengan spotlight & narasi suara',
        badge: '9 Babak',
        icon: Film,
        onSelect: () => startShowcaseMode('directors-cut'),
      },
      {
        id: 'act-showcase',
        group: 'Aksi Cepat',
        title: 'Putar Animasi Atlas 3D Showcase (6 Babak v1)',
        subtitle: 'Buka mode presentasi sinematik 6 babak khusus di 3D Explorer',
        badge: 'Atlas 3D',
        icon: Film,
        onSelect: () => {
          navigate('/explorer');
          startShowcaseMode('atlas-audio');
        },
      },
      {
        id: 'act-compare-paradox',
        group: 'Aksi Cepat',
        title: 'Bandingkan Paradoks Ekstraktif (Morowali vs Jakarta vs Mimika)',
        subtitle: 'Buka Benchmarking Studio dengan kohort 4 wilayah ekstraktif',
        badge: 'Preset',
        icon: GitCompareArrows,
        onSelect: () => navigate('/compare?codes=7206,3171,9409,8202'),
      },
      {
        id: 'act-zen',
        group: 'Aksi Cepat',
        title: 'Toggle Zen Mode (Sembunyikan Sidebar)',
        subtitle: 'Perluas kanvas penuh tanpa bilah navigasi (pintasan: Z)',
        badge: 'Z',
        icon: Compass,
        onSelect: () => onToggleZenMode(),
      },
    ];

    const matchedWorkspaces = q
      ? workspaceItems.filter((w) =>
          matchesMultiTokenQuery(q, [w.title, w.subtitle, w.badge]),
        )
      : workspaceItems;

    const matchedActions = q
      ? quickActions.filter((a) => matchesMultiTokenQuery(q, [a.title, a.subtitle]))
      : quickActions;

    const allRegions = [...REGENCIES_DATA, ...PROVINCES_DATA];
    const matchedRegions = q
      ? allRegions
          .filter((r) =>
            matchesMultiTokenQuery(q, [
              r.name,
              r.bpsCode,
              r.kemendagriCode,
              r.provinceName,
              r.islandGroup,
            ]),
          )
          .slice(0, 8)
      : ['7206', '3171', '9409', '9524', '6471', '3578']
          .map((code) => allRegions.find((r) => r.bpsCode === code))
          .filter((r): r is (typeof allRegions)[number] => Boolean(r));

    const regionItems: PaletteItem[] = matchedRegions.map((rec) => ({
      id: `reg-${rec.level}-${rec.bpsCode}`,
      group: 'Wilayah (38 Prov & 514 Kab/Kota)',
      title: rec.name,
      subtitle:
        rec.level === 'regency'
          ? `${rec.provinceName} · ${rec.islandGroup}`
          : `Provinsi · ${rec.islandGroup}`,
      badge: rec.bpsCode,
      icon: MapPin,
      onSelect: () => navigate(`/region/${rec.bpsCode}`),
      secondaryAction: {
        label: 'Peta 3D',
        onSelect: () => {
          selectRegion(rec.bpsCode, true);
          navigate(
            `/explorer?focus=${rec.bpsCode}&level=${rec.level}`,
          );
        },
      },
    }));

    const matchedIndicators = (
      q
        ? INDICATORS.filter((ind) =>
            matchesMultiTokenQuery(q, [ind.label, ind.shortLabel, ind.id]),
          )
        : INDICATORS.slice(0, 4)
    ).map<PaletteItem>((ind) => ({
      id: `ind-${ind.id}`,
      group: 'Indikator',
      title: ind.label,
      subtitle: `${ind.category.toUpperCase()} · Satuan ${ind.unit}`,
      badge: ind.shortLabel,
      icon: Activity,
      onSelect: () => {
        setPrimaryMetricId(ind.id);
        navigate(`/explorer?metric=${ind.id}`);
      },
    }));

    if (q) {
      return [
        ...regionItems,
        ...matchedWorkspaces,
        ...matchedIndicators,
        ...matchedActions,
      ];
    }

    return [
      ...matchedWorkspaces,
      ...regionItems,
      ...matchedActions,
      ...matchedIndicators,
    ];
  }, [query, navigate, onToggleZenMode, selectRegion, setPrimaryMetricId, startShowcaseMode]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (useTelemetryStore.getState().isShowcaseMode) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (items.length > 0 ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          items.length > 0 ? (i - 1 + items.length) % items.length : 0,
        );
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, onClose]);

  if (!open) return null;

  const groupedOrder: PaletteItem['group'][] = [
    'Wilayah (38 Prov & 514 Kab/Kota)',
    'Ruang Kerja',
    'Aksi Cepat',
    'Indikator',
  ];

  // Build flat index lookup for keyboard highlighting
  const orderedFlat: PaletteItem[] = [];
  const groupsWithItems: { group: PaletteItem['group']; list: { item: PaletteItem; flatIndex: number }[] }[] = [];

  const orderToUse = query.trim()
    ? groupedOrder
    : (['Ruang Kerja', 'Wilayah (38 Prov & 514 Kab/Kota)', 'Aksi Cepat', 'Indikator'] as PaletteItem['group'][]);

  for (const grp of orderToUse) {
    const matches = items.filter((it) => it.group === grp);
    if (matches.length > 0) {
      const list = matches.map((item) => {
        const flatIndex = orderedFlat.length;
        orderedFlat.push(item);
        return { item, flatIndex };
      });
      groupsWithItems.push({ group: grp, list });
    }
  }

  return (
    <div
      data-testid="command-palette"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
      className={`fixed inset-0 flex items-start justify-center bg-[#05080F]/72 px-3 pt-[8vh] backdrop-blur-sm ${
        isShowcaseMode ? 'z-[60] pb-[112px]' : 'z-[70]'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="hud-panel w-full max-w-[640px] overflow-hidden rounded-2xl border border-slate-700/80 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-slate-800/90 px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-cyan-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari 514 kab/kota, 38 provinsi, kode BPS (7206), indikator, atau halaman..."
            aria-label="Cari di seluruh Nusantara Pulse 3D"
            className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus pencarian"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <kbd className="hidden rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[56dvh] overflow-y-auto overscroll-contain p-2">
          {orderedFlat.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-slate-300">
                Tidak ada hasil untuk &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Coba ketik nama daerah (Morowali, Mimika, Surabaya), kode BPS 4 digit, atau nama ruang kerja.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {groupsWithItems.map(({ group, list }) => (
                <div key={group}>
                  <div className="px-2.5 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {group}
                  </div>
                  <div className="space-y-0.5">
                    {list.map(({ item, flatIndex }) => {
                      const Icon = item.icon;
                      const isActive = flatIndex === activeIndex;
                      return (
                        <div
                          key={item.id}
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          className={`group flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors ${
                            isActive
                              ? 'bg-cyan-500/15 text-slate-100'
                              : 'text-slate-300 hover:bg-slate-800/60'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              item.onSelect();
                              onClose();
                            }}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                                isActive
                                  ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                                  : 'border-slate-800 bg-slate-900/80 text-slate-400'
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold text-slate-100">
                                {item.title}
                              </span>
                              <span className="block truncate text-[11px] text-slate-400">
                                {item.subtitle}
                              </span>
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {item.secondaryAction && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  item.secondaryAction?.onSelect();
                                  onClose();
                                }}
                                className="rounded-md border border-slate-700/90 bg-slate-900/90 px-2 py-1 font-mono text-[10px] text-slate-300 transition-colors hover:border-cyan-500/60 hover:text-cyan-300"
                              >
                                {item.secondaryAction.label}
                              </button>
                            )}
                            {item.badge && (
                              <span className="rounded-md bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300 tabular-nums">
                                {item.badge}
                              </span>
                            )}
                            {isActive && (
                              <ArrowRight className="h-3.5 w-3.5 text-cyan-400" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-slate-800/90 bg-slate-950/60 px-4 py-2 font-mono text-[10px] text-slate-500">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigasi</span>
            <span>↵ Buka</span>
            <span>ESC Tutup</span>
          </div>
          <span className="text-slate-400">514 Kab/Kota · 38 Provinsi · 7 Ruang Kerja</span>
        </div>
      </div>
    </div>
  );
}
