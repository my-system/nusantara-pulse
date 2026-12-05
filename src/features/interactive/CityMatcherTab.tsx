import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  ArrowRight,
  Check,
  Copy,
  FileText,
  GitCompareArrows,
  Globe2,
  MapPin,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { BASELINE_HISTORICAL_YEAR } from '../../data/indicators';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import {
  CITY_MATCHER_PRESETS,
  ISLAND_FILTER_OPTIONS,
  parseMatcherParams,
  rankIdealCities,
  serializeMatcherParams,
  type CityMatcherPreferences,
  type CityTypeFilter,
} from '../../engine/cityMatcherEngine';
import type { IslandGroup } from '../../types/telemetry';
import { buildCompareUrl } from '../../utils/urlState';
import { useShowcaseAction } from '../../utils/showcaseBridge';

interface SliderMeta {
  key: keyof Pick<
    CityMatcherPreferences,
    'affordabilityWeight' | 'internetWeight' | 'safetyWeight' | 'humanDevWeight' | 'economyWeight'
  >;
  label: string;
  hint: string;
}

const SLIDER_CONFIG: SliderMeta[] = [
  {
    key: 'affordabilityWeight',
    label: 'Biaya Hidup Terjangkau',
    hint: 'Pengeluaran riil/kapita lebih rendah = skor lebih tinggi',
  },
  {
    key: 'internetWeight',
    label: 'Internet & Sinyal',
    hint: 'Rasio rumah tangga mengakses internet (BPS)',
  },
  {
    key: 'safetyWeight',
    label: 'Aman dari Bencana',
    hint: 'Indeks Risiko Bencana (IRBI) lebih rendah = skor lebih tinggi',
  },
  {
    key: 'humanDevWeight',
    label: 'Kualitas Hidup & Fasilitas',
    hint: 'Indeks Pembangunan Manusia (kesehatan & pendidikan)',
  },
  {
    key: 'economyWeight',
    label: 'Peluang Ekonomi',
    hint: 'Output PDRB per kapita daerah (ADHB)',
  },
];

