# Panduan Prompt Upgrade v1 → v2.0 — Nusantara Pulse 3D

**Platform Target:** Google AI Studio Build (React 19 + TypeScript + Tailwind CSS + Vite) → Deploy \$0 di **Vercel Hobby**
**Basis Kode:** Repositori `nusantara-pulse-main` (v1) — **WAJIB dipertahankan & direfactor, bukan dibangun ulang dari nol.**
**Gaya Visual:** Dark Technical Cartography 2.0 (Palantir / Bloomberg Terminal / The Pudding)

---

## Cara Menggunakan File Ini di Google AI Studio Build

1. **Buka proyek `nusantara-pulse-main` (v1)** Anda di Google AI Studio Build.
2. **Tempelkan `MASTER SPEC CONTEXT v2.0` bersama `PROMPT #1`** pada giliran pertama.
3. **Eksekusi satu fase per giliran.** Pastikan `tsc --noEmit` lulus dan pratinjau browser menunjukkan **0 error** sebelum melanjutkan ke prompt berikutnya.
4. **Uji fitur v1 di tiap fase:** Pastikan `/explorer`, Peta 3D, *Showcase Director* (`showcase-vo.mp3`), dan `analyticsEngine.ts` tetap berjalan normal tanpa regresi.

---

## MASTER SPEC CONTEXT v2.0 (Sertakan di Awal Prompt #1)

```text
### KONTEKS ARSITEKTUR WAJIB: NUSANTARA PULSE 3D v2.0 (MULTI-PAGE UPGRADE)
- **Infrastruktur & Batasan Keras:** 100% Static-First SPA di Vercel Hobby ($0 backend/DB). Nol Node.js API di runtime `src/`. Wajib iframe-safe (bungkus semua akses `localStorage` dan `window.history` dalam `try/catch`).
- **Arsitektur Rute Final (7 Ruang Kerja Terpadu):**
  1. `/` — Executive Command Portal (Editorial Landing & Live National Paradox Summary)
  2. `/explorer` — 3D Geospatial Atlas + Showcase Director (Migrasi penuh dari v1 `App.tsx`)
  3. `/region/:code` — Regional Intelligence Dossier (38 Provinsi & 514 Kab/Kota)
  4. `/stories` & `/stories/:slug` — Interactive Scrollytelling Data Journalism (3 Esai Investigasi)
  5. `/rankings` — National Telemetry Matrix (Virtualized 514 Leaderboard & Anomaly Explorer)
  6. `/simulator` — Policy & What-If Scenario Simulator (Berbasis elastisitas empiris 514 daerah)
  7. `/compare` — Dedicated Head-to-Head & Cohort Benchmarking Studio
  8. `/methodology` — Data Observatory, Kemendagri-BPS Crosswalk Explorer & System Architecture
- **Routing & URL State:** Gunakan `react-router` (v7 library mode / `BrowserRouter` dengan fallback aman di sandbox iframe) + `React.lazy` & `Suspense` untuk *route-level code splitting*.
- **Manajemen WebGL2 Lintas-Halaman (HYBRID — ANTI-CRASH):**
  - WebGL2 (`MapLibre GL` + `Deck.gl`) **HANYA** di-mount di rute `/explorer` dengan cleanup eksplisit (`map.remove()` & `overlay.finalize()`) saat unmount.
  - Rute `/`, `/stories/:slug`, dan `/region/:code` wajib memakai peta vektor 2D ringan (SVG/Canvas berbasis koordinat GeoJSON yang sudah ada) agar **0 kebocoran WebGL context** dan FCP < 1,2 detik.
- **Design System "Dark Technical Cartography 2.0" (5-Level Surface Elevation):**
  - Level 0 (Canvas/Ocean): `#060A12`
  - Level 1 (Page Surface): `#0B1120`
  - Level 2 (Card/Table Surface): `#111A2E`
  - Level 3 (HUD Glass Panel): `rgba(15, 23, 42, 0.80)` + `backdrop-filter: blur(12px)` + border `1px solid rgba(148, 163, 184, 0.14)`
  - Level 4 (Modal / Command Palette `⌘K`): `#162038` dengan border `rgba(34, 211, 238, 0.25)`
  - Semantic Accents: Cyan `#22D3EE`, Amber `#F59E0B`, Emerald `#10B981`, Coral `#FB7185`, Violet `#A78BFA`.
  - Tipografi: `Inter` (editorial & UI) + `JetBrains Mono` (`tabular-nums` wajib untuk semua angka, kode BPS/Kemendagri, dan koordinat).
