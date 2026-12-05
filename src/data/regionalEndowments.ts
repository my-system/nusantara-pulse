import type {
  ActionRecommendation,
  CuratedRegionPlaybook,
  EndowmentTag,
  ProblemArchetypeId,
} from '../types/diagnostics';
import type { RegionRecord } from '../types/telemetry';

export interface ArchetypeMetadata {
  id: ProblemArchetypeId;
  label: string;
  shortLabel: string;
  tagline: string;
  tone: 'coral' | 'amber' | 'teal' | 'emerald';
}

export const PROBLEM_ARCHETYPE_META: Record<ProblemArchetypeId, ArchetypeMetadata> = {
  'extractive-paradox': {
    id: 'extractive-paradox',
    label: 'Paradoks Ekstraktif (Resource Curse)',
    shortLabel: 'Paradoks Ekstraktif',
    tagline: 'PDRB/kapita sangat tinggi, tetapi daya beli lokal & kesejahteraan sosial tertinggal.',
    tone: 'amber',
  },
  'fiscal-dependency': {
    id: 'fiscal-dependency',
    label: 'Jebakan Ketergantungan Fiskal',
    shortLabel: 'Ketergantungan Fiskal',
    tagline: 'Basis ekonomi non-ekstraktif & kemandirian pendapatan daerah masih sempit.',
    tone: 'amber',
  },
  'geography-logistics': {
    id: 'geography-logistics',
    label: 'Beban Geografi & Biaya Logistik',
    shortLabel: 'Beban Geografi',
    tagline: 'Aksesibilitas fisik/digital rendah memicu biaya hidup mahal & kemiskinan struktural.',
    tone: 'coral',
  },
  'underutilized-hc': {
    id: 'underutilized-hc',
    label: 'SDM Siap, Minim Penyerapan',
    shortLabel: 'SDM Minim Penyerapan',
    tagline: 'Kualitas IPM di atas median nasional, namun nilai tambah PDRB/kapita belum sepadan.',
    tone: 'teal',
  },
  'basic-service-gap': {
    id: 'basic-service-gap',
    label: 'Kesenjangan Layanan Dasar Akut',
    shortLabel: 'Layanan Dasar Akut',
    tagline: 'IPM, akses internet/utilitas, dan konektivitas tertinggal serentak di kuartil bawah.',
    tone: 'coral',
  },
  'disaster-fragility': {
    id: 'disaster-fragility',
    label: 'Rentan Bencana & Infrastruktur',
    shortLabel: 'Rentan Bencana',
    tagline: 'Indeks Risiko Bencana (IRBI) tinggi menekan ketahanan aset ekonomi & logistik lokal.',
    tone: 'coral',
  },
  'balanced-growth': {
    id: 'balanced-growth',
    label: 'Pertumbuhan Relatif Seimbang',
    shortLabel: 'Relatif Seimbang',
    tagline: 'Tidak ada sumbatan struktural akut; fokus pada eskalasi produktivitas & inovasi.',
    tone: 'emerald',
  },
};

export const ENDOWMENT_META: Record<EndowmentTag, { label: string; shortLabel: string }> = {
  'mineral-hilirisasi': { label: 'Mineral & Hilirisasi Industri', shortLabel: 'Mineral Hilirisasi' },
  'migas-energi': { label: 'Migas & Transisi Energi', shortLabel: 'Migas & Energi' },
  'perkebunan-ekspor': { label: 'Perkebunan Komoditas Ekspor', shortLabel: 'Perkebunan Ekspor' },
  'perikanan-bahari': { label: 'Perikanan & Ekonomi Bahari', shortLabel: 'Perikanan Bahari' },
  'pariwisata-budaya': { label: 'Pariwisata & Heritage Budaya', shortLabel: 'Pariwisata Budaya' },
  'lumbung-pangan': { label: 'Lumbung Pangan & Agribisnis', shortLabel: 'Lumbung Pangan' },
  'hub-logistik': { label: 'Hub Pelabuhan & Logistik', shortLabel: 'Hub Logistik' },
  'manufaktur-jasa': { label: 'Manufaktur & Jasa Modern', shortLabel: 'Manufaktur & Jasa' },
  'ekonomi-kreatif': { label: 'Ekonomi Kreatif & Digital', shortLabel: 'Ekonomi Kreatif' },
  'kehutanan-konservasi': { label: 'Kehutanan Sosial & Konservasi', shortLabel: 'Kehutanan Sosial' },
};

function makeAction(
  id: string,
  track: ActionRecommendation['track'],
  title: string,
  description: string,
  horizon: ActionRecommendation['horizon'],
  linkedEndowment: EndowmentTag,
  simulatorPreset?: ActionRecommendation['simulatorPreset'],
): ActionRecommendation {
  return { id, track, title, description, horizon, linkedEndowment, simulatorPreset };
}

/**
 * Layer 3: 31 Deep-Curated Flagship Playbooks grounded in real Indonesian regional economies
 * spanning Sumatera, Jawa, Bali-Nusra, Kalimantan, Sulawesi, Maluku, and 4 DOB Papua.
 */
