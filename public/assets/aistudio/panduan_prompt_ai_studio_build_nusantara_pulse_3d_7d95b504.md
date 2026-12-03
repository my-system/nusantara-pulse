# Panduan Prompt Eksekusi Bertahap — Nusantara Pulse 3D
**Platform Target:** Google AI Studio Build (React + TypeScript + Tailwind CSS + Vite) → Deploy $0 di **Vercel**  
**Gaya Visual:** Dark Technical Cartography / Geospatial Telemetry UI (Palantir / Deck.gl / Bloomberg)  
**Tema Flagship:** *Paradoks Kemakmuran & Konektivitas Nusantara* (38 Provinsi → 514 Kabupaten/Kota)

---

## Cara Menggunakan File Ini di Google AI Studio Build
1. **Jalankan satu fase dalam satu waktu.** Jangan menggabungkan Prompt #1 dan Prompt #2 sekaligus agar AI tidak kehilangan konteks atau merusak tipe TypeScript.
2. **Tempelkan `Master Spec Context` bersama `Prompt #1`** saat memulai proyek baru di AI Studio Build.
3. **Verifikasi sebelum lanjut:** Pastikan indikator *preview* menunjukkan **0 error** dan `tsc --noEmit` lulus di akhir setiap fase sebelum menempelkan prompt fase berikutnya.
4. **Data Riil BPS/BIG:** Di AI Studio Build, kita membangun aplikasi menggunakan dataset *seed* terstruktur yang 100% mengikuti kontrak tipe `telemetry.ts`. Setelah Fase 5 selesai dan di-*push* ke GitHub, Anda cukup menukar file di `public/data/` dengan hasil olahan `mapshaper` + data BPS asli sebelum *deploy* final ke Vercel.

---

## MASTER SPEC CONTEXT (Sertakan di Awal Prompt #1)

```markdown
### KONTEKS ARSITEKTUR WAJIB: NUSANTARA PULSE 3D
- **Stack:** React 19 + TypeScript (strict) + Tailwind CSS + Vite (100% client-side SPA, $0 backend, siap deploy Vercel). JANGAN gunakan Node.js server API (`fs`, `path`, `express`, dll.) di dalam kode `src/`.
- **Peta 3D:** MapLibre GL JS + Deck.gl (`@deck.gl/core`, `@deck.gl/layers`, `@deck.gl/mapbox`). Basemap gelap OpenFreeMap Dark (`https://tiles.openfreemap.org/styles/dark`) dengan fallback style lokal gelap jika offline/terblokir.
- **Grafik:** Apache ECharts (`echarts/core` tree-shaken: ScatterChart, BarChart, LineChart, RadarChart) agar bundle tetap ringan.
- **State Management:** Zustand (`src/store/useTelemetryStore.ts`).
- **Analytics Engine:** Pure TypeScript di `src/engine/analyticsEngine.ts` (JANGAN pakai DuckDB-WASM).
- **Design Tokens (Dark Technical Cartography):**
  - Ocean / Canvas BG: `#060A12`
  - Land Polygon Base: `#0F172A`
  - Border / Graticule: `#1E293B`
  - HUD Glass Surface: `rgba(11, 17, 32, 0.78)` + `backdrop-filter: blur(12px)` + border `1px solid rgba(148, 163, 184, 0.14)`
  - Semantic Accents: Cyan `#06B6D4` (Primary/Active), Amber `#F59E0B` (Highlight/Origin), Emerald `#10B981` (Positive/Dest), Rose `#F43F5E` (Alert/Low).
  - Tipografi: `JetBrains Mono` (`tabular-nums`) untuk kode wilayah, angka, koordinat, dan metrik; `Inter` untuk label dan narasi.
