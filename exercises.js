/**
 * Data Kurikulum Latihan Pematerian SMD (Latihan 1 hingga Latihan 10)
 * Semua teks antaramuka dan maklum balas ditulis dalam Bahasa Melayu Malaysia (TVET Elektronik Industri).
 */

const TOOL_CATALOG = {
  inspect: {
    id: 'inspect',
    name: 'Kanta Pemeriksa',
    shortName: 'Periksa',
    badge: 'PEMERIKSAAN',
    hasTemp: false,
    hasTip: false,
    description: 'Klik pad, kaki komponen, atau sambungan pateri untuk memeriksa keadaan kebersihan, penjajaran dan kecacatan pateri.'
  },
  flux: {
    id: 'flux',
    name: 'Pen Fluks (No-Clean)',
    shortName: 'Fluks',
    badge: 'SEDIA',
    hasTemp: false,
    hasTip: false,
    description: 'Sapu fluks pada pad tembaga sebelum meletak atau memateri komponen untuk melancarkan aliran pateri dan mencegah jambatan pateri.'
  },
  tweezers: {
    id: 'tweezers',
    name: 'Pinset ESD Anti-Statik',
    shortName: 'Pinset',
    badge: 'KETEPATAN',
    hasTemp: false,
    hasTip: false,
    description: 'Angkat komponen dari dulang, letak tepat di atas pad PCB, dan laras putaran (orientasi/polariti) sebelum dipateri.'
  },
  iron: {
    id: 'iron',
    name: 'Besi Pemateri Kawalan Suhu',
    shortName: 'Pemateri',
    badge: 'SUHU TERKAWAL',
    hasTemp: true,
    minTemp: 260,
    maxTemp: 430,
    defaultTemp: 345,
    hasTip: true,
    description: 'Sentuh dan tahan pada pertemuan pad & kaki komponen (atau seret merentasi kaki IC) untuk memanaskan dan membentuk fillet pateri yang berkilat.'
  },
  hotair: {
    id: 'hotair',
    name: 'Stesen Udara Panas (Hot Air)',
    shortName: 'Udara Panas',
    badge: 'REWORK SMD',
    hasTemp: true,
    minTemp: 280,
    maxTemp: 450,
    defaultTemp: 365,
    hasTip: false,
    description: 'Halakan muncung udara panas secara berpusar untuk mencairkan semua sambungan serentak bagi menanggalkan komponen rosak atau membaiki tombstoning.'
  },
  wick: {
    id: 'wick',
    name: 'Dawai Penyedut Pateri (Solder Wick)',
    shortName: 'Solder Wick',
    badge: 'PEMBERSIHAN',
    hasTemp: true,
    minTemp: 300,
    maxTemp: 400,
    defaultTemp: 350,
    hasTip: false,
    description: 'Tekap anyaman tembaga berfluks di atas lebihan pateri atau jambatan pateri sambil memanaskan dengan mata pemateri untuk menyedut pateri.'
  }
};

const IRON_TIPS = [
  { id: 'chisel', name: 'Mata Pahat 2.0mm (Chisel)', suitability: 'Sesuai untuk 1206, 0805 & pad sauh besar' },
  { id: 'bevel', name: 'Mata Serong 1.8mm (Bevel / Hoof)', suitability: 'Optimum untuk teknik drag soldering SOIC-8 & TQFP' },
  { id: 'conical', name: 'Mata Halus 0.8mm (Conical Fine)', suitability: 'Sesuai untuk 0603, SOT-23 & pin isyarat halus' },
  { id: 'micro', name: 'Mata Mikro 0.3mm (Micro Needle)', suitability: 'Khusus untuk komponen mikro 0402 & ruang sempit' }
];

/**
 * Helper membina senarai pad SOIC / TQFP
 */
function buildSoic8Pads() {
  const pads = [];
  const pitch = 28; // 1.27mm dalam skala kanvas
  const rowX = 64;
  // Kiri: Pin 1-4 (atas ke bawah)
  for (let i = 0; i < 4; i++) {
    pads.push({
      id: `P${i + 1}`,
      label: `Pin ${i + 1}${i === 0 ? ' (Pin 1)' : ''}`,
      x: -rowX,
      y: -1.5 * pitch + i * pitch,
      w: 32,
      h: 14,
      side: 'left',
      isCorner: i === 0 || i === 3
    });
  }
  // Kanan: Pin 5-8 (bawah ke atas)
  for (let i = 0; i < 4; i++) {
    pads.push({
      id: `P${5 + i}`,
      label: `Pin ${5 + i}`,
      x: rowX,
      y: 1.5 * pitch - i * pitch,
      w: 32,
      h: 14,
      side: 'right',
      isCorner: i === 0 || i === 3
    });
  }
  return pads;
}

