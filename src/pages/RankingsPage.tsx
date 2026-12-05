import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  GitCompareArrows,
  Globe2,
  Search,
  X,
} from 'lucide-react';
import {
  AVAILABLE_YEARS,
  BASELINE_HISTORICAL_YEAR,
  formatMetricValue,
  getIndicator,
  isProjectedYear,
} from '../data/indicators';
import { getRecordsByLevel } from '../data/indonesiaGeo';
import {
  computeRegionStats,
  getMetricValue,
} from '../engine/analyticsEngine';
import { diagnoseAllRegions } from '../engine/diagnosticEngine';
import { PROBLEM_ARCHETYPE_META } from '../data/regionalEndowments';
import { ARCHETYPE_TONE } from '../features/diagnostics/archetypeStyles';
import type { ProblemArchetypeId } from '../types/diagnostics';
import type {
  IslandGroup,
  OutlierStatus,
  QuadrantCode,
  RegionRecord,
  SpatialLevel,
} from '../types/telemetry';
import { buildCompareUrl } from '../utils/urlState';
import { prefersReducedMotion, useShowcaseAction } from '../utils/showcaseBridge';

type SortField =
  | 'rank'
  | 'name'
  | 'pdrb_per_kapita'
  | 'ipm'
  | 'kemiskinan'
  | 'konektivitas'
  | 'pdrb_non_migas';

type OutlierFilter = 'all' | 'high-outlier' | 'low-outlier';
type QuadrantFilter = 'all' | QuadrantCode;
type ArchetypeFilter = 'all' | ProblemArchetypeId;

const ARCHETYPE_IDS = Object.keys(PROBLEM_ARCHETYPE_META) as ProblemArchetypeId[];

function isValidArchetype(raw: string | null): raw is ProblemArchetypeId {
  return raw !== null && Object.prototype.hasOwnProperty.call(PROBLEM_ARCHETYPE_META, raw);
}

const ISLAND_OPTIONS: (IslandGroup | 'all')[] = [
  'all',
  'Sumatera',
  'Jawa',
  'Bali-Nusra',
  'Kalimantan',
  'Sulawesi',
  'Maluku-Papua',
];

function MiniSparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1e-6);
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 48;
      const y = 16 - ((v - min) / span) * 12;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width="50" height="18" viewBox="0 0 50 18" className="inline-block overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

interface EnrichedRow {
  record: RegionRecord;
  rank: number;
  pdrb: number;
  ipm: number;
  kemiskinan: number;
  konektivitas: number;
  nonMigas: number;
  zScore: number;
  outlier: OutlierStatus;
  quadrant: QuadrantCode;
  archetypeId: ProblemArchetypeId;
  archetypeLabel: string;
  archetypeShortLabel: string;
  sparkline: number[];
}