- **Primary Key Wilayah:** Wajib menggunakan **Kode Wilayah 4 Digit BPS** (`bpsCode`, string 4 karakter, misal `"3171"`, `"7271"`), BUKAN nama daerah.
- **Struktur Folder Modular:**
  - `src/types/telemetry.ts` (skema data)
  - `src/data/` (seed dataset 38 provinsi, 514 kab/kota, indikator, arcs, story chapters)
  - `src/engine/analyticsEngine.ts` (statistik real-time & auto-insight)
  - `src/store/useTelemetryStore.ts` (Zustand store)
  - `src/components/map/` (MapCanvas3D, MapTooltip, WebGLFallback)
  - `src/components/hud/` (TopTelemetryBar, ControlDock, RegionalIntelligenceDrawer)
  - `src/components/analytics/` (AnalyticsLab, LinkedScatterPlot, QuadrantMatrix, HistogramChart, ComparePanel)
  - `src/components/story/` (StoryTourOverlay)
  - `src/components/modals/` (MethodologyModal)
```

---

## PROMPT #1 — FASE 1: Fondasi Peta 3D Dark Telemetry, Design Tokens, 38 Provinsi & HUD Shell

> **Tujuan:** Membangun fondasi kanvas peta 3D layar penuh yang tajam, *design system* gelap teknis, state store, dan 38 provinsi Indonesia yang bisa di-*hover*, di-*extrude* 3D, dan digerakkan kameranya dengan mulus.

```markdown
Bangun fondasi aplikasi web analisis geospasial 3D interaktif bernama **Nusantara Pulse 3D** dengan tema *"Paradoks Kemakmuran & Konektivitas Nusantara"* mengikuti seluruh aturan di **MASTER SPEC CONTEXT**.

Fokus Fase 1 HANYA pada fondasi arsitektur, Design System, peta 3D 38 Provinsi, dan kerangka HUD. Jangan dulu membuat Analytics Lab, Compare Mode, atau Story Tour.

Kerjakan langkah-langkah berikut secara modular:

1. **Setup Design Tokens & Tipografi (`index.html`, `src/index.css`):**
   - Muat Google Fonts `JetBrains Mono` (400, 500, 600) dan `Inter` (400, 500, 600, 700).
   - Definisikan CSS custom properties untuk seluruh palet warna Dark Technical Cartography (`--bg-ocean: #060A12`, `--bg-land: #0F172A`, `--border-subtle: #1E293B`, `--hud-surface: rgba(11, 17, 32, 0.78)`, `--accent-cyan: #06B6D4`, `--accent-amber: #F59E0B`, `--accent-emerald: #10B981`, `--accent-rose: #F43F5E`).
   - Pastikan semua angka dan kode wilayah memakai kelas utility `font-mono tabular-nums`.

2. **Skema Data TypeScript (`src/types/telemetry.ts`):**
   Definisikan interface lengkap berikut:
   - `VizMode`: `'choropleth' | 'extrusion' | 'bivariate' | 'flow'`
   - `SpatialLevel`: `'province' | 'regency'`
   - `IndicatorDefinition`: `{ id: string; label: string; shortLabel: string; unit: string; category: 'ekonomi' | 'pembangunan' | 'konektivitas' | 'risiko'; polarity: 'higher-is-better' | 'lower-is-better'; source: string; description: string; }`
   - `RegionRecord`: `{ bpsCode: string; name: string; provinceCode: string; provinceName: string; islandGroup: 'Sumatera' | 'Jawa' | 'Bali-Nusra' | 'Kalimantan' | 'Sulawesi' | 'Maluku-Papua'; level: SpatialLevel; centroid: [number, number]; metricsByYear: Record<number, Record<string, number>>; }`
   - `ConnectivityArc`: `{ id: string; originCode: string; destCode: string; originName: string; destName: string; originCoords: [number, number]; destCoords: [number, number]; volume: number; category: 'maritim' | 'logistik' | 'energi'; label: string; }`
   - `StoryChapter`: `{ id: string; stepNumber: number; actionTitle: string; narrative: string; camera: { lat: number; lng: number; zoom: number; pitch: number; bearing: number }; activeMetricId: string; secondaryMetricId?: string; vizMode: VizMode; spatialLevel: SpatialLevel; highlightedCodes: string[]; }`