- **Optimasi Aset:** `public/assets/showcase-vo.mp3` (~1 MB) HANYA boleh diunduh saat pengguna menekan Play Showcase di `/explorer`, BUKAN saat page load awal.
```

---

## PROMPT #1 — FASE 1: Refactor Fondasi v1, App Shell Terpadu, Router, URL State & Global `⌘K`

> **Tujuan:** Memecah file gemuk v1 agar aman diiterasi, memasang sistem navigasi multi-halaman + *Command Palette* `⌘K`, dan memindahkan seluruh fitur v1 ke `/explorer` tanpa merusak satu pun fitur yang sudah jalan.

```text
Lakukan **Fase 1 Upgrade v2.0** pada repositori **Nusantara Pulse 3D** dengan mengikuti seluruh aturan pada **MASTER SPEC CONTEXT v2.0**.

Fokus Fase 1: Refactor file gemuk v1, bangun App Shell & Routing, pasang Global Command Palette (`⌘K`), dan migrasikan seluruh peta v1 ke rute `/explorer` tanpa regresi. Halaman baru lainnya cukup dibuat sebagai placeholder rapi terlebih dahulu.

Kerjakan langkah-langkah berikut:

1. **Setup Routing & Lazy Loading (`src/app/router.tsx`, `src/App.tsx`):**
   - Pasang `react-router` (library mode) dengan `React.lazy` untuk rute: `/`, `/explorer`, `/region/:code`, `/stories`, `/stories/:slug`, `/rankings`, `/simulator`, `/compare`, `/methodology`, dan fallback `*` ke `/`.
   - Buat utilitas sinkronisasi URL yang iframe-safe (`src/utils/urlState.ts`) agar parameter seperti `/explorer?focus=7206&mode=bivariate&year=2025` atau `/compare?codes=3171,7206,9501` langsung dibaca dan disinkronkan ke Zustand store.

2. **App Shell Terpadu (`src/layouts/TelemetryAppShell.tsx`):**
   - **Desktop (`≥ 768px`):** Pasang *Collapsible Telemetry Navigation Rail* di sisi kiri (lebar 64px collapsed / 220px expanded) berisi tautan ke 7 ruang kerja (Overview, Atlas 3D, Rankings, Stories, Simulator, Compare, Observatory), tombol cepat **Command Palette (`⌘K`)**, dan tombol **Zen / Live Presentation Mode** (menyembunyikan rail saat presentasi).
   - **Mobile (`< 768px`):** Pasang *Bottom Navigation Bar* ergonomis (tinggi ≥56px + `env(safe-area-inset-bottom)`, area sentuh ≥44×44px) dengan 5 tab utama (`Home`, `Atlas`, `Rank`, `Stories`, `Menu`).
   - Pastikan rute `/explorer` tetap mendapatkan kanvas penuh (`100dvh`) dan rail tidak menutupi `ControlDock` atau `InteractiveMapLegend`.

3. **Global Command Palette (`src/components/ui/CommandPalette.tsx`):**
   - Bisa dibuka dari mana saja dengan `Cmd/Ctrl + K` atau tombol pencarian di rail.
   - Mendukung pencarian instan lintas kategori: (a) 38 Provinsi & 514 Kab/Kota (by nama atau kode 4 digit), (b) Navigasi ke semua halaman, (c) Preset analisis cepat (mis. *"Buka Paradoks Sulawesi Tengah di Atlas 3D"*, *"Bandingkan Sentra Tambang vs Metropolitan"*).

