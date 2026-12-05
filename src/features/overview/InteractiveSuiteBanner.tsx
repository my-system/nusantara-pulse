import { Link } from 'react-router';
import { ArrowRight, Compass, Gamepad2, Image as ImageIcon, Sparkles } from 'lucide-react';

export function InteractiveSuiteBanner() {
  return (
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
  );
}