function buildTqfp32Pads() {
  const pads = [];
  const pitch = 17.5; // 0.8mm dalam skala kanvas
  const offset = 96;
  const count = 8;
  const start = -((count - 1) / 2) * pitch;

  // Sisi Kiri (Pin 1-8, atas ke bawah)
  for (let i = 0; i < count; i++) {
    pads.push({
      id: `P${i + 1}`,
      label: `Pin ${i + 1}`,
      x: -offset,
      y: start + i * pitch,
      w: 24,
      h: 10,
      side: 'left',
      isCorner: i === 0 || i === count - 1
    });
  }
  // Sisi Bawah (Pin 9-16, kiri ke kanan)
  for (let i = 0; i < count; i++) {
    pads.push({
      id: `P${9 + i}`,
      label: `Pin ${9 + i}`,
      x: start + i * pitch,
      y: offset,
      w: 10,
      h: 24,
      side: 'bottom',
      isCorner: i === 0 || i === count - 1
    });
  }
  // Sisi Kanan (Pin 17-24, bawah ke atas)
  for (let i = 0; i < count; i++) {
    pads.push({
      id: `P${17 + i}`,
      label: `Pin ${17 + i}`,
      x: offset,
      y: -start - i * pitch,
      w: 24,
      h: 10,
      side: 'right',
      isCorner: i === 0 || i === count - 1
    });
  }
  // Sisi Atas (Pin 25-32, kanan ke kiri)
  for (let i = 0; i < count; i++) {
    pads.push({
      id: `P${25 + i}`,
      label: `Pin ${25 + i}`,
      x: -start - i * pitch,
      y: -offset,
      w: 10,
      h: 24,
      side: 'top',
      isCorner: i === 0 || i === count - 1
    });
  }
  return pads;
}