export const CURATED_FLAGSHIP_PLAYBOOKS: readonly CuratedRegionPlaybook[] = [
  {
    bpsCode: '7206',
    commodities: ['Nikel Laterit & NPI (IMIP)', 'Perikanan Tangkap Teluk Tolo', 'Kakao & Kelapa Sawit Rakyat'],
    endowments: ['mineral-hilirisasi', 'perikanan-bahari', 'hub-logistik'],
    customParadoxNote:
      'Kawasan industri nikel IMIP melesatkan PDRB per kapita Morowali ke jajaran puncak nasional, namun sebagian besar nilai tambah mengalir keluar daerah (enclave effect) sementara konektivitas lokal, hunian pekerja, dan kemiskinan belum sepenuhnya terangkat.',
    peerBenchmarkCode: '6471',
    peerBenchmarkReason: 'Kota Balikpapan berhasil mengonversi basis energi/industri menjadi IPM tinggi (>82) dan jasa logistik bernilai tambah.',
    customActions: [
      makeAction(
        'morowali-umkm-1',
        'masyarakat-umkm',
        'Koperasi Pemasok Pangan & Katering Standar Industri IMIP',
        'Konsolidasi petani sayur, peternak, dan nelayan Bahodopi dalam agregator rantai dingin agar mampu memenuhi kontrak rutin ribuan pekerja smelter.',
        'quick-win',
        'perikanan-bahari',
        { connectivityDelta: 12, nonMigasDelta: 15 },
      ),
      makeAction(
        'morowali-umkm-2',
        'masyarakat-umkm',
        'Bengkel Fabrikasi & Servis Alat Berat Skala UMKM',
        'Sertifikasi teknisi las, hidrolik, dan perawatan armada logistik lokal agar UMKM Morowali masuk sebagai vendor Tier-2 kawasan industri.',
        'struktural',
        'mineral-hilirisasi',
        { nonMigasDelta: 18, internetDelta: 10 },
      ),
      makeAction(
        'morowali-gov-1',
        'pemda-kebijakan',
        'Skema Kemitraan Wajib Vendor Lokal & Politeknik Vokasi Metalurgi',
        'Sinkronkan dana CSR/DBH minerba untuk vokasi operator smelter & akses jalan produksi desa penopang di luar koridor utama tambang.',
        'struktural',
        'mineral-hilirisasi',
        { connectivityDelta: 24, internetDelta: 18, nonMigasDelta: 22 },
      ),
    ],
  },
  {
    bpsCode: '8202',
    commodities: ['Nikel & Baterai EV (IWIP Weda)', 'Pala & Cengkih Halmahera', 'Perikanan Pelagis'],
    endowments: ['mineral-hilirisasi', 'perkebunan-ekspor', 'perikanan-bahari'],
    customParadoxNote:
      'Ledakan investasi smelter IWIP membuat PDRB per kapita Halmahera Tengah melonjak drastis, tetapi konektivitas antarpulau, mitigasi banjir/bencana pesisir, serta diversifikasi ekonomi rakyat di luar tambang masih tertinggal.',
    peerBenchmarkCode: '6474',
    peerBenchmarkReason: 'Kota Bontang mengelola transisi industri ekstraktif dengan rasio IPM dan layanan dasar perkotaan jauh lebih merata.',
    customActions: [
      makeAction(
        'halteng-umkm-1',
        'masyarakat-umkm',
        'Pengolahan Pala & Rempah Kemasan Ekspor Berbasis Koperasi',
        'Bangun unit pengeringan higienis dan penyulingan minyak atsiri pala di Weda–Patani untuk menangkap margin hilir di luar siklus nikel.',
        'quick-win',
        'perkebunan-ekspor',
        { nonMigasDelta: 16, internetDelta: 12 },
      ),
      makeAction(
        'halteng-gov-1',
        'pemda-kebijakan',
        'Koridor Jalan & Dermaga Pengumpan Logistik Weda–Ternate',
        'Perkuat konektivitas penyeberangan laut dan jaringan internet 4G/fiber desa pesisir agar biaya logistik kebutuhan pokok turun tajam.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 26, internetDelta: 20, disasterMitigationDelta: -15 },
      ),
    ],
  },
  {
    bpsCode: '9409',
    commodities: ['Tembaga & Emas Grasberg', 'Perikanan Udang & Kakap Arafura', 'Sagu & Pangan Lokal'],
    endowments: ['mineral-hilirisasi', 'perikanan-bahari', 'hub-logistik'],
    customParadoxNote:
      'Mimika mencatat salah satu PDRB per kapita tertinggi di Indonesia Timur berkat pertambangan tembaga-emas, namun terjadi jurang tajam antara koridor kota Timika-Tembagapura dengan distrik pesisir dan pegunungan.',
    peerBenchmarkCode: '9171',
    peerBenchmarkReason: 'Kota Jayapura menunjukkan tingkat IPM dan layanan pendidikan-kesehatan jauh lebih merata di kawasan Papua.',
    customActions: [
      makeAction(
        'mimika-umkm-1',
        'masyarakat-umkm',
        'Sentra Cold-Storage Perikanan Rakyat Pesisir Pomako',
        'Fasilitasi nelayan lokal dengan es balok surya dan rantai pasok langsung ke pasar Timika serta katering industri tambang.',
        'quick-win',
        'perikanan-bahari',
        { connectivityDelta: 14, nonMigasDelta: 14 },
      ),
      makeAction(
        'mimika-gov-1',
        'pemda-kebijakan',
        'Pipa Investasi DBH Tambang ke Layanan Kesehatan & Konektivitas Distrik',
        'Alokasikan prioritas belanja modal pada konektivitas telekomunikasi satelit/4G, sekolah berasrama, dan jalan penghubung distrik pedalaman.',
        'struktural',
        'mineral-hilirisasi',
        { connectivityDelta: 28, internetDelta: 25, nonMigasDelta: 20 },
      ),
    ],
  },
  {
    bpsCode: '6408',
    commodities: ['Batu Bara (Sangatta)', 'Kelapa Sawit & CPO', 'Ekowisata Karst Sangkulirang'],
    endowments: ['migas-energi', 'perkebunan-ekspor', 'kehutanan-konservasi'],
    customParadoxNote:
      'Ketergantungan tinggi pada batu bara membuat ekonomi Kutai Timur rentan terhadap fluktuasi harga global dan agenda transisi energi 2030.',
    peerBenchmarkCode: '6471',
    peerBenchmarkReason: 'Kota Balikpapan memiliki struktur jasa logistik dan manufaktur penunjang yang lebih terdiversifikasi di Kalimantan Timur.',
    customActions: [
      makeAction(
        'kutim-umkm-1',
        'masyarakat-umkm',
        'Hilirisasi Turunan Sawit & Ekowisata Karst Sangkulirang–Mangkalihat',
        'Kembangkan produk olahan pangan/pakan berbasis sawit rakyat serta paket geowisata karst menuju calon pasar IKN.',
        'quick-win',
        'perkebunan-ekspor',
        { nonMigasDelta: 18, connectivityDelta: 12 },
      ),
      makeAction(
        'kutim-gov-1',
        'pemda-kebijakan',
        'Kawasan Industri Hilir Non-Batu Bara Maloy & Koneksi Tol IKN',
        'Percepat utilisasi Pelabuhan KEK MBTK Maloy sebagai hub ekspor oleokimia dan logistik pangan menuju koridor IKN.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 22, nonMigasDelta: 24, internetDelta: 12 },
      ),
    ],
  },
  {
    bpsCode: '5103',
    commodities: ['Pariwisata Internasional (Kuta–Nusa Dua)', 'Ekonomi Kreatif & Digital Nomad', 'Hortikultura Petang'],
    endowments: ['pariwisata-budaya', 'ekonomi-kreatif', 'lumbung-pangan'],
    customParadoxNote:
      'Badung sangat makmur secara fiskal dan IPM, tetapi konsentrasi ekonomi di Badung Selatan menimbulkan ketimpangan utara–selatan dan kerentanan jika pariwisata terguncang.',
    peerBenchmarkCode: '5171',
    peerBenchmarkReason: 'Kota Denpasar memiliki bauran jasa perdagangan, pendidikan, dan ekonomi kreatif yang lebih merata antar-kecamatan.',
    customActions: [
      makeAction(
        'badung-umkm-1',
        'masyarakat-umkm',
        'Agrowisata & Rantai Pasok Organik Badung Utara ke Hotel Bintang 5',
        'Hubungkan petani kopi, sayur, dan buah Petang–Abiansemal langsung ke kontrak pengadaan dapur hotel di Badung Selatan.',
        'quick-win',
        'lumbung-pangan',
        { nonMigasDelta: 10, connectivityDelta: 8 },
      ),
      makeAction(
        'badung-gov-1',
        'pemda-kebijakan',
        'Diversifikasi Hub Ekonomi Digital & Transportasi Massal Koridor Selatan',
        'Investasi angkutan publik rendah emisi dan inkubator studio kreatif untuk menyeimbangkan ketergantungan pada akomodasi wisata.',
        'struktural',
        'ekonomi-kreatif',
        { connectivityDelta: 14, disasterMitigationDelta: -15 },
      ),
    ],
  },
  {
    bpsCode: '3510',
    commodities: ['Pariwisata Kawah Ijen & Bahari', 'Padi, Buah Naga & Kopi Osing', 'Perikanan Muncar'],
    endowments: ['pariwisata-budaya', 'lumbung-pangan', 'perikanan-bahari'],
    customParadoxNote:
      'Banyuwangi memiliki fondasi agribisnis, perikanan, dan pariwisata yang kuat namun perlu menaikkan produktivitas nilai tambah pengolahan agar PDRB per kapita melampaui rata-rata Jawa Timur.',
    peerBenchmarkCode: '5103',
    peerBenchmarkReason: 'Badung unggul dalam monetisasi pariwisata bernilai tinggi dan konektivitas udara internasional.',
    customActions: [
      makeAction(
        'bwi-umkm-1',
        'masyarakat-umkm',
        'Hilirisasi Ikan Kaleng UMKM Muncar & Kopi Specialty Ijen',
        'Sertifikasi keamanan pangan BPOM/halal dan pemasaran langsung ke pasar ritel Surabaya–Bali melalui katalog digital terpadu.',
        'quick-win',
        'perikanan-bahari',
        { nonMigasDelta: 14, internetDelta: 12 },
      ),
      makeAction(
        'bwi-gov-1',
        'pemda-kebijakan',
        'Integrasi Konektivitas Tol Probowangi–Pelabuhan Ketapang–Bandara',
        'Pangkas biaya logistik produk hortikultura dan perikanan lintas Jawa–Bali sekaligus perkuat mitigasi bencana vulkanik/pesisir.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 18, disasterMitigationDelta: -14 },
      ),
    ],
  },
  {
    bpsCode: '9171',
    commodities: ['Jasa Perdagangan & Pelabuhan Jayapura', 'Perikanan Teluk Youtefa', 'Ekonomi Kreatif Papua'],
    endowments: ['hub-logistik', 'perikanan-bahari', 'ekonomi-kreatif'],
    customParadoxNote:
      'Kota Jayapura memiliki IPM tertinggi di Tanah Papua, tetapi harga barang logistik masih tinggi dan sektor usaha produktif non-pemerintah perlu diperluas untuk menyerap lulusan muda.',
    peerBenchmarkCode: '7171',
    peerBenchmarkReason: 'Kota Manado menunjukkan daya serap sektor jasa, pariwisata bahari, dan perdagangan kawasan timur yang kuat.',
    customActions: [
      makeAction(
        'jayapura-umkm-1',
        'masyarakat-umkm',
        'Sentra Kuliner Bahari & Pengolahan Ikan Asap Kemasan Modern',
        'Tingkatkan nilai jual hasil tangkapan lokal dengan kemasan vakum higienis untuk pasar lintas kota dan wisatawan.',
        'quick-win',
        'perikanan-bahari',
        { nonMigasDelta: 12, internetDelta: 14 },
      ),
      makeAction(
        'jayapura-gov-1',
        'pemda-kebijakan',
        'Modernisasi Pelabuhan Konsolidasi Tol Laut & Inkubator Digital Papua',
        'Kurangi dwelling time kontainer dan perluas akses serat optik komersial agar UMKM jasa & teknologi lokal bisa bersaing.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 22, internetDelta: 18, disasterMitigationDelta: -14 },
      ),
    ],
  },
  {
    bpsCode: '9514',
    commodities: ['Kopi Arabika Pegunungan Tengah', 'Ubi Jalar, Sayur Dataran Tinggi & Babi', 'Kerajinan Noken'],
    endowments: ['lumbung-pangan', 'perkebunan-ekspor', 'kehutanan-konservasi'],
    customParadoxNote:
      'Keterisolasian topografi pegunungan membuat biaya logistik Tolikara sangat ekstrem, menekan akses pendidikan, kesehatan, dan jaringan internet ke kuartil terbawah nasional.',
    peerBenchmarkCode: '9502',
    peerBenchmarkReason: 'Kab. Jayawijaya (Wamena) memiliki hub bandara kargo dan akses layanan dasar yang lebih maju di Papua Pegunungan.',
    customActions: [
      makeAction(
        'tolikara-umkm-1',
        'masyarakat-umkm',
        'Agregasi Kopi Arabika Specialty Pegunungan via Kargo Balik Udara',
        'Manfaatkan ruang kargo kosong pesawat logistik pulang menuju Jayapura/Timika untuk mengirim biji kopi organik bernilai tinggi per kg.',
        'quick-win',
        'perkebunan-ekspor',
        { connectivityDelta: 18, nonMigasDelta: 14 },
      ),
      makeAction(
        'tolikara-gov-1',
        'pemda-kebijakan',
        'Akselerasi Jalan Trans-Papua, BTS Satelit & Sekolah Berasrama',
        'Fokuskan anggaran afirmasi pada pembukaan akses jalan mantap ke Wamena, internet satelit puskesmas/sekolah, dan PLTMH desa.',
        'struktural',
        'kehutanan-konservasi',
        { connectivityDelta: 35, internetDelta: 30, disasterMitigationDelta: -12 },
      ),
    ],
  },
  {
    bpsCode: '7210',
    commodities: ['Kakao, Kopi Pipikoro & Hortikultura Lembah Palu', 'Ekowisata Taman Nasional Lore Lindu', 'Beras Organik'],
    endowments: ['lumbung-pangan', 'perkebunan-ekspor', 'kehutanan-konservasi'],
    customParadoxNote:
      'Berada di jalur sesar Palu-Koro dengan risiko gempa dan likuefaksi tinggi, Sigi menghadapi ancaman berulang terhadap irigasi dan jalan tani meski potensi agribisnisnya sangat besar.',
    peerBenchmarkCode: '7271',
    peerBenchmarkReason: 'Kota Palu di sebelahnya menjadi pasar serap utama pangan dan jasa logistik Sulawesi Tengah.',
    customActions: [
      makeAction(
        'sigi-umkm-1',
        'masyarakat-umkm',
        'Koperasi Fermentasi Kakao & Sayur Segar Penopang Kota Palu–IKN',
        'Bangun rumah jemur surya komunal dan kontrak pasok rutin ke pasar Palu serta kapal logistik tujuan Kalimantan Timur.',
        'quick-win',
        'perkebunan-ekspor',
        { nonMigasDelta: 14, connectivityDelta: 12 },
      ),
      makeAction(
        'sigi-gov-1',
        'pemda-kebijakan',
        'Rehabilitasi Irigasi Tahan Gempa & Tata Ruang Berbasis Mikrozonasi',
        'Integrasikan peta rawan sesar ke pembangunan jalan tani dan jembatan agar aset pertanian tidak lumpuh saat bencana.',
        'struktural',
        'lumbung-pangan',
        { disasterMitigationDelta: -24, connectivityDelta: 18, internetDelta: 14 },
      ),
    ],
  },
  {
    bpsCode: '8101',
    commodities: ['Pala & Cengkih Banda–Seram', 'Tuna & Cakalang Laut Banda', 'Wisata Sejarah Kepulauan Banda'],
    endowments: ['perikanan-bahari', 'perkebunan-ekspor', 'pariwisata-budaya'],
    customParadoxNote:
      'Sebagai wilayah kepulauan luas dengan kekayaan rempah dan perikanan kelas dunia, biaya transportasi antarpulau dan kerentanan gempa-tsunami menahan daya saing produk rakyat Maluku Tengah.',
    peerBenchmarkCode: '8171',
    peerBenchmarkReason: 'Kota Ambon memiliki tingkat IPM, akses internet, dan infrastruktur pelabuhan ekspor jauh lebih kuat di Maluku.',
    customActions: [
      makeAction(
        'malteng-umkm-1',
        'masyarakat-umkm',
        'Rantai Dingin Tuna Loin & Indikasi Geografis Pala Banda',
        'Standardisasi penanganan ikan kualitas ekspor dan branding asal-usul pala Banda agar harga jual petani/nelayan melonjak 2×.',
        'quick-win',
        'perikanan-bahari',
        { nonMigasDelta: 16, connectivityDelta: 14 },
      ),
      makeAction(
        'malteng-gov-1',
        'pemda-kebijakan',
        'Konektivitas Kapal Cepat Pengumpan & Sistem Peringatan Dini Pesisir',
        'Sinkronkan jadwal kapal pengumpan Seram–Ambon–Banda dengan pelabuhan ekspor serta perkuat ketahanan dermaga terhadap gempa.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 26, internetDelta: 18, disasterMitigationDelta: -20 },
      ),
    ],
  },
  {
    bpsCode: '1204',
    commodities: ['Karet & Kelapa Rakyat', 'Perikanan Samudra Hindia', 'Wisata Bahari & Budaya Nias'],
    endowments: ['perkebunan-ekspor', 'perikanan-bahari', 'pariwisata-budaya'],
    customParadoxNote:
      'Posisi pulau terluar di zona megathrust Samudra Hindia membuat biaya logistik dan kerentanan bencana Nias tinggi, sementara pengolahan hasil kebun masih dijual mentah.',
    peerBenchmarkCode: '1278',
    peerBenchmarkReason: 'Kota Gunungsitoli menjadi simpul jasa, pendidikan, dan logistik utama di Kepulauan Nias.',
    customActions: [
      makeAction(
        'nias-umkm-1',
        'masyarakat-umkm',
        'Pengolahan Kopra Putih, VCO & Ikan Kering Higienis',
        'Alihkan penjualan bahan mentah menjadi produk turunan kelapa berdaya simpan panjang agar tidak tergerus ongkos kapal.',
        'quick-win',
        'perkebunan-ekspor',
        { nonMigasDelta: 14, internetDelta: 12 },
      ),
      makeAction(
        'nias-gov-1',
        'pemda-kebijakan',
        'Perbaikan Jalan Lingkar Pulau & Mitigasi Bencana Megathrust',
        'Perkuat konektivitas darat ke Pelabuhan Gunungsitoli, jaringan 4G desa pesisir, serta jalur evakuasi tahan gempa.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 24, internetDelta: 20, disasterMitigationDelta: -22 },
      ),
    ],
  },
  {
    bpsCode: '3100',
    commodities: ['Jasa Keuangan & Korporasi Nasional', 'Ekonomi Digital & Kreatif', 'Pelabuhan Tanjung Priok'],
    endowments: ['manufaktur-jasa', 'ekonomi-kreatif', 'hub-logistik'],
    customParadoxNote:
      'DKI Jakarta memimpin IPM dan PDRB per kapita nasional, namun menghadapi ketimpangan pengeluaran intra-kota, kemacetan logistik, dan risiko banjir rob/penurunan muka tanah.',
    peerBenchmarkCode: '3174',
    peerBenchmarkReason: 'Jakarta Selatan menunjukkan kombinasi tertinggi antara daya beli rumah tangga, jasa teknologi, dan kualitas SDM.',
    customActions: [
      makeAction(
        'dki-umkm-1',
        'masyarakat-umkm',
        'Digitalisasi UMKM Kuliner, Fesyen & Jasa B2B Berbasis Ekspor',
        'Integrasikan pelaku UMKM kampung kota ke rantai pasok korporasi dan marketplace ekspor ASEAN.',
        'quick-win',
        'ekonomi-kreatif',
        { nonMigasDelta: 8, internetDelta: 4 },
      ),
      makeAction(
        'dki-gov-1',
        'pemda-kebijakan',
        'Resiliensi Banjir Pesisir & Integrasi Angkutan Massal Jabodetabek',
        'Percepat sistem pengendalian banjir/tanggul pesisir terpadu dan efisiensi logistik pelabuhan berbasis digital.',
        'struktural',
        'hub-logistik',
        { disasterMitigationDelta: -20, connectivityDelta: 10 },
      ),
    ],
  },
  {
    bpsCode: '3171',
    commodities: ['Pusat Keuangan, Pemerintahan & Perdagangan', 'Industri Kreatif & MICE', 'Ritel Modern Tanah Abang'],
    endowments: ['manufaktur-jasa', 'ekonomi-kreatif', 'hub-logistik'],
    customParadoxNote:
      'Jakarta Pusat mencatat PDRB per kapita tertinggi nasional berkat kantor pusat korporasi, namun daya beli warga lokal dan risiko banjir perkotaan tetap memerlukan perlindungan sosial presisi.',
    peerBenchmarkCode: '3174',
    peerBenchmarkReason: 'Jakarta Selatan memiliki skor IPM dan keseimbangan ruang hunian-bisnis sedikit lebih tinggi.',
    customActions: [
      makeAction(
        'jakpus-umkm-1',
        'masyarakat-umkm',
        'Transformasi Grosir Tekstil & Fesyen Lokal ke Omnichannel B2B',
        'Upgrade pedagang tradisional dengan katalog digital grosir, desain private-label, dan logistik fulfilment cepat.',
        'quick-win',
        'ekonomi-kreatif',
        { nonMigasDelta: 8, internetDelta: 4 },
      ),
      makeAction(
        'jakpus-gov-1',
        'pemda-kebijakan',
        'Drainase Vertikal, Ruang Hijau & Vokasi Jasa Digital Warga Padat',
        'Perkuat ketahanan banjir mikro dan pelatihan kerja sektor digital bagi angkatan kerja permukiman padat.',
        'struktural',
        'manufaktur-jasa',
        { disasterMitigationDelta: -18, connectivityDelta: 8 },
      ),
    ],
  },
  {
    bpsCode: '3578',
    commodities: ['Pelabuhan Tanjung Perak (Hub Indonesia Timur)', 'Manufaktur & Jasa Maritim', 'Perdagangan & Pendidikan'],
    endowments: ['hub-logistik', 'manufaktur-jasa', 'ekonomi-kreatif'],
    customParadoxNote:
      'Surabaya adalah gerbang logistik utama Indonesia Timur dengan IPM dan ekonomi sangat kuat; tantangan utamanya adalah menjaga efisiensi pelabuhan dan mitigasi banjir rob pesisir.',
    peerBenchmarkCode: '3171',
    peerBenchmarkReason: 'Jakarta Pusat menjadi acuan pendalaman jasa keuangan dan ekonomi digital bernilai tambah tinggi.',
    customActions: [
      makeAction(
        'sby-umkm-1',
        'masyarakat-umkm',
        'Agregator UMKM Manufaktur Ringan untuk Pasar Indonesia Timur',
        'Manfaatkan frekuensi kapal kontainer Tanjung Perak untuk memasok produk pangan olahan dan barang konsumsi ke Kalimantan–Papua.',
        'quick-win',
        'hub-logistik',
        { nonMigasDelta: 10, connectivityDelta: 8 },
      ),
      makeAction(
        'sby-gov-1',
        'pemda-kebijakan',
        'Otomasi Logistik Pelabuhan & Koridor Industri Hijau Gerbangkertosusila',
        'Integrasikan kereta barang, tol pelabuhan, dan pompa pengendali banjir pesisir untuk menjaga daya saing investasi.',
        'struktural',
        'manufaktur-jasa',
        { connectivityDelta: 12, disasterMitigationDelta: -15 },
      ),
    ],
  },
  {
    bpsCode: '2171',
    commodities: ['Elektronika & Semikonduktor FTZ', 'Galangan Kapal & Offshore', 'Data Center & Pariwisata Cross-Border'],
    endowments: ['manufaktur-jasa', 'hub-logistik', 'ekonomi-kreatif'],
    customParadoxNote:
      'Berbatasan langsung dengan Singapura memberi Batam keunggulan manufaktur dan data center luar biasa, tetapi perlu menjaga pasokan air/energi bersih dan integrasi UMKM lokal ke rantai pasok PMA.',
    peerBenchmarkCode: '3578',
    peerBenchmarkReason: 'Surabaya memadukan basis industri besar dengan jaringan UMKM domestik yang sangat dalam.',
    customActions: [
      makeAction(
        'batam-umkm-1',
        'masyarakat-umkm',
        'Vendor Presisi CNC, Kemasan & Jasa Pendukung Kawasan Industri',
        'Fasilitasi sertifikasi ISO bagi bengkel lokal agar terhubung langsung dengan pabrik elektronika dan galangan kapal.',
        'quick-win',
        'manufaktur-jasa',
        { nonMigasDelta: 12, internetDelta: 8 },
      ),
      makeAction(
        'batam-gov-1',
        'pemda-kebijakan',
        'Infrastruktur Energi Hijau & KEK Digital Nongsa–Batu Ampar',
        'Perkuat pelabuhan peti kemas Batu Ampar dan suplai listrik rendah karbon untuk menarik investasi semikonduktor & AI data center.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 14, nonMigasDelta: 12 },
      ),
    ],
  },
  {
    bpsCode: '6471',
    commodities: ['Kilang & Jasa Energi', 'Gerbang Udara-Laut IKN (Sepinggan & Kariangau)', 'Jasa Logistik & Perhotelan'],
    endowments: ['hub-logistik', 'migas-energi', 'manufaktur-jasa'],
    customParadoxNote:
      'Balikpapan adalah hub paling matang menopang IKN dengan IPM sangat tinggi, namun transisi pasca-migas dan tekanan infrastruktur air/kemacetan akibat lonjakan penduduk harus diantisipasi.',
    peerBenchmarkCode: '3578',
    peerBenchmarkReason: 'Surabaya menjadi benchmark diversifikasi pelabuhan komersial dan jasa manufaktur non-migas.',
    customActions: [
      makeAction(
        'bpn-umkm-1',
        'masyarakat-umkm',
        'Jasa Logistik Last-Mile, Katering & Akomodasi Penopang Koridor IKN',
        'Kembangkan jaringan UMKM pemasok bahan bangunan ramah lingkungan, logistik, dan hospitality berstandar nasional.',
        'quick-win',
        'hub-logistik',
        { nonMigasDelta: 14, connectivityDelta: 10 },
      ),
      makeAction(
        'bpn-gov-1',
        'pemda-kebijakan',
        'Integrasi Tol Kariangau–IKN & Diversifikasi Kawasan Industri Non-Migas',
        'Optimalkan Pelabuhan Kariangau sebagai pusat distribusi logistik Kalimantan dan perluas industri pengolahan non-energi fosil.',
        'struktural',
        'manufaktur-jasa',
        { connectivityDelta: 16, nonMigasDelta: 18 },
      ),
    ],
  },
  {
    bpsCode: '7371',
    commodities: ['Makassar New Port (Hub KTI)', 'Perdagangan & Pendidikan Tinggi', 'Kuliner & Jasa Maritim'],
    endowments: ['hub-logistik', 'manufaktur-jasa', 'ekonomi-kreatif'],
    customParadoxNote:
      'Makassar menjadi pusat gravitasi ekonomi dan SDM Sulawesi, namun perlu memperdalam hilirisasi industri olahan pangan/kakao/rumput laut agar nilai ekspor langsung dari pelabuhan meningkat.',
    peerBenchmarkCode: '3578',
    peerBenchmarkReason: 'Surabaya unggul dalam konektivitas hinterland industri manufaktur dengan pelabuhan peti kemas utama.',
    customActions: [
      makeAction(
        'mks-umkm-1',
        'masyarakat-umkm',
        'Pusat Pengemasan & Ekspor Rumput Laut serta Pangan Olahan KTI',
        'Konsolidasikan hasil rumput laut dan perikanan Sulawesi Selatan di hub Makassar untuk ekspor langsung via Makassar New Port.',
        'quick-win',
        'hub-logistik',
        { nonMigasDelta: 12, connectivityDelta: 10 },
      ),
      makeAction(
        'mks-gov-1',
        'pemda-kebijakan',
        'Koneksi Kereta Logistik Trans-Sulawesi ke Makassar New Port',
        'Sambungkan kawasan industri KIMA dan sentra agribisnis hinterland langsung ke pelabuhan baru untuk menekan biaya distribusi.',
        'struktural',
        'manufaktur-jasa',
        { connectivityDelta: 16, disasterMitigationDelta: -12 },
      ),
    ],
  },
  {
    bpsCode: '7171',
    commodities: ['Pariwisata Bahari Bunaken', 'Jasa Perdagangan Sulawesi Utara', 'Olahan Cakalang & Kelapa'],
    endowments: ['pariwisata-budaya', 'perikanan-bahari', 'manufaktur-jasa'],
    customParadoxNote:
      'Manado memiliki IPM tinggi dan konektivitas udara internasional yang baik, namun risiko banjir/longsor tinggi dan kebutuhan integrasi rantai pasok dengan Pelabuhan Bitung perlu diperkuat.',
    peerBenchmarkCode: '5171',
    peerBenchmarkReason: 'Kota Denpasar berhasil mengaitkan pariwisata internasional dengan ekonomi kreatif bernilai tambah tinggi.',
    customActions: [
      makeAction(
        'mdo-umkm-1',
        'masyarakat-umkm',
        'Produk Kuliner Cakalang Kemasan & Operator Wisata Bahari Berkelanjutan',
        'Sertifikasi kuliner khas Manado untuk oleh-oleh modern dan paket wisata selam ramah terumbu karang.',
        'quick-win',
        'pariwisata-budaya',
        { nonMigasDelta: 12, internetDelta: 10 },
      ),
      makeAction(
        'mdo-gov-1',
        'pemda-kebijakan',
        'Mitigasi Banjir Daerah Aliran Sungai & Integrasi Koridor Manado–Bitung',
        'Perkuat normalisasi sungai, sistem peringatan dini cuaca ekstrem, dan akses logistik langsung ke KEK Bitung.',
        'struktural',
        'hub-logistik',
        { disasterMitigationDelta: -22, connectivityDelta: 14 },
      ),
    ],
  },
  {
    bpsCode: '9671',
    commodities: ['Gerbang Wisata Raja Ampat', 'Pelabuhan & Logistik Kepala Burung', 'Perikanan & Jasa Migas'],
    endowments: ['hub-logistik', 'pariwisata-budaya', 'perikanan-bahari'],
    customParadoxNote:
      'Sebagai ibu kota sekaligus gerbang ekonomi Papua Barat Daya, Kota Sorong memiliki IPM cukup baik tetapi biaya logistik dan infrastruktur pengolahan perikanan lokal masih dapat dioptimalkan.',
    peerBenchmarkCode: '7171',
    peerBenchmarkReason: 'Kota Manado menunjukkan model integrasi gerbang wisata bahari dengan sektor jasa dan kuliner modern.',
    customActions: [
      makeAction(
        'sorong-umkm-1',
        'masyarakat-umkm',
        'Hub Logistik Wisata & Pengolahan Ikan Cakalang–Tuna Sorong',
        'Kembangkan paket transit wisata Raja Ampat serta industri pengolahan ikan beku/abon lokal untuk pasar pelayaran.',
        'quick-win',
        'pariwisata-budaya',
        { nonMigasDelta: 14, internetDelta: 14 },
      ),
      makeAction(
        'sorong-gov-1',
        'pemda-kebijakan',
        'Aktivasi KEK Sorong sebagai Hub Pengolahan Perikanan & Logistik Papua Barat',
        'Percepat fasilitas cold-chain pelabuhan, listrik andal, dan konektivitas darat-laut ke kabupaten hinterland.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 22, internetDelta: 16, nonMigasDelta: 16 },
      ),
    ],
  },
  {
    bpsCode: '5311',
    commodities: ['Peternakan Sapi & Kuda Sandelwood', 'Tenun Ikat Sumba & Wisata Sabana', 'Sorgum, Jagung & Rumput Laut'],
    endowments: ['lumbung-pangan', 'pariwisata-budaya', 'perikanan-bahari'],
    customParadoxNote:
      'Iklim semi-arid, jarak logistik antarpulau, dan akses internet terbatas membuat kemiskinan Sumba Timur tetap tinggi meski potensi peternakan, tenun ikat, dan pariwisata eksotis sangat unik.',
    peerBenchmarkCode: '5202',
    peerBenchmarkReason: 'Lombok Tengah membuktikan pariwisata budaya + konektivitas bandara mampu menggerakkan UMKM lokal.',
    customActions: [
      makeAction(
        'sumbatimur-umkm-1',
        'masyarakat-umkm',
        'Koperasi Tenun Ikat Pewarna Alam & Penggemukan Ternak Tahan Kering',
        'Pasarkan tenun ikat bersertifikat asal ke pasar butik nasional/ekspor dan budidayakan pakan sorgum tahan kekeringan.',
        'quick-win',
        'pariwisata-budaya',
        { nonMigasDelta: 14, internetDelta: 16 },
      ),
      makeAction(
        'sumbatimur-gov-1',
        'pemda-kebijakan',
        'Embung Panen Air Hujan, PLTS Desa & Konektivitas Pelabuhan Waingapu',
        'Bangun infrastruktur air baku pertanian lahan kering, elektrifikasi surya, dan kapal ternak reguler ke Jawa-Bali.',
        'struktural',
        'lumbung-pangan',
        { connectivityDelta: 26, internetDelta: 24, disasterMitigationDelta: -14 },
      ),
    ],
  },
  {
    bpsCode: '9301',
    commodities: ['Lumbung Padi Papua Selatan', 'Perikanan Udang & Kakap Arafura', 'Sagu & Peternakan Rusa/Sapi'],
    endowments: ['lumbung-pangan', 'perikanan-bahari', 'hub-logistik'],
    customParadoxNote:
      'Merauke memiliki lahan datar produktif dan perikanan melimpah di selatan Papua, tetapi biaya angkut ke luar daerah serta akses internet distrik luar masih membatasi skala bisnis petani.',
    peerBenchmarkCode: '9171',
    peerBenchmarkReason: 'Kota Jayapura menunjukkan akses infrastruktur digital dan layanan pendidikan-kesehatan lebih tinggi di Papua.',
    customActions: [
      makeAction(
        'merauke-umkm-1',
        'masyarakat-umkm',
        'Penggilingan Padi Modern & Cold-Chain Perikanan Arafura',
        'Tingkatkan mutu beras kemasan lokal untuk menyuplai kabupaten tetangga Papua Selatan–Pegunungan dan olahan ikan beku.',
        'quick-win',
        'lumbung-pangan',
        { connectivityDelta: 16, nonMigasDelta: 14 },
      ),
      makeAction(
        'merauke-gov-1',
        'pemda-kebijakan',
        'Modernisasi Pelabuhan Merauke, Jalan Produksi & Internet Desa Tani',
        'Bangun konektivitas jalan antar-sentra pangan serta gudang penyangga logistik tol laut agar harga pupuk dan hasil panen kompetitif.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 26, internetDelta: 22, nonMigasDelta: 16 },
      ),
    ],
  },
  {
    bpsCode: '6474',
    commodities: ['Pupuk & Petrokimia (PKT)', 'LNG & Energi', 'Perikanan Pesisir Bontang Kuala'],
    endowments: ['migas-energi', 'manufaktur-jasa', 'perikanan-bahari'],
    customParadoxNote:
      'PDRB per kapita Bontang sangat tinggi berkat LNG dan pupuk, namun penyusutan cadangan gas menuntut transformasi cepat ke petrokimia hijau, jasa industri, dan ekonomi maritim.',
    peerBenchmarkCode: '6471',
    peerBenchmarkReason: 'Kota Balikpapan berhasil memperluas sektor jasa logistik, perhotelan, dan perdagangan di luar migas.',
    customActions: [
      makeAction(
        'bontang-umkm-1',
        'masyarakat-umkm',
        'Jasa Maintenance Industri & Olahan Hasil Laut Bontang Kuala',
        'Dorong UMKM teknik lokal masuk rantai perawatan pabrik petrokimia serta kuliner bahari wisata pesisir.',
        'quick-win',
        'manufaktur-jasa',
        { nonMigasDelta: 18, connectivityDelta: 10 },
      ),
      makeAction(
        'bontang-gov-1',
        'pemda-kebijakan',
        'Roadmap Amonia Hijau & Kawasan Industri Non-Migas Pasca-Gas',
        'Sinergikan BUMN petrokimia untuk hilirisasi kimia rendah karbon dan penguatan konektivitas ke koridor Samarinda–IKN.',
        'struktural',
        'migas-energi',
        { nonMigasDelta: 25, connectivityDelta: 16 },
      ),
    ],
  },
  {
    bpsCode: '9524',
    commodities: ['Pertanian Subsisten Dataran Tinggi', 'Kopi & Madu Hutan Papua', 'Kerajinan Budaya'],
    endowments: ['kehutanan-konservasi', 'lumbung-pangan', 'perkebunan-ekspor'],
    customParadoxNote:
      'Nduga menghadapi kesenjangan layanan dasar paling akut secara nasional (IPM terendah dan kemiskinan ekstrem) akibat keterisolasian geografis berat dan keterbatasan akses pendidikan-kesehatan.',
    peerBenchmarkCode: '9502',
    peerBenchmarkReason: 'Kab. Jayawijaya di provinsi yang sama menunjukkan bagaimana konektivitas bandara dan layanan dasar mendongkrak IPM secara bertahap.',
    customActions: [
      makeAction(
        'nduga-umkm-1',
        'masyarakat-umkm',
        'Kelompok Tani Pangan Bergizi & Kopi Organik Dataran Tinggi',
        'Pendampingan teknik budidaya hortikultura dataran tinggi dan kopi bernilai jual tinggi per kilogram agar layak diangkut via udara.',
        'quick-win',
        'lumbung-pangan',
        { connectivityDelta: 20, internetDelta: 18 },
      ),
      makeAction(
        'nduga-gov-1',
        'pemda-kebijakan',
        'Paket Afirmasi Terpadu: Akses Udara-Darat, Puskesmas Satelit & Sekolah Berasrama',
        'Prioritaskan intervensi layanan dasar terintegrasi (gizi, literasi, listrik surya komunal, dan konektivitas satelit) untuk memutus isolasi.',
        'struktural',
        'kehutanan-konservasi',
        { connectivityDelta: 38, internetDelta: 35, nonMigasDelta: 18, disasterMitigationDelta: -15 },
      ),
    ],
  },
  {
    bpsCode: '3471',
    commodities: ['Pendidikan Tinggi & Riset', 'Pariwisata Heritage Keraton', 'Ekonomi Kreatif & Teknologi'],
    endowments: ['ekonomi-kreatif', 'pariwisata-budaya', 'manufaktur-jasa'],
    customParadoxNote:
      'Kota Yogyakarta memiliki IPM tertinggi di Indonesia (89,53), namun PDRB per kapita dan upah lokal relatif moderat—fenomena klasik SDM unggul yang belum terserap penuh ke industri bernilai tambah tinggi.',
    peerBenchmarkCode: '3273',
    peerBenchmarkReason: 'Kota Bandung memiliki ekosistem kreatif-teknologi dan manufaktur jasa dengan skala penyerapan ekonomi lebih besar.',
    customActions: [
      makeAction(
        'jogja-umkm-1',
        'masyarakat-umkm',
        'Studio Software, Animasi & Desain Ekspor Berbasis Talenta Kampus',
        'Ubah keunggulan talenta mahasiswa menjadi agensi digital/SaaS berorientasi klien nasional dan global tanpa terikat lahan fisik.',
        'quick-win',
        'ekonomi-kreatif',
        { nonMigasDelta: 12, internetDelta: 6 },
      ),
      makeAction(
        'jogja-gov-1',
        'pemda-kebijakan',
        'Science-Techno Park Kampus & Insentif R&D Perusahaan Teknologi',
        'Tarik pusat riset dan kantor cabang engineering ke koridor Yogyakarta–Sleman agar lulusan unggul tidak seluruhnya bermigrasi.',
        'struktural',
        'manufaktur-jasa',
        { connectivityDelta: 12, nonMigasDelta: 14 },
      ),
    ],
  },
  {
    bpsCode: '3273',
    commodities: ['Ekonomi Kreatif, Fesyen & Desain', 'Teknologi Informasi & Pendidikan', 'Kuliner & Pariwisata Urban'],
    endowments: ['ekonomi-kreatif', 'manufaktur-jasa', 'pariwisata-budaya'],
    customParadoxNote:
      'Bandung memiliki SDM dan ekosistem kreatif kelas atas, tetapi kemacetan koridor Cekungan Bandung serta dominasi sektor informal menahan lompatan produktivitas PDRB per kapita.',
    peerBenchmarkCode: '3174',
    peerBenchmarkReason: 'Jakarta Selatan berhasil mengonversi ekosistem kreatif & teknologi menjadi nilai tambah jasa korporasi tinggi.',
    customActions: [
      makeAction(
        'bdg-umkm-1',
        'masyarakat-umkm',
        'Akselerator Brand Fesyen D2C & Studio Gim Ekspor',
        'Dampingi brand lokal Bandung menembus pasar ekspor Asia Tenggara dengan pembiayaan modal kerja dan gudang bersama.',
        'quick-win',
        'ekonomi-kreatif',
        { nonMigasDelta: 10, internetDelta: 6 },
      ),
      makeAction(
        'bdg-gov-1',
        'pemda-kebijakan',
        'Integrasi BRT Cekungan Bandung–Whoosh & Klaster Manufaktur Desain',
        'Kurangi biaya kemacetan komuter dan hubungkan langsung ekosistem kreatif Bandung dengan akses kereta cepat ke Jakarta.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 14, disasterMitigationDelta: -12 },
      ),
    ],
  },
  {
    bpsCode: '1271',
    commodities: ['Hub Perdagangan & Pelabuhan Belawan', 'Pengolahan Agroindustri Sumatera', 'Jasa Keuangan & Pendidikan'],
    endowments: ['hub-logistik', 'manufaktur-jasa', 'perkebunan-ekspor'],
    customParadoxNote:
      'Medan adalah episentrum jasa dan perdagangan Sumatera Utara, namun masih perlu mengurangi kemiskinan perkotaan, banjir drainase, serta menaikkan nilai tambah hilir sawit-karet di koridor Mebidangro.',
    peerBenchmarkCode: '3578',
    peerBenchmarkReason: 'Surabaya unggul dalam integrasi pelabuhan peti kemas, manufaktur bersih, dan tata kelola banjir kota.',
    customActions: [
      makeAction(
        'mdn-umkm-1',
        'masyarakat-umkm',
        'Pengolahan Pangan & Kopi Sumatera Siap Ekspor di Koridor Medan',
        'Standarisasi merek kopi Arabika Sumatera dan produk olahan pangan UMKM untuk ekspor melalui Pelabuhan Belawan.',
        'quick-win',
        'perkebunan-ekspor',
        { nonMigasDelta: 12, connectivityDelta: 10 },
      ),
      makeAction(
        'mdn-gov-1',
        'pemda-kebijakan',
        'Modernisasi Pelabuhan Belawan–Kuala Tanjung & Drainase Bebas Banjir',
        'Integrasikan logistik kereta barang ke pelabuhan dan perkuat kolam retensi banjir untuk menurunkan kerugian ekonomi tahunan.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 16, disasterMitigationDelta: -16 },
      ),
    ],
  },
  {
    bpsCode: '1403',
    commodities: ['Migas Blok Rokan', 'Kelapa Sawit & Sagu', 'Perikanan Selat Malaka'],
    endowments: ['migas-energi', 'perkebunan-ekspor', 'perikanan-bahari'],
    customParadoxNote:
      'Bengkalis mencatat PDRB per kapita sangat tinggi dari migas Blok Rokan, namun ketergantungan pada migas serta isolasi pulau Bengkalis–Rupat menuntut diversifikasi agromaritim.',
    peerBenchmarkCode: '1471',
    peerBenchmarkReason: 'Kota Pekanbaru memiliki struktur ekonomi jasa dan perdagangan non-migas yang jauh lebih stabil di Riau.',
    customActions: [
      makeAction(
        'bkls-umkm-1',
        'masyarakat-umkm',
        'Hilirisasi Tepung Sagu, Nanas & Produk Perikanan Selat Malaka',
        'Kembangkan industri pangan lokal berbasis sagu dan nanas gambut ramah lingkungan untuk pasar Riau–Kepri–Malaysia.',
        'quick-win',
        'perkebunan-ekspor',
        { nonMigasDelta: 18, connectivityDelta: 12 },
      ),
      makeAction(
        'bkls-gov-1',
        'pemda-kebijakan',
        'Konektivitas Penyeberangan Ro-Ro Andal & Pencegahan Karhutla Gambut',
        'Perkuat armada penyeberangan pulau–daratan Sumatera serta sekat kanal gambut untuk menekan risiko kabut asap.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 22, nonMigasDelta: 22, disasterMitigationDelta: -18 },
      ),
    ],
  },
  {
    bpsCode: '5202',
    commodities: ['KEK Pariwisata Mandalika', 'Padi & Tembakau Virginia', 'Tenun Sade & Perikanan Selatan'],
    endowments: ['pariwisata-budaya', 'lumbung-pangan', 'ekonomi-kreatif'],
    customParadoxNote:
      'Investasi KEK Mandalika dan bandara internasional mengangkat pamor Lombok Tengah, tetapi keterkaitan (linkage) dengan UMKM desa dan peningkatan rata-rata lama sekolah masih perlu dipercepat.',
    peerBenchmarkCode: '5103',
    peerBenchmarkReason: 'Kab. Badung berhasil memperluas rantai nilai pariwisata ke sektor jasa dan kesejahteraan rumah tangga luas.',
    customActions: [
      makeAction(
        'loteng-umkm-1',
        'masyarakat-umkm',
        'Homestay Desa Wisata, Kuliner & Suvenir Tenun Terkurasi Event Mandalika',
        'Standarisasi layanan homestay desa penyangga dan paket wisata budaya untuk memperpanjang lama tinggal wisatawan.',
        'quick-win',
        'pariwisata-budaya',
        { nonMigasDelta: 14, internetDelta: 14 },
      ),
      makeAction(
        'loteng-gov-1',
        'pemda-kebijakan',
        'Vokasi Hospitality Lokal & Pengamanan Air Baku Pertanian Selatan',
        'Latih tenaga kerja muda lokal mengisi posisi manajerial hotel/event serta bangun jaringan irigasi hemat air di Lombok selatan.',
        'struktural',
        'lumbung-pangan',
        { connectivityDelta: 16, internetDelta: 16, disasterMitigationDelta: -14 },
      ),
    ],
  },
  {
    bpsCode: '5207',
    commodities: ['Tambang Tembaga-Emas & Smelter Batu Hijau', 'Perikanan & Rumput Laut', 'Pariwisata Selancar Pantai Barat'],
    endowments: ['mineral-hilirisasi', 'perikanan-bahari', 'pariwisata-budaya'],
    customParadoxNote:
      'PDRB per kapita Sumbawa Barat sangat tinggi berkat tambang dan smelter tembaga, namun ketergantungan pada satu industri ekstraktif menciptakan risiko pasca-tambang yang besar.',
    peerBenchmarkCode: '5271',
    peerBenchmarkReason: 'Kota Mataram memiliki basis jasa perdagangan dan pendidikan non-tambang yang jauh lebih stabil di NTB.',
    customActions: [
      makeAction(
        'ksb-umkm-1',
        'masyarakat-umkm',
        'Budidaya Rumput Laut & Wisata Selancar Berbasis Komunitas',
        'Kembangkan eco-resort skala UMKM di pantai barat Sumbawa dan pengolahan rumput laut untuk menopang ekonomi pasca-tambang.',
        'quick-win',
        'pariwisata-budaya',
        { nonMigasDelta: 18, connectivityDelta: 10 },
      ),
      makeAction(
        'ksb-gov-1',
        'pemda-kebijakan',
        'Dana Abadi Diversifikasi Non-Tambang & Konektivitas Pelabuhan Poto Tano',
        'Arahkan surplus fiskal smelter ke infrastruktur pariwisata, cold-chain perikanan, dan efisiensi penyeberangan Lombok–Sumbawa.',
        'struktural',
        'mineral-hilirisasi',
        { nonMigasDelta: 24, connectivityDelta: 18, internetDelta: 12 },
      ),
    ],
  },
  {
    bpsCode: '7407',
    commodities: ['Taman Nasional Laut Wakatobi (Wisata Selam)', 'Perikanan Karang & Tuna', 'Rumput Laut'],
    endowments: ['pariwisata-budaya', 'perikanan-bahari', 'kehutanan-konservasi'],
    customParadoxNote:
      'Wakatobi memiliki kekayaan biodiversitas laut kelas dunia dan IPM di atas rata-rata kepulauan timur, tetapi mahalnya tiket udara/laut dan terbatasnya pengolahan ikan menahan skala pendapatan rakyat.',
    peerBenchmarkCode: '5103',
    peerBenchmarkReason: 'Badung menunjukkan bagaimana aksesibilitas udara teratur mendongkrak valuasi destinasi wisata bahari.',
    customActions: [
      makeAction(
        'wakatobi-umkm-1',
        'masyarakat-umkm',
        'Ekowisata Selam Komunitas & Olahan Ikan Tuna Asap/Abon',
        'Sertifikasi pemandu selam lokal dan bangun unit pengolahan hasil laut agar nelayan menikmati margin di luar musim wisata.',
        'quick-win',
        'perikanan-bahari',
        { nonMigasDelta: 14, internetDelta: 14 },
      ),
      makeAction(
        'wakatobi-gov-1',
        'pemda-kebijakan',
        'Subsidi Konektivitas Penerbangan–Kapal Cepat & Konservasi Terumbu',
        'Jaga keteraturan jadwal akses dari Kendari/Makassar/Bali dan perkuat perlindungan zona tangkap berkelanjutan.',
        'struktural',
        'pariwisata-budaya',
        { connectivityDelta: 24, internetDelta: 18, disasterMitigationDelta: -12 },
      ),
    ],
  },
  {
    bpsCode: '9502',
    commodities: ['Kopi Arabika Lembah Baliem', 'Sayur & Ubi Dataran Tinggi', 'Festival Budaya Lembah Baliem'],
    endowments: ['lumbung-pangan', 'pariwisata-budaya', 'hub-logistik'],
    customParadoxNote:
      'Sebagai pusat pemerintahan dan hub logistik Papua Pegunungan, Jayawijaya masih menghadapi mahalnya harga barang akibat ketergantungan kargo udara meski potensi kopi dan budaya Lembah Baliem sangat ikonik.',
    peerBenchmarkCode: '9171',
    peerBenchmarkReason: 'Kota Jayapura menjadi acuan penguatan layanan kesehatan, pendidikan, dan efisiensi distribusi barang di Papua.',
    customActions: [
      makeAction(
        'jayawijaya-umkm-1',
        'masyarakat-umkm',
        'Roastery Kopi Baliem & Pengemasan Pangan Lokal untuk Pasar Regional',
        'Tingkatkan standar pascapanen kopi Arabika Wamena agar dijual sebagai kopi specialty bernilai tinggi ke seluruh Indonesia.',
        'quick-win',
        'perkebunan-ekspor',
        { nonMigasDelta: 14, internetDelta: 14 },
      ),
      makeAction(
        'jayawijaya-gov-1',
        'pemda-kebijakan',
        'Penguatan Jalan Darat Jayapura–Wamena & Gudang Stabilisasi Harga',
        'Percepat mantapnya akses darat penghubung pesisir–pegunungan untuk memangkas disparitas harga semen dan bahan pokok.',
        'struktural',
        'hub-logistik',
        { connectivityDelta: 30, internetDelta: 24, nonMigasDelta: 14 },
      ),
    ],
  },
];