4. **Refactor Terukur 3 File Gemuk v1 (Tanpa Regresi):**
   - Pecah `MapCanvas3D.tsx` menjadi sub-modul bersih di `src/features/explorer/map/` (mis. `useMapInstance.ts`, `buildDeckLayers.ts`, `MapCanvas3D.tsx`) dan pastikan ada cleanup eksplisit WebGL2 (`map.remove()`, `overlay.finalize()`) saat komponen unmount.
   - Pecah `ShowcaseDirector.tsx` agar audio `public/assets/showcase-vo.mp3` menggunakan `preload="none"` dan hanya di-fetch ketika pengguna menekan tombol Play Showcase.
   - Rapikan `InteractiveMapLegend.tsx` agar modular dan tidak tumpang tindih dengan `TelemetryAppShell`.
   - Pindahkan halaman utama v1 ke `src/pages/ExplorerPage.tsx`. Tambahkan tombol *"Buka Dossier Lengkap →"* di dalam `RegionalIntelligenceDrawer.tsx` yang menavigasi ke `/region/:code`.

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit` lulus 0 error dan unit test `analyticsEngine.test.ts` tetap lulus.
- Rute `/explorer` berfungsi 100% identik dengan v1 (38 prov ↔ 514 kab/kota, Bivariate 3D, Flow Arc, Analytics Lab, Showcase Audio VO).
- Berpindah dari `/explorer` ke rute lain dan kembali lagi ke `/explorer` tidak memicu `webglcontextlost` atau error console.
- Command Palette `⌘K` terbuka mulus dan bisa melompat ke wilayah/halaman.
```

---

## PROMPT #2 — FASE 2: Executive Command Portal (`/`) & Design System Elevation 2.0

> **Tujuan:** Membangun gerbang editorial `/` yang memukau rekruter dalam 10 detik pertama tanpa membebani GPU, sekaligus menetapkan token elevasi permukaan 5 tingkat di `src/index.css`.

```text
Lanjutkan upgrade **Nusantara Pulse 3D v2.0** ke **Fase 2**. Pertahankan semua fitur Fase 1 agar tetap stabil.

Kerjakan langkah-langkah berikut:

1. **Ekspansi Design System Tokens (`src/index.css`):**
   - Definisikan 5 tingkat *Surface Elevation Tokens* (`--surface-0` s.d. `--surface-4`), skala tipografi *Editorial vs Tactical*, utilitas pola kisi kartografi halus (`.bg-carto-grid`), dan aksen *tactical corner brackets* minimalis untuk kartu KPI.
   - Pastikan seluruh angka menggunakan `font-mono tabular-nums` dan hormati `prefers-reduced-motion`.

2. **Halaman Executive Command Portal (`src/pages/OverviewPage.tsx` untuk rute `/`):**
   - **Hero Split Section (Desktop 16:9 / Stack di Mobile):**
     - Kiri: Headline editorial tajam (*"Paradoks Kemakmuran & Konektivitas Nusantara"*), subjudul singkat berbasis data 38 Provinsi & 514 Kab/Kota, serta 3 CTA jelas: **1. Putar Film Showcase (3D)** → `/explorer?showcase=1`, **2. Buka Atlas 3D Interaktif** → `/explorer`, **3. Baca Investigasi Data** → `/stories`.
     - Kanan: **Lightweight Vector Archipelago Preview** (peta siluet SVG ringan Indonesia yang memvisualisasikan 5–6 titik anomali bercahaya secara interaktif—TIDAK menggunakan WebGL2 agar FCP < 1,2 detik). Mengklik titik langsung melompat ke `/region/:code`.
   - **Live National Telemetry Strip:** 4 kartu KPI yang dihitung langsung dari `analyticsEngine.ts` (Median PDRB per Kapita, Kesenjangan IPM Tertinggi vs Terendah, Jumlah Wilayah Anomali *High-Low Paradoks*, dan Cakupan 38 Provinsi / 514 Kab-Kota).
   - **Featured Paradox Cards (3 Kartu Sorotan):** Menampilkan 3 temuan data paling tajam (mis. *Paradoks Ekstraktif Morowali/Sulteng*, *Konsentrasi Jasa Jawa*, *Tantangan Konektivitas 4 DOB Papua*) dengan angka aktual, mini-badge kuadran, dan tautan langsung ke `/region/:code`, `/explorer?focus=...`, atau `/stories/...`.
   - **Workspace Directory Grid:** Kartu ringkas akses cepat ke `/rankings`, `/simulator`, `/compare`, dan `/methodology`.

3. **Optimasi Lazy-Load Aset GeoJSON (`src/data/indonesiaGeo.ts`):**
   - Pastikan file GeoJSON 514 kab/kota (`514 KB`) hanya di-fetch saat benar-benar dibutuhkan (di `/explorer` level `regency` atau saat pengguna membuka detail spasial), tidak di-fetch pada halaman `/`.

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit` lulus 0 error.
- Halaman `/` tampil mewah bergaya *Dark Technical Cartography 2.0*, responsif di desktop 16:9 dan mobile 390px, tanpa memuat WebGL2 maupun `showcase-vo.mp3` saat awal muat.
- Semua tombol CTA dan titik sorotan di `/` berhasil menavigasi dengan parameter URL yang tepat ke `/explorer` dan `/region/:code`.
```

---

## PROMPT #3 — FASE 3: Regional Intelligence Dossier (`/region/:code`) & Export Executive Brief

> **Tujuan:** Mengubah profil daerah menjadi halaman laporan eksekutif penuh yang bisa dibagikan lewat URL, dilengkapi pencari wilayah pembanding (*Peer Group Matcher*) dan fitur cetak PDF/Brief.

```text
Lanjutkan upgrade **Nusantara Pulse 3D v2.0** ke **Fase 3**. Fokus pada pembangunan halaman **Regional Intelligence Dossier (`/region/:code`)**.

