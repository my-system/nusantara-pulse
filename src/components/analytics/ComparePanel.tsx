import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { echarts } from '../../utils/echartsSetup';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import { formatMetricValue, getIndicator } from '../../data/indicators';
import { getRecordsByLevel } from '../../data/indonesiaGeo';
import {
  computeRegionStats,
  getMetricValue,
  normalizeScore,
} from '../../engine/analyticsEngine';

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
  const toggleCompareRegion = useTelemetryStore((s) => s.toggleCompareRegion);
  const removeCompareRegion = useTelemetryStore((s) => s.removeCompareRegion);

  const [addCode, setAddCode] = useState('');
  const radarRef = useRef<HTMLDivElement | null>(null);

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

  // Render ECharts Radar Chart (0-100 normalized across 6 core indicators)
  useEffect(() => {
    if (!radarRef.current) return;
    const chart = echarts.init(radarRef.current);

    chart.setOption({
      animationDuration: 300,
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
          fontFamily: 'Inter',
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
            return {
              name: reg.name,
              value: RADAR_METRIC_IDS.map((id) => {
                const ind = getIndicator(id);
                const st = metricStats[id];
                const raw = getMetricValue(reg, id, activeYear);
                return normalizeScore(raw, st.min, st.max, ind.polarity);
              }),
              lineStyle: { color, width: 2 },
              itemStyle: { color },
              areaStyle: { color, opacity: 0.14 },
            };
          }),
        },
      ],
    });

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
    };
  }, [selectedRegions, metricStats, activeYear]);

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
      {/* Selected Region Chips & Add Control */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {selectedRegions.map((reg, idx) => (
            <div
              key={reg.bpsCode}
              className="flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-xs"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
              />
              <span className="max-w-[140px] truncate text-slate-100">
                {reg.name}
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {reg.bpsCode}
              </span>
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
          ))}
        </div>

        {selectedRegions.length < 4 && (
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Tambah wilayah untuk dibandingkan"
              value={addCode}
              onChange={(e) => setAddCode(e.target.value)}
              className="h-8 max-w-[190px] rounded-md border border-slate-700 bg-slate-900 px-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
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
              className="inline-flex h-8 items-center gap-1 rounded-md bg-cyan-500 px-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </div>
        )}
      </div>

      {/* Radar + Precision Table */}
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
                    <span
                      style={{
                        color: SERIES_COLORS[idx % SERIES_COLORS.length],
                      }}
                    >
                      {reg.name.replace(/^Kab\.\s|^Kota\s/, '')}
                    </span>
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
                const bestVal =
                  ind.polarity === 'higher-is-better'
                    ? Math.max(...vals)
                    : Math.min(...vals);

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
                      const isBest = Math.abs(val - bestVal) < 1e-6;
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