3. **Data Seed 38 Provinsi Indonesia (`src/data/indicators.ts`, `src/data/provincesSeed.ts`, `src/data/indonesiaGeo.ts`):**
   - Buat minimal **8 indikator utama** (PDRB per Kapita, IPM, Tingkat Kemiskinan, Indeks Konektivitas Logistik, Rasio Elektrifikasi/Internet, PDRB Non-Migas, Pengeluaran per Kapita, Indeks Risiko Bencana) untuk tahun `2022`, `2023`, `2024`, dan `2025`.
   - Buat data lengkap **38 Provinsi Indonesia** (termasuk 4 DOB Papua: Papua Selatan, Papua Tengah, Papua Pegunungan, Papua Barat Daya) dengan kode BPS 2-digit yang dipadankan menjadi 4-digit (`"1100"` s.d. `"9600"`), centroid geografis akurat, dan nilai metrik realistis.
   - Buat loader GeoJSON di `src/data/indonesiaGeo.ts` yang mencoba memuat `/data/indonesia-38-provinces.geojson` dan jika belum tersedia di folder `public/data/`, otomatis menghasilkan fitur poligon siluet kepulauan Indonesia yang proporsional (berbasis koordinat geografis asli 38 provinsi) agar peta 3D langsung tampil meyakinkan di preview tanpa kotak abstrak.

4. **Zustand Store (`src/store/useTelemetryStore.ts`):**
   - Kelola state: `spatialLevel` (default `'province'`), `vizMode` (default `'extrusion'`), `activeYear` (default `2025`), `primaryMetricId`, `secondaryMetricId`, `selectedRegionCode`, `hoveredRegionCode`, `cameraViewState` (default center Indonesia: `lng: 118.0, lat: -2.2, zoom: 4.3, pitch: 45, bearing: -5`).

5. **Mesin Peta 3D (`src/components/map/MapCanvas3D.tsx` & `MapTooltip.tsx`):**
   - Integrasikan MapLibre GL JS + Deck.gl (`MapboxOverlay` dengan `GeoJsonLayer`).
   - Dukung mode `choropleth` (2D datar) dan `extrusion` (3D elevasi berdasarkan `primaryMetricId` dengan skala warna sequential Cyan-to-Amber ramah buta warna).
   - Tambahkan kontrol kamera halus (reset view Indonesia, toggle 2D/3D pitch) dan *floating telemetry tooltip* saat hover poligon (menampilkan kode BPS, nama provinsi, nilai metrik, dan satuan).
   - Bungkus aplikasi dengan `ErrorBoundary` ringan di `src/main.tsx`.

6. **HUD Shell Mengambang (`src/components/hud/TopTelemetryBar.tsx` & `ControlDock.tsx`):**
   - Peta wajib mengisi **100% viewport layar penuh (`100vw × 100dvh`)**.
   - `TopTelemetryBar`: Logo **NUSANTARA PULSE 3D**, pemilih indikator aktif, pemilih tahun (`2022–2025`), dan indikator status sistem (`38 PROV · LIVE CLIENT ENGINE`).
   - `ControlDock` (kiri mengambang): Tombol ganti mode visualisasi (`2D Choropleth`, `3D Extrusion`, plus placeholder non-aktif/siap untuk `Bivariate 3D` & `Flow Arc`), serta legenda skala warna dinamis.

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit` lulus dengan 0 error.
- 0 error runtime/console di preview browser.
- Peta 3D 38 Provinsi tampil tajam dengan estetika Dark Technical Cartography, mendukung rotasi/pitch 3D, hover tooltip instan, dan pergantian metrik/tahun yang langsung mengubah warna & tinggi ekstrusi 3D.
```