Kerjakan langkah-langkah berikut:

1. **Ekspansi Mesin Analitik (`src/engine/peerMatcher.ts` & `src/types/dossier.ts`):**
   - Buat fungsi `findStatisticalPeers(records, targetCode, metricIds, year, topK = 5)` yang menghitung jarak Euclidean terstandarisasi (berbasis Z-score lintas indikator utama) untuk menemukan 5 provinsi/kabupaten yang paling mirip secara profil struktural dengan wilayah target.
   - Buat helper agregasi `buildRegionalDossier(code, year)` yang merangkum seluruh metrik, peringkat nasional & provinsi, Z-score, status kuadran, *auto-insight* multi-dimensi, dan daftar arus konektivitas (`connectivityArcs`) yang terhubung dengan wilayah tersebut.

2. **Halaman Regional Intelligence Dossier (`src/pages/RegionDossierPage.tsx`):**
   - **Hero Telemetry Header:** Breadcrumb (`Indonesia / [Pulau] / [Provinsi] / [Wilayah]`), badge kode 4 digit `BPS/Kemendagri`, status kuadran, dan 4 tombol aksi: *"Lihat di Peta 3D"* (`/explorer?focus=:code`), *"Uji di Simulator"* (`/simulator?target=:code`), *"Bandingkan"* (`/compare?codes=:code`), dan *"Cetak / Export Brief (PDF)"*.
   - **Mini Locator Map (SVG Ringan — Non-WebGL2):** Peta vektor mini yang menyorot posisi wilayah terhadap pulau/provinsinya.
   - **4-Dimension Scorecard Grid:** Kartu metrik (Ekonomi, Pembangunan Manusia, Konektivitas, Risiko) lengkap dengan nilai `tabular-nums`, delta YoY, bar posisi persentil nasional, dan indikator Z-score.
   - **Historical Trajectory Chart (2022–2025):** Grafik ECharts (`LineChart`) membandingkan tren wilayah ini terhadap **Median Nasional** dan **Rata-rata Provinsinya**.
   - **Statistical Peer Group Table:** Menampilkan 5 wilayah paling mirip dari `peerMatcher.ts` dengan skor kemiripan (%) dan tombol 1-klik untuk langsung membandingkan di `/compare`.
   - **Connectivity Profile:** Menampilkan rute logistik/maritim masuk & keluar terkait (jika tersedia di `connectivityArcs.ts`).

3. **Export Executive Brief (`@media print` di `src/index.css`):**
   - Tambahkan aturan CSS `@media print` yang rapi sehingga saat pengguna menekan *"Cetak / Export Brief (PDF)"* (`window.print()`), navigation rail dan tombol interaktif disembunyikan, dan halaman dicetak dalam format laporan eksekutif yang bersih dan terbaca jelas.
   - Tambahkan tombol *"Salin Tautan Dossier"* dengan notifikasi toast konfirmasi.

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit` lulus 0 error.
- Membuka `/region/7206`, `/region/3171`, atau kode provinsi seperti `/region/3100` langsung merender dossier lengkap tanpa error; kode tidak valid menampilkan halaman *Region Not Found* dengan saran pencarian.
- *Peer Group Matcher* menampilkan 5 wilayah pembanding yang masuk akal secara statistik.
- Mode print preview (`window.print()`) menghasilkan layout laporan yang rapi.
```

