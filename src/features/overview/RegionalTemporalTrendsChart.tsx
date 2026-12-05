import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Camera, MapPin, TrendingUp, X } from 'lucide-react';
import { PROVINCES_DATA } from '../../data/provincesSeed';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import {
  BASELINE_HISTORICAL_YEAR,
  formatMetricValue,
  getIndicator,
} from '../../data/indicators';
import {
  buildRegionalTemporalSeries,
  buildTemporalEChartsOption,
  type RegionalTemporalSeries,
  type TemporalHorizon,
  type TemporalMetricMode,
} from '../../engine/temporalTrendsEngine';
import { useEChartsInstance } from '../../hooks/useEChartsInstance';
import type { IslandGroup, RegionRecord, SpatialLevel } from '../../types/telemetry';
import { ExportStudioModal } from '../../components/ui/ExportStudioModal';
import { useShowcaseAction } from '../../utils/showcaseBridge';

const ISLAND_ORDER: IslandGroup[] = [
  'Jawa',
  'Sumatera',
  'Kalimantan',
  'Sulawesi',
  'Bali-Nusra',
  'Maluku-Papua',
];

const QUICK_PROVINCES: Array<{ code: string; label: string }> = [
  { code: '3100', label: 'DKI Jakarta' },
  { code: '3400', label: 'DI Yogyakarta' },
  { code: '7200', label: 'Sulawesi Tengah' },
  { code: '6400', label: 'Kalimantan Timur' },
  { code: '9500', label: 'Papua Pegunungan' },
];

const QUICK_REGENCIES: Array<{ code: string; label: string }> = [
  { code: '7206', label: 'Kab. Morowali' },
  { code: '3171', label: 'Jakarta Pusat' },
  { code: '6471', label: 'Kota Balikpapan' },
  { code: '3471', label: 'Kota Yogyakarta' },
  { code: '9524', label: 'Kab. Nduga' },
];

interface TemporalEChartsCanvasProps {
  data: RegionalTemporalSeries;
  mode: TemporalMetricMode;
  showNationalMedian: boolean;
  okabeIto: boolean;
  onRegisterExporter: (fn: (() => string) | null) => void;
}

/**
 * Dedicated ECharts canvas wrapper so mounting/unmounting across Empty <-> Populated states
 * cleanly initializes and disposes the ECharts instance without stale container refs.
 */
function TemporalEChartsCanvas({
  data,
  mode,
  showNationalMedian,
  okabeIto,
  onRegisterExporter,
}: TemporalEChartsCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useEChartsInstance(containerRef);

  useEffect(() => {
    const chart = chartInstanceRef.current;
    if (!chart || chart.isDisposed()) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const option = buildTemporalEChartsOption(data, {
      mode,
      showNationalMedian,
      okabeIto,
      reducedMotion,
    });
    chart.setOption(option, true);
  }, [chartInstanceRef, data, mode, showNationalMedian, okabeIto]);

  useShowcaseAction((event) => {
    if (event.type !== 'overview:sweep-trend-year') return;
    const chart = chartInstanceRef.current;
    if (!chart || chart.isDisposed() || data.years.length === 0) return;
    const idx = Math.max(0, Math.min(data.years.length - 1, event.yearIndex));
    window.requestAnimationFrame(() => {
      if (chart.isDisposed()) return;
      chart.dispatchAction({
        type: 'showTip',
        seriesIndex: 0,
        dataIndex: idx,
      });
    });
  });

  useEffect(() => {
    onRegisterExporter(() => {
      const chart = chartInstanceRef.current;
      if (!chart || chart.isDisposed()) return '';
      return chart.getDataURL({
        type: 'png',
        pixelRatio: 2,
        backgroundColor: '#FFFFFF',
      });
    });
    return () => onRegisterExporter(null);
  }, [chartInstanceRef, onRegisterExporter]);

  return (
    <div
      ref={containerRef}
      data-testid="temporal-trends-canvas"
      role="img"
      aria-label={`Grafik ECharts tren temporal PDRB dan HDI (IPM) untuk ${data.record.name} periode ${data.years[0]} hingga ${data.years[data.years.length - 1]}`}
      className="h-[310px] w-full sm:h-[340px]"
    />
  );
}