---

## PROMPT #2 — FASE 2: Drill-Down 514 Kabupaten/Kota, Pencarian Cepat, Regional Intelligence Drawer & Auto-Insight

> **Tujuan:** Mengaktifkan *drill-down* ke level Kabupaten/Kota, membangun mesin statistik Pure TypeScript, pencarian instan, dan laci profil daerah lengkap dengan *sparkline* dan kalimat *auto-insight*.

```markdown
Lanjutkan pengembangan **Nusantara Pulse 3D** ke **Fase 2**. Jangan merusak layout peta 3D, design tokens, maupun fitur Fase 1 yang sudah berjalan.

Kerjakan penambahan modular berikut:

1. **Dataset Level Kabupaten/Kota (`src/data/regenciesSeed.ts` & update `src/data/indonesiaGeo.ts`):**
   - Buat generator & seed dataset terstruktur yang merepresentasikan **514 Kabupaten/Kota** di seluruh 38 Provinsi Indonesia dengan `bpsCode` 4 digit unik, nama kab/kota realistis (mencakup kota-kota besar, pusat industri, kawasan timur, dan daerah 3T), centroid akurat di dalam wilayah provinsinya, serta variasi metrik 2022–2025 yang mencerminkan ketimpangan ekonomi & konektivitas nyata.
   - Tambahkan dukungan pemuatan poligon level `regency` di `indonesiaGeo.ts` (mendukung file `/data/indonesia-514-regencies.geojson` dengan fallback poligon prosedural terklaster rapi di sekitar centroid masing-masing kab/kota).

2. **Mesin Analisis Statistik Client-Side (`src/engine/analyticsEngine.ts`):**
   - Implementasikan fungsi statistik murni TypeScript (tanpa library berat / tanpa WASM) yang berjalan <10ms untuk 514 baris:
     - `computeRegionStats(records, metricId, year)`: menghitung mean, median, stdDev, Q1, Q3, IQR, serta batas outlier.
     - `getRegionRanking(records, targetCode, metricId, year)`: mengembalikan peringkat nasional, peringkat di dalam provinsinya, persentil (0–100), Z-score, dan status outlier (`'high-outlier' | 'low-outlier' | 'normal'`).
     - `generateAutoInsight(record, stats, ranking, indicator)`: menghasilkan 2–3 kalimat analisis tajam berbahasa Indonesia berbasis aturan statistik (contoh: *"Kota Palu berada di persentil ke-78 nasional untuk IPM (+0,84 SD di atas median), namun Indeks Konektivitas Logistik masih tertinggal -12% dari rata-rata kawasan."*).

3. **Transisi Level Spasial & Pencarian Cepat (`src/components/hud/TopTelemetryBar.tsx`):**
   - Tambahkan toggle **38 Provinsi ↔ 514 Kab/Kota** di `TopTelemetryBar`.
   - Tambahkan kotak **Quick Search** (mendukung shortcut keyboard `/` atau `Cmd/Ctrl + K`) untuk mencari cepat 514 kab/kota atau 38 provinsi berdasarkan nama atau kode BPS 4 digit. Saat hasil diklik, kamera peta 3D otomatis `flyTo` ke koordinat wilayah tersebut dan membuka profilnya.

4. **Right Regional Intelligence Drawer (`src/components/hud/RegionalIntelligenceDrawer.tsx`):**
   - Muncul mulus dari sisi kanan saat pengguna mengklik poligon di peta atau memilih dari Quick Search.
   - Menampilkan:
     - Header teknis: Badge `BPS CODE`, nama wilayah, nama provinsi, dan grup pulau.
     - Kartu KPI utama: Nilai metrik aktif (monospace besar), delta pertumbuhan YoY (`2024 → 2025`), peringkat nasional (`#X / 514`), dan peringkat provinsi (`#Y / N`).
     - **Sparkline Tren Historis (2022–2025)** menggunakan Apache ECharts (`echarts/core` + `LineChart`) bergaya neon cyan gelap.
     - **Bar Perbandingan vs Median Nasional** untuk 4 indikator kunci lainnya.
     - Kotak **Telemetry Auto-Insight** yang menampilkan narasi statistik otomatis dari `analyticsEngine.ts`.
     - Tombol aksi cepat: *"Fokus Kamera"* dan *"Tambah ke Perbandingan"* (siap disambungkan di Fase 3).

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit` lulus dengan 0 error.
- Switch 38 Provinsi ↔ 514 Kab/Kota berjalan mulus tanpa freeze.
- Quick Search menemukan wilayah secara instan dan menggerakkan kamera 3D `flyTo`.
- Mengklik wilayah mana pun membuka `RegionalIntelligenceDrawer` dengan peringkat, sparkline ECharts, dan auto-insight akurat.
```