---

## PROMPT #4 — FASE 4: National Telemetry Matrix (`/rankings`) & Benchmarking Studio (`/compare`)

> **Tujuan:** Membangun tabel terminal analitik 514 kab/kota yang super cepat (virtualized) dan studio perbandingan 2–6 wilayah dengan URL yang bisa dibagikan.

```text
Lanjutkan upgrade **Nusantara Pulse 3D v2.0** ke **Fase 4**. Fokus pada dua halaman analitik berdensitas tinggi: **National Telemetry Matrix (`/rankings`)** dan **Benchmarking Studio (`/compare`)**.

Kerjakan langkah-langkah berikut:

1. **Halaman National Telemetry Matrix (`src/pages/RankingsPage.tsx` untuk `/rankings`):**
   - **Toolbar Filter & Kontrol:** Switch 38 Provinsi ↔ 514 Kab/Kota, pemilih tahun, pencarian nama/kode, filter grup pulau, filter cepat kuadran (`High-High`, `High-Low Paradoks`, `Low-High`, `Low-Low`), dan toggle **"Hanya Outlier (Tukey IQR)"**.
   - **Virtualized Data Table (Gaya Bloomberg/Refinitiv):**
     - Implementasikan virtualisasi baris (gunakan `@tanstack/react-virtual` atau windowing ringan yang stabil) agar 514 baris dapat di-scroll pada 60fps tanpa lag.
     - Kolom: Checkbox seleksi (untuk kirim ke `/compare`), Peringkat (`#`), Kode 4 Digit + Nama Wilayah (pinned di kiri), Nilai Metrik Utama + **Z-Score Heatbar**, **Inline SVG Sparkline (2022–2025)**, Kuadran Badge, dan tombol cepat (`Dossier`, `Peta 3D`).
     - Mendukung *multi-column sorting* (klik header kolom untuk asc/desc).
   - **Floating Bulk Action Bar & CSV Export:** Saat 2–6 wilayah dicentang, munculkan bar bawah mengambang *"Bandingkan X Wilayah →"* menuju `/compare?codes=...`. Tambahkan tombol **"Export Filtered CSV"** yang mengunduh data hasil filter secara murni di sisi klien.
   - **Responsif Mobile (`< 768px`):** Ubah baris tabel menjadi *Compact Telemetry Cards* agar tidak membutuhkan scroll horizontal yang menyiksa di layar 360px.

2. **Halaman Benchmarking Studio (`src/pages/ComparePage.tsx` untuk `/compare`):**
   - **URL-Synced Selection:** Membaca dan menulis parameter `?codes=3171,7206,9501` secara otomatis. Pengguna bisa menambah/menghapus 2 hingga 6 wilayah via dropdown pencarian.
   - **Cohort Presets (1-Klik):** Sediakan 4 preset siap pakai untuk presentasi:
     1. *Sentra Tambang vs Metropolitan Jasa*
     2. *Koridor Tol Laut Timur vs Hub Jawa*
     3. *4 DOB Papua vs Rata-rata Nasional*
     4. *Top 4 IPM Nasional*
   - **Visualisasi Perbandingan (Apache ECharts):**
     - **Normalized Radar Chart (0–100):** Membandingkan 6 indikator lintas wilayah terpilih.
     - **Grouped Bar / Slope Comparison:** Membandingkan angka absolut dan pertumbuhan YoY.
     - **Precision Matrix Table:** Tabel perbandingan angka presisi (`tabular-nums`) yang menyorot nilai terbaik (Emerald) dan terlemah (Coral) di setiap baris indikator sadar polaritas (*higher-is-better* vs *lower-is-better*).

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit` lulus 0 error.
- `/rankings` merender dan menyortir 514 kab/kota dengan mulus tanpa lag, dan tombol Export CSV menghasilkan file `.csv` valid.
- Memilih 3 wilayah di `/rankings` lalu klik *"Bandingkan"* langsung membuka `/compare?codes=...` dengan grafik Radar dan tabel perbandingan terisi otomatis.
```