function ScoreRing({ score }: { score: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-[86px] w-[86px] shrink-0 items-center justify-center">
      <svg className="h-full w-full -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="#ECEAE4"
          strokeWidth="6.5"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="#047857"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-lg font-bold leading-none text-[#111111] tabular-nums">
          {Math.round(clamped)}%
        </span>
        <span className="mt-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-wider text-[#047857]">
          COCOK
        </span>
      </div>
    </div>
  );
}

export function CityMatcherTab() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [copiedLink, setCopiedLink] = useState(false);

  const prefs = useMemo(
    () => parseMatcherParams(searchParams.toString()),
    [searchParams],
  );

  const updatePrefs = (next: CityMatcherPreferences) => {
    setSearchParams(serializeMatcherParams(next), { replace: true });
  };

  useShowcaseAction((event) => {
    if (event.type !== 'matcher:select-preset') return;
    const found = CITY_MATCHER_PRESETS.find((p) => p.id === event.presetId);
    if (found) {
      updatePrefs({ ...found.prefs });
    }
  });

  const results = useMemo(
    () => rankIdealCities(REGENCIES_DATA, prefs, BASELINE_HISTORICAL_YEAR, 10),
    [prefs],
  );

  const activePresetId = useMemo(() => {
    return (
      CITY_MATCHER_PRESETS.find(
        (p) =>
          p.prefs.affordabilityWeight === prefs.affordabilityWeight &&
          p.prefs.internetWeight === prefs.internetWeight &&
          p.prefs.safetyWeight === prefs.safetyWeight &&
          p.prefs.humanDevWeight === prefs.humanDevWeight &&
          p.prefs.economyWeight === prefs.economyWeight &&
          p.prefs.islandFilter === prefs.islandFilter &&
          p.prefs.cityTypeFilter === prefs.cityTypeFilter,
      )?.id ?? null
    );
  }, [prefs]);

  const topOne = results[0] ?? null;
  const podiumRest = results.slice(1, 5);
  const runnerUps = results.slice(5, 10);
  const compareTop4Url = buildCompareUrl(results.slice(0, 4).map((r) => r.record.bpsCode));

  const handleCopyShareLink = () => {
    try {
      const qs = new URLSearchParams(serializeMatcherParams(prefs)).toString();
      const shareUrl = `${window.location.origin}/play?${qs}`;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(shareUrl);
      }
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div data-testid="city-matcher-tab" className="space-y-5">
      {/* 4 ONE-CLICK PERSONA PRESETS */}
      <section aria-label="Preset Persona Kota Ideal" data-showcase-id="play-matcher-presets">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            <Sparkles className="h-3.5 w-3.5 text-[#B8652B]" />
            <span>Pilih Cepat Profil Gaya Hidup (1-Klik)</span>
          </div>
          <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
            514 Kab/Kota · Data BPS {BASELINE_HISTORICAL_YEAR}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {CITY_MATCHER_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`matcher-preset-${preset.id}`}
                data-showcase-id={
                  preset.id === 'remote-worker'
                    ? 'play-matcher-preset-remote'
                    : `play-matcher-preset-${preset.id}`
                }
                aria-pressed={active}
                onClick={() => updatePrefs(preset.prefs)}
                className={`min-h-[72px] rounded-xl border p-3.5 text-left transition-all ${
                  active
                    ? 'border-[#111111] bg-[#111111] text-white shadow-sm'
                    : 'border-[#E5E4DF] bg-white text-[#111111] hover:border-[#111111]/40 hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="font-display text-xs font-bold">{preset.label}</div>
                <p
                  className={`mt-1 text-[11px] leading-snug ${
                    active ? 'text-white/75' : 'text-[#52525B]'
                  }`}
                >
                  {preset.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* MAIN TWO-COLUMN WORKSPACE */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT: 5 WEIGHTED SLIDERS + FILTERS */}
        <section className="rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)] lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3.5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#B8652B]" />
              <h2 className="font-display text-sm font-bold text-[#111111]">
                Bobot Prioritas Hidupmu
              </h2>
            </div>
            <button
              type="button"
              data-testid="matcher-copy-link-btn"
              onClick={handleCopyShareLink}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-2.5 text-[11px] font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#52525B]" />
                  <span>Salin Link Hasil</span>
                </>
              )}
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {SLIDER_CONFIG.map((slider) => {
              const value = prefs[slider.key];
              return (
                <div key={slider.key} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <label
                      htmlFor={`slider-${slider.key}`}
                      className="text-xs font-semibold text-[#111111]"
                    >
                      {slider.label}
                    </label>
                    <span className="rounded bg-[#F5F4F0] px-2 py-0.5 font-mono text-xs font-bold text-[#111111] tabular-nums">
                      {value}
                    </span>
                  </div>
                  <input
                    id={`slider-${slider.key}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={value}
                    onChange={(e) =>
                      updatePrefs({ ...prefs, [slider.key]: Number(e.target.value) })
                    }
                    className="h-2.5 w-full cursor-pointer accent-[#111111]"
                  />
                  <p className="text-[11px] text-[#71717A]">{slider.hint}</p>
                </div>
              );
            })}
          </div>

          {/* Filters: Island & City Type */}
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#ECEAE4] pt-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="matcher-island-select"
                className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]"
              >
                Filter Kepulauan
              </label>
              <select
                id="matcher-island-select"
                value={prefs.islandFilter}
                onChange={(e) =>
                  updatePrefs({
                    ...prefs,
                    islandFilter: e.target.value as 'ALL' | IslandGroup,
                  })
                }
                className="h-11 w-full rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
              >
                {ISLAND_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                Tipe Wilayah
              </div>
              <div
                role="group"
                aria-label="Filter tipe wilayah"
                className="grid h-11 grid-cols-3 rounded-xl border border-[#E5E4DF] bg-[#F7F6F3] p-1"
              >
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'kota', label: 'Kota' },
                    { id: 'kabupaten', label: 'Kab.' },
                  ] as Array<{ id: CityTypeFilter; label: string }>
                ).map((item) => {
                  const active = prefs.cityTypeFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updatePrefs({ ...prefs, cityTypeFilter: item.id })}
                      className={`rounded-lg text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#111111] text-white'
                          : 'text-[#52525B] hover:text-[#111111]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT: TOP 5 PODIUM + #6–#10 RUNNER UPS */}
        <section data-showcase-id="play-matcher-podium" className="space-y-4 lg:col-span-7">
          {!topOne ? (
            <div className="rounded-2xl border border-[#E5E4DF] bg-white p-8 text-center">
              <p className="text-sm font-semibold text-[#111111]">
                Tidak ada daerah yang cocok dengan kombinasi filter saat ini.
              </p>
              <button
                type="button"
                onClick={() => updatePrefs(CITY_MATCHER_PRESETS[3].prefs)}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-[#111111] px-4 text-xs font-semibold text-white"
              >
                Reset ke Seimbang Nusantara
              </button>
            </div>
          ) : (
            <>
              {/* #1 BEST MATCH HERO CARD */}
              <article
                data-testid="matcher-top-match"
                className="rounded-2xl border border-[#111111] bg-white p-5 shadow-[0_6px_24px_rgba(17,17,17,0.06)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider">
                      <span className="rounded bg-[#ECFDF5] px-2 py-0.5 text-[#047857]">
                        #1 REKOMENDASI TERBAIK
                      </span>
                      <span className="text-[#71717A] tabular-nums">
                        BPS {topOne.record.bpsCode} · {topOne.record.islandGroup}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-xl font-bold tracking-tight text-[#111111] sm:text-2xl">
                      {topOne.record.name}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-[#52525B]">
                      <MapPin className="h-3.5 w-3.5 text-[#B8652B]" />
                      <span>{topOne.record.provinceName}</span>
                    </p>
                  </div>

                  <ScoreRing score={topOne.matchScore} />
                </div>

                {/* 4 Dimension Mini Bars */}
                <div className="mt-4 grid grid-cols-2 gap-3 border-y border-[#ECEAE4] py-3.5 sm:grid-cols-4">
                  {(
                    [
                      { label: 'Terjangkau', val: topOne.dimensions.affordability },
                      { label: 'Internet', val: topOne.dimensions.internet },
                      { label: 'Aman Bencana', val: topOne.dimensions.safety },
                      { label: 'IPM', val: topOne.dimensions.humanDev },
                    ] as const
                  ).map((dim) => (
                    <div key={dim.label}>
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-[#52525B]">{dim.label}</span>
                        <span className="font-bold text-[#111111] tabular-nums">{dim.val}</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#ECEAE4]">
                        <div
                          className="h-full rounded-full bg-[#111111]"
                          style={{ width: `${dim.val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Concrete Data Reasons */}
                <ul className="mt-3.5 space-y-1.5 text-xs text-[#27272A]">
                  {topOne.reasons.map((reason, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#047857]" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>

                {/* 3 Quick Action Bridges */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    to={`/explorer?focus=${topOne.record.bpsCode}&level=regency`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#111111] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
                  >
                    <Globe2 className="h-3.5 w-3.5 text-[#E39A67]" />
                    <span>Lihat di Peta 3D</span>
                  </Link>
                  <Link
                    to={`/region/${topOne.record.bpsCode}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] px-3.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#52525B]" />
                    <span>Buka Dossier</span>
                  </Link>
                  <Link
                    to={`/play?tab=rapor&code=${topOne.record.bpsCode}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B8652B]/40 bg-[#FAF5F0] px-3.5 text-xs font-semibold text-[#9A4E1C] transition-colors hover:border-[#B8652B]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Buat Kartu Rapor</span>
                  </Link>
                </div>
              </article>

              {/* #2 TO #5 GRID */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {podiumRest.map((item) => (
                  <article
                    key={item.record.bpsCode}
                    className="flex flex-col justify-between rounded-xl border border-[#E5E4DF] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] font-semibold text-[#71717A] tabular-nums">
                            #{item.rank} · {item.record.islandGroup}
                          </div>
                          <h4 className="mt-0.5 truncate font-display text-sm font-bold text-[#111111]">
                            {item.record.name}
                          </h4>
                          <div className="truncate text-[11px] text-[#52525B]">
                            {item.record.provinceName}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 font-mono text-xs font-bold text-emerald-800 tabular-nums">
                          {item.matchScore.toFixed(0)}%
                        </span>
                      </div>
                      <p className="mt-2.5 text-[11px] leading-relaxed text-[#52525B]">
                        {item.reasons[0]}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#ECEAE4] pt-2.5 text-[11px] font-semibold">
                      <Link
                        to={`/region/${item.record.bpsCode}`}
                        className="text-[#111111] hover:text-[#B8652B]"
                      >
                        Dossier →
                      </Link>
                      <Link
                        to={`/play?tab=rapor&code=${item.record.bpsCode}`}
                        className="text-[#B8652B] hover:underline"
                      >
                        Kartu Rapor
                      </Link>
                    </div>
                  </article>
                ))}
              </div>

              {/* #6 TO #10 COMPACT LIST + COMPARE TOP 4 CTA */}
              {runnerUps.length > 0 && (
                <div className="rounded-xl border border-[#E5E4DF] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                      Peringkat #6 s.d. #10
                    </span>
                    <Link
                      to={compareTop4Url}
                      data-testid="matcher-compare-top4-btn"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#111111] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A]"
                    >
                      <GitCompareArrows className="h-3.5 w-3.5 text-[#E39A67]" />
                      <span>Bandingkan Top 4 di Studio</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="divide-y divide-[#ECEAE4]">
                    {runnerUps.map((item) => (
                      <div
                        key={item.record.bpsCode}
                        className="flex items-center justify-between gap-3 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="w-6 shrink-0 font-mono text-[11px] font-bold text-[#71717A] tabular-nums">
                            #{item.rank}
                          </span>
                          <div className="min-w-0">
                            <Link
                              to={`/region/${item.record.bpsCode}`}
                              className="block truncate font-semibold text-[#111111] hover:text-[#B8652B]"
                            >
                              {item.record.name}
                            </Link>
                            <div className="truncate text-[10px] text-[#71717A]">
                              {item.record.provinceName} · IPM {item.rawValues.ipm.toFixed(2)} ·
                              Internet {item.rawValues.internetListrik.toFixed(1)}%
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-bold text-[#111111] tabular-nums">
                          {item.matchScore.toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