---

## PROMPT #3 — FASE 3: Mesin Analisis Interaktif (Bivariate 3D, Linked Scatter Plot, Quadrant Matrix & Head-to-Head Compare)

> **Tujuan:** Mengubah peta menjadi laboratorium analisis interaktif: visualisasi 2 variabel sekaligus di 3D, korelasi X vs Y yang tersinkron dua arah dengan peta, matriks kuadran, dan perbandingan 2–4 wilayah.

```markdown
Lanjutkan pengembangan **Nusantara Pulse 3D** ke **Fase 3**. Pertahankan seluruh fitur Fase 1 & 2 agar tetap stabil.

Kerjakan penambahan fitur analitik lanjutan berikut:

1. **Mode Visualisasi Bivariate 3D (`src/components/map/MapCanvas3D.tsx` & `ControlDock.tsx`):**
   - Aktifkan mode `'bivariate'` di `ControlDock`.
   - Saat aktif, pengguna dapat memilih 2 metrik sekaligus: **Tinggi Balok 3D (Height)** = `primaryMetricId` (misal: PDRB per Kapita) dan **Warna Poligon (Color)** = `secondaryMetricId` (misal: IPM atau Indeks Konektivitas).
   - Tampilkan legenda bivariat ringkas (sumbu Tinggi vs sumbu Warna) di `ControlDock`.

2. **Ekspansi Mesin Statistik (`src/engine/analyticsEngine.ts`):**
   - Tambahkan fungsi `computeCorrelation(records, metricX, metricY, year)` yang menghitung koefisien korelasi **Pearson ($r$)** dan **Spearman ($\rho$)** serta garis regresi linear sederhana.
   - Tambahkan fungsi `classifyQuadrants(records, metricX, metricY, year)` yang mengelompokkan seluruh wilayah ke 4 kuadran terhadap median X & Y: `High-High (Unggul)`, `High-Low (Paradoks)`, `Low-High (Potensial)`, dan `Low-Low (Prioritas)`.

3. **Bottom Collapsible Analytics Lab (`src/components/analytics/AnalyticsLab.tsx`):**
   - Buat panel kaca gelap mengambang di bagian bawah layar yang bisa dilipat/dibuka (*expand/collapse*) dengan tombol **Analytics Lab** agar kanvas peta tetap lega saat presentasi.
   - Di dalamnya, sediakan 3 tab analisis menggunakan Apache ECharts (`echarts/core`):
     - **Tab 1 — Korelasi X vs Y (`LinkedScatterPlot.tsx`):**
       - Dropdown pemilih Sumbu X dan Sumbu Y, menampilkan badge koefisien Pearson $r$ dan Spearman $\rho$.
       - **Bidirectional Map Sync:** Mengarahkan kursor (*hover*) ke titik di scatter plot langsung menyorot poligon wilayah tersebut di peta 3D; mengklik titik langsung menerbangkan kamera 3D (`flyTo`) dan membuka `RegionalIntelligenceDrawer`.
       - Garis kuadran median X & Y terlihat tipis dengan pewarnaan titik sesuai kuadran (Emerald, Amber, Cyan, Rose).
     - **Tab 2 — Distribusi & Kuadran (`DistributionTab.tsx`):**
       - Histogram distribusi nilai metrik aktif (menandai posisi wilayah yang sedang dipilih) + ringkasan kartu jumlah wilayah di tiap kuadran (HH, HL, LH, LL) yang bisa diklik untuk memfilter sorotan di peta 3D.
     - **Tab 3 — Head-to-Head Compare (`ComparePanel.tsx`):**
       - Memungkinkan pengguna memilih **2 hingga 4 Kabupaten/Kota** (via tombol *"Tambah ke Perbandingan"* di Drawer atau dropdown tambah wilayah di panel ini).
       - Menampilkan **Radar Chart** (nilai ternormalisasi 0–100 untuk 5–6 indikator utama) dan tabel perbandingan angka presisi (`tabular-nums`) dengan penanda pemenang di tiap metrik.

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit` lulus dengan 0 error.
- Mode Bivariate 3D mengubah tinggi dan warna poligon secara independen sesuai 2 metrik yang dipilih.
- Hover dan klik pada titik Scatter Plot tersinkronisasi mulus dengan peta 3D.
- Compare Mode mampu membandingkan 2–4 wilayah dengan Radar Chart ECharts dan tabel selisih yang rapi.
```

---

## PROMPT #4 — FASE 4: Flow/Arc Connectivity Layer & Guided Presentation (Story Tour Mode)

> **Tujuan:** Menghadirkan elemen visual paling ikonik dari *Dark Technical Cartography* (garis lengkung bercahaya antarpulau) serta mode presentasi *live* dengan kontrol keyboard untuk wawancara/demo klien.

```markdown
Lanjutkan pengembangan **Nusantara Pulse 3D** ke **Fase 4**. Pastikan fitur Fase 1–3 tetap berfungsi 100%.

