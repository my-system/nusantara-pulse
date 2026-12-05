import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Eye,
  GitCompareArrows,
  Globe2,
  Info,
  Map as MapIcon,
  Play,
  RotateCcw,
  Search,
  TrendingUp,
} from 'lucide-react';
import { useTelemetryStore } from '../store/useTelemetryStore';
import { useShowcaseAction } from '../utils/showcaseBridge';
import { PROVINCES_DATA } from '../data/provincesSeed';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  AVAILABLE_YEARS,
  BASELINE_HISTORICAL_YEAR,
  formatMetricValue,
  getIndicator,
} from '../data/indicators';
import {
  classifyQuadrants,
  computeCorrelation,
  computeRegionStats,
  getMetricValue,
  getRegionRanking,
  quantileSorted,
} from '../engine/analyticsEngine';
import {
  VectorIndonesiaMap,
  type VectorMapBeacon,
  type VectorProvinceTooltipMeta,
} from '../components/map/VectorIndonesiaMap';
import type { IslandGroup } from '../types/telemetry';
import { useBpsSyncStore } from '../data/bpsSyncStore';
import {
  buildRegionBpsCsv,
  buildRegionCsvFilename,
  buildRegistrySnapshotCsv,
  triggerCsvDownload,
} from '../utils/bpsCsvExport';
import { NationalProblemRadar } from '../features/overview/NationalProblemRadar';
import { InteractiveSuiteBanner } from '../features/overview/InteractiveSuiteBanner';
import { RegionalTemporalTrendsChart } from '../features/overview/RegionalTemporalTrendsChart';

type QuadrantType = 'HH' | 'HL' | 'LH' | 'LL';
type ActiveMetricId = 'pdrb_per_kapita' | 'ipm' | 'kemiskinan';
type ChartHorizon = 'hist' | 'proj' | 'full';
type StageTab = 'timeseries' | 'atlas';
type SortKey = 'bpsCode' | 'name' | 'islandGroup' | 'pdrb' | 'ipm' | 'kemiskinan' | 'quadrant';

const ISLAND_ORDER: IslandGroup[] = [
  'Jawa',
  'Sumatera',
  'Kalimantan',
  'Sulawesi',
  'Bali-Nusra',
  'Maluku-Papua',
];

const HERO_BEACONS: VectorMapBeacon[] = [
  {
    code: '3171',
    label: 'Jakarta Pusat',
    sublabel: 'Hub Jasa',
    coords: [106.835, -6.186],
    tone: 'cyan',
    labelDir: 'bottom-left',
  },
  {
    code: '6471',
    label: 'Balikpapan',
    sublabel: 'Gerbang IKN',
    coords: [116.852, -1.237],
    tone: 'emerald',
    labelDir: 'top-left',
  },
  {
    code: '7206',
    label: 'Morowali',
    sublabel: 'Paradoks Nikel',
    coords: [121.95, -2.45],
    tone: 'amber',
    labelDir: 'top-right',
  },
  {
    code: '9524',
    label: 'Nduga',
    sublabel: 'Afirmasi Papua',
    coords: [138.35, -4.22],
    tone: 'rose',
    labelDir: 'bottom-left',
  },
];

const QUADRANT_META: Record<
  QuadrantType,
  { label: string; dot: string; bg: string; text: string; okabeDot: string; okabeBg: string; okabeText: string }
> = {
  HH: {
    label: 'Maju',
    dot: 'bg-[#15803D]',
    bg: 'bg-[#ECFDF5]',
    text: 'text-[#15803D]',
    okabeDot: 'bg-[#009E73]',
    okabeBg: 'bg-[#ECFDF5]',
    okabeText: 'text-[#007556]',
  },
  HL: {
    label: 'Paradoks',
    dot: 'bg-[#B45309]',
    bg: 'bg-[#FFFBEB]',
    text: 'text-[#B45309]',
    okabeDot: 'bg-[#E69F00]',
    okabeBg: 'bg-[#FFFBEB]',
    okabeText: 'text-[#9A6700]',
  },
  LH: {
    label: 'Tangguh',
    dot: 'bg-[#0369A1]',
    bg: 'bg-[#F0F9FF]',
    text: 'text-[#0369A1]',
    okabeDot: 'bg-[#0072B2]',
    okabeBg: 'bg-[#EFF6FF]',
    okabeText: 'text-[#005A8D]',
  },
  LL: {
    label: 'Afirmasi',
    dot: 'bg-[#DC2626]',
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#B91C1C]',
    okabeDot: 'bg-[#D55E00]',
    okabeBg: 'bg-[#FFF7ED]',
    okabeText: 'text-[#B04900]',
  },
};

function interpolateEditorialRamp(t: number, okabeIto: boolean, invert: boolean): string {
  const clamped = Math.max(0, Math.min(1, invert ? 1 - t : t));
  const stops: [number, number, number][] = okabeIto
    ? [
        [232, 238, 244], // #E8EEF4 pale cool slate
        [153, 198, 224], // soft sky
        [66, 146, 198],  // mid Okabe blue
        [0, 114, 178],   // #0072B2 Okabe-Ito blue
        [0, 74, 122],    // deep cobalt
      ]
    : [
        [238, 235, 227], // #EEEBE3 warm parchment
        [226, 199, 169], // warm sand
        [206, 149, 102], // light copper
        [184, 101, 43],  // #B8652B Monolith terracotta
        [124, 58, 20],   // deep burnt umber
      ];

  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const a = stops[idx];
  const b = stops[idx + 1];
  const r = Math.round(a[0] + (b[0] - a[0]) * frac);
  const g = Math.round(a[1] + (b[1] - a[1]) * frac);
  const bl = Math.round(a[2] + (b[2] - a[2]) * frac);
  return `rgb(${r}, ${g}, ${bl})`;
}