---

## PROMPT #5 — FASE 5: Interactive Scrollytelling (`/stories`) & Policy What-If Simulator (`/simulator`)

> **Tujuan:** Menghadirkan pengalaman *data journalism* ala The Pudding/Bloomberg dan simulator kebijakan preskriptif yang jujur secara metodologis.

```text
Lanjutkan upgrade **Nusantara Pulse 3D v2.0** ke **Fase 5**. Fokus pada **Interactive Scrollytelling (`/stories` & `/stories/:slug`)** dan **Policy & What-If Simulator (`/simulator`)**.

Kerjakan langkah-langkah berikut:

1. **Interactive Scrollytelling Investigations (`src/data/scrollyArticles.ts`, `src/pages/StoriesIndexPage.tsx`, `src/pages/StoryReaderPage.tsx`):**
   - Buat **3 Esai Investigasi Data Indonesia** lengkap dengan 5–6 babak (*steps*) per esai:
     1. `paradoks-ekstraktif` — *"Mengapa Wilayah Kaya Sumber Daya Belum Tentu Sejahtera?"*
     2. `ketimpangan-jawa-timur` — *"Gravitasi Jawa dan Biaya Konektivitas Indonesia Timur"*
     3. `peta-prioritas-papua` — *"Membedah 4 DOB Papua: Antara Potensi dan Tantangan Dasar"*
   - **Koreografi Sticky Stage ↔ Narrative Scroll:**
     - Desktop: 2 kolom — kiri/kanan berupa *Sticky Visual Stage* (memuat peta vektor SVG ringan + grafik ECharts yang otomatis berubah sorotan, fokus wilayah, dan metrik saat pengguna menggulir) dan sisi lainnya berupa kartu narasi editorial menggunakan `IntersectionObserver`.
     - Mobile (`< 768px`): *Pinned Compact Visual Stage* di bagian atas (~38dvh) sementara kartu narasi bergulir mulus di bawahnya.
   - Di akhir setiap esai, sediakan CTA kontekstual (*"Eksplorasi Temuan Ini di Atlas 3D"* atau *"Uji Skenario di Simulator"*).

2. **Mesin Simulasi Empiris (`src/engine/simulationEngine.ts` & `src/types/simulator.ts`):**
   - Bangun model simulasi **jujur secara metodologis** yang menghitung elastisitas empiris (*cross-sectional linear regression slope*) langsung dari dataset 514 daerah yang ada di aplikasi (bukan koefisien acak):
     - Pengguna memilih 1 wilayah target (atau via `?target=:code`).
     - Sediakan 4 tuas kebijakan (*policy levers* slider):
       1. *Peningkatan Indeks Konektivitas Logistik* (`0%` s.d. `+40%`)
       2. *Perluasan Akses Internet & Infrastruktur Dasar* (`0%` s.d. `+35%`)
       3. *Diversifikasi PDRB Non-Migas / Produktivitas* (`0%` s.d. `+30%`)
       4. *Mitigasi Risiko Bencana* (`0%` s.d. `-30%`)
     - Hitung secara real-time proyeksi perubahan **IPM**, **Tingkat Kemiskinan**, **Peringkat Nasional Baru (`#Before → #After`)**, dan **Pergeseran Kuadran** (mis. dari `Low-Low` naik ke `Low-High` atau `High-High`).

3. **Halaman Policy & What-If Simulator (`src/pages/SimulatorPage.tsx` untuk `/simulator`):**
   - Layout 2 panel: Panel kiri berisi pemilih wilayah + 4 slider intervensi + tombol *"Reset Skenario"* & *"Preset Intervensi Moderat/Agresif"*; Panel kanan berisi **Before vs After KPI Cards**, **Dumbbell / Slope Chart (ECharts)** yang memperlihatkan lompatan skor, dan **Quadrant Shift Indicator**.
   - Wajib sertakan kotak **Catatan Metodologi & Disclaimer** yang transparan bahwa ini adalah simulasi sensitivitas berbasis korelasi lintas-wilayah (*cross-sectional elasticity*), bukan prediksi kausal ekonometrika penuh.

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit` lulus 0 error.
- Menggulir esai di `/stories/:slug` memicu transisi visual *sticky stage* secara mulus di desktop maupun mobile tanpa memuat WebGL2.
- Menggeser slider di `/simulator` memperbarui skor proyeksi, peringkat nasional, dan Dumbbell Chart secara instan (<16ms).
```

