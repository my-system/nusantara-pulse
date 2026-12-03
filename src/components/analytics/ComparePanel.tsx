import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigation, Plus, X } from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import { formatMetricValue, getIndicator } from '../../data/indicators';
import { getRecordsByLevel } from '../../data/indonesiaGeo';
import {
  computeRegionStats,
  getMetricValue,
  normalizePerceptualScore,
} from '../../engine/analyticsEngine';
import { useEChartsInstance } from '../../hooks/useEChartsInstance';

const RADAR_METRIC_IDS = [
  'pdrb_per_kapita',
  'ipm',
  'konektivitas',
  'internet_listrik',
  'pengeluaran_kapita',
  'kemiskinan',
];

const SERIES_COLORS = ['#06B6D4', '#F59E0B', '#10B981', '#F43F5E'];

export function ComparePanel() {
  const spatialLevel = useTelemetryStore((s) => s.spatialLevel);
  const activeYear = useTelemetryStore((s) => s.activeYear);
  const compareRegionCodes = useTelemetryStore((s) => s.compareRegionCodes);
  const hoveredRegionCode = useTelemetryStore((s) => s.hoveredRegionCode);
  const toggleCompareRegion = useTelemetryStore((s) => s.toggleCompareRegion);
  const removeCompareRegion = useTelemetryStore((s) => s.removeCompareRegion);
  const setHoveredRegion = useTelemetryStore((s) => s.setHoveredRegion);
  const selectRegion = useTelemetryStore((s) => s.selectRegion);

  const [addCode, setAddCode] = useState('');
  const radarRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useEChartsInstance(radarRef);

  const records = useMemo(() => getRecordsByLevel(spatialLevel), [spatialLevel]);
  const selectedRegions = useMemo(
    () =>
      compareRegionCodes
        .map((code) => records.find((r) => r.bpsCode === code))
        .filter((r): r is NonNullable<typeof r> => Boolean(r)),
    [compareRegionCodes, records],
  );

  const metricStats = useMemo(() => {
    const map: Record<string, ReturnType<typeof computeRegionStats>> = {};
    for (const id of RADAR_METRIC_IDS) {
      map[id] = computeRegionStats(records, id, activeYear);
    }
    return map;
  }, [records, activeYear]);

  // Render Outlier-Resistant Perceptual ECharts Radar Chart (0-100 across 6 core indicators)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed()) return;

    chart.setOption({
      animationDuration: 280,
      tooltip: {
        trigger: 'item',
        backgroundColor: '#0B1120',
        borderColor: '#334155',
        textStyle: { color: '#E2E8F0', fontSize: 11, fontFamily: 'JetBrains Mono' },
      },
      radar: {
        radius: '58%',
        center: ['50%', '52%'],
        indicator: RADAR_METRIC_IDS.map((id) => {
          const short = getIndicator(id).shortLabel;
          const label =
            id === 'pengeluaran_kapita'
              ? 'Daya Beli'
              : id === 'internet_listrik'
                ? 'Internet'
                : short;
          return { name: label, max: 100 };
        }),
        axisName: {
          color: '#94A3B8',
          fontSize: 10,
          fontFamily: 'Plus Jakarta Sans',
        },
        splitArea: { areaStyle: { color: ['rgba(15, 23, 42, 0.5)', 'rgba(15, 23, 42, 0.25)'] } },
        splitLine: { lineStyle: { color: '#1E293B' } },
        axisLine: { lineStyle: { color: '#1E293B' } },
      },
      series: [
        {
          type: 'radar',
          data: selectedRegions.map((reg, idx) => {
            const color = SERIES_COLORS[idx % SERIES_COLORS.length];
            const isHovered = hoveredRegionCode === reg.bpsCode;
            return {
              name: reg.name,
              value: RADAR_METRIC_IDS.map((id) => {
                const ind = getIndicator(id);
                const st = metricStats[id];
                const raw = getMetricValue(reg, id, activeYear);
                return normalizePerceptualScore(raw, st, ind.polarity);
              }),
              lineStyle: { color, width: isHovered ? 3 : 2 },
              itemStyle: { color },
              areaStyle: { color, opacity: isHovered ? 0.26 : 0.14 },
            };
          }),
        },
      ],
    }, true);
  }, [chartRef, selectedRegions, metricStats, activeYear, hoveredRegionCode]);

  const availableToAdd = useMemo(
    () =>
      records
        .filter((r) => !compareRegionCodes.includes(r.bpsCode))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [records, compareRegionCodes],
  );

  const handleAddRegion = () => {
    if (!addCode) return;
    toggleCompareRegion(addCode);
    setAddCode('');
  };

  return (
    <div className="space-y-2.5">
      {/* Selected Region Chips (2-way Linked: hover highlights map, click flies to region!) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {selectedRegions.map((reg, idx) => {
            const isHovered = hoveredRegionCode === reg.bpsCode;
            return (
              <div
                key={reg.bpsCode}
                onMouseEnter={() => setHoveredRegion(reg.bpsCode)}
                onMouseLeave={() => setHoveredRegion(null)}
                className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors ${
                  isHovered
                    ? 'border-cyan-400/70 bg-cyan-500/15'
                    : 'border-slate-700/80 bg-slate-900/90'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectRegion(reg.bpsCode, true)}
                  title={`Terbang ke ${reg.name} di peta 3D`}
                  className="flex min-h-[28px] items-center gap-1.5 text-left"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                  />
                  <span className="max-w-[130px] truncate text-slate-100 hover:text-cyan-300">
                    {reg.name}
                  </span>
                  <Navigation className="h-3 w-3 text-slate-500" />
                </button>
                {selectedRegions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeCompareRegion(reg.bpsCode)}
                    aria-label={`Hapus ${reg.name} dari perbandingan`}
                    className="ml-0.5 text-slate-500 hover:text-rose-400"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {selectedRegions.length < 4 && (
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Tambah wilayah untuk dibandingkan"
              value={addCode}
              onChange={(e) => setAddCode(e.target.value)}
              className="h-9 max-w-[190px] rounded-md border border-slate-700 bg-slate-900 px-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              <option value="">+ Tambah wilayah (maks 4)</option>
              {availableToAdd.map((r) => (
                <option key={r.bpsCode} value={r.bpsCode} className="bg-slate-950">
                  {r.name} ({r.bpsCode})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddRegion}
              disabled={!addCode}
              aria-label="Konfirmasi tambah wilayah ke perbandingan"
              className="inline-flex h-9 items-center gap-1 rounded-md bg-cyan-500 px-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </div>
        )}
      </div>

      {/* Radar (IQR-clamped perceptual) + Precision Table */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div
          ref={radarRef}
          className="h-[195px] w-full rounded-lg border border-slate-800/80 bg-slate-950/60 lg:col-span-5"
        />

        <div className="overflow-x-auto rounded-lg border border-slate-800/80 bg-slate-950/60 lg:col-span-7">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                <th className="px-3 py-2 font-medium">Indikator ({activeYear})</th>
                {selectedRegions.map((reg, idx) => (
                  <th key={reg.bpsCode} className="px-3 py-2 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => selectRegion(reg.bpsCode, true)}
                      onMouseEnter={() => setHoveredRegion(reg.bpsCode)}
                      onMouseLeave={() => setHoveredRegion(null)}
                      className="hover:underline"
                      style={{
                        color: SERIES_COLORS[idx % SERIES_COLORS.length],
                      }}
                    >
                      {reg.name.replace(/^Kab\.\s|^Kota\s/, '')}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px] tabular-nums">
              {RADAR_METRIC_IDS.map((id) => {
                const ind = getIndicator(id);
                const vals = selectedRegions.map((r) =>
                  getMetricValue(r, id, activeYear),
                );
                const finiteVals = vals.filter((v) => Number.isFinite(v));
                const bestVal =
                  finiteVals.length === 0
                    ? NaN
                    : ind.polarity === 'higher-is-better'
                      ? Math.max(...finiteVals)
                      : Math.min(...finiteVals);

                return (
                  <tr key={id} className="hover:bg-slate-900/50">
                    <td className="px-3 py-1.5 font-sans text-slate-300">
                      {ind.shortLabel}{' '}
                      <span className="font-mono text-[10px] text-slate-500">
                        ({ind.unit})
                      </span>
                    </td>
                    {selectedRegions.map((r, idx) => {
                      const val = vals[idx];
                      const isBest =
                        Number.isFinite(val) &&
                        Number.isFinite(bestVal) &&
                        Math.abs(val - bestVal) < 1e-6;
                      return (
                        <td
                          key={r.bpsCode}
                          className={`px-3 py-1.5 text-right ${
                            isBest
                              ? 'font-semibold text-emerald-300'
                              : 'text-slate-300'
                          }`}
                        >
                          {formatMetricValue(val, ind)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