Kerjakan penambahan berikut:

1. **Data & Layer Konektivitas Maritim/Logistik (`src/data/connectivityArcs.ts` & `MapCanvas3D.tsx`):**
   - Buat 20–25 koridor aliran utama antarpulau Indonesia (`ConnectivityArc[]`), misalnya koridor Tol Laut & logistik utama (Tanjung Priok Jakarta ↔ Makassar ↔ Bitung ↔ Sorong ↔ Jayapura, Surabaya ↔ Banjarmasin ↔ Balikpapan, Belawan ↔ Batam ↔ Jakarta, dll.) dengan kategori `'maritim' | 'logistik' | 'energi'`.
   - Aktifkan mode `'flow'` di `ControlDock` dan tambahkan Deck.gl `ArcLayer` di `MapCanvas3D.tsx`:
     - Warna gradien bercahaya dari **Origin (Amber `#F59E0B`)** menuju **Destination (Emerald `#10B981`)** dengan ketebalan garis proporsional terhadap `volume`.
     - Tambahkan filter kategori aliran (Semua / Maritim / Logistik / Energi) dan hover tooltip khusus saat kursor menyentuh garis arc (menampilkan asal → tujuan, volume, dan kategori).

2. **Naskah Babak Presentasi (`src/data/storyChapters.ts`):**
   - Buat **6 Babak Story Tour (`StoryChapter[]`)** yang menjawab pertanyaan analisis utama tema *"Paradoks Kemakmuran & Konektivitas Nusantara"*:
     1. *Gambaran Makro Nusantara* (Zoom penuh Indonesia, 3D Extrusion PDRB)
     2. *Konsentrasi Jawa vs Luar Jawa* (Camera flyTo koridor Jakarta–Surabaya, Bivariate PDRB vs IPM)
     3. *Paradoks Wilayah Kaya Sumber Daya* (Camera flyTo Kalimantan/Sulawesi Tengah — PDRB tinggi namun ketimpangan konektivitas)
     4. *Koridor Tol Laut & Arteri Logistik Timur* (Mode Flow/Arc, fokus Makassar–Bitung–Sorong)
     5. *Tantangan Konektivitas & 3T Papua* (Camera flyTo 4 DOB Papua, sorot wilayah prioritas)
     6. *Kesimpulan & Eksplorasi Mandiri* (Zoom keluar kembali ke panorama 3D Nusantara)
   - Setiap judul babak wajib berupa **Action Title** (kesimpulan analisis, bukan label generik).

