import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  Cpu,
  Database,
  FileCode2,
  GitBranch,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  Sigma,
} from 'lucide-react';
import { INDICATORS } from '../data/indicators';
import { PROVINCES_DATA } from '../data/provincesSeed';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { useBpsSyncStore } from '../data/bpsSyncStore';

type CrosswalkFilter = 'all' | 'papua-dob' | 'dki' | 'sulawesi';

const FORMULAS = [
  {
    title: 'Ekstrusi 3D Tahan Outlier (log1p + P98 Clamping)',
    formula: 'h(x) = min(log1p(max(0, x)) / log1p(P98), 1.0) × H_max',
    desc: 'Mencegah satu wilayah dengan PDRB ekstrem (mis. Morowali / Jakarta Pusat) memipihkan 513 kabupaten/kota lain pada kanvas 3D.',
  },
  {
    title: 'Deteksi Outlier Tukey IQR',
    formula: 'High Outlier: x > Q3 + 1.5 × IQR  |  Low Outlier: x < Q1 − 1.5 × IQR',
    desc: 'Mengidentifikasi anomali statistik secara non-parametrik tanpa terdistorsi oleh skewness distribusi ekonomi.',
  },
  {
    title: 'Pencocokan Pembanding Statistik (Peer Matcher)',
    formula: 'd(i, j) = √( Σ (z_i,m − z_j,m)² / |M| )  →  Sim = 100 × exp(−0.65 × d)',
    desc: 'Menghitung jarak Euclidean terstandarisasi Z-score lintas PDRB, IPM, Kemiskinan, dan Konektivitas untuk menemukan 5 wilayah paling identik.',
  },
  {
    title: 'Elastisitas Kebijakan Empiris (Damped Cross-Sectional OLS)',
    formula: 'β_eff = 0.42 × Cov(X, Y) / Var(X)',
    desc: 'Slope regresi silang 514 kabupaten/kota diredam dengan faktor konservatif 0,42× agar simulasi What-If tetap realistis dan terukur.',
  },
];