export const CURATED_PLAYBOOK_BY_CODE: ReadonlyMap<string, CuratedRegionPlaybook> = new Map(
  CURATED_FLAGSHIP_PLAYBOOKS.map((p) => [p.bpsCode, p]),
);

const EXTRACTIVE_HINT_CODES = new Set([
  '1403', '1408', '1472', '1506', '1603', '1606', '2103', '3301', '3522',
  '5207', '6106', '6202', '6309', '6402', '6404', '6408', '6474', '6502',
  '6503', '6504', '7201', '7206', '7212', '7324', '7402', '7404', '8202',
  '8204', '9206', '9409', '6400', '6500', '1400', '7200', '8200', '9400',
]);

const TOURISM_KEYWORDS = [
  'bali', 'badung', 'gianyar', 'denpasar', 'tabanan', 'buleleng', 'karangasem',
  'klungkung', 'bangli', 'lombok', 'manggarai', 'sumba', 'raja ampat', 'wakatobi',
  'minahasa', 'manado', 'yogyakarta', 'sleman', 'bantul', 'banyuwangi', 'malang',
  'batu', 'toba', 'samosir', 'belitung', 'bintan', 'sabang', 'bandung', 'bogor',
  'garut', 'toraja', 'morotai', 'banda', 'berau', 'mentawai', 'nias',
];