3. **Guided Presentation / Story Tour Mode (`src/components/story/StoryTourOverlay.tsx`):**
   - Tambahkan tombol **"Mode Presentasi"** yang menonjol (aksen Cyan bercahaya) di `TopTelemetryBar`.
   - Saat aktif:
     - Sembunyikan panel HUD yang tidak perlu (`ControlDock` & `AnalyticsLab`) agar panggung peta 3D bersih 100% untuk presentasi proyektor/Zoom.
     - Tampilkan kartu narasi kaca gelap minimalis di pojok kiri bawah (atau bawah tengah) berisi: nomor babak (`01 / 06`), *Action Title*, narasi singkat 2–3 kalimat, indikator aktif, serta tombol `Sebelumnya`, `Berikutnya`, dan `Keluar`.
     - Pindah babak secara otomatis memicu `flyTo` kamera 3D yang mulus, mengganti `vizMode`, `primaryMetricId`, `spatialLevel`, dan menyorot `highlightedCodes` di peta.
     - Wajib mendukung **navigasi keyboard penuh**: panah kanan (`ArrowRight`) / `Space` untuk babak berikutnya, panah kiri (`ArrowLeft`) untuk sebelumnya, dan `Escape` untuk keluar dari Mode Presentasi.

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit` lulus dengan 0 error.
- Mode Flow/Arc merender garis lengkung bercahaya Amber → Emerald dengan performa mulus 60fps.
- Mode Presentasi berjalan mulus dari Babak 1 sampai Babak 6 baik lewat tombol klik maupun tombol panah keyboard, dengan transisi kamera `flyTo` dan pergantian layer otomatis.
```

---

## PROMPT #5 — FASE 5: Optimasi Mobile (360px–430px), Methodology Modal, 3-Layer Fallback & Siap Deploy Vercel

> **Tujuan:** Memastikan aplikasi terlihat profesional saat dibuka rekruter dari HP (LinkedIn), tahan banting di perangkat tanpa WebGL2, transparan secara metodologi untuk wawancara teknis, dan siap 1-klik *deploy* ke Vercel.

