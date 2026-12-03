import type { StoryChapter } from '../types/telemetry';

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'chapter-macro',
    stepNumber: 1,
    actionTitle: 'Output Ekonomi Nusantara Masih Terkonsentrasi di Kantong Industri & Sumber Daya',
    narrative:
      'Elevasi 3D PDRB per Kapita 2025 memperlihatkan jurang tajam antarwilayah: puncak tertinggi menumpuk di DKI Jakarta, Kalimantan Timur, Kalimantan Utara, dan klaster tambang timur, sementara mayoritas provinsi kepulauan masih berada jauh di bawah median.',
    camera: { lng: 118.0, lat: -2.2, zoom: 4.3, pitch: 46, bearing: -5 },
    activeMetricId: 'pdrb_per_kapita',
    vizMode: 'extrusion',
    spatialLevel: 'province',
    highlightedCodes: ['3100', '6400', '6500', '9400'],
  },
  {
    id: 'chapter-java-corridor',
    stepNumber: 2,
    actionTitle: 'Koridor Jawa–Bali Memadukan Konektivitas Tinggi dengan Pembangunan Manusia Merata',
    narrative:
      'Dalam mode Bivariate 3D (Tinggi = PDRB per Kapita, Warna = IPM), Pulau Jawa dan Bali tampil stabil: meski PDRB per kapita di luar Jakarta moderat, fondasi infrastruktur logistik dan kualitas hidup (IPM > 74–84) jauh melampaui rata-rata nasional.',
    camera: { lng: 109.8, lat: -7.1, zoom: 6.2, pitch: 52, bearing: -12 },
    activeMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'ipm',
    vizMode: 'bivariate',
    spatialLevel: 'province',
    highlightedCodes: ['3100', '3200', '3300', '3400', '3500', '3600', '5100'],
  },
  {
    id: 'chapter-resource-paradox',
    stepNumber: 3,
    actionTitle: 'Paradoks Ekstraktif: PDRB Melonjak di Kalimantan & Sulawesi Tengah, Konektivitas Tertinggal',
    narrative:
      'Kalimantan Utara, Sulawesi Tengah (Morowali), dan Maluku Utara mencatat lonjakan PDRB berkat batu bara dan hilirisasi nikel. Namun warna indeks konektivitas mengungkap paradoks klasik: lonjakan output industri belum sebanding dengan akses logistik dan daya beli lokal.',
    camera: { lng: 119.5, lat: 0.2, zoom: 5.5, pitch: 50, bearing: 10 },
    activeMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'konektivitas',
    vizMode: 'bivariate',
    spatialLevel: 'province',
    highlightedCodes: ['6400', '6500', '7200', '8200'],
  },
  {
    id: 'chapter-tol-laut',
    stepNumber: 4,
    actionTitle: 'Arteri Tol Laut Makassar–Bitung–Sorong Menjadi Urat Nadi Integrasi Indonesia Timur',
    narrative:
      'Koridor maritim dari Tanjung Priok dan Tanjung Perak mengalir ke simpul Makassar lalu bercabang ke Bitung, Ambon, Sorong, dan Jayapura. Sebaliknya, koridor energi mengalir dari timur dan Kalimantan menuju pusat konsumsi Jawa.',
    camera: { lng: 122.4, lat: -3.2, zoom: 5.0, pitch: 48, bearing: -8 },
    activeMetricId: 'konektivitas',
    vizMode: 'flow',
    spatialLevel: 'province',
    highlightedCodes: ['3500', '7300', '7100', '9600', '9100'],
    arcFilter: 'all',
  },
  {
    id: 'chapter-papua-dob',
    stepNumber: 5,
    actionTitle: 'Empat DOB Papua Memperlihatkan Kontras Ekstrem antara Enklave Tambang & Wilayah 3T',
    narrative:
      'Pemekaran Papua memisahkan potret pembangunan secara telanjang: Papua Tengah mencatat PDRB tinggi dari tambang Mimika tetapi kemiskinan tetap tinggi, sedangkan Papua Pegunungan menghadapi tantangan akses konektivitas dan IPM paling mendesak di Indonesia.',
    camera: { lng: 136.4, lat: -4.2, zoom: 5.7, pitch: 50, bearing: 8 },
    activeMetricId: 'kemiskinan',
    secondaryMetricId: 'konektivitas',
    vizMode: 'bivariate',
    spatialLevel: 'province',
    highlightedCodes: ['9100', '9200', '9300', '9400', '9500', '9600'],
  },
  {
    id: 'chapter-conclusion',
    stepNumber: 6,
    actionTitle: 'Menutup Kesenjangan Nusantara Butuh Sinkronisasi Hilirisasi, Konektivitas & Modal Manusia',
    narrative:
      'Peta 3D kini kembali ke skala penuh Nusantara. Gunakan drill-down 514 Kabupaten/Kota, Analytics Lab untuk menguji korelasi antarindikator, atau Mode Perbandingan untuk mengevaluasi daerah prioritas secara langsung.',
    camera: { lng: 118.0, lat: -2.2, zoom: 4.3, pitch: 44, bearing: -4 },
    activeMetricId: 'konektivitas',
    vizMode: 'extrusion',
    spatialLevel: 'province',
    highlightedCodes: [],
  },
];