const COASTAL_ISLAND_KEYWORDS = [
  'kepulauan', 'pulau', 'natuna', 'anambas', 'lingga', 'karimun', 'bintan',
  'nias', 'mentawai', 'simeulue', 'belitung', 'bangka', 'talaud', 'sangihe',
  'sitaro', 'selayar', 'wakatobi', 'buton', 'muna', 'banggai', 'morotai',
  'halmahera', 'tidore', 'ternate', 'sula', 'taliabu', 'ambon', 'maluku',
  'seram', 'buru', 'tanimbar', 'aru', 'tual', 'biak', 'yapen', 'supiori',
  'raja ampat', 'sorong', 'fakfak', 'kaimana', 'rote', 'sabu', 'alor', 'lembata',
  'flores', 'sikka', 'ende', 'bima', 'sumbawa',
];

/**
 * Layer 2 Default Endowment Mapper: ensures EVERY single one of 38 provinces & 514 regencies
 * receives at least 2 realistic Indonesia-grounded EndowmentTags and default commodities.
 */
export function getDefaultEndowmentsForRegion(record: RegionRecord): {
  endowments: EndowmentTag[];
  commodities: string[];
} {
  const tags = new Set<EndowmentTag>();
  const commodities: string[] = [];
  const lower = `${record.name} ${record.provinceName}`.toLowerCase();
  const isCity = record.name.startsWith('Kota ') || record.bpsCode === '3100';

  if (EXTRACTIVE_HINT_CODES.has(record.bpsCode)) {
    if (['14', '15', '16', '21', '64', '65', '92'].includes(record.bpsCode.slice(0, 2))) {
      tags.add('migas-energi');
      commodities.push('Energi, Migas & Batu Bara');
    } else {
      tags.add('mineral-hilirisasi');
      commodities.push('Mineral Logam & Hilirisasi Smelter');
    }
  }

  if (TOURISM_KEYWORDS.some((kw) => lower.includes(kw))) {
    tags.add('pariwisata-budaya');
    commodities.push('Pariwisata Alam & Heritage Budaya');
  }

  if (COASTAL_ISLAND_KEYWORDS.some((kw) => lower.includes(kw))) {
    tags.add('perikanan-bahari');
    commodities.push('Perikanan Tangkap & Budidaya Bahari');
  }

  if (isCity) {
    tags.add('manufaktur-jasa');
    tags.add('ekonomi-kreatif');
    commodities.push('Jasa Perdagangan, Pendidikan & Ekonomi Digital');
    if (
      ['1271', '2171', '3171', '3172', '3374', '3578', '6471', '7172', '7371', '8171', '9171', '9671'].includes(
        record.bpsCode,
      )
    ) {
      tags.add('hub-logistik');
      commodities.push('Simpul Pelabuhan & Distribusi Regional');
    }
  }

  // Island-group structural baselines
  switch (record.islandGroup) {
    case 'Sumatera':
      if (!isCity) {
        tags.add('perkebunan-ekspor');
        commodities.push('Kelapa Sawit, Karet & Kopi Sumatera');
      }
      tags.add('lumbung-pangan');
      break;
    case 'Jawa':
      if (!isCity) {
        tags.add('lumbung-pangan');
        tags.add('manufaktur-jasa');
        commodities.push('Padi, Hortikultura & Industri Pengolahan');
      } else {
        tags.add('hub-logistik');
      }
      break;
    case 'Bali-Nusra':
      tags.add('pariwisata-budaya');
      tags.add('lumbung-pangan');
      if (commodities.length < 2) commodities.push('Peternakan, Hortikultura & Tenun Lokal');
      break;
    case 'Kalimantan':
      if (!isCity) {
        tags.add('perkebunan-ekspor');
        tags.add('kehutanan-konservasi');
        commodities.push('Perkebunan Rakyat & Hasil Hutan Berkelanjutan');
      } else {
        tags.add('hub-logistik');
      }
      break;
    case 'Sulawesi':
      if (!isCity) {
        tags.add('perkebunan-ekspor');
        tags.add('perikanan-bahari');
        commodities.push('Kakao, Kelapa & Perikanan Teluk/Rumput Laut');
      } else {
        tags.add('hub-logistik');
      }
      break;
    case 'Maluku-Papua':
      if (['95', '94'].includes(record.provinceCode.slice(0, 2)) && !COASTAL_ISLAND_KEYWORDS.some((kw) => lower.includes(kw))) {
        tags.add('kehutanan-konservasi');
        tags.add('lumbung-pangan');
        commodities.push('Kopi Dataran Tinggi, Sagu & Hasil Hutan Lestari');
      } else {
        tags.add('perikanan-bahari');
        tags.add('kehutanan-konservasi');
        commodities.push('Perikanan Pelagis, Pala/Rempah & Sagu');
      }
      break;
  }

  const finalTags = [...tags].slice(0, 3);
  if (finalTags.length < 2) {
    finalTags.push('lumbung-pangan');
  }
  if (commodities.length === 0) {
    commodities.push('Agribisnis & Perdagangan Regional');
  }

  return {
    endowments: finalTags,
    commodities: [...new Set(commodities)].slice(0, 3),
  };
}