```markdown
Selesaikan tahap akhir pengembangan **Nusantara Pulse 3D** pada **Fase 5** agar aplikasi 100% siap produksi dan siap di-deploy ke **Vercel**.

Kerjakan penyempurnaan berikut:

1. **Adaptasi Responsif Mobile (Viewport 360px–430px):**
   - Pastikan kanvas peta memakai `100dvh` dengan `env(safe-area-inset-bottom)`.
   - Di layar `< 768px`:
     - Ringkas `TopTelemetryBar` menjadi satu baris rapi (logo singkat, tombol search icon, tombol Mode Presentasi, dan tombol Methodology).
     - Ubah `RegionalIntelligenceDrawer` dan `AnalyticsLab` menjadi **Bottom Sheet** yang bisa ditarik/dibuka-tutup (maksimal tinggi 70dvh) agar tidak menutupi seluruh peta sekaligus dan tidak menyebabkan *scroll trap*.
     - Pastikan seluruh tombol interaktif memiliki area sentuh minimal `44×44px`.

2. **Methodology & Data Dictionary Modal (`src/components/modals/MethodologyModal.tsx`):**
   - Tambahkan tombol **"Metodologi"** di `TopTelemetryBar`.
   - Buat modal kaca gelap terstruktur dengan 3 tab untuk menjawab pertanyaan wawancara teknis:
     - **Sumber Data & Kamus Indikator:** Tabel seluruh indikator, satuan, polaritas, dan sumber rujukan resmi (BPS, Kemendagri, BIG/Ina-Geoportal, DJPK, BNPB).
     - **Rumus & Mesin Statistik:** Penjelasan ringkas rumus Z-Score, IQR Outlier, Pearson/Spearman, dan klasifikasi 4 kuadran yang dijalankan 100% di sisi klien.
     - **Integrasi Wilayah & Keterbatasan:** Penjelasan penggunaan Kode BPS 4 digit sebagai *primary key*, penanganan pemekaran **38 Provinsi (termasuk 4 DOB Papua)**, serta catatan bahwa snapshot statis digunakan demi keandalan presentasi $0 backend.

3. **3-Layer WebGL Fallback & Stabilitas Runtime (`src/components/map/MapCanvas3D.tsx` & `WebGLFallback.tsx`):**
   - Deteksi dukungan WebGL2 sebelum inisialisasi peta. Jika browser/perangkat tidak mendukung WebGL2 atau GPU terlalu lemah, tampilkan komponen `WebGLFallback.tsx` (peta vektor 2D SVG interaktif ringan Indonesia yang tetap terhubung ke Zustand store, pencarian, dan `RegionalIntelligenceDrawer`).
   - Pasang event listener `webglcontextlost` pada kanvas peta agar jika GPU ter-reset, aplikasi menampilkan notifikasi pemulihan elegan (tombol *"Pulihkan Kanvas 3D"* atau *"Gunakan Mode 2D Ringan"*) alih-alih layar hitam.

4. **Konfigurasi Siap Deploy Vercel & Pratinjau LinkedIn (`vercel.json`, `index.html`, `vite.config.ts`):**
   - Buat file `vercel.json` di root proyek dengan:
     - Rewrite SPA (`"source": "/(.*)", "destination": "/index.html"`).
     - Header `Cache-Control: public, max-age=31536000, immutable` untuk aset di `/assets/(.*)` dan `/data/(.*)`.
   - Lengkapi meta tag SEO & **Open Graph / Twitter Card** di `index.html` (title, description, `og:title`, `og:description`, `og:type`, `og:image` mengarah ke `/og-preview.jpg`) agar tautan portofolio tampil rapi dan meyakinkan saat dibagikan di LinkedIn.
   - Optimalkan `vite.config.ts` dengan `manualChunks` untuk memisahkan chunk `maplibre`, `deckgl`, dan `echarts` agar initial JS bundle tetap ringan dan cepat dimuat.

**Kriteria Selesai (Definition of Done):**
- `tsc --noEmit` dan `npm run build` lulus dengan 0 error.
- Tampilan di viewport mobile 390×844px bersih, semua tombol ≥44px, dan peta tetap mudah digeser.
- `MethodologyModal` tampil informatif dan profesional.
- `vercel.json` dan meta tag Open Graph lengkap, siap langsung di-push ke GitHub dan di-deploy ke Vercel tanpa konfigurasi tambahan.
```

---

## Checklist Pasca-Fase 5 (Di Komputer Lokal Sebelum Deploy Final Vercel)
1. **Siapkan Aset Geospasial Asli:** Jalankan `mapshaper` untuk menyederhanakan batas 38 Provinsi & 514 Kab/Kota BIG/BPS menjadi ≤ 2–3 MB dan letakkan di `public/data/`.
2. **Buat Gambar Pratinjau LinkedIn:** Ambil screenshot paling sinematik dari Mode Flow/Arc atau Bivariate 3D (rasio `1200×630 px`, format JPEG `<250 KB`) dan simpan sebagai `public/og-preview.jpg`.
3. **Deploy ke Vercel:** Hubungkan repositori GitHub ke Vercel (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`) — biaya **$0/bulan**.