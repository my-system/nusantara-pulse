import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Palette,
  Search,
  Shuffle,
  X,
} from 'lucide-react';
import { BASELINE_HISTORICAL_YEAR } from '../../data/indicators';
import { findRecordByCode, getRecordsByLevel } from '../../data/indonesiaGeo';
import { PROVINCES_DATA } from '../../data/provincesSeed';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import { CURATED_FLAGSHIP_PLAYBOOKS } from '../../data/regionalEndowments';
import type { RegionRecord } from '../../types/telemetry';
import {
  RAPOR_THEMES,
  buildRaporCaption,
  buildRaporPayload,
  downloadCanvasAsPng,
  renderRaporCardToCanvas,
  slugifyRegionName,
  type RaporThemePreset,
} from './raporCanvasRenderer';
import { useShowcaseAction } from '../../utils/showcaseBridge';

interface RaporDaerahTabProps {
  selectedCode: string;
  onSelectCode: (code: string) => void;
}

const FEATURED_QUICK_CODES = [
  { code: '7206', label: 'Kab. Morowali' },
  { code: '3171', label: 'Jakarta Pusat' },
  { code: '6471', label: 'Kota Balikpapan' },
  { code: '3578', label: 'Kota Surabaya' },
  { code: '7109', label: 'Kep. Sitaro' },
];

const THEME_LIST: RaporThemePreset[] = ['obsidian', 'telemetry', 'paradox'];