const EXERCISES = [
  {
    id: 1,
    code: 'L01',
    title: 'Perintang Cip 1206',
    subtitle: 'Asas tack-and-drag soldering',
    componentType: 'resistor_1206',
    componentLabel: 'R1 — 1206 (10kΩ / 103)',
    footprint: '1206 (3.2 × 1.6 mm)',
    difficulty: 'Asas',
    objective: 'Menguasai teknik asas "tack-and-drag" pada komponen cip bersaiz besar (1206) dengan menghasilkan fillet pateri cekung dan berkilat di kedua-dua pad.',
    recommendedTemp: [330, 360],
    recommendedTips: ['chisel', 'bevel'],
    requirePolarity: false,
    requireFluxRecommended: true,
    pcbSize: { w: 280, h: 200 },
    silkscreen: { ref: 'R1', value: '103', polarityMark: null },
    pads: [
      { id: 'P1', label: 'Pad 1 (Kiri)', x: -42, y: 0, w: 32, h: 46, side: 'left', isTackTarget: true },
      { id: 'P2', label: 'Pad 2 (Kanan)', x: 42, y: 0, w: 32, h: 46, side: 'right' }
    ],
    componentDims: { w: 74, h: 38, hZ: 12 },
    steps: [
      { id: 'flux', text: 'Sapu fluks pada Pad 1 & Pad 2 menggunakan Pen Fluks.' },
      { id: 'tack_prep', text: 'Pateri sedikit timah (tin) pada Pad 1 sebagai pad pegangan (tack pad).' },
      { id: 'place', text: 'Guna Pinset untuk meletakkan Perintang 1206 tepat di tengah kedua-dua pad.' },
      { id: 'solder', text: 'Panaskan semula Pad 1 untuk melekapkan komponen, kemudian pateri Pad 2 hingga membentuk fillet baik.' }
    ],
    tipsHint: 'Gunakan Mata Pahat 2.0mm pada suhu 340°C–355°C. Pastikan komponen rata di atas PCB sebelum memateri Pad 2.'
  },
  {
    id: 2,
    code: 'L02',
    title: 'Kapasitor Cip 0805',
    subtitle: 'Kawalan haba supaya tidak retak / tombstone',
    componentType: 'capacitor_0805',
    componentLabel: 'C1 — 0805 MLCC (100nF)',
    footprint: '0805 (2.0 × 1.25 mm)',
    difficulty: 'Asas',
    objective: 'Memateri kapasitor seramik MLCC 0805 dengan pemanasan seimbang tanpa kejutan haba (thermal shock) atau kesan "tombstoning" (komponen terjungkit sebelah).',
    recommendedTemp: [320, 350],
    recommendedTips: ['chisel', 'conical', 'bevel'],
    requirePolarity: false,
    requireFluxRecommended: true,
    tombstoneSensitive: true,
    pcbSize: { w: 270, h: 195 },
    silkscreen: { ref: 'C1', value: '100nF', polarityMark: null },
    pads: [
      { id: 'P1', label: 'Pad 1 (Kiri)', x: -30, y: 0, w: 26, h: 36, side: 'left', isTackTarget: true },
      { id: 'P2', label: 'Pad 2 (Kanan)', x: 30, y: 0, w: 26, h: 36, side: 'right' }
    ],
    componentDims: { w: 50, h: 30, hZ: 12 },
    steps: [
      { id: 'flux', text: 'Sapu fluks pada kedua-dua pad bagi memastikan pembasahan pateri sekata.' },
      { id: 'place', text: 'Letak Kapasitor 0805 menggunakan Pinset di tengah garis sutera C1.' },
      { id: 'solder_1', text: 'Pateri Pad 1 dengan pantas (suhu 320°C–350°C) sambil memastikan baki badan kekal rata.' },
      { id: 'solder_2', text: 'Pateri Pad 2 tanpa menekan atau memanas terlalu lama agar seramik tidak retak.' }
    ],
    tipsHint: 'Elakkan suhu melebihi 370°C pada kapasitor seramik MLCC. Jika komponen terjungkit (tombstone), guna Udara Panas atau sentuh kedua-dua hujung untuk meratakannya.'
  },
  {
    id: 3,
    code: 'L03',
    title: 'Perintang Cip 0603',
    subtitle: 'Ketepatan pinset & mata pemateri halus',
    componentType: 'resistor_0603',
    componentLabel: 'R2 — 0603 (4.7kΩ / 472)',
    footprint: '0603 (1.6 × 0.8 mm)',
    difficulty: 'Pertengahan',
    objective: 'Melatih kawalan tangan, zum mikroskop, dan penggunaan mata pemateri halus (0.8mm) untuk menempatkan serta memateri perintang 0603 tanpa senget.',
    recommendedTemp: [320, 345],
    recommendedTips: ['conical', 'micro'],
    requirePolarity: false,
    requireFluxRecommended: true,
    pcbSize: { w: 250, h: 185 },
    silkscreen: { ref: 'R2', value: '472', polarityMark: null },
    pads: [
      { id: 'P1', label: 'Pad 1 (Kiri)', x: -23, y: 0, w: 21, h: 24, side: 'left', isTackTarget: true },
      { id: 'P2', label: 'Pad 2 (Kanan)', x: 23, y: 0, w: 21, h: 24, side: 'right' }
    ],
    componentDims: { w: 40, h: 20, hZ: 9 },
    steps: [
      { id: 'zoom', text: 'Zum masuk pandangan (≥ 1.3x) untuk melihat pad 0603 dengan jelas.' },
      { id: 'flux', text: 'Sapu fluks nipis pada kedua-dua pad R2.' },
      { id: 'place', text: 'Guna Pinset untuk meletakkan Perintang 0603 dengan tepat di atas pad.' },
      { id: 'solder', text: 'Tukar ke Mata Halus (0.8mm) pada 325°C–345°C dan pateri kedua-dua pad.' }
    ],
    tipsHint: 'Mata Pahat 2.0mm terlalu besar untuk 0603; tukar kepada Mata Halus 0.8mm bagi mengelakkan lebihan pateri atau pad jiran terjejas.'
  },
  {
    id: 4,
    code: 'L04',
    title: 'Kapasitor Cip 0402',
    subtitle: 'Komponen mikro & kawalan fluks',
    componentType: 'capacitor_0402',
    componentLabel: 'C2 — 0402 (10nF)',
    footprint: '0402 (1.0 × 0.5 mm)',
    difficulty: 'Tinggi',
    objective: 'Mengendalikan komponen mikro 0402 di bawah pembesaran tinggi dengan dos fluks mencukupi serta mata mikro 0.3mm bagi mencegah tombstoning dan pad terangkat.',
    recommendedTemp: [310, 335],
    recommendedTips: ['micro'],
    requirePolarity: false,
    requireFluxRecommended: true,
    tombstoneSensitive: true,
    pcbSize: { w: 230, h: 175 },
    silkscreen: { ref: 'C2', value: '10nF', polarityMark: null },
    pads: [
      { id: 'P1', label: 'Pad 1 (Kiri)', x: -16, y: 0, w: 15, h: 16, side: 'left', isTackTarget: true },
      { id: 'P2', label: 'Pad 2 (Kanan)', x: 16, y: 0, w: 15, h: 16, side: 'right' }
    ],
    componentDims: { w: 26, h: 14, hZ: 7 },
    steps: [
      { id: 'flux', text: 'Wajib sapu fluks pada pad mikro C2 untuk menahan ketegangan permukaan pateri.' },
      { id: 'place', text: 'Guna Pinset untuk meletakkan Kapasitor 0402 betul-betul simetri di antara pad.' },
      { id: 'solder', text: 'Pilih Mata Mikro (0.3mm) dan suhu rendah 315°C–335°C; sentuh sekejap (<1.5s) pada setiap pad.' }
    ],
    tipsHint: 'Pad 0402 sangat halus dan mudah terangkat jika suhu >360°C atau disentuh terlalu lama. Sentiasa guna Mata Mikro 0.3mm.'
  },
  {
    id: 5,
    code: 'L05',
    title: 'Diod SOD-123 / SMA',
    subtitle: 'Orientasi polariti katod/anod & pematerian 2-kaki',
    componentType: 'diode_sod123',
    componentLabel: 'D1 — Diod Schottky SOD-123',
    footprint: 'SOD-123 (2.7 × 1.6 mm)',
    difficulty: 'Asas',
    objective: 'Mengenal pasti tanda jalur katod (K) pada badan diod dan memadankannya dengan penanda sutera PCB sebelum memateri kedua-dua terminal dengan kemas.',
    recommendedTemp: [330, 360],
    recommendedTips: ['chisel', 'bevel', 'conical'],
    requirePolarity: true,
    targetRotation: 0, // jalur katod di sebelah kiri (Pad 1 = Katod)
    initialRotation: 180, // sengaja bermula terbalik supaya pelajar putar!
    requireFluxRecommended: true,
    pcbSize: { w: 280, h: 200 },
    silkscreen: { ref: 'D1', value: '1N5819', polarityMark: 'cathode_left' },
    pads: [
      { id: 'P1', label: 'Pad K (Katod)', x: -44, y: 0, w: 30, h: 36, side: 'left', isTackTarget: true },
      { id: 'P2', label: 'Pad A (Anod)', x: 44, y: 0, w: 30, h: 36, side: 'right' }
    ],
    componentDims: { w: 72, h: 36, hZ: 18 },
    steps: [
      { id: 'flux', text: 'Sapu fluks pada Pad K (Katod) dan Pad A (Anod).' },
      { id: 'place', text: 'Letak Diod SOD-123 guna Pinset di atas tapak D1.' },
      { id: 'orient', text: 'Pastikan jalur putih/kelabu (Katod) pada diod diputar menghadap tanda jalur Katod (K) di sebelah kiri PCB!' },
      { id: 'solder', text: 'Pateri Pad K terlebih dahulu untuk mengunci orientasi, kemudian pateri Pad A.' }
    ],
    tipsHint: 'Polariti terbalik akan menyebabkan litar gagal berfungsi atau komponen rosak. Klik butang "Putar 90°" semasa mod Pinset sehingga jalur katod sejajar ke kiri.'
  },
  {
    id: 6,
    code: 'L06',
    title: 'Transistor SOT-23',
    subtitle: 'Pematerian 3-kaki & cegah solder bridge',
    componentType: 'transistor_sot23',
    componentLabel: 'Q1 — Transistor NPN SOT-23',
    footprint: 'SOT-23 (3-Pin)',
    difficulty: 'Pertengahan',
    objective: 'Menjajarkan 3 kaki komponen SOT-23 (Base, Emitter, Collector) serta memateri setiap kaki secara berasingan tanpa menghasilkan jambatan pateri antara kaki 1 dan 2.',
    recommendedTemp: [325, 355],
    recommendedTips: ['conical', 'micro'],
    requirePolarity: true,
    targetRotation: 0,
    initialRotation: 90,
    requireFluxRecommended: true,
    bridgeRiskPairs: [['P1', 'P2']],
    pcbSize: { w: 280, h: 210 },
    silkscreen: { ref: 'Q1', value: '2N3904', polarityMark: 'sot23', labelPos: { x: -78, y: -6, align: 'center' } },
    pads: [
      { id: 'P1', label: 'Pin 1 (Base)', x: -30, y: 34, w: 22, h: 24, side: 'bottom', isTackTarget: true },
      { id: 'P2', label: 'Pin 2 (Emitter)', x: 30, y: 34, w: 22, h: 24, side: 'bottom' },
      { id: 'P3', label: 'Pin 3 (Collector)', x: 0, y: -34, w: 24, h: 24, side: 'top' }
    ],
    componentDims: { w: 74, h: 42, hZ: 18 },
    steps: [
      { id: 'flux', text: 'Sapu fluks pada ketiga-tiga pad SOT-23 (Pin 1, 2 & 3).' },
      { id: 'place', text: 'Letak Transistor SOT-23 dan putar sehingga 1 kaki di atas (Pin 3) dan 2 kaki di bawah.' },
      { id: 'solder_tack', text: 'Pateri Pin 3 (atas) dahulu untuk menstabilkan kedudukan transistor.' },
      { id: 'solder_rest', text: 'Gunakan Mata Halus (0.8mm) untuk memateri Pin 1 dan Pin 2 tanpa jambatan pateri.' }
    ],
    tipsHint: 'Jika berlaku jambatan pateri antara Pin 1 dan Pin 2, gunakan Solder Wick + Besi Pemateri untuk menyedut lebihan timah.'
  },
  {
    id: 7,
    code: 'L07',
    title: 'IC SOIC-8 (1.27 mm)',
    subtitle: 'Drag soldering pada kaki berjarak 1.27 mm',
    componentType: 'ic_soic8',
    componentLabel: 'U1 — IC Penguat Operasi SOIC-8',
    footprint: 'SOIC-8 (Pitch 1.27 mm)',
    difficulty: 'Pertengahan',
    objective: 'Mengaplikasikan teknik "drag soldering" dengan mata serong (Bevel/Hoof) dan fluks mencukupi pada 8 kaki IC berjarak 1.27 mm.',
    recommendedTemp: [335, 365],
    recommendedTips: ['bevel', 'chisel'],
    requirePolarity: true,
    targetRotation: 0,
    initialRotation: 180,
    requireFluxRecommended: true,
    supportsDragSolder: true,
    bridgeRiskPairs: [
      ['P1', 'P2'], ['P2', 'P3'], ['P3', 'P4'],
      ['P5', 'P6'], ['P6', 'P7'], ['P7', 'P8']
    ],
    pcbSize: { w: 300, h: 230 },
    silkscreen: { ref: 'U1', value: 'LM358', polarityMark: 'pin1_top_left', labelPos: { x: 0, y: -76, align: 'center' } },
    pads: buildSoic8Pads(),
    componentDims: { w: 96, h: 112, hZ: 22 },
    steps: [
      { id: 'flux', text: 'Sapu fluks pada kedua-dua barisan pad (Pin 1–4 dan Pin 5–8).' },
      { id: 'place', text: 'Letak IC SOIC-8 dan putar sehingga titik/lekuk Pin 1 sejajar dengan penanda Pin 1 di penjuru kiri atas.' },
      { id: 'tack', text: 'Pateri dua kaki penjuru bertentangan (Pin 1 dan Pin 5) untuk mengunci jajaran IC.' },
      { id: 'drag', text: 'Pilih Mata Serong (Bevel), kemudian klik & seret merentasi barisan Pin 1–4 dan Pin 5–8 (drag soldering).' }
    ],
    tipsHint: 'Dalam mod Besi Pemateri, anda boleh menahan klik dan menyeret merentasi semua kaki di setiap sisi dengan lancar. Fluks menghalang pateri daripada melekat antara pin!'
  },
  {
    id: 8,
    code: 'L08',
    title: 'IC TQFP-32 / LQFP',
    subtitle: 'Penjajaran 4 sisi & buang solder bridge guna solder wick',
    componentType: 'ic_tqfp32',
    componentLabel: 'U2 — Mikropengawal TQFP-32 (0.8 mm)',
    footprint: 'TQFP-32 (Pitch 0.8 mm)',
    difficulty: 'Lanjutan',
    objective: 'Menjajarkan 32 kaki pada 4 sisi dengan tepat, melaksanakan drag soldering di setiap sisi, dan membersihkan jambatan pateri yang terbentuk menggunakan Solder Wick.',
    recommendedTemp: [340, 365],
    recommendedTips: ['bevel', 'conical'],
    requirePolarity: true,
    targetRotation: 0,
    initialRotation: 90,
    requireFluxRecommended: true,
    supportsDragSolder: true,
    intentionalBridgeDemo: ['P19', 'P20'], // Sisi kanan (drag soldering demo) mudah membentuk jambatan untuk dilatih buang dengan solder wick
    pcbSize: { w: 330, h: 280 },
    silkscreen: { ref: 'U2', value: 'ATmega328', polarityMark: 'pin1_top_left', labelPos: { x: -145, y: -116, align: 'left' } },
    pads: buildTqfp32Pads(),
    componentDims: { w: 162, h: 162, hZ: 22 },
    steps: [
      { id: 'flux', text: 'Sapu fluks secara menyeluruh pada keempat-empat sisi pad TQFP-32.' },
      { id: 'place', text: 'Letak IC TQFP-32 dan putar sehingga tanda Pin 1 berada di penjuru kiri atas.' },
      { id: 'tack', text: 'Kunci penjajaran dengan memateri dua pin penjuru bertentangan (cth: Pin 1 & Pin 17).' },
      { id: 'drag', text: 'Lakukan drag soldering (seret mata Bevel) merentasi keempat-empat sisi (32 pin).' },
      { id: 'wick', text: 'Periksa & bersihkan sebarang jambatan pateri (cth: Pin 19–20) menggunakan Dawai Penyedut Pateri (Solder Wick).' }
    ],
    tipsHint: 'Untuk 32 pin, gunakan Mata Serong (Bevel) dan seret perlahan sepanjang setiap sisi. Jika jambatan pateri muncul pada Pin 19–20, tukar kepada alat Solder Wick dan klik jambatan tersebut!'
  },
  {
    id: 9,
    code: 'L09',
    title: 'Suis Taktil / Mikro-USB SMD',
    subtitle: 'Kekuatan mekanikal & anchor pad',
    componentType: 'micro_usb_smd',
    componentLabel: 'J1 — Penyambung Mikro-USB SMD',
    footprint: 'Micro-USB B (5 Pin + 4 Anchor)',
    difficulty: 'Pertengahan',
    objective: 'Memateri komponen penyambung bertekanan mekanikal tinggi dengan memastikan pad sauh (anchor pad) mendapat haba dan isian pateri penuh tanpa mencantumkan 5 pin isyarat halus.',
    recommendedTemp: [345, 375],
    recommendedTips: ['chisel', 'conical'],
    requirePolarity: true,
    targetRotation: 0,
    initialRotation: 180,
    requireFluxRecommended: true,
    supportsDragSolder: true,
    bridgeRiskPairs: [
      ['D1', 'D2'], ['D2', 'D3'], ['D3', 'D4'], ['D4', 'D5']
    ],
    pcbSize: { w: 310, h: 240 },
    silkscreen: { ref: 'J1', value: 'MICRO-USB', polarityMark: 'usb_front', labelPos: { x: 0, y: 74, align: 'center' } },
    pads: [
      // 5 Pin Isyarat di belakang (pitch halus)
      { id: 'D1', label: 'Pin 1 (VCC)', x: -34, y: -56, w: 11, h: 26, side: 'top', isSignal: true },
      { id: 'D2', label: 'Pin 2 (D-)', x: -17, y: -56, w: 11, h: 26, side: 'top', isSignal: true },
      { id: 'D3', label: 'Pin 3 (D+)', x: 0, y: -56, w: 11, h: 26, side: 'top', isSignal: true },
      { id: 'D4', label: 'Pin 4 (ID)', x: 17, y: -56, w: 11, h: 26, side: 'top', isSignal: true },
      { id: 'D5', label: 'Pin 5 (GND)', x: 34, y: -56, w: 11, h: 26, side: 'top', isSignal: true },
      // 4 Pad Sauh Mekanikal (Anchor Pads) besar untuk kekuatan fizikal
      { id: 'A1', label: 'Pad Sauh Kiri Belakang', x: -72, y: -26, w: 34, h: 28, side: 'left', isAnchor: true, thermalMass: 1.5, isTackTarget: true },
      { id: 'A2', label: 'Pad Sauh Kanan Belakang', x: 72, y: -26, w: 34, h: 28, side: 'right', isAnchor: true, thermalMass: 1.5 },
      { id: 'A3', label: 'Pad Sauh Kiri Hadapan', x: -72, y: 28, w: 34, h: 30, side: 'left', isAnchor: true, thermalMass: 1.6 },
      { id: 'A4', label: 'Pad Sauh Kanan Hadapan', x: 72, y: 28, w: 34, h: 30, side: 'right', isAnchor: true, thermalMass: 1.6 }
    ],
    componentDims: { w: 132, h: 92, hZ: 34 },
    steps: [
      { id: 'flux', text: 'Sapu fluks pada 5 pin isyarat (atas) dan 4 pad sauh mekanikal (kiri & kanan).' },
      { id: 'place', text: 'Letak penyambung Mikro-USB dan putar sehingga 5 pin isyarat menghala ke atas (ke arah pad isyarat).' },
      { id: 'anchor', text: 'Pateri kesemua 4 Pad Sauh (355°C–375°C) dengan fillet penuh supaya penyambung tidak tertanggal apabila kabel dicabut.' },
      { id: 'signal', text: 'Tukar ke Mata Halus (0.8mm) atau Bevel untuk memateri 5 pin isyarat tanpa jambatan pateri.' }
    ],
    tipsHint: 'Pad sauh (Anchor Pad) mempunyai jisim haba yang lebih besar—tahan mata pemateri sedikit lebih lama (2–3 saat) pada suhu 355°C–370°C agar pateri memenuhi keseluruhan tapak.'
  },
  {
    id: 10,
    code: 'L10',
    title: 'Desoldering & Rework SMD',
    subtitle: 'Tanggalkan komponen rosak & bersihkan pad guna solder wick',
    componentType: 'rework_soic8',
    componentLabel: 'U3 — IC SOIC-8 Rosak (Perlu Rework)',
    footprint: 'SOIC-8 Rework',
    difficulty: 'Lanjutan',
    isRework: true,
    objective: 'Menanggalkan komponen SMD yang rosak secara selamat menggunakan Stesen Udara Panas & Pinset tanpa mengangkat pad tembaga, kemudian membersihkan semua sisa pateri menggunakan Solder Wick.',
    recommendedTemp: [345, 385],
    recommendedTips: ['chisel', 'bevel'],
    requirePolarity: false,
    requireFluxRecommended: true,
    pcbSize: { w: 300, h: 230 },
    silkscreen: { ref: 'U3', value: 'ROSAK', polarityMark: 'pin1_top_left', labelPos: { x: 0, y: -76, align: 'center' } },
    pads: buildSoic8Pads(),
    componentDims: { w: 96, h: 112, hZ: 22 },
    steps: [
      { id: 'flux', text: 'Sapu fluks di sekeliling kesemua 8 kaki IC yang rosak untuk membantu pemindahan haba.' },
      { id: 'hotair', text: 'Gunakan Stesen Udara Panas (350°C–385°C) dan tahan di atas IC sehingga semua kaki pateri mencair.' },
      { id: 'lift', text: 'Setelah pateri cair sepenuhnya, tukar kepada Pinset dan klik IC untuk mengangkatnya tanpa memaksa.' },
      { id: 'wick', text: 'Gunakan Dawai Penyedut Pateri (Solder Wick) pada kesemua 8 pad hingga rata, bersih dan bebas jambatan pateri.' }
    ],
    tipsHint: 'Jangan cuba mengangkat komponen dengan Pinset sebelum semua kaki cair akibat haba Udara Panas—ia boleh menyebabkan pad PCB terangkat (lifted pad)!'
  }
];
