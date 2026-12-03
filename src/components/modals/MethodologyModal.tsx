import { useEffect, useState } from 'react';
import { BookOpen, Calculator, Globe2, X } from 'lucide-react';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import { INDICATORS } from '../../data/indicators';

type ModalTab = 'dictionary' | 'formulas' | 'architecture';

export function MethodologyModal() {
  const isOpen = useTelemetryStore((s) => s.isMethodologyOpen);
  const setOpen = useTelemetryStore((s) => s.setMethodologyOpen);
  const [activeTab, setActiveTab] = useState<ModalTab>('dictionary');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="methodology-title"
      data-testid="methodology-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060A12]/80 p-3 md:p-6"
      onClick={() => setOpen(false)}
    >
      <div
        className="hud-panel flex max-h-[86dvh] w-full max-w-[820px] flex-col overflow-hidden rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <h2
              id="methodology-title"
              className="text-base font-semibold text-slate-100"
            >
              Metodologi, Kamus Indikator & Arsitektur Spasial
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Transparansi sumber rujukan resmi, rumus statistik sisi klien, dan
              standar kode wilayah BPS 4 digit.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup modal metodologi"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Bagian metodologi"
          className="flex items-center gap-1 overflow-x-auto border-b border-slate-800/90 px-4 py-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'dictionary'}
            onClick={() => setActiveTab('dictionary')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
              activeTab === 'dictionary'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Sumber Data & Kamus Indikator
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'formulas'}
            onClick={() => setActiveTab('formulas')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
              activeTab === 'formulas'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            Rumus & Mesin Statistik
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'architecture'}
            onClick={() => setActiveTab('architecture')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
              activeTab === 'architecture'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
            }`}
          >
            <Globe2 className="h-3.5 w-3.5" />
            Integrasi Wilayah & Keterbatasan
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 text-xs leading-relaxed text-slate-300">
          {activeTab === 'dictionary' && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                    <th className="py-2 pr-3 font-medium">Indikator</th>
                    <th className="px-3 py-2 font-medium">Satuan</th>
                    <th className="px-3 py-2 font-medium">Polaritas</th>
                    <th className="pl-3 py-2 font-medium">Sumber Rujukan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {INDICATORS.map((ind) => (
                    <tr key={ind.id} className="align-top">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-100">
                          {ind.label}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {ind.description}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-cyan-300">
                        {ind.unit}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px]">
                        {ind.polarity === 'higher-is-better' ? (
                          <span className="text-emerald-400">↑ Lebih tinggi baik</span>
                        ) : (
                          <span className="text-amber-400">↓ Lebih rendah baik</span>
                        )}
                      </td>
                      <td className="pl-3 py-2.5 text-[11px] text-slate-400">
                        {ind.source}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'formulas' && (
            <div className="space-y-4">
              <p className="text-slate-300">
                Seluruh perhitungan statistik berjalan 100% di sisi klien
                menggunakan modul Pure TypeScript tanpa server database maupun
                WASM berat, dengan waktu komputasi &lt;10 ms untuk seluruh 514
                Kabupaten/Kota.
              </p>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <h3 className="text-xs font-semibold text-cyan-300">
                    1. Z-Score & Deteksi Pencilan (IQR)
                  </h3>
                  <p className="mt-1.5 font-mono text-[11px] text-slate-200">
                    Z = (x − μ) / σ &nbsp;·&nbsp; IQR = Q3 − Q1
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Wilayah diklasifikasikan sebagai <em>High Outlier</em> jika
                    nilai &gt; Q3 + 1,5 × IQR, atau <em>Low Outlier</em> jika
                    nilai &lt; Q1 − 1,5 × IQR.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <h3 className="text-xs font-semibold text-cyan-300">
                    2. Korelasi Pearson (r) & Spearman (ρ)
                  </h3>
                  <p className="mt-1.5 font-mono text-[11px] text-slate-200">
                    r = Σ(xᵢ−x̄)(yᵢ−ȳ) / √[Σ(xᵢ−x̄)² Σ(yᵢ−ȳ)²]
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Spearman ρ menerapkan rumus Pearson pada peringkat rata-rata
                    (<em>tie-adjusted ranks</em>) sehingga tahan terhadap
                    pencilan PDRB ekstraktif seperti tambang migas & nikel.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <h3 className="text-xs font-semibold text-cyan-300">
                    3. Klasifikasi 4 Kuadran Berbasis Median
                  </h3>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Memetakan wilayah terhadap median sumbu X dan Y secara sadar
                    polaritas: <strong className="text-emerald-400">Unggul (HH)</strong>,{' '}
                    <strong className="text-amber-400">Paradoks (HL)</strong>,{' '}
                    <strong className="text-cyan-400">Potensial (LH)</strong>, dan{' '}
                    <strong className="text-rose-400">Prioritas (LL)</strong>.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <h3 className="text-xs font-semibold text-cyan-300">
                    4. Normalisasi Perseptual Radar (Tahan Outlier)
                  </h3>
                  <p className="mt-1.5 font-mono text-[11px] text-slate-200">
                    Skor = clamp((f(x) − f(min)) / (f(P98) − f(min)), 0, 1) × 100
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Menggunakan kompresi <code className="text-slate-200">log1p</code>{' '}
                    (untuk PDRB & Kepadatan) dengan batas P98 agar outlier ekstrem
                    tidak memipihkan perbandingan wilayah lain. Indikator
                    rendah-lebih-baik otomatis dibalik (100 − skor).
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 md:col-span-2">
                  <h3 className="text-xs font-semibold text-cyan-300">
                    5. Skala Kartografi Sequential, Diverging (Δ Median), Okabe-Ito & Matriks Bivariat 3×3
                  </h3>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Mendukung palet Sequential (P02–P98), Diverging terpusat di
                    Median Nasional (defisit Rose ↔ netral Slate ↔ surplus Emerald),
                    palet ramah buta warna <strong>Okabe-Ito</strong>, serta
                    <strong> Matriks Bivariat 3×3</strong> (Tinggi 3D × Warna
                    tertil). Nilai kosong / <code className="text-slate-200">NaN</code>{' '}
                    selalu dirender dalam warna netral slate (<em>No Data</em>) dan
                    tidak pernah dipetakan sebagai median.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'architecture' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <h3 className="text-xs font-semibold text-cyan-300">
                  Harmonisasi Primary Key BPS 4 Digit & Kemendagri
                </h3>
                <p className="mt-1.5 text-slate-300">
                  Seluruh penggabungan data geospasial, pencarian cepat, dan
                  analitik menggunakan <strong>Kode Wilayah 4 Digit BPS</strong>{' '}
                  (<code className="text-cyan-300">bpsCode</code>, misal{' '}
                  <code className="text-cyan-300">3171</code> Jakarta Pusat,{' '}
                  <code className="text-cyan-300">7271</code> Kota Palu) yang
                  diharmonisasi deterministik ke kode{' '}
                  <strong>Kemendagri</strong> (
                  <code className="text-cyan-300">31.71</code>,{' '}
                  <code className="text-cyan-300">72.71</code>) — bukan pencocokan
                  string nama daerah. Pendekatan ini mencegah konflik ejaan antara
                  BPS, Kemendagri, dan batas resmi BIG/Ina-Geoportal.
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <h3 className="text-xs font-semibold text-cyan-300">
                  Pemekaran 38 Provinsi (Termasuk 4 DOB Papua)
                </h3>
                <p className="mt-1.5 text-slate-300">
                  Skema wilayah telah mengakomodasi 38 Provinsi mutakhir,
                  termasuk empat Daerah Otonomi Baru (DOB) Papua:{' '}
                  <strong>Papua Selatan (9300 / Kem 93)</strong>,{' '}
                  <strong>Papua Tengah (9400 / Kem 94)</strong>,{' '}
                  <strong>Papua Pegunungan (9500 / Kem 95)</strong>, dan{' '}
                  <strong>Papua Barat Daya (9600 / Kem 96)</strong> beserta
                  sebaran seluruh 514 Kabupaten/Kota.
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <h3 className="text-xs font-semibold text-amber-300">
                  Dataset Historis 2022–2025, Proyeksi 2026–2030 & Kesiapan Produksi $0
                </h3>
                <p className="mt-1.5 text-slate-300">
                  Aplikasi berjalan sebagai SPA murni tanpa backend ($0 hosting
                  di Vercel). Dataset mencakup seri{' '}
                  <strong>Historis 2022–2025</strong> dan{' '}
                  <strong>Proyeksi 2026–2030</strong> agar eksplorasi serta
                  Showcase tetap instan dan deterministik. Batas poligon produksi
                  BIG/BPS hasil penyederhanaan{' '}
                  <code className="text-slate-200">mapshaper</code> dapat langsung
                  diarahkan via{' '}
                  <code className="text-cyan-300">/public/data/geo-manifest.json</code>{' '}
                  ke{' '}
                  <code className="text-cyan-300">
                    indonesia-38-provinces.geojson
                  </code>{' '}
                  dan{' '}
                  <code className="text-cyan-300">
                    indonesia-514-regencies.geojson
                  </code>{' '}
                  tanpa mengubah kode aplikasi.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
