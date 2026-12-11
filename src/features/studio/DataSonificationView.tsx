import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowUpRight,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import {
  buildNusantaraSonificationScore,
  type SonificationScaleId,
} from '../../engine/sonificationEngine';
import { NusantaraAudioSynth } from '../../utils/nusantaraAudioSynth';

const SVG_W = 760;
const SVG_H = 290;
const MIN_LNG = 95.0;
const MAX_LNG = 141.0;
const MAX_LAT = 6.2;
const MIN_LAT = -11.2;

function projectLngLat(lng: number, lat: number): [number, number] {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * (SVG_W - 40) + 20;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * (SVG_H - 44) + 20;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function projectLngToX(lng: number): number {
  return Number((((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * (SVG_W - 40) + 20).toFixed(1));
}

const SPEED_OPTIONS = [0.75, 1, 1.5] as const;
const YEAR_OPTIONS = [2022, 2025, 2030] as const;

export function DataSonificationView() {
  const [year, setYear] = useState<number>(2025);
  const [scaleId, setScaleId] = useState<SonificationScaleId>('slendro-nusantara');
  const [speed, setSpeed] = useState<number>(1);
  const [volume, setVolume] = useState<number>(0.6);
  const [muted, setMuted] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  const synthRef = useRef<NusantaraAudioSynth | null>(null);

  const getSynth = (): NusantaraAudioSynth => {
    if (!synthRef.current) {
      synthRef.current = new NusantaraAudioSynth();
    }
    return synthRef.current;
  };

  useEffect(() => {
    return () => {
      synthRef.current?.dispose();
      synthRef.current = null;
    };
  }, []);

  useEffect(() => {
    const synth = synthRef.current;
    if (!synth) return;
    synth.setMuted(muted);
    synth.setVolume(volume);
  }, [muted, volume]);

  const score = useMemo(
    () =>
      buildNusantaraSonificationScore(REGENCIES_DATA, {
        year,
        sliceCount: 24,
        scaleId,
      }),
    [year, scaleId],
  );

  const activeSlice = score.slices[activeIndex] ?? score.slices[0];

  useEffect(() => {
    if (!isPlaying) return;
    const stepMs = Math.round(460 / speed);
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % score.slices.length;
        const nextSlice = score.slices[next];
        if (nextSlice) {
          const synth = getSynth();
          synth.setMuted(muted);
          synth.setVolume(volume);
          synth.playSlice(nextSlice, Math.min(0.65, 0.44 / speed));
        }
        return next;
      });
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, speed, score.slices, muted, volume]);

  const handleTogglePlay = () => {
    if (!isPlaying && activeSlice) {
      const synth = getSynth();
      synth.setMuted(muted);
      synth.setVolume(volume);
      synth.playSlice(activeSlice, 0.44 / speed);
    }
    setIsPlaying((prev) => !prev);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setActiveIndex(0);
  };

  const handleSelectSlice = (idx: number) => {
    setActiveIndex(idx);
    const slice = score.slices[idx];
    if (slice) {
      const synth = getSynth();
      synth.setMuted(muted);
      synth.setVolume(volume);
      synth.playSlice(slice, 0.46);
    }
  };

  const cursorX = projectLngToX(activeSlice.lngCenter);

  return (
    <div data-testid="data-sonification-view" className="space-y-6">
      {/* Audio Transport & Configuration Card */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#111111]">
              Suara Kesenjangan Nusantara (Sabang 95° BT → Merauke 141° BT)
            </h2>
            <p className="mt-0.5 text-xs text-[#52525B]">
              Sonifikasi 514 kabupaten/kota secara prosedural via Web Audio API: IPM menentukan
              tinggi nada, PDRB menentukan energi suara, dan paradoks ekstraktif memicu resonansi
              harmonik.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              data-testid="sonify-play-btn"
              onClick={handleTogglePlay}
              className="inline-flex h-10 whitespace-nowrap items-center gap-2 rounded-lg bg-[#B8652B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9F5421]"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{isPlaying ? 'Jeda Pemindaian' : 'Putar Sabang → Merauke'}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="Ulang dari Sabang (95° BT)"
              aria-label="Ulang dari Sabang"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCDAD3] bg-white text-[#52525B] hover:border-[#111111] hover:text-[#111111]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Synth Parameter Controls */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#ECEAE4] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Scale */}
          <div>
            <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Tangga Nada
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-1">
              <button
                type="button"
                data-testid="sonify-scale-slendro"
                onClick={() => setScaleId('slendro-nusantara')}
                className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  scaleId === 'slendro-nusantara'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#52525B] hover:text-[#111111]'
                }`}
              >
                Pentatonis
              </button>
              <button
                type="button"
                data-testid="sonify-scale-minor"
                onClick={() => setScaleId('harmonic-minor')}
                className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  scaleId === 'harmonic-minor'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#52525B] hover:text-[#111111]'
                }`}
              >
                Harmoni Minor
              </button>
            </div>
          </div>

          {/* Year */}
          <div>
            <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Tahun Data BPS
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-1">
              {YEAR_OPTIONS.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setYear(yr)}
                  className={`rounded-md px-2 py-1.5 font-mono text-[11px] font-semibold transition-colors tabular-nums ${
                    year === yr
                      ? 'bg-[#111111] text-white'
                      : 'text-[#52525B] hover:text-[#111111]'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          </div>

          {/* Tempo */}
          <div>
            <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Kecepatan Scan
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] p-1">
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`rounded-md px-2 py-1.5 font-mono text-[11px] font-semibold transition-colors tabular-nums ${
                    speed === sp
                      ? 'bg-[#111111] text-white'
                      : 'text-[#52525B] hover:text-[#111111]'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>

          {/* Volume & Mute */}
          <div>
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              <span>Volume Audio</span>
              <span className="tabular-nums">{muted ? 'Bisu' : `${Math.round(volume * 100)}%`}</span>
            </div>
            <div className="flex h-[34px] items-center gap-2 rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] px-2.5">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
                className="text-[#52525B] hover:text-[#111111]"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                aria-label="Atur volume sonifikasi"
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setVolume(next);
                  if (next > 0 && muted) setMuted(false);
                }}
                className="h-1.5 w-full cursor-pointer accent-[#B8652B]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Live 4-Column Musical & Socio-Economic Telemetry */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Zona &amp; Irisan Bujur ({activeIndex + 1}/24)
          </div>
          <div
            data-testid="sonify-active-zone"
            className="mt-1.5 font-display text-base font-bold text-[#111111]"
          >
            {activeSlice.zoneLabel}
          </div>
          <div className="mt-1 font-mono text-xs text-[#52525B] tabular-nums">
            {activeSlice.lngStart.toFixed(1)}°–{activeSlice.lngEnd.toFixed(1)}° BT ·{' '}
            {activeSlice.regionCount} kab/kota
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Nada &amp; Pitch (← IPM)
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold text-[#B8652B] tabular-nums">
              {activeSlice.noteName}
            </span>
            <span className="font-mono text-xs text-[#52525B] tabular-nums">
              {activeSlice.frequencyHz.toFixed(1)} Hz
            </span>
          </div>
          <div className="mt-1 text-xs text-[#52525B] tabular-nums">
            Rata-rata IPM irisan: <strong className="text-[#111111]">{activeSlice.avgIpm.toFixed(2)}</strong>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Energi Suara (← PDRB)
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#111111] tabular-nums">
            {Math.round(activeSlice.velocity * 100)}%
          </div>
          <div className="mt-1 text-xs text-[#52525B] tabular-nums">
            Rata-rata PDRB: <strong className="text-[#111111]">Rp {activeSlice.avgPdrb.toFixed(1)} Jt</strong>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Tensitas Paradoks Ekstraktif
          </div>
          <div
            className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${
              activeSlice.paradoxIndex > 55 ? 'text-[#B91C1C]' : 'text-[#0F766E]'
            }`}
          >
            {activeSlice.paradoxIndex.toFixed(0)} / 100
          </div>
          <div className="mt-1 text-xs text-[#52525B] tabular-nums">
            Detune +{activeSlice.detuneCents} cents · Kemiskinan {activeSlice.avgPoverty.toFixed(1)}%
          </div>
        </div>
      </section>

      {/* Sabang -> Merauke Longitude Scanner SVG Map */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Music2 className="h-4 w-4 text-[#B8652B]" />
            <h3 className="font-display text-sm font-bold text-[#111111]">
              Pemindai Geografis 24 Irisan Bujur (Klik Irisan Mana Pun untuk Mendengar Nadanya)
            </h3>
          </div>
          {activeSlice.topRegionCode && (
            <Link
              to={`/region/${activeSlice.topRegionCode}`}
              className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#B8652B] hover:underline"
            >
              <span>Sorotan Irisan: {activeSlice.topRegionName}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-[#ECEAE4] bg-[#FAF9F6]">
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            role="img"
            aria-label="Pemindai sonifikasi 24 irisan bujur dari Sabang ke Merauke"
            className="h-auto w-full select-none"
          >
            {/* 24 Clickable Longitude Bands */}
            {score.slices.map((sl) => {
              const x1 = projectLngToX(sl.lngStart);
              const x2 = projectLngToX(sl.lngEnd);
              const isSelected = sl.index === activeIndex;
              return (
                <rect
                  key={sl.index}
                  x={x1}
                  y={16}
                  width={Math.max(2, x2 - x1)}
                  height={SVG_H - 42}
                  fill={isSelected ? '#B8652B' : '#111111'}
                  fillOpacity={isSelected ? 0.14 : sl.index % 2 === 0 ? 0.015 : 0}
                  className="cursor-pointer transition-opacity hover:fill-opacity-10"
                  onClick={() => handleSelectSlice(sl.index)}
                />
              );
            })}

            {/* 514 Regency Dots */}
            {REGENCIES_DATA.map((rec) => {
              const [x, y] = projectLngLat(rec.centroid[0], rec.centroid[1]);
              const inActiveBand =
                rec.centroid[0] >= activeSlice.lngStart &&
                rec.centroid[0] <= activeSlice.lngEnd + 0.01;
              return (
                <circle
                  key={rec.bpsCode}
                  cx={x}
                  cy={y}
                  r={inActiveBand ? 3.2 : 1.8}
                  fill={inActiveBand ? '#B8652B' : '#BDBBB2'}
                  fillOpacity={inActiveBand ? 0.96 : 0.72}
                  pointerEvents="none"
                />
              );
            })}

            {/* Active Vertical Scanner Line */}
            <g pointerEvents="none">
              <line
                x1={cursorX}
                y1={14}
                x2={cursorX}
                y2={SVG_H - 26}
                stroke="#B8652B"
                strokeWidth={2}
              />
              <rect
                x={Math.min(SVG_W - 114, Math.max(18, cursorX - 48))}
                y={3}
                width={96}
                height={18}
                rx={4}
                fill="#111111"
              />
              <text
                x={Math.min(SVG_W - 66, Math.max(66, cursorX))}
                y={15}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize={9.5}
                fontFamily="monospace"
                fontWeight={600}
              >
                {activeSlice.lngCenter.toFixed(1)}° BT · {activeSlice.noteName}
              </text>
            </g>

            {/* Sabang & Merauke Endpoint Labels */}
            <text
              x={22}
              y={SVG_H - 8}
              fill="#71717A"
              fontSize={10}
              fontFamily="monospace"
              fontWeight={600}
            >
              SABANG (95° BT)
            </text>
            <text
              x={SVG_W / 2}
              y={SVG_H - 8}
              textAnchor="middle"
              fill="#71717A"
              fontSize={10}
              fontFamily="monospace"
            >
              GARIS WALLACEA (118° BT)
            </text>
            <text
              x={SVG_W - 22}
              y={SVG_H - 8}
              textAnchor="end"
              fill="#71717A"
              fontSize={10}
              fontFamily="monospace"
              fontWeight={600}
            >
              MERAUKE (141° BT)
            </text>
          </svg>
        </div>
      </section>

      {/* 24-Bar Interactive Visual Score & Paradox Equalizer */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[#111111]">
              Partitur Visual 24 Irisan (Tinggi = IPM · Warna Terakota = Paradoks Ekstraktif Tinggi)
            </h3>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Klik batang bujur mana pun dari barat ke timur untuk memutar akor data wilayah
              tersebut.
            </p>
          </div>
          <div className="flex items-center gap-4 font-mono text-[10px] text-[#71717A]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#111111]" />
              Irisan Normal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#B8652B]" />
              Paradoks &gt; 55
            </span>
          </div>
        </div>

        <div className="grid h-36 grid-cols-24 items-end gap-1 rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] px-2 pb-2 pt-4">
          {score.slices.map((sl) => {
            const isSelected = sl.index === activeIndex;
            const normHeight =
              score.maxIpm > score.minIpm
                ? ((sl.avgIpm - score.minIpm) / (score.maxIpm - score.minIpm)) * 74 + 22
                : 55;
            const isParadox = sl.paradoxIndex > 55;
            return (
              <button
                key={sl.index}
                type="button"
                data-testid={`sonify-bar-${sl.index}`}
                title={`${sl.zoneLabel} (${sl.lngStart}°–${sl.lngEnd}° BT) · Nada ${sl.noteName} · IPM ${sl.avgIpm}`}
                aria-label={`Irisan ${sl.index + 1}: ${sl.zoneLabel}, nada ${sl.noteName}`}
                onClick={() => handleSelectSlice(sl.index)}
                className="group flex h-full flex-col items-center justify-end focus:outline-none"
              >
                <span
                  style={{ height: `${Math.round(normHeight)}%` }}
                  className={`w-full rounded-t-sm transition-all ${
                    isSelected
                      ? 'bg-[#B8652B] ring-2 ring-[#111111] ring-offset-1'
                      : isParadox
                        ? 'bg-[#C97B44]/80 group-hover:bg-[#B8652B]'
                        : 'bg-[#27272A]/75 group-hover:bg-[#111111]'
                  }`}
                />
                <span className="mt-1 hidden font-mono text-[9px] text-[#71717A] sm:block">
                  {sl.index % 3 === 0 ? `${Math.round(sl.lngStart)}°` : '·'}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