export interface RegionalTemporalTrendsChartProps {
  selectedCode: string | null;
  onSelectCode: (code: string | null) => void;
  okabeIto: boolean;
}

export function RegionalTemporalTrendsChart({
  selectedCode,
  onSelectCode,
  okabeIto,
}: RegionalTemporalTrendsChartProps) {
  const [browseLevel, setBrowseLevel] = useState<SpatialLevel>('province');
  const [mode, setMode] = useState<TemporalMetricMode>('combined');
  const [horizon, setHorizon] = useState<TemporalHorizon>('full');
  const [showNationalMedian, setShowNationalMedian] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportDataUrl, setExportDataUrl] = useState('');

  const exporterRef = useRef<(() => string) | null>(null);

  // Resolve selected record across both 38 provinces and 514 regencies
  const selectedRecord: RegionRecord | null = useMemo(() => {
    if (!selectedCode) return null;
    return (
      PROVINCES_DATA.find((p) => p.bpsCode === selectedCode) ??
      REGENCIES_DATA.find((r) => r.bpsCode === selectedCode) ??
      null
    );
  }, [selectedCode]);

  // Keep browseLevel synchronized when parent dashboard selects a province or regency
  useEffect(() => {
    if (selectedRecord) {
      setBrowseLevel(selectedRecord.level);
    }
  }, [selectedRecord]);

  const activeLevel: SpatialLevel = selectedRecord ? selectedRecord.level : browseLevel;

  const groupedProvinces = useMemo(() => {
    return ISLAND_ORDER.map((island) => ({
      group: island,
      items: PROVINCES_DATA.filter((p) => p.islandGroup === island).sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    })).filter((g) => g.items.length > 0);
  }, []);

  const groupedRegencies = useMemo(() => {
    const byProv = new Map<string, RegionRecord[]>();
    for (const r of REGENCIES_DATA) {
      const list = byProv.get(r.provinceName) ?? [];
      list.push(r);
      byProv.set(r.provinceName, list);
    }
    return Array.from(byProv.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([provinceName, items]) => ({
        group: provinceName,
        items: items.sort((a, b) => a.name.localeCompare(b.name)),
      }));
  }, []);

  const temporalData = useMemo(() => {
    if (!selectedRecord) return null;
    const peerUniverse =
      selectedRecord.level === 'province' ? PROVINCES_DATA : REGENCIES_DATA;
    return buildRegionalTemporalSeries(selectedRecord, peerUniverse, horizon);
  }, [selectedRecord, horizon]);

  const pdrbInd = getIndicator('pdrb_per_kapita');
  const ipmInd = getIndicator('ipm');
  const pdrbColorClass = okabeIto ? 'text-[#D55E00]' : 'text-[#B8652B]';
  const ipmColorClass = okabeIto ? 'text-[#0072B2]' : 'text-[#0F766E]';

  const handleSwitchLevel = (nextLevel: SpatialLevel) => {
    setBrowseLevel(nextLevel);
    if (selectedRecord && selectedRecord.level !== nextLevel) {
      onSelectCode(nextLevel === 'province' ? '3100' : '7206');
    }
  };

  const handleOpenExport = () => {
    const url = exporterRef.current?.() ?? '';
    if (!url) return;
    setExportDataUrl(url);
    setExportOpen(true);
  };

  const quickList = activeLevel === 'province' ? QUICK_PROVINCES : QUICK_REGENCIES;

  return (
    <section
      id="regional-temporal-trends"
      data-testid="regional-temporal-trends"
      data-showcase-id="overview-temporal-trends"
      aria-label="Analisis Tren Temporal PDRB dan HDI Wilayah"
      className="rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
    >
      {/* HEADER & REGION SELECTION TOOLBAR */}
      <div className="flex flex-col gap-4 border-b border-[#EFECE6] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
            <span className="font-medium text-[#111111]">ECharts Temporal Monitor</span>
            <span aria-hidden="true">·</span>
            <span>PDRB per Kapita &amp; HDI (IPM)</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">2022–2030</span>
          </div>
          <h2 className="mt-1 font-display text-base font-bold tracking-tight text-[#111111] sm:text-lg">
            {selectedRecord
              ? `Tren Temporal PDRB & HDI — ${selectedRecord.name}`
              : 'Tren Temporal PDRB & HDI per Provinsi atau Wilayah'}
          </h2>
          {selectedRecord ? (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
              <span className="font-mono font-semibold text-[#111111] tabular-nums">
                BPS {selectedRecord.bpsCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {selectedRecord.level === 'province'
                  ? `Provinsi · ${selectedRecord.islandGroup}`
                  : `${selectedRecord.provinceName} · ${selectedRecord.islandGroup}`}
              </span>
              {temporalData && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#111111]">
                    {temporalData.summary.couplingLabel}
                  </span>
                </>
              )}
            </div>
          ) : (
            <p className="mt-1 text-xs text-[#71717A]">
              Pilih provinsi atau kabupaten/kota di bawah (atau klik wilayah pada Peta Atlas /
              Registri) untuk memvisualisasikan lintasan historis dan proyeksi PDRB serta HDI.
            </p>
          )}
        </div>

        {/* Interactive Level Switcher + Native Select + Clear */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Tingkat wilayah tren temporal"
            className="inline-flex rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-0.5"
          >
            <button
              type="button"
              data-testid="temporal-level-province"
              aria-pressed={activeLevel === 'province'}
              onClick={() => handleSwitchLevel('province')}
              className={`min-h-[34px] whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
                activeLevel === 'province'
                  ? 'bg-white text-[#111111] shadow-xs'
                  : 'text-[#71717A] hover:text-[#111111]'
              }`}
            >
              38 Provinsi
            </button>
            <button
              type="button"
              data-testid="temporal-level-regency"
              aria-pressed={activeLevel === 'regency'}
              onClick={() => handleSwitchLevel('regency')}
              className={`min-h-[34px] whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
                activeLevel === 'regency'
                  ? 'bg-white text-[#111111] shadow-xs'
                  : 'text-[#71717A] hover:text-[#111111]'
              }`}
            >
              514 Kab/Kota
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="temporal-region-select" className="sr-only">
              Pilih provinsi atau kabupaten/kota
            </label>
            <select
              id="temporal-region-select"
              data-testid="temporal-region-select"
              value={selectedRecord?.bpsCode ?? ''}
              onChange={(e) => onSelectCode(e.target.value || null)}
              className="h-[38px] max-w-[260px] rounded-lg border border-[#E5E4DF] bg-white px-3 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none sm:min-w-[230px]"
            >
              <option value="">
                {activeLevel === 'province'
                  ? '— Pilih Provinsi (38) —'
                  : '— Pilih Kab/Kota (514) —'}
              </option>
              {(activeLevel === 'province' ? groupedProvinces : groupedRegencies).map((grp) => (
                <optgroup key={grp.group} label={grp.group}>
                  {grp.items.map((rec) => (
                    <option key={rec.bpsCode} value={rec.bpsCode}>
                      {rec.bpsCode} · {rec.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            {selectedRecord && (
              <button
                type="button"
                data-testid="temporal-clear-selection"
                onClick={() => onSelectCode(null)}
                aria-label="Kosongkan pilihan wilayah"
                title="Kosongkan pilihan wilayah"
                className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border border-[#E5E4DF] bg-white text-[#71717A] transition-colors hover:border-[#111111] hover:text-[#111111]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* QUICK-SELECT REGION BAR */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-[#71717A]">Pilihan cepat:</span>
          {quickList.map((item) => {
            const isSelected = selectedRecord?.bpsCode === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => onSelectCode(item.code)}
                className={`min-h-[30px] whitespace-nowrap rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
                  isSelected
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : 'border-[#E5E4DF] bg-[#FAF9F6] text-[#3F3F46] hover:border-[#111111]/40 hover:bg-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {selectedRecord && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="temporal-export-hd-btn"
              onClick={handleOpenExport}
              className="inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E4DF] bg-white px-2.5 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
            >
              <Camera className="h-3.5 w-3.5 text-[#52525B]" />
              <span>Export HD</span>
            </button>
            <Link
              to={`/region/${selectedRecord.bpsCode}`}
              className="inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-lg bg-[#111111] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A]"
            >
              <span>Buka Dossier</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </div>

      {/* BODY: POPULATED ECHARTS VIEW VS CLEAN EMPTY STATE */}
      {temporalData ? (
        <div className="mt-4 space-y-4">
          {/* Quantitative Summary Strip (Hairline-divided, zero nested cards, strict tabular-nums) */}
          <div className="grid grid-cols-1 gap-4 border-y border-[#EFECE6] py-3.5 sm:grid-cols-3 sm:divide-x sm:divide-[#EFECE6]">
            {/* PDRB Summary */}
            <div className="sm:pr-4">
              <div className="flex items-center justify-between text-xs text-[#71717A]">
                <span className={`font-semibold ${pdrbColorClass}`}>PDRB per Kapita (2025)</span>
                {temporalData.summary.pdrbRank2025 !== null && (
                  <span className="font-mono text-[11px] tabular-nums">
                    #{temporalData.summary.pdrbRank2025}/{temporalData.summary.pdrbTotal}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-xl font-bold text-[#111111] tabular-nums">
                  Rp {formatMetricValue(temporalData.summary.pdrb2025, pdrbInd)} Jt
                </span>
                <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                  {temporalData.summary.pdrbHistChangePct >= 0 ? '+' : ''}
                  {temporalData.summary.pdrbHistChangePct.toFixed(1)}% (22–25)
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#71717A] tabular-nums">
                CAGR {temporalData.summary.pdrbHistCagrPct.toFixed(1)}%/thn · Proyeksi 2030: Rp{' '}
                {formatMetricValue(temporalData.summary.pdrb2030, pdrbInd)} Jt
              </div>
            </div>

            {/* HDI / IPM Summary */}
            <div className="sm:px-4">
              <div className="flex items-center justify-between text-xs text-[#71717A]">
                <span className={`font-semibold ${ipmColorClass}`}>HDI / IPM (2025)</span>
                {temporalData.summary.ipmRank2025 !== null && (
                  <span className="font-mono text-[11px] tabular-nums">
                    #{temporalData.summary.ipmRank2025}/{temporalData.summary.ipmTotal}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-xl font-bold text-[#111111] tabular-nums">
                  {formatMetricValue(temporalData.summary.ipm2025, ipmInd)}
                </span>
                <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                  {temporalData.summary.ipmHistChangePts >= 0 ? '+' : ''}
                  {temporalData.summary.ipmHistChangePts.toFixed(2)} poin (22–25)
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#71717A] tabular-nums">
                2022: {formatMetricValue(temporalData.summary.ipm2022, ipmInd)} · Proyeksi 2030:{' '}
                {formatMetricValue(temporalData.summary.ipm2030, ipmInd)} poin
              </div>
            </div>

            {/* Chart Display Controls */}
            <div className="flex flex-col justify-between gap-2 sm:pl-4">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-[#71717A]">Tampilan Sumbu</span>
                <div
                  role="group"
                  aria-label="Mode tampilan metrik"
                  className="inline-flex rounded-md border border-[#E5E4DF] bg-[#F7F6F3] p-0.5"
                >
                  {(
                    [
                      { id: 'combined', label: 'PDRB & HDI' },
                      { id: 'pdrb', label: 'PDRB' },
                      { id: 'ipm', label: 'HDI' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`temporal-mode-${opt.id}`}
                      aria-pressed={mode === opt.id}
                      onClick={() => setMode(opt.id)}
                      className={`whitespace-nowrap rounded px-2 py-1 font-mono text-[10.5px] transition-colors ${
                        mode === opt.id
                          ? 'bg-white font-semibold text-[#111111] shadow-xs'
                          : 'text-[#71717A] hover:text-[#111111]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="inline-flex items-center gap-1">
                  {(
                    [
                      { id: 'hist', label: '22–25' },
                      { id: 'proj', label: '25–30' },
                      { id: 'full', label: '22–30' },
                    ] as const
                  ).map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      data-testid={`temporal-horizon-${h.id}`}
                      aria-pressed={horizon === h.id}
                      onClick={() => setHorizon(h.id)}
                      className={`whitespace-nowrap rounded-md border px-2 py-1 font-mono text-[10.5px] transition-colors ${
                        horizon === h.id
                          ? 'border-[#111111] bg-[#111111] font-semibold text-white'
                          : 'border-[#E5E4DF] bg-white text-[#52525B] hover:border-[#111111]/40'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#3F3F46]">
                  <input
                    type="checkbox"
                    data-testid="temporal-median-toggle"
                    checked={showNationalMedian}
                    onChange={(e) => setShowNationalMedian(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[#D4D1C9] accent-[#111111]"
                  />
                  <span className="whitespace-nowrap">Median Nasional</span>
                </label>
              </div>
            </div>
          </div>

          {/* ECHARTS VISUALIZATION CANVAS */}
          <TemporalEChartsCanvas
            data={temporalData}
            mode={mode}
            showNationalMedian={showNationalMedian}
            okabeIto={okabeIto}
            onRegisterExporter={(fn) => {
              exporterRef.current = fn;
            }}
          />

          {/* Footnote / Legend Guidance */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE6] pt-2.5 text-[11px] text-[#71717A]">
            <span>
              Garis solid = data historis BPS (2022–{BASELINE_HISTORICAL_YEAR}) · Garis putus-putus
              = proyeksi lintasan (2026–2030)
            </span>
            <span className="font-mono text-[10.5px] tabular-nums">
              Pembanding: Median{' '}
              {selectedRecord?.level === 'province' ? '38 Provinsi' : '514 Kab/Kota'}
            </span>
          </div>
        </div>
      ) : (
        /* CLEAN EDITORIAL EMPTY STATE */
        <div
          data-testid="temporal-empty-state"
          className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D4D1C9] bg-[#FAF9F6] px-6 py-12 text-center"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E5E4DF] bg-white text-[#52525B]">
            <TrendingUp className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-display text-sm font-semibold text-[#111111]">
            Belum Ada Provinsi atau Wilayah Dipilih
          </h3>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-[#71717A]">
            Pilih salah satu dari 38 provinsi atau 514 kabupaten/kota pada menu di atas, klik
            provinsi pada Peta Atlas, atau tekan tombol Tren pada baris Registri untuk menampilkan
            grafik ECharts PDRB &amp; HDI.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => onSelectCode('3100')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Tampilkan DKI Jakarta</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectCode('7206')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3.5 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111]"
            >
              <span>Tampilkan Kab. Morowali</span>
            </button>
          </div>
        </div>
      )}

      {/* Contextual Studio Export HD Modal */}
      {selectedRecord && (
        <ExportStudioModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          sourceDataUrl={exportDataUrl}
          title={`Tren Temporal PDRB & HDI — ${selectedRecord.name}`}
          subtitle={`${
            selectedRecord.level === 'province'
              ? `Provinsi · ${selectedRecord.islandGroup}`
              : `${selectedRecord.provinceName} · ${selectedRecord.islandGroup}`
          } · Historis 2022–2025 & Proyeksi 2026–2030`}
          year={BASELINE_HISTORICAL_YEAR}
          sourceLabel="WebAPI BPS (PDRB per Kapita ADHB & IPM Long Form SP2020)"
          filenamePrefix={`tren-pdrb-hdi-${selectedRecord.bpsCode}`}
        />
      )}
    </section>
  );
}