export function RankingsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialArchetype = searchParams.get('archetype');
  const [level, setLevel] = useState<SpatialLevel>('regency');
  const [year, setYear] = useState<number>(BASELINE_HISTORICAL_YEAR);
  const [island, setIsland] = useState<IslandGroup | 'all'>('all');
  const [quadrantFilter, setQuadrantFilter] = useState<QuadrantFilter>('all');
  const [outlierFilter, setOutlierFilter] = useState<OutlierFilter>('all');
  const [archetypeFilter, setArchetypeFilter] = useState<ArchetypeFilter>(
    isValidArchetype(initialArchetype) ? initialArchetype : 'all',
  );
  const [query, setQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('ipm');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [mobileVisibleCount, setMobileVisibleCount] = useState(30);

  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const scrollAnimRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollAnimRafRef.current !== null) {
        window.cancelAnimationFrame(scrollAnimRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const paramArch = searchParams.get('archetype');
    if (isValidArchetype(paramArch)) {
      setArchetypeFilter(paramArch);
    } else if (paramArch === null && archetypeFilter !== 'all') {
      // Keep user selection unless explicitly removed via URL navigation
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleArchetypeChange = (next: ArchetypeFilter) => {
    setArchetypeFilter(next);
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'all') {
      nextParams.delete('archetype');
    } else {
      nextParams.set('archetype', next);
    }
    setSearchParams(nextParams, { replace: true });
  };

  useShowcaseAction((event) => {
    if (event.type === 'rankings:set-archetype') {
      handleArchetypeChange(event.archetype);
    } else if (event.type === 'rankings:scroll-top') {
      const container = tableScrollRef.current;
      if (!container) return;
      if (scrollAnimRafRef.current !== null) {
        window.cancelAnimationFrame(scrollAnimRafRef.current);
        scrollAnimRafRef.current = null;
      }
      if (prefersReducedMotion() || !event.durationMs || event.durationMs <= 80) {
        container.scrollTo({
          top: event.topPx,
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
        return;
      }
      const startTop = container.scrollTop;
      const targetTop = event.topPx;
      const startMs = performance.now();
      const dur = event.durationMs;
      const step = (now: number) => {
        const p = Math.min(1, (now - startMs) / dur);
        const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        container.scrollTop = startTop + (targetTop - startTop) * eased;
        if (p < 1) {
          scrollAnimRafRef.current = window.requestAnimationFrame(step);
        } else {
          scrollAnimRafRef.current = null;
        }
      };
      scrollAnimRafRef.current = window.requestAnimationFrame(step);
    }
  });

  const rawRecords = useMemo(() => getRecordsByLevel(level), [level]);

  const diagnosticMap = useMemo(
    () => diagnoseAllRegions(rawRecords, year),
    [rawRecords, year],
  );

  const enrichedRows = useMemo<EnrichedRow[]>(() => {
    const pdrbStats = computeRegionStats(rawRecords, 'pdrb_per_kapita', year);
    const ipmStats = computeRegionStats(rawRecords, 'ipm', year);
    const activeMetricForRank =
      sortField === 'rank' || sortField === 'name' ? 'ipm' : sortField;
    const rankInd = getIndicator(activeMetricForRank);
    const rankStats = computeRegionStats(rawRecords, activeMetricForRank, year);

    const base = rawRecords.map((rec) => {
      const pdrb = getMetricValue(rec, 'pdrb_per_kapita', year);
      const ipm = getMetricValue(rec, 'ipm', year);
      const kemiskinan = getMetricValue(rec, 'kemiskinan', year);
      const konektivitas = getMetricValue(rec, 'konektivitas', year);
      const nonMigas = getMetricValue(rec, 'pdrb_non_migas', year);
      const metricVal = getMetricValue(rec, activeMetricForRank, year);
      const zScore =
        rankStats.stdDev > 1e-9 ? (metricVal - rankStats.mean) / rankStats.stdDev : 0;

      const outlier: OutlierStatus =
        metricVal > rankStats.upperFence
          ? 'high-outlier'
          : metricVal < rankStats.lowerFence
            ? 'low-outlier'
            : 'normal';

      const highX = pdrb >= pdrbStats.median;
      const highY = ipm >= ipmStats.median;
      const quadrant: QuadrantCode =
        highX && highY ? 'HH' : highX && !highY ? 'HL' : !highX && highY ? 'LH' : 'LL';

      const sparkline = [2022, 2023, 2024, 2025].map((yr) =>
        getMetricValue(rec, 'ipm', yr),
      );

      const diag = diagnosticMap.get(rec.bpsCode);
      const archetypeId: ProblemArchetypeId =
        diag?.primaryBottleneck.archetypeId ?? 'balanced-growth';
      const archetypeMeta = PROBLEM_ARCHETYPE_META[archetypeId];

      return {
        record: rec,
        rank: 0,
        pdrb,
        ipm,
        kemiskinan,
        konektivitas,
        nonMigas,
        zScore,
        outlier,
        quadrant,
        archetypeId,
        archetypeLabel: archetypeMeta.label,
        archetypeShortLabel: archetypeMeta.shortLabel,
        sparkline,
        _rankVal: metricVal,
      };
    });

    const sortedForRank = [...base].sort((a, b) =>
      rankInd.polarity === 'higher-is-better'
        ? b._rankVal - a._rankVal
        : a._rankVal - b._rankVal,
    );
    const rankMap = new Map<string, number>();
    sortedForRank.forEach((item, idx) => rankMap.set(item.record.bpsCode, idx + 1));

    return base.map(({ _rankVal: _ignored, ...rest }) => ({
      ...rest,
      rank: rankMap.get(rest.record.bpsCode) ?? 0,
    }));
  }, [rawRecords, year, sortField, diagnosticMap]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = enrichedRows.filter((row) => {
      if (island !== 'all' && row.record.islandGroup !== island) return false;
      if (quadrantFilter !== 'all' && row.quadrant !== quadrantFilter) return false;
      if (outlierFilter !== 'all' && row.outlier !== outlierFilter) return false;
      if (archetypeFilter !== 'all' && row.archetypeId !== archetypeFilter) return false;
      if (q) {
        const match =
          row.record.name.toLowerCase().includes(q) ||
          row.record.bpsCode.includes(q) ||
          row.record.provinceName.toLowerCase().includes(q) ||
          row.archetypeLabel.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortField === 'name') {
        return a.record.name.localeCompare(b.record.name) * mul;
      }
      if (sortField === 'rank') {
        return (a.rank - b.rank) * mul;
      }
      const mapVal = (r: EnrichedRow): number => {
        switch (sortField) {
          case 'pdrb_per_kapita':
            return r.pdrb;
          case 'ipm':
            return r.ipm;
          case 'kemiskinan':
            return r.kemiskinan;
          case 'konektivitas':
            return r.konektivitas;
          case 'pdrb_non_migas':
            return r.nonMigas;
        }
      };
      return (mapVal(a) - mapVal(b)) * mul;
    });
  }, [
    enrichedRows,
    island,
    quadrantFilter,
    outlierFilter,
    archetypeFilter,
    query,
    sortField,
    sortDir,
  ]);

  const rowVirtualizer = useVirtualizer({
    count: filteredRows.length,
    getScrollElement: () => tableScrollRef.current,
    estimateSize: () => 52,
    overscan: 10,
  });

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'kemiskinan' || field === 'rank' || field === 'name' ? 'asc' : 'desc');
    }
  };

  const toggleSelect = (code: string) => {
    setSelectedCodes((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= 6) return [...prev.slice(1), code];
      return [...prev, code];
    });
  };

  const handleExportCsv = () => {
    const header = [
      'Rank',
      'BPS_Code',
      'Nama_Wilayah',
      'Provinsi',
      'Pulau',
      'Tahun',
      'PDRB_Per_Kapita_Jt',
      'IPM',
      'Kemiskinan_Pct',
      'Konektivitas',
      'PDRB_Non_Migas_Pct',
      'Kuadran',
      'Outlier_IQR',
      'Arketipe_Masalah',
    ];
    const csvLines = [
      header.join(','),
      ...filteredRows.map((r) =>
        [
          r.rank,
          `"${r.record.bpsCode}"`,
          `"${r.record.name.replace(/"/g, '""')}"`,
          `"${r.record.provinceName.replace(/"/g, '""')}"`,
          `"${r.record.islandGroup}"`,
          year,
          r.pdrb.toFixed(2),
          r.ipm.toFixed(2),
          r.kemiskinan.toFixed(2),
          r.konektivitas.toFixed(2),
          r.nonMigas.toFixed(2),
          r.quadrant,
          r.outlier,
          `"${r.archetypeLabel.replace(/"/g, '""')}"`,
        ].join(','),
      ),
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nusantara-pulse-${level}-${year}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ArrowUpDown className="h-3 w-3 text-slate-600" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-cyan-400" />
    ) : (
      <ArrowDown className="h-3 w-3 text-cyan-400" />
    );
  };

  const pdrbInd = getIndicator('pdrb_per_kapita');
  const ipmInd = getIndicator('ipm');

  return (
    <div
      data-testid="rankings-page"
      className="bg-carto-grid min-h-[100dvh] w-full"
    >
      <div className="mx-auto max-w-[1400px] space-y-5 px-4 pb-24 pt-6 sm:px-6 md:pb-10 lg:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-cyan-400">
              National Telemetry Matrix · Virtualized 60 FPS Grid
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-50 sm:text-3xl">
              Peringkat &amp; Matriks Telemetri Nasional
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Menampilkan{' '}
              <strong className="font-mono text-cyan-300 tabular-nums">
                {filteredRows.length}
              </strong>{' '}
              dari {rawRecords.length} wilayah ({year}{' '}
              {isProjectedYear(year) ? 'Proyeksi' : 'Historis'}). Pilih 2–6 baris untuk
              benchmarking serentak.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-slate-800 bg-slate-900/80 p-1">
              <button
                type="button"
                onClick={() => {
                  setLevel('regency');
                  setSelectedCodes([]);
                }}
                className={`min-h-[36px] rounded-lg px-3 font-mono text-xs transition-colors ${
                  level === 'regency'
                    ? 'bg-cyan-500/20 font-semibold text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                514 Kab/Kota
              </button>
              <button
                type="button"
                onClick={() => {
                  setLevel('province');
                  setSelectedCodes([]);
                }}
                className={`min-h-[36px] rounded-lg px-3 font-mono text-xs transition-colors ${
                  level === 'province'
                    ? 'bg-cyan-500/20 font-semibold text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                38 Provinsi
              </button>
            </div>

            <button
              type="button"
              data-testid="export-csv-btn"
              data-showcase-id="rankings-export-csv-btn"
              onClick={handleExportCsv}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/20"
            >
              <Download className="h-4 w-4 text-emerald-400" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </header>

        {/* Filter Bar */}
        <section
          data-showcase-id="rankings-filter-bar"
          className="tactical-card space-y-2.5 rounded-2xl p-3.5"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative lg:col-span-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari daerah, provinsi, kode BPS..."
                aria-label="Filter wilayah di tabel peringkat"
                className="h-11 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 pl-9 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Filter Arketipe Masalah"
              data-testid="archetype-filter-select"
              data-showcase-id="rankings-chip-extractive"
              value={archetypeFilter}
              onChange={(e) => handleArchetypeChange(e.target.value as ArchetypeFilter)}
              className="h-11 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 text-xs font-medium text-slate-200 focus:border-cyan-500 focus:outline-none lg:col-span-3"
            >
              <option value="all" className="bg-slate-950">Semua Arketipe Masalah</option>
              {ARCHETYPE_IDS.map((id) => (
                <option key={id} value={id} className="bg-slate-950">
                  {PROBLEM_ARCHETYPE_META[id].shortLabel} — {PROBLEM_ARCHETYPE_META[id].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Pulau"
              value={island}
              onChange={(e) => setIsland(e.target.value as IslandGroup | 'all')}
              className="h-11 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none lg:col-span-2"
            >
              {ISLAND_OPTIONS.map((opt) => (
                <option key={opt} value={opt} className="bg-slate-950">
                  {opt === 'all' ? 'Semua Pulau' : opt}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Tahun"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="h-11 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 font-mono text-xs text-slate-200 focus:border-cyan-500 focus:outline-none lg:col-span-2"
            >
              {AVAILABLE_YEARS.map((yr) => (
                <option key={yr} value={yr} className="bg-slate-950">
                  {yr} {isProjectedYear(yr) ? '(Proyeksi)' : '(Historis)'}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Kuadran"
              value={quadrantFilter}
              onChange={(e) => setQuadrantFilter(e.target.value as QuadrantFilter)}
              className="h-11 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none lg:col-span-1"
            >
              <option value="all" className="bg-slate-950">Kuadran</option>
              <option value="HH" className="bg-slate-950">HH</option>
              <option value="LH" className="bg-slate-950">LH</option>
              <option value="HL" className="bg-slate-950">HL</option>
              <option value="LL" className="bg-slate-950">LL</option>
            </select>

            <select
              aria-label="Filter Outlier Tukey IQR"
              value={outlierFilter}
              onChange={(e) => setOutlierFilter(e.target.value as OutlierFilter)}
              className="h-11 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none lg:col-span-1"
            >
              <option value="all" className="bg-slate-950">IQR</option>
              <option value="high-outlier" className="bg-slate-950">High</option>
              <option value="low-outlier" className="bg-slate-950">Low</option>
            </select>
          </div>

          {archetypeFilter !== 'all' && (() => {
            const tone = ARCHETYPE_TONE[archetypeFilter];
            return (
              <div
                data-testid="active-archetype-chip"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] px-3 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                    Filter Arketipe Aktif:
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold ${tone.badgeBg} ${tone.badgeBorder} ${tone.badgeText}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${tone.dotBg}`} />
                    {PROBLEM_ARCHETYPE_META[archetypeFilter].label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleArchetypeChange('all')}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E4DF] bg-white px-2.5 font-mono text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                >
                  <X className="h-3 w-3" />
                  <span>Reset Arketipe</span>
                </button>
              </div>
            );
          })()}
        </section>

        {/* DESKTOP VIRTUALIZED TABLE */}
        <section
          data-showcase-id="rankings-virtual-table"
          className="tactical-card hidden overflow-hidden rounded-2xl md:block"
        >
          <div className="grid grid-cols-[36px_54px_minmax(170px,1.7fr)_150px_92px_88px_84px_76px_64px_56px_46px] items-center gap-2 border-b border-slate-800 bg-slate-950/90 px-4 py-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="text-center">Pilih</span>
            <button
              type="button"
              onClick={() => handleSort('rank')}
              className="flex items-center gap-1 hover:text-cyan-300"
            >
              Rank <SortIcon field="rank" />
            </button>
            <button
              type="button"
              onClick={() => handleSort('name')}
              className="flex items-center gap-1 text-left hover:text-cyan-300"
            >
              Wilayah &amp; Provinsi <SortIcon field="name" />
            </button>
            <span>Arketipe Masalah</span>
            <button
              type="button"
              onClick={() => handleSort('pdrb_per_kapita')}
              className="flex items-center justify-end gap-1 hover:text-cyan-300"
            >
              PDRB (Jt) <SortIcon field="pdrb_per_kapita" />
            </button>
            <button
              type="button"
              onClick={() => handleSort('ipm')}
              className="flex items-center justify-end gap-1 hover:text-cyan-300"
            >
              IPM <SortIcon field="ipm" />
            </button>
            <button
              type="button"
              onClick={() => handleSort('kemiskinan')}
              className="flex items-center justify-end gap-1 hover:text-cyan-300"
            >
              Miskin % <SortIcon field="kemiskinan" />
            </button>
            <button
              type="button"
              onClick={() => handleSort('konektivitas')}
              className="flex items-center justify-end gap-1 hover:text-cyan-300"
            >
              Konekt. <SortIcon field="konektivitas" />
            </button>
            <span className="text-center">Tren</span>
            <span className="text-center">Kuad.</span>
            <span className="text-right">3D</span>
          </div>

          <div
            ref={tableScrollRef}
            data-testid="virtualized-rankings-body"
            className="h-[58dvh] min-h-[380px] overflow-y-auto overscroll-contain"
          >
            <div
              style={{
                height: `${rowVirtualizer.getTotalSize()}px`,
                width: '100%',
                position: 'relative',
              }}
            >
              {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                const row = filteredRows[virtualRow.index];
                const isSelected = selectedCodes.includes(row.record.bpsCode);
                const zRatio = Math.min(100, Math.max(8, 50 + row.zScore * 20));
                const archTone = ARCHETYPE_TONE[row.archetypeId];
                return (
                  <div
                    key={row.record.bpsCode}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                    className={`grid grid-cols-[36px_54px_minmax(170px,1.7fr)_150px_92px_88px_84px_76px_64px_56px_46px] items-center gap-2 border-b border-slate-800/60 px-4 text-xs transition-colors ${
                      isSelected ? 'bg-cyan-500/10' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex justify-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(row.record.bpsCode)}
                        aria-label={`Pilih ${row.record.name} untuk perbandingan`}
                        className="h-4 w-4 accent-cyan-400"
                      />
                    </div>
                    <div className="font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                      #{row.rank}
                    </div>
                    <div className="min-w-0">
                      <Link
                        to={`/region/${row.record.bpsCode}`}
                        className="block truncate font-medium text-slate-100 hover:text-cyan-300"
                      >
                        {row.record.name}
                      </Link>
                      <div className="truncate font-mono text-[10px] text-slate-400">
                        {row.record.bpsCode} · {row.record.provinceName}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <span
                        title={row.archetypeLabel}
                        className={`inline-flex max-w-full items-center gap-1 truncate rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${archTone.badgeBg} ${archTone.badgeBorder} ${archTone.badgeText}`}
                      >
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${archTone.dotBg}`} />
                        <span className="truncate">{row.archetypeShortLabel}</span>
                      </span>
                    </div>
                    <div className="text-right font-mono text-slate-100 tabular-nums">
                      {formatMetricValue(row.pdrb, pdrbInd)}
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-semibold text-emerald-300 tabular-nums">
                        {formatMetricValue(row.ipm, ipmInd)}
                      </div>
                      <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-cyan-400/80"
                          style={{ width: `${zRatio}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-right font-mono text-amber-200 tabular-nums">
                      {row.kemiskinan.toFixed(2)}%
                    </div>
                    <div className="text-right font-mono text-slate-300 tabular-nums">
                      {row.konektivitas.toFixed(1)}
                    </div>
                    <div className="flex justify-center">
                      <MiniSparkline values={row.sparkline} color="#22D3EE" />
                    </div>
                    <div className="flex justify-center">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          row.quadrant === 'HH'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : row.quadrant === 'HL'
                              ? 'bg-amber-500/15 text-amber-300'
                              : row.quadrant === 'LL'
                                ? 'bg-rose-500/15 text-rose-300'
                                : 'bg-cyan-500/15 text-cyan-300'
                        }`}
                      >
                        {row.quadrant}
                      </span>
                    </div>
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/explorer?focus=${row.record.bpsCode}&level=${row.record.level}`,
                          )
                        }
                        title="Lihat di Peta 3D"
                        aria-label={`Lihat ${row.record.name} di Peta 3D`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-500/60 hover:text-cyan-300"
                      >
                        <Globe2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* MOBILE COMPACT TELEMETRY CARDS */}
        <section className="space-y-2.5 md:hidden">
          {filteredRows.slice(0, mobileVisibleCount).map((row) => {
            const isSelected = selectedCodes.includes(row.record.bpsCode);
            const archTone = ARCHETYPE_TONE[row.archetypeId];
            return (
              <div
                key={row.record.bpsCode}
                className={`tactical-card rounded-2xl p-3.5 ${
                  isSelected ? 'border-cyan-500/60 bg-cyan-500/8' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/region/${row.record.bpsCode}`}
                    className="min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300 tabular-nums">
                        #{row.rank}
                      </span>
                      <span className="truncate font-display text-sm font-semibold text-slate-100">
                        {row.record.name}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                      {row.record.bpsCode} · {row.record.provinceName} · {row.quadrant}
                    </div>
                    <div className="mt-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${archTone.badgeBg} ${archTone.badgeBorder} ${archTone.badgeText}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${archTone.dotBg}`} />
                        {row.archetypeShortLabel}
                      </span>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleSelect(row.record.bpsCode)}
                    className={`min-h-[44px] shrink-0 rounded-lg border px-2.5 font-mono text-[10px] ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {isSelected ? 'Dipilih ✓' : '+ Banding'}
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-2.5 font-mono text-xs tabular-nums">
                  <div>
                    <div className="text-[9px] text-slate-500">PDRB (Jt)</div>
                    <div className="font-semibold text-slate-100">{row.pdrb.toFixed(1)}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-500">IPM</div>
                    <div className="font-semibold text-emerald-300">{row.ipm.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-500">Kemiskinan</div>
                    <div className="font-semibold text-amber-300">
                      {row.kemiskinan.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {mobileVisibleCount < filteredRows.length && (
            <button
              type="button"
              onClick={() => setMobileVisibleCount((c) => c + 40)}
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-900 text-xs font-medium text-cyan-300"
            >
              Muat 40 Wilayah Berikutnya ({filteredRows.length - mobileVisibleCount} tersisa)
            </button>
          )}
        </section>

        {/* FLOATING BULK SELECTION COMPARE BAR */}
        {selectedCodes.length > 0 && (
          <div className="hud-panel fixed bottom-[66px] left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-cyan-500/45 px-4 py-2.5 shadow-2xl md:bottom-5">
            <span className="font-mono text-xs text-slate-200 tabular-nums">
              <strong className="text-cyan-300">{selectedCodes.length}</strong>/6 dipilih
            </span>
            <button
              type="button"
              disabled={selectedCodes.length < 2}
              onClick={() => navigate(buildCompareUrl(selectedCodes))}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 text-xs font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>Bandingkan Wilayah →</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedCodes([])}
              aria-label="Reset pilihan"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default RankingsPage;