---

## PROMPT #6 — FASE 6: Data Observatory (`/methodology`), Keyboard Overlay (`?`), Mobile Polish & Vercel Final

> **Tujuan:** Mengubah modal metodologi menjadi halaman observatorium data yang impresif untuk wawancara teknis, memoles seluruh responsivitas mobile, dan mengunci optimasi build Vercel \$0.

```text
Selesaikan tahap akhir upgrade **Nusantara Pulse 3D v2.0** pada **Fase 6** agar seluruh 7 ruang kerja siap produksi dan siap di-deploy ke **Vercel Hobby ($0)**.

Kerjakan penyempurnaan berikut:

1. **Halaman Data Observatory (`src/pages/MethodologyPage.tsx` untuk `/methodology`):**
   - Tingkatkan konten dari `MethodologyModal.tsx` v1 menjadi halaman penuh dengan 4 bagian interaktif:
     - **Kamus Indikator & Sumber Resmi:** Tabel interaktif seluruh indikator, satuan, polaritas, dan rujukan (BPS, Kemendagri, BIG/Ina-Geoportal, DJPK, BNPB).
     - **Interactive Crosswalk Lookup (Kemendagri vs BPS):** Widget pencarian mini yang mendemonstrasikan bagaimana aplikasi menangani perbedaan kode 4 digit di DKI Jakarta (`3171–3175`) dan pemekaran **4 DOB Papua** (termasuk resolusi konflik kode `9501`).
     - **Formula & Mesin Statistik Client-Side:** Ringkasan rumus Z-Score, Tukey IQR, Pearson/Spearman, Euclidean Peer Distance, dan Elastisitas Simulator.
     - **System Architecture Diagram (SVG/HTML):** Diagram visual arsitektur Static-First \$0 Vercel (Hybrid WebGL2 + Pure TS Math Engine + Route-Level Code Splitting).

2. **Presenter Cheat Sheet / Keyboard Shortcuts Overlay (`src/components/ui/ShortcutsModal.tsx`):**
   - Tekan tombol `?` di mana saja (kecuali saat mengetik di input) untuk membuka overlay daftar pintasan keyboard (`⌘K` Command Palette, `Space`/`←`/`→` Showcase, `Esc` Keluar Mode, `Z` Toggle Zen Mode).

3. **Audit & Pemolesan Responsif Mobile (360px–430px):**
   - Verifikasi seluruh 7 rute (`/`, `/explorer`, `/region/:code`, `/stories/:slug`, `/rankings`, `/simulator`, `/compare`, `/methodology`) di viewport `390×844px`:
     - Nol horizontal overflow (`overflow-x-hidden` pada container utama).
     - Semua tombol dan kontrol sentuh ≥ `44×44px`.
     - Bottom Navigation Bar tidak menutupi konten terbawah (tambahkan padding bawah yang cukup + `env(safe-area-inset-bottom)`).

4. **Optimasi Build Vercel & SEO (`vite.config.ts`, `vercel.json`, `index.html`):**
   - Pastikan `vercel.json` memiliki rewrite SPA `"source": "/(.*)", "destination": "/index.html"` dan header `Cache-Control: public, max-age=31536000, immutable` untuk `/assets/(.*)` dan `/data/(.*)`.
   - Optimalkan `vite.config.ts` dengan `manualChunks` terpisah untuk `maplibre`, `deckgl`, `echarts`, dan `react-router` agar initial bundle di halaman `/` tetap ringan.
   - Perbarui meta tag Open Graph di `index.html` agar mencerminkan **Nusantara Pulse 3D v2.0 — Platform Intelijen Geospasial & Data Journalism Indonesia**.

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit`, unit test (`analyticsEngine.test.ts`), dan `npm run build` lulus dengan 0 error.
- Seluruh 7 halaman berfungsi penuh, saling terhubung via URL *deep-linking*, bebas error console, dan nyaman dipakai di desktop 16:9 maupun ponsel 390px.
- Siap langsung di-push ke GitHub dan di-deploy ke Vercel dengan biaya $0/bulan.
```