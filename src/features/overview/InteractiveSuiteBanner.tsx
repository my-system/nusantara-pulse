import { Link } from 'react-router';
import {
  ArrowRight,
  Compass,
  FlaskConical,
  Gamepad2,
  Image as ImageIcon,
  Layers,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';

const FLAGSHIP_WORKSPACES = [
  {
    id: 'intelligence',
    to: '/intelligence',
    eyebrow: 'Ekonometrika Spasial',
    title: 'Intelligence Lab',
    description:
      'Analisis klaster LISA Moran, dekomposisi ketimpangan Theil, dan deteksi anomali 514 kab/kota.',
    cta: 'Buka Intelligence Lab',
    icon: FlaskConical,
    accentColor: '#0F766E',
  },
  {
    id: 'studio',
    to: '/studio',
    eyebrow: '4 Modul Eksperimental',
    title: 'Innovation Studio',
    description:
      'Rancang koridor megaproyek 514 daerah, cari kembaran DNA 8D, buat Policy Brief 1-klik, & sonifikasi data.',
    cta: 'Buka Innovation Studio',
    icon: Layers,
    accentColor: '#B8652B',
  },
  {
    id: 'simulator',
    to: '/simulator',
    eyebrow: 'Proyeksi 2025–2030',
    title: 'Simulator Anggaran 5 Tahun',
    description:
      'Simulasikan alokasi anggaran Logistik vs Pembangunan Manusia untuk memproyeksikan PDRB per kapita & IPM.',
    cta: 'Jalankan Simulator',
    icon: SlidersHorizontal,
    accentColor: '#111111',
  },
] as const;

export function InteractiveSuiteBanner() {
  return (
    <div className="space-y-4">
      {/* Flagship Analytical Workspaces Spotlight */}
      <section
        aria-label="Ruang Kerja Analitik Unggulan"
        data-testid="overview-flagship-workspaces"
        className="grid grid-cols-1 gap-3.5 md:grid-cols-3"
      >
        {FLAGSHIP_WORKSPACES.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              to={item.to}
              data-testid={`overview-workspace-${item.id}`}
              className="group flex flex-col justify-between rounded-xl border border-[#E5E4DF] bg-white p-5 transition-colors hover:border-[#111111]/45"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
                    style={{ color: item.accentColor }}
                  >
                    {item.eyebrow}
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#ECEAE4] bg-[#FAF9F6] text-[#111111] transition-colors group-hover:border-[#111111] group-hover:bg-[#111111] group-hover:text-white">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <h2 className="mt-2 font-display text-base font-bold tracking-tight text-[#111111]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                  {item.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] group-hover:text-[#B8652B]">
                <span>{item.cta}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </section>

      {/* Interactive Consumer Suite Banner */}
      <section
        aria-label="Suite Interaktif Nusantara"
        data-testid="overview-interactive-banner"
        className="rounded-xl border border-[#111111]/15 bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B8652B]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>INTERACTIVE SUITE · DATA RIIL 514 KAB/KOTA</span>
            </div>
            <h2 className="mt-1 font-display text-base font-bold tracking-tight text-[#111111] sm:text-lg">
              Cek Rapor Kampung Halamanmu, Cari Kota Ideal, atau Main Tebak Nusantara
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
              Ubah statistik resmi BPS menjadi kartu visual 9:16 siap bagikan, temukan kota paling
              cocok dengan gaya hidupmu, atau uji insting data antardaerah.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/play?tab=rapor"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#B8652B]" />
              <span>Rapor 9:16</span>
            </Link>
            <Link
              to="/play?tab=matcher"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
            >
              <Compass className="h-3.5 w-3.5 text-[#047857]" />
              <span>Kota Ideal</span>
            </Link>
            <Link
              to="/play?tab=quiz"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
            >
              <Gamepad2 className="h-3.5 w-3.5 text-[#111111]" />
              <span>Tebak Nusantara</span>
            </Link>
            <Link
              to="/play"
              data-testid="overview-open-play-btn"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#111111] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
            >
              <span>Buka Studio Interaktif</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#E39A67]" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
