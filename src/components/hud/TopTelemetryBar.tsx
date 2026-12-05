import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Compass,
  Film,
  Play,
  Search,
  X,
} from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import {
  INDICATORS,
  getYearsForHorizon,
  isProjectedYear,
} from '../../data/indicators';
import { PROVINCES_DATA } from '../../data/provincesSeed';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import type { RegionRecord } from '../../types/telemetry';

interface TopTelemetryBarProps {
  onExportMap?: () => void;
}

export function TopTelemetryBar({ onExportMap }: TopTelemetryBarProps = {}) {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const timelineHorizon = useTelemetryStore((s) => s.timelineHorizon);
  const primaryMetricId = useTelemetryStore((s) => s.primaryMetricId);
  const isStoryMode = useTelemetryStore((s) => s.isStoryMode);
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const isSearchOpen = useTelemetryStore((s) => s.isSearchOpen);

  const setSpatialLevel = useTelemetryStore((s) => s.setSpatialLevel);
  const setActiveYear = useTelemetryStore((s) => s.setActiveYear);
  const setPrimaryMetricId = useTelemetryStore((s) => s.setPrimaryMetricId);
  const selectRegion = useTelemetryStore((s) => s.selectRegion);
  const startStoryMode = useTelemetryStore((s) => s.startStoryMode);
  const exitStoryMode = useTelemetryStore((s) => s.exitStoryMode);
  const startShowcaseMode = useTelemetryStore((s) => s.startShowcaseMode);
  const setMethodologyOpen = useTelemetryStore((s) => s.setMethodologyOpen);
  const setSearchOpen = useTelemetryStore((s) => s.setSearchOpen);
  const resetCamera = useTelemetryStore((s) => s.resetCamera);

  const [query, setQuery] = useState('');
  const desktopInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const focusActiveSearchInput = () => {
    window.setTimeout(() => {
      if (window.innerWidth >= 1024) {
        desktopInputRef.current?.focus();
      } else {
        mobileInputRef.current?.focus();
      }
    }, 25);
  };

  // Global keyboard shortcut: '/' or Cmd/Ctrl + K opens Quick Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isStoryMode || isShowcaseMode) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (!isTyping && e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
        focusActiveSearchInput();
      } else if (e.key === 'Escape' && isSearchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isStoryMode, isShowcaseMode, isSearchOpen, setSearchOpen]);

  // Close search popover on outside click
  useEffect(() => {
    if (!isSearchOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [isSearchOpen, setSearchOpen]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const combined: RegionRecord[] =
      spatialLevel === 'regency'
        ? [...REGENCIES_DATA, ...PROVINCES_DATA]
        : [...PROVINCES_DATA, ...REGENCIES_DATA];

    if (!q) {
      // Quick suggested highlights (paradox & major hubs)
      const featuredCodes = ['3171', '7271', '7206', '6471', '9409', '9524', '3100', '7200'];
      return featuredCodes
        .map((code) => combined.find((r) => r.bpsCode === code))
        .filter((r): r is RegionRecord => Boolean(r))
        .slice(0, 6);
    }

    return combined
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.bpsCode.includes(q) ||
          (r.kemendagriCode?.toLowerCase().includes(q) ?? false) ||
          r.provinceName.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [query, spatialLevel]);

  const handleSelectSearchResult = (rec: RegionRecord) => {
    selectRegion(rec.bpsCode, true);
    setSearchOpen(false);
    setQuery('');
  };

  if (isShowcaseMode) return null;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 p-2 md:left-[var(--rail-offset,0px)] md:p-3">
      <div className="hud-panel pointer-events-auto mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-1.5 rounded-xl px-2.5 md:h-13 md:gap-2.5 md:px-3.5 xl:gap-3">
        {/* Left: Brand Wordmark */}
        <button
          type="button"
          onClick={resetCamera}
          className="flex min-h-[44px] min-w-0 shrink items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
          aria-label="Nusantara Pulse 3D — Reset tampilan ke seluruh Indonesia"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#111111] text-white">
            <Compass className="h-4 w-4" />
          </span>
          <span className="font-display truncate whitespace-nowrap text-xs font-bold tracking-tight text-[#111111] sm:text-sm">
            <span className="hidden min-[410px]:inline">NUSANTARA PULSE </span>
            <span className="min-[410px]:hidden">NUSANTARA </span>
            <span className="font-mono font-semibold text-[#B8652B]">// 3D</span>
          </span>
        </button>

        {/* Center Controls (Desktop) */}
        {!isStoryMode && (
          <div className="hidden min-w-0 flex-1 items-center justify-center gap-1.5 lg:flex xl:gap-2">
            {/* Spatial Level Switch: 38 Provinsi <-> 514 Kab/Kota */}
            <div
              role="group"
              aria-label="Level wilayah administratif"
              className="flex shrink-0 items-center rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-0.5"
            >
              <button
                type="button"
                onClick={() => setSpatialLevel('province')}
                aria-pressed={spatialLevel === 'province'}
                className={`whitespace-nowrap rounded-md px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                  spatialLevel === 'province'
                    ? 'bg-[#111111] text-white shadow-sm'
                    : 'text-[#6B6B73] hover:text-[#111111]'
                }`}
              >
                38 Provinsi
              </button>
              <button
                type="button"
                onClick={() => setSpatialLevel('regency')}
                aria-pressed={spatialLevel === 'regency'}
                className={`whitespace-nowrap rounded-md px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                  spatialLevel === 'regency'
                    ? 'bg-[#111111] text-white shadow-sm'
                    : 'text-[#6B6B73] hover:text-[#111111]'
                }`}
              >
                514 Kab/Kota
              </button>
            </div>

            {/* Active Indicator Selector */}
            <label className="flex shrink-0 items-center gap-1.5">
              <span className="sr-only">Pilih indikator utama</span>
              <select
                aria-label="Indikator utama"
                value={primaryMetricId}
                onChange={(e) => setPrimaryMetricId(e.target.value)}
                className="h-9 w-[152px] truncate rounded-lg border border-[#E5E4DF] bg-white px-2.5 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none xl:w-[168px] 2xl:w-[205px]"
              >
                {INDICATORS.map((ind) => (
                  <option key={ind.id} value={ind.id} className="bg-white text-[#111111]">
                    {ind.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Year Selector (Synced with Active Historical / Projected Layer; visible on xl+ where space is ample) */}
            <div
              role="group"
              aria-label="Tahun data"
              className={`hidden shrink-0 items-center rounded-lg border bg-[#F7F6F3] p-0.5 xl:flex ${
                timelineHorizon === 'projected'
                  ? 'border-[#B8652B]/45'
                  : 'border-[#E5E4DF]'
              }`}
            >
              {getYearsForHorizon(timelineHorizon).map((year) => {
                const projected = isProjectedYear(year);
                const active = activeYear === year;
                return (
                  <button
                    key={year}
                    type="button"
                    onClick={() => setActiveYear(year)}
                    aria-pressed={active}
                    className={`rounded-md px-1.5 py-1.5 font-mono text-[11px] tabular-nums transition-colors ${
                      active
                        ? projected
                          ? 'bg-[#B8652B] font-semibold text-white'
                          : 'bg-[#111111] font-semibold text-white'
                        : 'text-[#6B6B73] hover:text-[#111111]'
                    }`}
                  >
                    {year}
                  </button>
                );
              })}
            </div>

            {/* Desktop Quick Search Trigger */}
            <div ref={searchBoxRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(true);
                  focusActiveSearchInput();
                }}
                aria-label="Cari wilayah berdasarkan nama atau kode BPS"
                className="flex h-9 w-[156px] items-center justify-between gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-2.5 text-xs text-[#6B6B73] transition-colors hover:border-[#111111]/40 hover:text-[#111111] 2xl:w-[196px]"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#8A8A94]" />
                  <span className="truncate">Cari wilayah / BPS...</span>
                </span>
                <kbd className="rounded border border-[#E5E4DF] bg-[#F7F6F3] px-1.5 py-0.5 font-mono text-[10px] text-[#6B6B73]">
                  /
                </kbd>
              </button>

              {isSearchOpen && (
                <div className="hud-panel absolute right-0 top-11 z-50 w-[340px] overflow-hidden rounded-xl shadow-xl">
                  <div className="flex items-center gap-2 border-b border-slate-800 px-3 py-2.5">
                    <Search className="h-4 w-4 text-cyan-400" />
                    <input
                      ref={desktopInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Ketik nama daerah atau kode BPS (mis. 7271, Palu)..."
                      aria-label="Input pencarian wilayah"
                      className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        aria-label="Hapus kata kunci"
                        className="text-slate-500 hover:text-slate-200"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="max-h-[300px] overflow-y-auto py-1">
                    {searchResults.length === 0 ? (
                      <div className="px-3 py-5 text-center text-xs text-slate-400">
                        Wilayah tidak ditemukan. Coba kode BPS 4 digit atau nama provinsi.
                      </div>
                    ) : (
                      searchResults.map((rec) => (
                        <button
                          key={`${rec.level}-${rec.bpsCode}`}
                          type="button"
                          onClick={() => handleSelectSearchResult(rec)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-slate-800/70"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-slate-100">
                              {rec.name}
                            </div>
                            <div className="truncate text-[11px] text-slate-400">
                              {rec.level === 'regency'
                                ? `${rec.provinceName} · ${rec.islandGroup}`
                                : `Provinsi · ${rec.islandGroup}`}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] text-cyan-400">
                            {rec.bpsCode}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Right Actions (Desktop & Mobile) */}
        <div className="flex shrink-0 items-center gap-1 md:gap-2">
          {/* Mobile Search Icon Button */}
          {!isStoryMode && (
            <button
              type="button"
              onClick={() => {
                setSearchOpen(!isSearchOpen);
                focusActiveSearchInput();
              }}
              aria-label="Cari wilayah"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E4DF] bg-white text-[#52525B] hover:border-[#111111]/40 hover:text-[#111111] lg:hidden"
            >
              <Search className="h-4 w-4" />
            </button>
          )}

          {/* Showcase Animation Director Trigger */}
          {!isStoryMode && (
            <button
              type="button"
              data-testid="explorer-showcase-btn"
              onClick={() => startShowcaseMode('directors-cut')}
              aria-label="Putar Showcase Director's Cut (9 Babak dengan Voice-Over)"
              title="Putar Director's Cut Showcase (9 Babak · VO)"
              className="inline-flex h-11 w-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#B8652B]/40 bg-[#B8652B]/10 text-xs font-semibold text-[#9A4E1C] transition-colors hover:border-[#B8652B] hover:bg-[#B8652B]/15 sm:h-9 sm:w-auto sm:px-3"
            >
              <Film className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Showcase</span>
            </button>
          )}

          {/* Export Peta HD Trigger */}
          {!isStoryMode && onExportMap && (
            <button
              type="button"
              data-testid="explorer-export-map-hd-btn"
              onClick={onExportMap}
              aria-label="Export Peta HD (16:9 atau 9:16)"
              title="Export Peta HD"
              className="inline-flex h-11 w-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E4DF] bg-white text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] sm:h-9 sm:w-auto sm:px-2.5"
            >
              <Camera className="h-4 w-4 text-[#B8652B] sm:h-3.5 sm:w-3.5" />
              <span className="hidden xl:inline">Export HD</span>
            </button>
          )}

          {/* Methodology Modal Trigger */}
          <button
            type="button"
            onClick={() => setMethodologyOpen(true)}
            aria-label="Buka Metodologi dan Kamus Data"
            title="Metodologi & Kamus Data"
            className="inline-flex h-11 w-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E4DF] bg-white text-xs font-medium text-[#52525B] transition-colors hover:border-[#111111]/40 hover:text-[#111111] sm:h-9 sm:w-auto sm:px-2.5"
          >
            <BookOpen className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden 2xl:inline">Metodologi</span>
          </button>

          {/* Primary CTA: Guided Presentation Mode */}
          <button
            type="button"
            onClick={isStoryMode ? exitStoryMode : startStoryMode}
            className={`inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors sm:h-9 sm:px-3.5 ${
              isStoryMode
                ? 'border border-[#B8652B]/50 bg-[#B8652B]/12 text-[#9A4E1C] hover:bg-[#B8652B]/20'
                : 'bg-[#111111] text-white hover:bg-[#27272A]'
            }`}
          >
            {isStoryMode ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span className="hidden sm:inline">Mode Presentasi</span>
                <span className="sm:hidden">Tur</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Quick Search Popover */}
      {isSearchOpen && !isStoryMode && (
        <div className="pointer-events-auto mx-auto mt-2 max-w-[520px] lg:hidden">
          <div className="hud-panel overflow-hidden rounded-xl shadow-2xl">
            <div className="flex items-center gap-2 border-b border-slate-800 px-3 py-2.5">
              <Search className="h-4 w-4 text-cyan-400" />
              <input
                ref={mobileInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari 38 provinsi atau 514 kab/kota..."
                aria-label="Input pencarian wilayah mobile"
                className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Tutup pencarian"
                className="flex h-10 w-10 items-center justify-center text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[260px] overflow-y-auto py-1">
              {searchResults.map((rec) => (
                <button
                  key={`mob-${rec.level}-${rec.bpsCode}`}
                  type="button"
                  onClick={() => handleSelectSearchResult(rec)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-800/70"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-slate-100">
                      {rec.name}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {rec.provinceName} · {rec.islandGroup}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-cyan-400">
                    {rec.bpsCode}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