/** Crisp 1.3px black inline sparkline matching the Monolith BI KPI cards */
function MiniSparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = 96;
  const h = 30;
  const padY = 4;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - padY - ((v - min) / span) * (h - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      <polyline
        fill="none"
        stroke="#111111"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

const PAGE_SIZE = 15;

export function OverviewPage() {
  const navigate = useNavigate();

  // Interactive Monolith BI Cross-Filter & Display States
  const [okabeIto, setOkabeIto] = useState(false);
  const [activeMetric, setActiveMetric] = useState<ActiveMetricId>('pdrb_per_kapita');
  const [stageTab, setStageTab] = useState<StageTab>('timeseries');
  const [horizon, setHorizon] = useState<ChartHorizon>('full');
  const [selectedIslands, setSelectedIslands] = useState<IslandGroup[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | QuadrantType>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('pdrb');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [checkedCodes, setCheckedCodes] = useState<string[]>([]);
  const [selectedTrendCode, setSelectedTrendCode] = useState<string | null>('3100');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [brushStart, setBrushStart] = useState(0);
  const [brushEnd, setBrushEnd] = useState(AVAILABLE_YEARS.length - 1);

  useShowcaseAction((event) => {
    if (event.type === 'overview:select-trend') {
      setSelectedTrendCode(event.bpsCode);
    } else if (event.type === 'overview:set-islands') {
      setPage(1);
      setSelectedIslands(event.islands);
    }
  });

  const handleSelectTrendRegion = (code: string, scrollIntoView = false) => {
    setSelectedTrendCode(code);
    if (scrollIntoView) {
      window.setTimeout(() => {
        document.getElementById('regional-temporal-trends')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 40);
    }
  };

  const year = BASELINE_HISTORICAL_YEAR;
  const accentHex = okabeIto ? '#0072B2' : '#B8652B';
  const accentSoftBg = okabeIto ? 'rgba(0, 114, 178, 0.12)' : 'rgba(184, 101, 43, 0.13)';
  const accentTextClass = okabeIto ? 'text-[#0072B2]' : 'text-[#B8652B]';

  const toggleIsland = (island: IslandGroup) => {
    setPage(1);
    setSelectedIslands((prev) =>
      prev.includes(island) ? prev.filter((item) => item !== island) : [...prev, island],
    );
  };

  const applyHorizon = (next: ChartHorizon) => {
    setHorizon(next);
    setStageTab('timeseries');
    if (next === 'hist') {
      setBrushStart(0);
      setBrushEnd(3); // 2022..2025
    } else if (next === 'proj') {
      setBrushStart(3);
      setBrushEnd(AVAILABLE_YEARS.length - 1); // 2025..2030
    } else {
      setBrushStart(0);
      setBrushEnd(AVAILABLE_YEARS.length - 1);
    }
  };

  const handleResetAll = () => {
    setSelectedIslands([]);
    setSearchQuery('');
    setStatusFilter('ALL');
    setActiveMetric('pdrb_per_kapita');
    setHorizon('full');
    setBrushStart(0);
    setBrushEnd(AVAILABLE_YEARS.length - 1);
    setSortKey('pdrb');
    setSortDir('desc');
    setCheckedCodes([]);
    setSelectedTrendCode('3100');
    setPage(1);
  };

  // Filtered universe of 514 regencies by selected Island Corridors
  const activeRegencies = useMemo(() => {
    if (selectedIslands.length === 0) return REGENCIES_DATA;
    const set = new Set(selectedIslands);
    return REGENCIES_DATA.filter((r) => set.has(r.islandGroup));
  }, [selectedIslands]);

  // National Quadrant Classification (always anchored to full 514 national medians for consistency)
  const quadrantByCode = useMemo(() => {
    const qc = classifyQuadrants(REGENCIES_DATA, 'pdrb_per_kapita', 'ipm', year);
    const map = new Map<string, QuadrantType>();
    for (const pt of qc.points) {
      map.set(pt.record.bpsCode, pt.quadrant);
    }
    return map;
  }, [year]);

  // Row 1 KPI Stats + Real Multi-Year Sparklines (2022–2030)
  const kpis = useMemo(() => {
    const pdrbStats = computeRegionStats(activeRegencies, 'pdrb_per_kapita', year);
    const ipmStats = computeRegionStats(activeRegencies, 'ipm', year);
    const corr = computeCorrelation(activeRegencies, 'pdrb_per_kapita', 'ipm', year);

    const pdrbValues = activeRegencies
      .map((r) => getMetricValue(r, 'pdrb_per_kapita', year))
      .filter((v) => Number.isFinite(v))
      .sort((a, b) => a - b);
    const p10 = quantileSorted(pdrbValues, 0.1);
    const p90 = quantileSorted(pdrbValues, 0.9);
    const p90OverP10 = p10 > 0 ? p90 / p10 : 0;

    // Real annual series 2022–2030 across activeRegencies for sparklines & main chart
    const yearlySeries = AVAILABLE_YEARS.map((yr) => {
      const ps = computeRegionStats(activeRegencies, 'pdrb_per_kapita', yr);
      const is = computeRegionStats(activeRegencies, 'ipm', yr);
      const ks = computeRegionStats(activeRegencies, 'kemiskinan', yr);
      const cr = computeCorrelation(activeRegencies, 'pdrb_per_kapita', 'ipm', yr);
      const vals = activeRegencies
        .map((r) => getMetricValue(r, 'pdrb_per_kapita', yr))
        .filter((v) => Number.isFinite(v))
        .sort((a, b) => a - b);
      const lo = quantileSorted(vals, 0.1);
      const hi = quantileSorted(vals, 0.9);
      return {
        year: yr,
        pdrbMedian: ps.median,
        pdrbMean: ps.mean,
        ipmMedian: is.median,
        kemiskinanMedian: ks.median,
        disparity: lo > 0 ? hi / lo : 0,
        pearsonR: cr.pearsonR,
      };
    });

    return {
      pdrbStats,
      ipmStats,
      corr,
      p10,
      p90,
      p90OverP10,
      yearlySeries,
    };
  }, [activeRegencies, year]);

  // Right Panel: Island Corridors breakdown (always displays all 6 islands so user can multi-select!)
  const islandChannels = useMemo(() => {
    const ind = getIndicator(activeMetric);
    const rows = ISLAND_ORDER.map((island) => {
      const subset = REGENCIES_DATA.filter((r) => r.islandGroup === island);
      const stats = computeRegionStats(subset, activeMetric, year);
      return {
        island,
        count: subset.length,
        sharePct: (subset.length / REGENCIES_DATA.length) * 100,
        median: stats.median,
        formatted: `${
          activeMetric === 'pdrb_per_kapita' ? 'Rp ' : ''
        }${formatMetricValue(stats.median, ind)}${
          activeMetric === 'pdrb_per_kapita' ? ' Jt' : ind.unit ? ` ${ind.unit}` : ''
        }`,
      };
    }).sort((a, b) => b.median - a.median);

    const maxMedian = Math.max(...rows.map((r) => r.median), 1);
    return rows.map((r) => ({
      ...r,
      barPct: Math.max(8, (r.median / maxMedian) * 100),
    }));
  }, [activeMetric, year]);

  // Atlas 38-Province Choropleth data (for Tab 2)
  const atlasData = useMemo(() => {
    const ind = getIndicator(activeMetric);
    const stats = computeRegionStats(PROVINCES_DATA, activeMetric, year);
    const selectedSet = new Set(selectedIslands);
    const fillByProvinceCode: Record<string, string> = {};
    const metricByProvinceCode: Record<string, VectorProvinceTooltipMeta> = {};
    const highlightedCodes: string[] = [];

    for (const p of PROVINCES_DATA) {
      const val = getMetricValue(p, activeMetric, year);
      const t =
        stats.max > stats.min ? (val - stats.min) / (stats.max - stats.min) : 0.5;
      const inSelection = selectedSet.size === 0 || selectedSet.has(p.islandGroup);
      fillByProvinceCode[p.bpsCode] = inSelection
        ? interpolateEditorialRamp(t, okabeIto, ind.polarity === 'lower-is-better')
        : '#EAE7E0';
      if (selectedSet.size > 0 && selectedSet.has(p.islandGroup)) {
        highlightedCodes.push(p.bpsCode);
      }
      const ranking = getRegionRanking(PROVINCES_DATA, p.bpsCode, activeMetric, year);
      metricByProvinceCode[p.bpsCode] = {
        formatted: `${formatMetricValue(val, ind)}${ind.unit ? ` ${ind.unit}` : ''}`,
        rank: ranking?.nationalRank,
        total: ranking?.nationalTotal,
      };
    }

    const rampStops = [0, 0.25, 0.5, 0.75, 1]
      .map((ratio) => `${interpolateEditorialRamp(ratio, okabeIto, ind.polarity === 'lower-is-better')} ${Math.round(ratio * 100)}%`)
      .join(', ');

    return {
      ind,
      stats,
      fillByProvinceCode,
      metricByProvinceCode,
      highlightedCodes,
      gradientCss: `linear-gradient(90deg, ${rampStops})`,
    };
  }, [activeMetric, okabeIto, selectedIslands, year]);

  // Main Time-Series Chart Points (bounded by brushStart..brushEnd)
  const chartModel = useMemo(() => {
    const ind = getIndicator(activeMetric);
    const allPts = kpis.yearlySeries.map((row) => ({
      year: row.year,
      value:
        activeMetric === 'pdrb_per_kapita'
          ? row.pdrbMedian
          : activeMetric === 'ipm'
            ? row.ipmMedian
            : row.kemiskinanMedian,
      isProjected: row.year > BASELINE_HISTORICAL_YEAR,
    }));

    const start = Math.max(0, Math.min(brushStart, allPts.length - 2));
    const end = Math.max(start + 1, Math.min(brushEnd, allPts.length - 1));
    const visible = allPts.slice(start, end + 1);

    const vals = visible.map((p) => p.value);
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const pad = Math.max((rawMax - rawMin) * 0.18, rawMin * 0.04, 0.5);
    const yMin = Math.max(0, rawMin - pad);
    const yMax = rawMax + pad;

    return { ind, allPts, visible, start, end, yMin, yMax };
  }, [kpis.yearlySeries, activeMetric, brushStart, brushEnd]);

  // Registry Table rows (search + island cross-filter + status filter + sort)
  const registryRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const mapped = activeRegencies.map((r) => ({
      record: r,
      pdrb: getMetricValue(r, 'pdrb_per_kapita', year),
      ipm: getMetricValue(r, 'ipm', year),
      kemiskinan: getMetricValue(r, 'kemiskinan', year),
      quadrant: quadrantByCode.get(r.bpsCode) ?? 'LL',
    }));

    const filtered = mapped.filter((row) => {
      if (statusFilter !== 'ALL' && row.quadrant !== statusFilter) return false;
      if (!q) return true;
      return (
        row.record.name.toLowerCase().includes(q) ||
        row.record.bpsCode.includes(q) ||
        row.record.provinceName.toLowerCase().includes(q) ||
        row.record.islandGroup.toLowerCase().includes(q)
      );
    });

    filtered.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'bpsCode':
          cmp = a.record.bpsCode.localeCompare(b.record.bpsCode);
          break;
        case 'name':
          cmp = a.record.name.localeCompare(b.record.name);
          break;
        case 'islandGroup':
          cmp = a.record.islandGroup.localeCompare(b.record.islandGroup);
          break;
        case 'pdrb':
          cmp = a.pdrb - b.pdrb;
          break;
        case 'ipm':
          cmp = a.ipm - b.ipm;
          break;
        case 'kemiskinan':
          cmp = a.kemiskinan - b.kemiskinan;
          break;
        case 'quadrant':
          cmp = a.quadrant.localeCompare(b.quadrant);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return filtered;
  }, [activeRegencies, searchQuery, statusFilter, sortKey, sortDir, year, quadrantByCode]);

  const totalPages = Math.max(1, Math.ceil(registryRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = registryRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'bpsCode' || key === 'islandGroup' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const toggleCheck = (code: string) => {
    setCheckedCodes((prev) => {
      const exists = prev.includes(code);
      if (exists) {
        return prev.filter((c) => c !== code);
      }
      setSelectedTrendCode(code);
      return prev.length < 6 ? [...prev, code] : prev;
    });
  };

  const bpsSource = useBpsSyncStore((s) => s.source);
  const bpsCached = useBpsSyncStore((s) => s.cached);
  const bpsFetchedAt = useBpsSyncStore((s) => s.fetchedAt);

  const selectedRegionRecords = useMemo(() => {
    if (checkedCodes.length === 0) return [];
    const codeSet = new Set(checkedCodes);
    return REGENCIES_DATA.filter((r) => codeSet.has(r.bpsCode));
  }, [checkedCodes]);

  const handleExportCsv = () => {
    const syncMeta = {
      source: bpsSource,
      cached: bpsCached,
      fetchedAt: bpsFetchedAt,
    };

    if (selectedRegionRecords.length === 1) {
      const target = selectedRegionRecords[0];
      const csv = buildRegionBpsCsv(target, syncMeta);
      triggerCsvDownload(csv, buildRegionCsvFilename(target));
      return;
    }

    if (selectedRegionRecords.length > 1) {
      const csv = buildRegionBpsCsv(selectedRegionRecords, syncMeta);
      triggerCsvDownload(
        csv,
        `bps-dataset-${selectedRegionRecords.length}-wilayah-2022-2030.csv`,
      );
      return;
    }

    const csv = buildRegistrySnapshotCsv(
      registryRows.map((r) => r.record),
      year,
      syncMeta,
    );
    triggerCsvDownload(csv, `bps-dataset-nusantara-${year}.csv`);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="inline h-3 w-3 opacity-45" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="inline h-3 w-3" />
    ) : (
      <ArrowDown className="inline h-3 w-3" />
    );
  };

  // Chart SVG coordinates
  const CHART_W = 740;
  const CHART_H = 232;
  const PAD_L = 56;
  const PAD_R = 18;
  const PAD_T = 16;
  const PAD_B = 28;
  const PLOT_W = CHART_W - PAD_L - PAD_R;
  const PLOT_H = CHART_H - PAD_T - PAD_B;

  const yTicks = [0, 0.33, 0.66, 1].map((f) => {
    const val = chartModel.yMin + (chartModel.yMax - chartModel.yMin) * f;
    const y = PAD_T + PLOT_H - f * PLOT_H;
    return { val, y };
  });

  const plottedPts = chartModel.visible.map((pt, i) => {
    const x =
      PAD_L +
      (chartModel.visible.length > 1 ? (i / (chartModel.visible.length - 1)) * PLOT_W : PLOT_W / 2);
    const ratio =
      chartModel.yMax > chartModel.yMin
        ? (pt.value - chartModel.yMin) / (chartModel.yMax - chartModel.yMin)
        : 0.5;
    const y = PAD_T + PLOT_H - ratio * PLOT_H;
    return { ...pt, x, y };
  });

  const linePath = plottedPts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  const hoveredChartPt =
    hoverIdx !== null && plottedPts[hoverIdx] ? plottedPts[hoverIdx] : null;

  return (
    <div data-testid="overview-page" className="min-h-[100dvh] w-full bg-[#F7F6F3] text-[#111111]">
      <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
        {/* TOP MONOLITH HEADER BAR */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E4DF] pb-4">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-[#111111] sm:text-2xl">
              NUSANTARA PULSE{' '}
              <span className={`font-mono font-bold ${accentTextClass}`}>// 3D</span>
            </h1>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
              NATIONAL SPATIAL &amp; MACROECONOMIC INTELLIGENCE · 38 PROVINSI / 514 KAB-KOTA · BPS {year}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOkabeIto((v) => !v)}
              aria-pressed={okabeIto}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                okabeIto
                  ? 'border-[#0072B2] bg-[#0072B2] text-white'
                  : 'border-[#E5E4DF] bg-white text-[#111111] hover:border-[#111111]/40'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Okabe-Ito</span>
            </button>

            <Link
              to="/methodology"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111]/40"
            >
              <Info className="h-3.5 w-3.5 text-[#52525B]" />
              <span>Data &amp; Metodologi</span>
            </Link>

            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111]/40"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#52525B]" />
              <span>Reset Filter</span>
            </button>

            <button
              type="button"
              data-testid="overview-directors-cut-btn"
              onClick={() => useTelemetryStore.getState().startShowcaseMode('directors-cut')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#B8652B]/40 bg-[#B8652B] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#9A4E1C]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Director&apos;s Cut</span>
            </button>

            <Link
              to="/explorer"
              data-testid="cta-open-explorer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
            >
              <Globe2 className="h-3.5 w-3.5" />
              <span>Buka 3D Explorer</span>
            </Link>
          </div>
        </header>

        {/* ROW 1: 4 EXECUTIVE KPI CARDS WITH INLINE MONOLITH SPARKLINES */}
        <section
          aria-label="Indikator Utama Nasional"
          data-showcase-id="overview-kpi-grid"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {/* KPI 1 */}
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
            <div className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[#71717A]">
              MEDIAN PDRB / KAPITA
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="font-mono text-[22px] font-bold tracking-tight text-[#111111] tabular-nums xl:text-2xl">
                Rp {kpis.pdrbStats.median.toFixed(1)} Jt
              </div>
              <MiniSparkline values={kpis.yearlySeries.map((d) => d.pdrbMedian)} />
            </div>
            <div className="mt-4 inline-flex items-center rounded bg-[#F5F4F0] px-2 py-0.5 font-mono text-[10px] text-[#52525B] tabular-nums">
              — IQR {kpis.pdrbStats.q1.toFixed(1)}–{kpis.pdrbStats.q3.toFixed(1)} Jt ({year})
            </div>
          </div>

          {/* KPI 2 */}
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
            <div className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[#71717A]">
              MEDIAN IPM NASIONAL
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="font-mono text-[22px] font-bold tracking-tight text-[#111111] tabular-nums xl:text-2xl">
                {kpis.ipmStats.median.toFixed(2)}
              </div>
              <MiniSparkline values={kpis.yearlySeries.map((d) => d.ipmMedian)} />
            </div>
            <div className="mt-4 inline-flex items-center rounded bg-[#F5F4F0] px-2 py-0.5 font-mono text-[10px] text-[#52525B] tabular-nums">
              — {activeRegencies.length} kab/kota · {year} baseline
            </div>
          </div>

          {/* KPI 3 */}
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
            <div className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[#71717A]">
              DISPARITAS P90 / P10
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="font-mono text-[22px] font-bold tracking-tight text-[#111111] tabular-nums xl:text-2xl">
                {kpis.p90OverP10.toFixed(2)}×
              </div>
              <MiniSparkline values={kpis.yearlySeries.map((d) => d.disparity)} />
            </div>
            <div className="mt-4 inline-flex items-center rounded bg-[#F5F4F0] px-2 py-0.5 font-mono text-[10px] text-[#52525B] tabular-nums">
              — P90 {kpis.p90.toFixed(1)} vs P10 {kpis.p10.toFixed(1)} Jt
            </div>
          </div>

          {/* KPI 4 */}
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
            <div className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[#71717A]">
              KORELASI PDRB ↔ IPM
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[22px] font-bold tracking-tight text-[#111111] tabular-nums xl:text-2xl">
                  r = {kpis.corr.pearsonR.toFixed(2)}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-[#71717A] tabular-nums">
                  Spearman ρ = {kpis.corr.spearmanRho.toFixed(2)} (N={kpis.corr.n})
                </div>
              </div>
              <MiniSparkline values={kpis.yearlySeries.map((d) => d.pearsonR)} />
            </div>
            <div className="mt-2.5 inline-flex items-center rounded bg-[#F5F4F0] px-2 py-0.5 font-mono text-[10px] text-[#52525B]">
              — cross-sectional {year}
            </div>
          </div>
        </section>

        {/* ROW 2: ASYMMETRIC 8/4 ANALYTICAL STAGE (TIME-SERIES + ATLAS | ISLAND CROSS-FILTER) */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT (8 COLS): PRIMARY TIME-SERIES / ATLAS STAGE */}
          <div className="flex flex-col justify-between rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)] lg:col-span-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm font-semibold text-[#111111]">
                  {stageTab === 'timeseries'
                    ? `Time-Series ${chartModel.ind.shortLabel}`
                    : `Atlas Choropleth 38 Provinsi · ${chartModel.ind.shortLabel}`}
                </h2>
                <span className="rounded bg-[#F5F4F0] px-2 py-0.5 font-mono text-[10px] text-[#71717A] tabular-nums">
                  {stageTab === 'timeseries'
                    ? `${chartModel.visible[0]?.year}–${chartModel.visible[chartModel.visible.length - 1]?.year}`
                    : selectedIslands.length === 0
                      ? 'Semua 38 Prov'
                      : `${selectedIslands.length} Pulau`}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {/* Metric switcher */}
                <div className="flex items-center rounded-md border border-[#E5E4DF] bg-[#F7F6F3] p-0.5">
                  {(
                    [
                      { id: 'pdrb_per_kapita', label: 'PDRB' },
                      { id: 'ipm', label: 'IPM' },
                      { id: 'kemiskinan', label: 'Kemiskinan' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveMetric(m.id)}
                      className={`rounded px-2 py-1 font-mono text-[11px] transition-colors ${
                        activeMetric === m.id
                          ? 'bg-white font-semibold text-[#111111] shadow-xs'
                          : 'text-[#71717A] hover:text-[#111111]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Horizon / View Mode Buttons matching Monolith 14D | 30D | 60D | 90D FULL | Reset */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => applyHorizon('hist')}
                    className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                      stageTab === 'timeseries' && horizon === 'hist'
                        ? 'border-[#111111] bg-[#111111] font-semibold text-white'
                        : 'border-[#E5E4DF] bg-white text-[#3F3F46] hover:border-[#111111]/40'
                    }`}
                  >
                    22–25
                  </button>
                  <button
                    type="button"
                    onClick={() => applyHorizon('proj')}
                    className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                      stageTab === 'timeseries' && horizon === 'proj'
                        ? 'border-[#111111] bg-[#111111] font-semibold text-white'
                        : 'border-[#E5E4DF] bg-white text-[#3F3F46] hover:border-[#111111]/40'
                    }`}
                  >
                    25–30
                  </button>
                  <button
                    type="button"
                    onClick={() => applyHorizon('full')}
                    className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                      stageTab === 'timeseries' && horizon === 'full'
                        ? 'border-[#111111] bg-[#111111] font-semibold text-white'
                        : 'border-[#E5E4DF] bg-white text-[#3F3F46] hover:border-[#111111]/40'
                    }`}
                  >
                    PENUH 9Y
                  </button>
                  <button
                    type="button"
                    onClick={() => setStageTab((t) => (t === 'atlas' ? 'timeseries' : 'atlas'))}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                      stageTab === 'atlas'
                        ? 'border-[#111111] bg-[#111111] font-semibold text-white'
                        : 'border-[#E5E4DF] bg-white text-[#3F3F46] hover:border-[#111111]/40'
                    }`}
                  >
                    {stageTab === 'atlas' ? (
                      <>
                        <TrendingUp className="h-3 w-3" />
                        <span>Grafik</span>
                      </>
                    ) : (
                      <>
                        <MapIcon className="h-3 w-3" />
                        <span>Peta Atlas</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {stageTab === 'timeseries' ? (
              <div className="space-y-4">
                {/* CRISP MONOLITH LINE CHART */}
                <div className="relative w-full">
                  <svg
                    viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                    className="h-[235px] w-full overflow-visible sm:h-[260px]"
                    onMouseLeave={() => setHoverIdx(null)}
                  >
                    {/* Horizontal Hairline Gridlines */}
                    {yTicks.map((tick, idx) => (
                      <g key={idx}>
                        <line
                          x1={PAD_L}
                          y1={tick.y}
                          x2={CHART_W - PAD_R}
                          y2={tick.y}
                          stroke="#ECEAE4"
                          strokeWidth={1}
                        />
                        <text
                          x={PAD_L - 10}
                          y={tick.y + 3.5}
                          textAnchor="end"
                          fill="#71717A"
                          fontSize={10}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {activeMetric === 'pdrb_per_kapita'
                            ? `${tick.val.toFixed(0)} Jt`
                            : activeMetric === 'kemiskinan'
                              ? `${tick.val.toFixed(1)}%`
                              : tick.val.toFixed(1)}
                        </text>
                      </g>
                    ))}

                    {/* Projection divider marker at 2025 */}
                    {plottedPts.some((p) => p.year === BASELINE_HISTORICAL_YEAR) &&
                      plottedPts.some((p) => p.isProjected) && (() => {
                        const split = plottedPts.find((p) => p.year === BASELINE_HISTORICAL_YEAR)!;
                        return (
                          <g>
                            <line
                              x1={split.x}
                              y1={PAD_T}
                              x2={split.x}
                              y2={PAD_T + PLOT_H}
                              stroke={accentHex}
                              strokeOpacity={0.45}
                              strokeDasharray="3 3"
                              strokeWidth={1}
                            />
                            <text
                              x={split.x + 5}
                              y={PAD_T + 10}
                              fill={accentHex}
                              fontSize={9}
                              fontFamily="JetBrains Mono, monospace"
                            >
                              PROYEKSI →
                            </text>
                          </g>
                        );
                      })()}

                    {/* Crisp Obsidian Trajectory Line */}
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#111111"
                      strokeWidth={1.75}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Subtle nodes & interactive hover hit bands */}
                    {plottedPts.map((pt, idx) => {
                      const isHovered = hoverIdx === idx;
                      const bandW =
                        plottedPts.length > 1 ? PLOT_W / (plottedPts.length - 1) : PLOT_W;
                      return (
                        <g key={pt.year}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isHovered ? 4.5 : 2.5}
                            fill={isHovered ? accentHex : '#111111'}
                            stroke="#FFFFFF"
                            strokeWidth={1.5}
                          />
                          <text
                            x={pt.x}
                            y={CHART_H - 6}
                            textAnchor="middle"
                            fill={isHovered ? '#111111' : '#71717A'}
                            fontWeight={isHovered ? 600 : 400}
                            fontSize={10}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {pt.year}
                          </text>
                          <rect
                            x={pt.x - bandW / 2}
                            y={PAD_T}
                            width={bandW}
                            height={PLOT_H + PAD_B}
                            fill="transparent"
                            className="cursor-crosshair"
                            onMouseEnter={() => setHoverIdx(idx)}
                          />
                        </g>
                      );
                    })}

                    {/* Hover crosshair + editorial tooltip */}
                    {hoveredChartPt && (
                      <g pointerEvents="none">
                        <line
                          x1={hoveredChartPt.x}
                          y1={PAD_T}
                          x2={hoveredChartPt.x}
                          y2={PAD_T + PLOT_H}
                          stroke="#111111"
                          strokeOpacity={0.22}
                          strokeDasharray="2 2"
                        />
                        <g
                          transform={`translate(${Math.min(
                            Math.max(hoveredChartPt.x - 62, PAD_L),
                            CHART_W - 140,
                          )}, ${Math.max(PAD_T, hoveredChartPt.y - 46)})`}
                        >
                          <rect
                            width={126}
                            height={36}
                            rx={6}
                            fill="#FFFFFF"
                            stroke="#111111"
                            strokeWidth={1}
                          />
                          <text
                            x={9}
                            y={14}
                            fill="#71717A"
                            fontSize={9}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {hoveredChartPt.year}{' '}
                            {hoveredChartPt.isProjected ? '· PROYEKSI' : '· HISTORIS'}
                          </text>
                          <text
                            x={9}
                            y={28}
                            fill="#111111"
                            fontSize={11}
                            fontWeight={700}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {activeMetric === 'pdrb_per_kapita' ? 'Rp ' : ''}
                            {formatMetricValue(hoveredChartPt.value, chartModel.ind)}
                            {activeMetric === 'pdrb_per_kapita'
                              ? ' Jt'
                              : chartModel.ind.unit
                                ? ` ${chartModel.ind.unit}`
                                : ''}
                          </text>
                        </g>
                      </g>
                    )}
                  </svg>
                </div>

                {/* MONOLITH TERRACOTTA RANGE BRUSH SCRUBBER */}
                <div className="px-2 sm:pl-12 sm:pr-4">
                  <div className="relative h-9 w-full overflow-hidden rounded border border-[#E5E4DF] bg-[#FAF9F6]">
                    {/* Miniature overview polyline */}
                    <svg viewBox="0 0 600 36" preserveAspectRatio="none" className="h-full w-full">
                      {(() => {
                        const vals = chartModel.allPts.map((p) => p.value);
                        const lo = Math.min(...vals);
                        const hi = Math.max(...vals);
                        const span = hi - lo || 1;
                        const pts = chartModel.allPts
                          .map((p, i) => {
                            const x = (i / (chartModel.allPts.length - 1)) * 600;
                            const y = 30 - ((p.value - lo) / span) * 22;
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                          })
                          .join(' ');
                        return (
                          <polyline
                            fill="none"
                            stroke="#71717A"
                            strokeOpacity={0.75}
                            strokeWidth={1.2}
                            points={pts}
                          />
                        );
                      })()}
                    </svg>

                    {/* Highlighted Brush Window */}
                    <div
                      className="pointer-events-none absolute inset-y-0 border-x-2"
                      style={{
                        left: `${(chartModel.start / (chartModel.allPts.length - 1)) * 100}%`,
                        right: `${100 - (chartModel.end / (chartModel.allPts.length - 1)) * 100}%`,
                        backgroundColor: accentSoftBg,
                        borderColor: accentHex,
                      }}
                    >
                      <span
                        className="absolute -left-[5px] top-1/2 h-4 w-2 -translate-y-1/2 rounded-xs border bg-white"
                        style={{ borderColor: accentHex }}
                      />
                      <span
                        className="absolute -right-[5px] top-1/2 h-4 w-2 -translate-y-1/2 rounded-xs border bg-white"
                        style={{ borderColor: accentHex }}
                      />
                    </div>

                    {/* Interactive click segments to scrub range */}
                    <div className="absolute inset-0 grid grid-cols-9">
                      {AVAILABLE_YEARS.map((yr, idx) => (
                        <button
                          key={yr}
                          type="button"
                          title={`Fokus rentang hingga ${yr}`}
                          onClick={() => {
                            if (idx <= brushStart) {
                              setBrushStart(Math.max(0, idx));
                            } else if (idx >= brushEnd) {
                              setBrushEnd(Math.min(AVAILABLE_YEARS.length - 1, idx));
                            } else if (idx - brushStart < brushEnd - idx) {
                              setBrushStart(idx);
                            } else {
                              setBrushEnd(idx);
                            }
                          }}
                          className="h-full w-full cursor-pointer bg-transparent"
                          aria-label={`Atur batas tahun ${yr}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* LIGHT-MODE EDITORIAL 38-PROVINCE VECTOR ATLAS STAGE */
              <div className="overflow-hidden rounded-lg border border-[#E5E4DF] bg-[#FAF9F6]">
                <VectorIndonesiaMap
                  theme="light"
                  fillByProvinceCode={atlasData.fillByProvinceCode}
                  metricByProvinceCode={atlasData.metricByProvinceCode}
                  metricLabel={atlasData.ind.shortLabel}
                  highlightedCodes={atlasData.highlightedCodes}
                  beacons={HERO_BEACONS}
                  showCorridors={true}
                  onProvinceClick={(provCode) => handleSelectTrendRegion(provCode, true)}
                  onBeaconClick={(code) => handleSelectTrendRegion(code, true)}
                  className="aspect-[920/360] w-full"
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E4DF] bg-white px-3.5 py-2 font-mono text-[10px] text-[#52525B] tabular-nums">
                  <div className="flex min-w-[200px] flex-1 items-center gap-2">
                    <span>{formatMetricValue(atlasData.stats.min, atlasData.ind)}</span>
                    <div
                      className="h-2 flex-1 rounded-full border border-[#E5E4DF]"
                      style={{ background: atlasData.gradientCss }}
                    />
                    <span>
                      {formatMetricValue(atlasData.stats.max, atlasData.ind)} {atlasData.ind.unit}
                    </span>
                  </div>
                  <span>
                    Median Nasional:{' '}
                    <strong className="text-[#111111]">
                      {formatMetricValue(atlasData.stats.median, atlasData.ind)}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT (4 COLS): KORIDOR KEPULAUAN CROSS-FILTER (Monolith Acquisition Channels) */}
          <div
            data-showcase-id="overview-island-filter"
            className="flex flex-col justify-between rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)] lg:col-span-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#111111]">
                    Koridor Kepulauan
                  </h2>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    Klik 1+ kepulauan untuk cross-filter
                  </p>
                </div>
                <span className="rounded bg-[#F5F4F0] px-2 py-0.5 font-mono text-[10px] text-[#71717A] tabular-nums">
                  {selectedIslands.length === 0
                    ? `All ${REGENCIES_DATA.length}`
                    : `${selectedIslands.length} aktif`}
                </span>
              </div>

              <div className="mt-5 space-y-4">
                {islandChannels.map((item) => {
                  const isSelected = selectedIslands.includes(item.island);
                  const dimmed = selectedIslands.length > 0 && !isSelected;
                  return (
                    <button
                      key={item.island}
                      type="button"
                      data-showcase-id={
                        item.island === 'Sulawesi' ? 'overview-island-sulawesi' : undefined
                      }
                      onClick={() => toggleIsland(item.island)}
                      aria-pressed={isSelected}
                      className={`group block w-full text-left transition-opacity ${
                        dimmed ? 'opacity-40 hover:opacity-75' : 'opacity-100'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-medium text-[#111111] group-hover:underline">
                          {item.island}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#111111] tabular-nums">
                          {item.formatted}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-xs bg-[#F2F0EB]">
                        <div
                          className="h-full rounded-xs transition-all duration-300"
                          style={{
                            width: `${item.barPct}%`,
                            backgroundColor: accentHex,
                          }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#71717A] tabular-nums">
                        <span>{item.count} kab/kota</span>
                        <span>{Math.round(item.sharePct)}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedIslands.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIslands([])}
                className="mt-4 w-full rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] py-1.5 font-mono text-[11px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
              >
                Tampilkan Semua 6 Kepulauan
              </button>
            )}
          </div>
        </section>

        {/* ROW 2.25: ECHARTS TEMPORAL TRENDS FOR SELECTED PROVINCE OR REGION (PDRB & HDI) */}
        <RegionalTemporalTrendsChart
          selectedCode={selectedTrendCode}
          onSelectCode={setSelectedTrendCode}
          okabeIto={okabeIto}
        />

        {/* ROW 2.5: PETA MASALAH NASIONAL (v2.5 STRUCTURAL ARCHETYPE RADAR) */}
        <NationalProblemRadar year={year} />

        {/* ROW 2.75: STUDIO INTERAKTIF ENTRY BANNER (v3.0 PUBLIC ENGAGEMENT SUITE) */}
        <InteractiveSuiteBanner />

        {/* ROW 3: REGISTRI TELEMETRI WILAYAH (Monolith Transaction Registry) */}
        <section
          aria-label="Registri Telemetri Wilayah"
          className="rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
        >
          {/* Registry Toolbar */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-sm font-semibold text-[#111111]">
                Registri Telemetri Wilayah
              </h2>
              <span className="rounded bg-[#F5F4F0] px-2 py-0.5 font-mono text-[11px] text-[#71717A] tabular-nums">
                {registryRows.length} / {REGENCIES_DATA.length} wilayah
              </span>
              {checkedCodes.length >= 2 && (
                <button
                  type="button"
                  onClick={() => navigate(`/compare?codes=${checkedCodes.join(',')}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-2.5 py-1 font-mono text-[11px] font-medium text-white hover:bg-[#27272A]"
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  <span>Bandingkan ({checkedCodes.length})</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari BPS, wilayah, provinsi..."
                  aria-label="Cari di registri wilayah"
                  className="h-9 w-[210px] rounded-lg border border-[#E5E4DF] bg-white pl-8 pr-3 text-xs text-[#111111] placeholder:text-[#A1A1AA] focus:border-[#111111] focus:outline-none sm:w-[240px]"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'ALL' | QuadrantType);
                  setPage(1);
                }}
                aria-label="Filter status kuadran"
                className="h-9 rounded-lg border border-[#E5E4DF] bg-white px-2.5 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
              >
                <option value="ALL">Status: Semua</option>
                <option value="HH">Maju (HH)</option>
                <option value="HL">Paradoks (HL)</option>
                <option value="LH">Tangguh (LH)</option>
                <option value="LL">Afirmasi (LL)</option>
              </select>

              <button
                type="button"
                data-testid="dashboard-download-csv-btn"
                onClick={handleExportCsv}
                title={
                  selectedRegionRecords.length === 1
                    ? `Unduh dataset BPS 2022–2030 untuk ${selectedRegionRecords[0].name}`
                    : selectedRegionRecords.length > 1
                      ? `Unduh dataset BPS 2022–2030 untuk ${selectedRegionRecords.length} wilayah terpilih`
                      : `Unduh dataset BPS (${registryRows.length} wilayah)`
                }
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                  selectedRegionRecords.length > 0
                    ? 'border-[#111111] bg-[#111111] text-white hover:bg-[#27272A]'
                    : 'border-[#E5E4DF] bg-white text-[#111111] hover:border-[#111111]'
                }`}
              >
                <Download
                  className={`h-3.5 w-3.5 ${
                    selectedRegionRecords.length > 0 ? 'text-white' : 'text-[#52525B]'
                  }`}
                />
                <span>
                  {selectedRegionRecords.length === 1
                    ? `Download CSV (${selectedRegionRecords[0].name})`
                    : selectedRegionRecords.length > 1
                      ? `Download CSV (${selectedRegionRecords.length} Dipilih)`
                      : `Download CSV (${registryRows.length})`}
                </span>
              </button>
            </div>
          </div>

          {/* Crisp Editorial Data Table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-y border-[#E5E4DF] font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                  <th className="w-9 py-2.5 pl-2 pr-1">
                    <span className="sr-only">Pilih</span>
                  </th>
                  <th className="px-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleSort('bpsCode')}
                      className={`inline-flex items-center gap-1 uppercase ${
                        sortKey === 'bpsCode' ? accentTextClass : 'hover:text-[#111111]'
                      }`}
                    >
                      BPS ID {renderSortIcon('bpsCode')}
                    </button>
                  </th>
                  <th className="px-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleSort('name')}
                      className={`inline-flex items-center gap-1 uppercase ${
                        sortKey === 'name' ? accentTextClass : 'hover:text-[#111111]'
                      }`}
                    >
                      WILAYAH {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="px-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleSort('islandGroup')}
                      className={`inline-flex items-center gap-1 uppercase ${
                        sortKey === 'islandGroup' ? accentTextClass : 'hover:text-[#111111]'
                      }`}
                    >
                      KEPULAUAN {renderSortIcon('islandGroup')}
                    </button>
                  </th>
                  <th className="px-2 py-2.5">PROVINSI</th>
                  <th className="px-2 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('pdrb')}
                      className={`inline-flex items-center gap-1 uppercase ${
                        sortKey === 'pdrb' ? accentTextClass : 'hover:text-[#111111]'
                      }`}
                    >
                      PDRB (JT) {renderSortIcon('pdrb')}
                    </button>
                  </th>
                  <th className="px-2 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('ipm')}
                      className={`inline-flex items-center gap-1 uppercase ${
                        sortKey === 'ipm' ? accentTextClass : 'hover:text-[#111111]'
                      }`}
                    >
                      IPM {renderSortIcon('ipm')}
                    </button>
                  </th>
                  <th className="px-2 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('kemiskinan')}
                      className={`inline-flex items-center gap-1 uppercase ${
                        sortKey === 'kemiskinan' ? accentTextClass : 'hover:text-[#111111]'
                      }`}
                    >
                      MISKIN % {renderSortIcon('kemiskinan')}
                    </button>
                  </th>
                  <th className="px-2 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('quadrant')}
                      className={`inline-flex items-center gap-1 uppercase ${
                        sortKey === 'quadrant' ? accentTextClass : 'hover:text-[#111111]'
                      }`}
                    >
                      STATUS {renderSortIcon('quadrant')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-xs text-[#71717A]">
                      Tidak ada wilayah yang cocok dengan filter saat ini.
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row) => {
                    const qm = QUADRANT_META[row.quadrant];
                    const isChecked = checkedCodes.includes(row.record.bpsCode);
                    const highPoverty = row.kemiskinan >= 15;
                    return (
                      <tr
                        key={row.record.bpsCode}
                        className="transition-colors hover:bg-[#FAF9F6]"
                      >
                        <td className="py-2.5 pl-2 pr-1">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleCheck(row.record.bpsCode)}
                            aria-label={`Pilih ${row.record.name}`}
                            className="h-3.5 w-3.5 rounded border-[#D4D1C9] accent-[#111111]"
                          />
                        </td>
                        <td className="px-2 py-2.5 font-mono text-[11px] font-bold text-[#111111] tabular-nums">
                          BPS-{row.record.bpsCode}
                        </td>
                        <td className="px-2 py-2.5 font-medium text-[#111111]">
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              to={`/region/${row.record.bpsCode}`}
                              className="hover:underline"
                            >
                              {row.record.name}
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleSelectTrendRegion(row.record.bpsCode, true)}
                              aria-label={`Lihat tren PDRB dan HDI ${row.record.name}`}
                              className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                                selectedTrendCode === row.record.bpsCode
                                  ? 'border-[#111111] bg-[#111111] text-white'
                                  : 'border-[#E5E4DF] bg-[#FAF9F6] text-[#52525B] hover:border-[#111111] hover:text-[#111111]'
                              }`}
                            >
                              Tren
                            </button>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 text-[#52525B]">{row.record.islandGroup}</td>
                        <td className="px-2 py-2.5 text-[#71717A]">{row.record.provinceName}</td>
                        <td className="px-2 py-2.5 text-right font-mono font-medium text-[#111111] tabular-nums">
                          Rp {row.pdrb.toFixed(1)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-[#3F3F46] tabular-nums">
                          {row.ipm.toFixed(2)}
                        </td>
                        <td
                          className={`px-2 py-2.5 text-right font-mono font-semibold tabular-nums ${
                            highPoverty
                              ? okabeIto
                                ? 'text-[#D55E00]'
                                : 'text-[#DC2626]'
                              : 'text-[#111111]'
                          }`}
                        >
                          {row.kemiskinan.toFixed(1)} %
                        </td>
                        <td className="px-2 py-2.5 text-right">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                              okabeIto
                                ? `${qm.okabeBg} ${qm.okabeText}`
                                : `${qm.bg} ${qm.text}`
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                okabeIto ? qm.okabeDot : qm.dot
                              }`}
                            />
                            {qm.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="mt-4 flex items-center justify-between border-t border-[#EFECE6] pt-3.5 text-xs">
            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
              Halaman {safePage} dari {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default OverviewPage;