export function MethodologyPage() {
  const [crosswalkQuery, setCrosswalkQuery] = useState('');
  const [crosswalkFilter, setCrosswalkFilter] = useState<CrosswalkFilter>('papua-dob');
  const bpsSync = useBpsSyncStore();

  const crosswalkRows = useMemo(() => {
    const q = crosswalkQuery.trim().toLowerCase();
    const combined = [...REGENCIES_DATA, ...PROVINCES_DATA];

    return combined
      .filter((r) => {
        const provPrefix = r.bpsCode.slice(0, 2);
        if (crosswalkFilter === 'papua-dob') {
          if (!['93', '94', '95', '96'].includes(provPrefix)) return false;
        } else if (crosswalkFilter === 'dki') {
          if (provPrefix !== '31') return false;
        } else if (crosswalkFilter === 'sulawesi') {
          if (r.islandGroup !== 'Sulawesi') return false;
        }

        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          r.bpsCode.includes(q) ||
          (r.kemendagriCode?.toLowerCase().includes(q) ?? false) ||
          r.provinceName.toLowerCase().includes(q)
        );
      })
      .slice(0, 48);
  }, [crosswalkQuery, crosswalkFilter]);

  return (
    <div
      data-testid="methodology-page"
      className="bg-carto-grid min-h-[100dvh] w-full"
    >
      <div className="mx-auto max-w-[1320px] space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Header */}
        <header className="border-b border-slate-800/80 pb-5">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-cyan-400">
            <FileCode2 className="h-3.5 w-3.5" />
            <span>Data Observatory · Methodology &amp; Architecture Audit</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-slate-50 sm:text-3xl">
            Metodologi Statistik, Kamus Data &amp; Crosswalk 38/514
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-400">
            Dokumentasi transparan sumber indikator, pemetaan primary key 4 digit Kemendagri↔BPS
            (termasuk 4 Daerah Otonomi Baru Papua), formula analitik, serta arsitektur Static-First
            $0 Vercel yang mengisolasi konteks WebGL2 secara ketat.
          </p>
        </header>

        {/* SECTION 0: INTEGRASI WEBAPI BPS */}
        <section aria-label="Integrasi WebAPI BPS">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-[#B8652B]" />
                <h2 className="font-display text-lg font-semibold text-[#111111]">
                  Integrasi Data Resmi WebAPI BPS (Domain 0000 · 2022–2025)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#6B6B73]">
                5 indikator makro utama diambil dari portal resmi webapi.bps.go.id lewat proxy server
                terproteksi; 3 indikator komposit/BNPB tetap dipelihara sebagai pelengkap struktural.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void bpsSync.hydrateFromServer(true)}
              disabled={bpsSync.syncing}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#111111] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${bpsSync.syncing ? 'animate-spin' : ''}`} />
              <span>{bpsSync.syncing ? 'Menyinkronkan BPS...' : 'Sinkronkan Ulang BPS'}</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#E5E4DF] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] bg-[#FAF9F6] px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                    bpsSync.source === 'live-bps'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-[#E5E4DF] bg-white text-[#111111]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      bpsSync.source === 'live-bps' ? 'bg-emerald-600' : 'bg-[#B8652B]'
                    }`}
                  />
                  {bpsSync.source === 'live-bps'
                    ? 'WebAPI BPS Live Aktif'
                    : 'Snapshot Resmi BPS 2022–2025'}
                </span>
                <span className="font-mono text-[11px] text-[#6B6B73]">
                  Tahun Historis: {bpsSync.years.join(', ')}
                </span>
              </div>
              <span className="font-mono text-[10px] text-[#6B6B73]">
                Sinkronisasi: {new Date(bpsSync.fetchedAt).toLocaleString('id-ID')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5E4DF] font-mono text-[10px] uppercase tracking-[0.06em] text-[#6B6B73]">
                    <th className="px-4 py-2.5">Var ID</th>
                    <th className="px-4 py-2.5">Variabel Resmi BPS</th>
                    <th className="px-4 py-2.5 text-right">Cakupan Provinsi</th>
                    <th className="px-4 py-2.5 text-right">Cakupan Kab/Kota</th>
                    <th className="px-4 py-2.5 text-right">Periode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE4]">
                  {bpsSync.variables.map((item) => (
                    <tr key={item.metricId} className="hover:bg-[#FAF9F6]">
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#B8652B]">
                        var={item.varId}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#111111]">{item.title}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#111111]">
                        {item.matchedProvinces} / 38
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#52525B]">
                        {item.level === 'both' ? `${item.matchedRegencies} / 514` : 'Agregat Provinsi'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-[#6B6B73]">
                        {item.years[0]}–{item.years[item.years.length - 1]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(bpsSync.note || bpsSync.lastError) && (
              <div className="border-t border-[#ECEAE4] bg-[#FAF9F6] px-4 py-2.5 text-[11px] text-[#52525B]">
                {bpsSync.lastError ?? bpsSync.note}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 1: INDICATOR DICTIONARY */}
        <section aria-label="Kamus Indikator Makro">
          <div className="mb-3 flex items-center gap-2">
            <Database className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-lg font-semibold text-slate-100">
              1. Kamus {INDICATORS.length} Indikator Makro &amp; Polaritas
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {INDICATORS.map((ind) => (
              <div key={ind.id} className="tactical-card rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10px] uppercase text-cyan-300">
                    {ind.id}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[10px] ${
                      ind.polarity === 'higher-is-better'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {ind.polarity === 'higher-is-better' ? '↑ Lebih Tinggi Baik' : '↓ Lebih Rendah Baik'}
                  </span>
                </div>
                <h3 className="mt-2.5 font-display text-sm font-semibold text-slate-100">
                  {ind.label}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {ind.description}
                </p>
                <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5 font-mono text-[10px] text-slate-400">
                  <span>Satuan: {ind.unit}</span>
                  <span className="uppercase">{ind.category}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 2: INTERACTIVE KEMENDAGRI <-> BPS CROSSWALK LOOKUP */}
        <section aria-label="Crosswalk Kemendagri dan BPS" data-showcase-id="methodology-crosswalk">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <h2 className="font-display text-lg font-semibold text-slate-100">
                  2. Verifikasi Crosswalk Primary Key Kemendagri ↔ BPS
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Audit integritas kode wilayah 4 digit untuk DKI Jakarta dan 4 DOB Papua (93–96)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'papua-dob', label: '4 DOB Papua (93–96)' },
                  { id: 'dki', label: 'DKI Jakarta (31)' },
                  { id: 'sulawesi', label: 'Sulawesi' },
                  { id: 'all', label: 'Semua 552' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCrosswalkFilter(tab.id)}
                  className={`min-h-[36px] rounded-lg border px-2.5 font-mono text-[11px] transition-colors ${
                    crosswalkFilter === tab.id
                      ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="tactical-card overflow-hidden rounded-2xl">
            <div className="border-b border-slate-800/80 p-3.5">
              <div className="relative max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={crosswalkQuery}
                  onChange={(e) => setCrosswalkQuery(e.target.value)}
                  placeholder="Cari kode BPS (mis. 9524, 9409, 3171) atau nama wilayah..."
                  aria-label="Cari di tabel crosswalk Kemendagri dan BPS"
                  className="h-10 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="max-h-[340px] overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-950/95">
                  <tr className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-400">
                    <th className="px-4 py-2.5">BPS Code</th>
                    <th className="px-4 py-2.5">Kemendagri</th>
                    <th className="px-4 py-2.5">Nama Wilayah</th>
                    <th className="px-4 py-2.5">Provinsi (Kode)</th>
                    <th className="px-4 py-2.5">Level</th>
                    <th className="px-4 py-2.5 text-right">Dossier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {crosswalkRows.map((row) => (
                    <tr key={`${row.level}-${row.bpsCode}`} className="hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono font-semibold text-cyan-300 tabular-nums">
                        {row.bpsCode}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-300 tabular-nums">
                        {row.kemendagriCode ?? '—'}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-100">{row.name}</td>
                      <td className="px-4 py-2.5 text-slate-300">
                        {row.provinceName}{' '}
                        <span className="font-mono text-[10px] text-slate-500">
                          ({row.provinceCode})
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[10px] uppercase text-slate-400">
                        {row.level}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link
                          to={`/region/${row.bpsCode}`}
                          className="font-mono text-[11px] text-cyan-300 hover:underline"
                        >
                          Buka →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* SECTION 3: STATISTICAL ENGINE FORMULAS */}
        <section aria-label="Rumus Mesin Statistik">
          <div className="mb-3 flex items-center gap-2">
            <Sigma className="h-4 w-4 text-violet-400" />
            <h2 className="font-display text-lg font-semibold text-slate-100">
              3. Formula Mesin Statistik &amp; Skalasi Visual
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {FORMULAS.map((f) => (
              <div key={f.title} className="tactical-card rounded-2xl p-4">
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  {f.title}
                </h3>
                <code className="mt-2 block overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-2 font-mono text-[11px] text-cyan-300">
                  {f.formula}
                </code>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 4: STATIC-FIRST $0 VERCEL ARCHITECTURE DIAGRAM */}
        <section
          aria-label="Arsitektur Static-First Vercel"
          data-showcase-id="methodology-architecture"
        >
          <div className="mb-3 flex items-center gap-2">
            <Cpu className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-lg font-semibold text-slate-100">
              4. Arsitektur Hybrid WebGL2 &amp; Static-First ($0 Vercel)
            </h2>
          </div>

          <div className="tactical-card grid grid-cols-1 gap-4 rounded-2xl p-5 md:grid-cols-3">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-emerald-300">
                <Layers className="h-4 w-4" />
                <span>ZERO-WEBGL ROUTES</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Rute <code className="text-emerald-200">/</code>,{' '}
                <code className="text-emerald-200">/region/:code</code>,{' '}
                <code className="text-emerald-200">/stories</code>,{' '}
                <code className="text-emerald-200">/rankings</code>,{' '}
                <code className="text-emerald-200">/compare</code>, dan{' '}
                <code className="text-emerald-200">/simulator</code> menggunakan SVG vektor
                ringan (0 konteks WebGL2) untuk FCP super cepat.
              </p>
            </div>

            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/8 p-4">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-cyan-300">
                <GitBranch className="h-4 w-4" />
                <span>ISOLATED WEBGL2 SANDBOX</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                MapLibre GL + Deck.gl hanya di-mount di{' '}
                <code className="text-cyan-200">/explorer</code> melalui{' '}
                <code>React.lazy</code>, dengan cleanup eksplisit{' '}
                <code>overlay.finalize()</code> dan <code>map.remove()</code> saat pindah rute.
              </p>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-amber-300">
                <Database className="h-4 w-4" />
                <span>ON-DEMAND STATIC ASSETS</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                GeoJSON 514 wilayah dan audio VO Showcase (<code>preload=&quot;none&quot;</code>)
                hanya diunduh saat diminta, disajikan via CDN Vercel dengan header{' '}
                <code>immutable</code> tanpa backend berbayar.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default MethodologyPage;