export function RaporDaerahTab({ selectedCode, onSelectCode }: RaporDaerahTabProps) {
  const [theme, setTheme] = useState<RaporThemePreset>('obsidian');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useShowcaseAction((event) => {
    if (event.type === 'rapor:set-theme') {
      setTheme(event.theme);
    }
  });

  const year = BASELINE_HISTORICAL_YEAR;

  const activeRecord = useMemo<RegionRecord>(() => {
    return (
      findRecordByCode(selectedCode) ??
      findRecordByCode('7206', 'regency') ??
      REGENCIES_DATA[0]
    );
  }, [selectedCode]);

  const levelRecords = useMemo(
    () => getRecordsByLevel(activeRecord.level),
    [activeRecord.level],
  );

  const payload = useMemo(
    () => buildRaporPayload(activeRecord, levelRecords, year),
    [activeRecord, levelRecords, year],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    void renderRaporCardToCanvas(canvas, payload, theme).then(() => {
      if (cancelled) return;
    });
    return () => {
      cancelled = true;
    };
  }, [payload, theme]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pool = [...REGENCIES_DATA, ...PROVINCES_DATA];
    if (!q) {
      return CURATED_FLAGSHIP_PLAYBOOKS.slice(0, 8)
        .map((p) => findRecordByCode(p.bpsCode))
        .filter((r): r is RegionRecord => Boolean(r));
    }
    return pool
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.bpsCode.includes(q) ||
          r.provinceName.toLowerCase().includes(q) ||
          r.islandGroup.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [searchQuery]);

  const handleRandomFlagship = () => {
    const pool = CURATED_FLAGSHIP_PLAYBOOKS.filter((p) => p.bpsCode !== activeRecord.bpsCode);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? CURATED_FLAGSHIP_PLAYBOOKS[0];
    if (chosen) {
      onSelectCode(chosen.bpsCode);
      setSearchQuery('');
      setSearchFocused(false);
    }
  };

  const handleDownloadPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDownloading(true);
    try {
      await renderRaporCardToCanvas(canvas, payload, theme);
      const slug = slugifyRegionName(activeRecord.name) || activeRecord.bpsCode;
      await downloadCanvasAsPng(canvas, `rapor-nusantara-${slug}-${year}.png`);
      setDownloaded(true);
      window.setTimeout(() => setDownloaded(false), 2200);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyCaption = () => {
    const caption = buildRaporCaption(payload);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(caption);
      }
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      setCopiedCaption(false);
    }
  };

  return (
    <div
      data-testid="rapor-daerah-tab"
      className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
    >
      {/* LEFT: CONTROLS PANEL */}
      <section className="space-y-5 lg:col-span-6">
        <div className="rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECEAE4] pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#111111]">
                Generator Kartu Rapor 9:16 (1080×1920)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                Pilih kabupaten/kota atau provinsi mana pun untuk membuat kartu statistik HD siap
                bagikan ke IG Story, TikTok, WA Status, dan X.
              </p>
            </div>
            <button
              type="button"
              data-testid="rapor-random-btn"
              onClick={handleRandomFlagship}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] px-3.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
            >
              <Shuffle className="h-3.5 w-3.5 text-[#B8652B]" />
              <span>Acak Daerah Unik</span>
            </button>
          </div>

          {/* Search across 514 regencies + 38 provinces */}
          <div ref={searchBoxRef} className="relative mt-4">
            <label
              htmlFor="rapor-region-search"
              className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]"
            >
              Cari Daerah (514 Kab/Kota &amp; 38 Provinsi)
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
              <input
                id="rapor-region-search"
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Ketik nama kabupaten, kota, provinsi, atau kode BPS..."
                className="h-11 w-full rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] pl-10 pr-10 text-xs font-medium text-[#111111] placeholder:text-[#8A8A94] focus:border-[#111111] focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Hapus pencarian"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#71717A] hover:bg-[#ECEAE4] hover:text-[#111111]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {searchFocused && (
              <div className="absolute left-0 right-0 top-[74px] z-30 max-h-[260px] overflow-y-auto rounded-xl border border-[#E5E4DF] bg-white shadow-xl">
                {searchResults.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-[#71717A]">
                    Wilayah tidak ditemukan. Coba nama kota/kabupaten atau kode BPS 4 digit.
                  </div>
                ) : (
                  searchResults.map((rec) => (
                    <button
                      key={`${rec.level}-${rec.bpsCode}`}
                      type="button"
                      onClick={() => {
                        onSelectCode(rec.bpsCode);
                        setSearchQuery('');
                        setSearchFocused(false);
                      }}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left transition-colors hover:bg-[#F7F6F3] ${
                        rec.bpsCode === activeRecord.bpsCode ? 'bg-[#FAF5F0]' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#111111]">
                          {rec.name}
                        </div>
                        <div className="truncate text-[11px] text-[#71717A]">
                          {rec.level === 'regency'
                            ? `${rec.provinceName} · ${rec.islandGroup}`
                            : `Provinsi · ${rec.islandGroup}`}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-[#B8652B] tabular-nums">
                        {rec.bpsCode}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Quick-pick flagship regions */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {FEATURED_QUICK_CODES.map((item) => {
              const active = activeRecord.bpsCode === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onSelectCode(item.code)}
                  className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#E5E4DF] bg-[#FAF9F6] text-[#3F3F46] hover:border-[#111111]/40 hover:bg-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Active Region Compact Telemetry Summary */}
          <div className="mt-4 rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8652B] tabular-nums">
                  TERPILIH · BPS {activeRecord.bpsCode}
                </div>
                <div className="mt-0.5 truncate font-display text-sm font-bold text-[#111111]">
                  {activeRecord.name}
                </div>
                <div className="text-[11px] text-[#52525B]">
                  {activeRecord.provinceName} · {activeRecord.islandGroup} ·{' '}
                  <span className="font-semibold text-[#111111]">{payload.archetypeLabel}</span>
                </div>
              </div>
              <Link
                to={`/region/${activeRecord.bpsCode}`}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#E5E4DF] bg-white px-3 text-[11px] font-semibold text-[#111111] transition-colors hover:border-[#111111]"
              >
                <span>Buka Dossier Lengkap</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#B8652B]" />
              </Link>
            </div>
          </div>

          {/* 3 Visual Theme Presets */}
          <div className="mt-5">
            <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              <Palette className="h-3.5 w-3.5 text-[#B8652B]" />
              <span>Tema Visual Kartu Story</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {THEME_LIST.map((presetId) => {
                const cfg = RAPOR_THEMES[presetId];
                const isSelected = theme === presetId;
                return (
                  <button
                    key={presetId}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`rapor-theme-${presetId}`}
                    onClick={() => setTheme(presetId)}
                    className={`flex min-h-[60px] flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-[#111111] bg-[#111111] text-white shadow-sm'
                        : 'border-[#E5E4DF] bg-white text-[#111111] hover:border-[#111111]/40 hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold">{cfg.label}</span>
                      <span className="flex items-center gap-1">
                        <span
                          className="h-3 w-3 rounded-full border border-white/30"
                          style={{ backgroundColor: cfg.bgStart }}
                        />
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: cfg.accent }}
                        />
                      </span>
                    </div>
                    <span
                      className={`mt-1 text-[10px] leading-snug ${
                        isSelected ? 'text-white/75' : 'text-[#71717A]'
                      }`}
                    >
                      {cfg.tagline}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              data-testid="rapor-download-png-btn"
              disabled={downloading}
              onClick={() => void handleDownloadPng()}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] disabled:opacity-60"
            >
              {downloaded ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span>PNG HD 1080×1920 Tersimpan</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 text-[#E39A67]" />
                  <span>{downloading ? 'Merender PNG HD...' : 'Download PNG HD (1080×1920)'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="rapor-copy-caption-btn"
              onClick={handleCopyCaption}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#E5E4DF] bg-white px-4 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111]"
            >
              {copiedCaption ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span className="text-emerald-700">Caption Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#52525B]" />
                  <span>Salin Teks Caption</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* RIGHT: LIVE 9:16 CANVAS PREVIEW */}
      <section
        data-showcase-id="play-rapor-canvas"
        className="flex flex-col items-center rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)] lg:col-span-6"
      >
        <div className="mb-3 flex w-full items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Live Preview · Kanvas 9:16 Murni
          </span>
          <span className="rounded bg-[#F5F4F0] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#111111] tabular-nums">
            1080 × 1920 px
          </span>
        </div>

        <div className="flex w-full justify-center rounded-xl border border-[#ECEAE4] bg-[#F2F0EB] p-4 sm:p-5">
          <canvas
            ref={canvasRef}
            data-testid="rapor-preview-canvas"
            aria-label={`Pratinjau Kartu Rapor Daerah ${activeRecord.name}`}
            className="aspect-[9/16] w-full max-w-[330px] rounded-xl shadow-[0_20px_50px_rgba(17,17,17,0.22)]"
          />
        </div>

        <p className="mt-3 text-center text-[11px] text-[#71717A]">
          Dirender 100% di browser lewat HTML5 Canvas API — bebas distorsi font, siap unggah
          langsung ke Instagram Story, TikTok, dan WhatsApp Status.
        </p>
      </section>
    </div>
  );
}
