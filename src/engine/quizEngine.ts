import type { RegionRecord } from '../types/telemetry';
import { getMetricValue } from './analyticsEngine';

export type QuizCategoryId = 'pdrb' | 'ipm' | 'poverty' | 'cost' | 'internet';
export type QuizGuessDirection = 'higher' | 'lower';
export type QuizGameMode = 'endless' | 'challenge10';

export interface QuizCategoryMeta {
  id: QuizCategoryId;
  metricId: string;
  label: string;
  shortLabel: string;
  unit: string;
  decimals: number;
  /** Which direction is considered "better" / the subject of the headline prompt */
  promptDirection: 'higher' | 'lower';
  prompt: string;
  higherTag: string;
  lowerTag: string;
}

export const QUIZ_CATEGORIES: QuizCategoryMeta[] = [
  {
    id: 'pdrb',
    metricId: 'pdrb_per_kapita',
    label: 'PDRB per Kapita ADHB',
    shortLabel: 'PDRB / Kapita',
    unit: 'Jt Rp',
    decimals: 1,
    promptDirection: 'higher',
    prompt: 'Mana yang PDRB per Kapitanya lebih TINGGI?',
    higherTag: 'PDRB lebih tinggi',
    lowerTag: 'PDRB lebih rendah',
  },
  {
    id: 'ipm',
    metricId: 'ipm',
    label: 'Indeks Pembangunan Manusia (IPM)',
    shortLabel: 'IPM',
    unit: 'Poin',
    decimals: 2,
    promptDirection: 'higher',
    prompt: 'Mana yang Indeks Pembangunan Manusianya (IPM) lebih TINGGI?',
    higherTag: 'IPM lebih tinggi',
    lowerTag: 'IPM lebih rendah',
  },
  {
    id: 'poverty',
    metricId: 'kemiskinan',
    label: 'Tingkat Kemiskinan (P0)',
    shortLabel: 'Kemiskinan',
    unit: '%',
    decimals: 2,
    promptDirection: 'lower',
    prompt: 'Mana yang Tingkat Kemiskinannya lebih RENDAH?',
    higherTag: 'Kemiskinan lebih tinggi',
    lowerTag: 'Kemiskinan lebih rendah',
  },
  {
    id: 'cost',
    metricId: 'pengeluaran_kapita',
    label: 'Pengeluaran / Biaya Hidup per Kapita',
    shortLabel: 'Biaya Hidup',
    unit: 'Jt Rp/thn',
    decimals: 2,
    promptDirection: 'higher',
    prompt: 'Mana yang Pengeluaran / Biaya Hidupnya lebih MAHAL?',
    higherTag: 'Biaya lebih mahal',
    lowerTag: 'Biaya lebih hemat',
  },
  {
    id: 'internet',
    metricId: 'internet_listrik',
    label: 'Akses Internet & Listrik',
    shortLabel: 'Akses Internet',
    unit: '%',
    decimals: 1,
    promptDirection: 'higher',
    prompt: 'Mana yang Akses Internetnya lebih TINGGI?',
    higherTag: 'Internet lebih tinggi',
    lowerTag: 'Internet lebih rendah',
  },
];

export const QUIZ_CATEGORY_MAP: Record<QuizCategoryId, QuizCategoryMeta> = Object.fromEntries(
  QUIZ_CATEGORIES.map((c) => [c.id, c]),
) as Record<QuizCategoryId, QuizCategoryMeta>;

export interface QuizRound {
  roundNumber: number;
  pairKey: string;
  category: QuizCategoryMeta;
  regionA: RegionRecord;
  regionB: RegionRecord;
  valueA: number;
  valueB: number;
  /** True direction of regionB relative to regionA: 'higher' if valueB > valueA, else 'lower' */
  correctDirection: QuizGuessDirection;
  /** Region BPS code that wins the headline prompt polarity (e.g. lower poverty or higher PDRB) */
  promptWinnerCode: string;
  relativeDiffPct: number;
  funFact: string;
}

/**
 * Curated recognizable / plot-twist Indonesian regencies & cities for rounds 1–3
 * (extractive paradoxes vs major metro capitals across islands).
 */
const SPOTLIGHT_CODES = new Set<string>([
  '7206', // Kab. Morowali
  '9409', // Kab. Mimika
  '8202', // Kab. Halmahera Tengah
  '6408', // Kab. Kutai Timur
  '6474', // Kota Bontang
  '3171', // Jakarta Pusat
  '3578', // Kota Surabaya
  '3273', // Kota Bandung
  '3374', // Kota Semarang
  '3471', // Kota Yogyakarta
  '5171', // Kota Denpasar
  '5103', // Kab. Badung
  '6471', // Kota Balikpapan
  '6472', // Kota Samarinda
  '7371', // Kota Makassar
  '1271', // Kota Medan
  '2171', // Kota Batam
  '1471', // Kota Pekanbaru
  '1671', // Kota Palembang
  '1371', // Kota Padang
  '1171', // Kota Banda Aceh
  '7171', // Kota Manado
  '7271', // Kota Palu
  '5271', // Kota Mataram
  '5371', // Kota Kupang
  '8171', // Kota Ambon
  '9171', // Kota Jayapura
  '9524', // Kab. Nduga
  '6171', // Kota Pontianak
  '6371', // Kota Banjarmasin
]);

const EXTRACTIVE_TWIST_CODES = new Set<string>(['7206', '9409', '8202', '6408', '6474', '1403']);

function fmtQuizNum(val: number, decimals: number): string {
  if (!Number.isFinite(val)) return '0';
  return val.toFixed(decimals).replace('.', ',');
}

export function formatQuizMetric(value: number, category: QuizCategoryMeta): string {
  return `${fmtQuizNum(value, category.decimals)} ${category.unit}`;
}

export function buildCanonicalPairKey(
  codeA: string,
  codeB: string,
  categoryId: QuizCategoryId,
): string {
  const [first, second] = codeA < codeB ? [codeA, codeB] : [codeB, codeA];
  return `${first}:${second}:${categoryId}`;
}

function buildFunFact(
  category: QuizCategoryMeta,
  regionA: RegionRecord,
  regionB: RegionRecord,
  valueA: number,
  valueB: number,
): string {
  const higher = valueB > valueA ? regionB : regionA;
  const lower = valueB > valueA ? regionA : regionB;
  const hiVal = Math.max(valueA, valueB);
  const loVal = Math.min(valueA, valueB);
  const diffAbs = hiVal - loVal;
  const ratio = loVal > 0 ? hiVal / loVal : 1;

  switch (category.id) {
    case 'pdrb':
      if (EXTRACTIVE_TWIST_CODES.has(higher.bpsCode)) {
        return `Meski bukan ibu kota provinsi, industri ekstraktif & hilirisasi mendorong PDRB/kapita ${higher.name} (${fmtQuizNum(hiVal, 1)} Jt) melampaui ${lower.name} (${fmtQuizNum(loVal, 1)} Jt) sebesar ${ratio.toFixed(1)}×.`;
      }
      return `Output ekonomi per penduduk ${higher.name} tercatat Rp ${fmtQuizNum(hiVal, 1)} Jt/kapita, unggul Rp ${fmtQuizNum(diffAbs, 1)} Jt dibanding ${lower.name} (Rp ${fmtQuizNum(loVal, 1)} Jt).`;

    case 'ipm':
      return `${higher.name} mencatat IPM ${fmtQuizNum(hiVal, 2)} poin, lebih tinggi ${fmtQuizNum(diffAbs, 2)} poin dibanding ${lower.name} (${fmtQuizNum(loVal, 2)}) berkat akumulasi akses pendidikan dan layanan kesehatan.`;

    case 'poverty':
      return `Tingkat kemiskinan ${lower.name} lebih rendah (${fmtQuizNum(loVal, 2)}%), berselisih ${fmtQuizNum(diffAbs, 2)} poin persentase lebih baik dibanding ${higher.name} (${fmtQuizNum(hiVal, 2)}%).`;

    case 'cost':
      return `Rata-rata pengeluaran per kapita di ${higher.name} mencapai Rp ${fmtQuizNum(hiVal, 2)} Jt/thn — lebih tinggi Rp ${fmtQuizNum(diffAbs, 2)} Jt dibanding ${lower.name} (Rp ${fmtQuizNum(loVal, 2)} Jt/thn).`;

    case 'internet':
      return `Penetrasi akses internet rumah tangga di ${higher.name} mencapai ${fmtQuizNum(hiVal, 1)}%, unggul ${fmtQuizNum(diffAbs, 1)} poin persentase dari ${lower.name} (${fmtQuizNum(loVal, 1)}%).`;
  }
}

/**
 * Generates a smart, tie-free, non-repeating Higher or Lower quiz round.
 * - Rounds 1–3: recognizable / cross-island plot-twist pairings (e.g. extractive boomtowns vs metros)
 * - Rounds 4+: tighter relative gap (5%–28%) to challenge intuition
 */
export function generateQuizRound(
  records: RegionRecord[],
  roundNumber: number,
  usedPairs: ReadonlySet<string>,
  year = 2025,
  rng: () => number = Math.random,
): QuizRound {
  const safeRecords = records.filter((r) => Boolean(r.bpsCode));
  if (safeRecords.length < 2) {
    throw new Error('Minimal 2 wilayah diperlukan untuk menghasilkan ronde kuis.');
  }

  // Rotate categories evenly while introducing light variety
  const catIndex = Math.floor((roundNumber - 1 + Math.floor(rng() * QUIZ_CATEGORIES.length)) % QUIZ_CATEGORIES.length);
  const category = QUIZ_CATEGORIES[roundNumber <= 5 ? (roundNumber - 1) % QUIZ_CATEGORIES.length : catIndex];

  const validEntries = safeRecords
    .map((rec) => ({
      rec,
      val: getMetricValue(rec, category.metricId, year),
    }))
    .filter((entry) => Number.isFinite(entry.val));

  const spotlightEntries = validEntries.filter((e) => SPOTLIGHT_CODES.has(e.rec.bpsCode));
  const pickFrom = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length) % arr.length];

  let chosenA: { rec: RegionRecord; val: number } | null = null;
  let chosenB: { rec: RegionRecord; val: number } | null = null;

  const isAcceptable = (
    a: { rec: RegionRecord; val: number },
    b: { rec: RegionRecord; val: number },
    minRel: number,
    maxRel: number,
    preferDiffIsland: boolean,
  ): boolean => {
    if (a.rec.bpsCode === b.rec.bpsCode) return false;
    if (Math.abs(a.val - b.val) <= 1e-4) return false;
    const key = buildCanonicalPairKey(a.rec.bpsCode, b.rec.bpsCode, category.id);
    if (usedPairs.has(key)) return false;
    const denom = Math.max(Math.abs(a.val), Math.abs(b.val), 1e-6);
    const rel = Math.abs(a.val - b.val) / denom;
    if (rel < minRel || rel > maxRel) return false;
    if (preferDiffIsland && a.rec.islandGroup === b.rec.islandGroup) return false;
    return true;
  };

  if (roundNumber <= 3 && spotlightEntries.length >= 4) {
    // Stage 1: Recognizable / plot-twist pairs across islands
    for (let attempt = 0; attempt < 160; attempt++) {
      const a = pickFrom(spotlightEntries);
      const b = pickFrom(spotlightEntries);
      if (isAcceptable(a, b, 0.06, 2.0, attempt < 110)) {
        chosenA = a;
        chosenB = b;
        break;
      }
    }
  } else {
    // Stage 2 (Rounds 4+): Closer 5%–28% difference for genuine surprise & challenge
    const pool = validEntries.length >= 20 ? validEntries : spotlightEntries;
    for (let attempt = 0; attempt < 260; attempt++) {
      const a = pickFrom(pool);
      const b = pickFrom(pool);
      const tightMax = attempt < 180 ? 0.28 : 0.45;
      if (isAcceptable(a, b, 0.05, tightMax, attempt < 100)) {
        chosenA = a;
        chosenB = b;
        break;
      }
    }
  }

  // Deterministic fallback scan guaranteeing no tie and no duplicate
  if (!chosenA || !chosenB) {
    outer: for (let i = 0; i < validEntries.length; i++) {
      for (let j = i + 1; j < validEntries.length; j++) {
        const a = validEntries[i];
        const b = validEntries[j];
        if (Math.abs(a.val - b.val) <= 1e-4) continue;
        const key = buildCanonicalPairKey(a.rec.bpsCode, b.rec.bpsCode, category.id);
        if (!usedPairs.has(key)) {
          chosenA = a;
          chosenB = b;
          break outer;
        }
      }
    }
  }

  // Ultimate fallback if all pairs exhausted in an extremely long session
  if (!chosenA || !chosenB) {
    chosenA = validEntries[0];
    chosenB =
      validEntries.find(
        (e) => e.rec.bpsCode !== chosenA!.rec.bpsCode && Math.abs(e.val - chosenA!.val) > 1e-4,
      ) ?? validEntries[1];
  }

  const pairKey = buildCanonicalPairKey(chosenA.rec.bpsCode, chosenB.rec.bpsCode, category.id);
  const correctDirection: QuizGuessDirection = chosenB.val > chosenA.val ? 'higher' : 'lower';

  const promptWinnerCode =
    category.promptDirection === 'higher'
      ? chosenB.val > chosenA.val
        ? chosenB.rec.bpsCode
        : chosenA.rec.bpsCode
      : chosenB.val < chosenA.val
        ? chosenB.rec.bpsCode
        : chosenA.rec.bpsCode;

  const denom = Math.max(Math.abs(chosenA.val), Math.abs(chosenB.val), 1e-6);
  const relativeDiffPct = Number(((Math.abs(chosenA.val - chosenB.val) / denom) * 100).toFixed(1));

  return {
    roundNumber,
    pairKey,
    category,
    regionA: chosenA.rec,
    regionB: chosenB.rec,
    valueA: chosenA.val,
    valueB: chosenB.val,
    correctDirection,
    promptWinnerCode,
    relativeDiffPct,
    funFact: buildFunFact(category, chosenA.rec, chosenB.rec, chosenA.val, chosenB.val),
  };
}

/**
 * Evaluates a Higher/Lower guess for Region B compared to Region A's revealed anchor value.
 */
export function evaluateQuizDirectionGuess(
  round: QuizRound,
  guess: QuizGuessDirection,
): boolean {
  return guess === round.correctDirection;
}

/**
 * Evaluates clicking directly on one of the two region cards according to the category prompt polarity.
 */
export function evaluateQuizCardPick(round: QuizRound, pickedCode: string): boolean {
  return pickedCode === round.promptWinnerCode;
}

export interface QuizRankBadge {
  title: string;
  subtitle: string;
}

export function getQuizRankTitle(score: number): QuizRankBadge {
  if (score >= 12) {
    return {
      title: 'Grandmaster Geospasial',
      subtitle: 'Insting data lintas 514 kabupaten/kota nyaris tak tertandingi',
    };
  }
  if (score >= 8) {
    return {
      title: 'Arsitek Ekonomi Nusantara',
      subtitle: 'Sangat peka terhadap peta disparitas dan paradoks daerah Indonesia',
    };
  }
  if (score >= 4) {
    return {
      title: 'Analis Nusantara',
      subtitle: 'Sudah menguasai pola makro utama lintas kepulauan Indonesia',
    };
  }
  return {
    title: 'Penjelajah Pemula',
    subtitle: 'Indonesia penuh kejutan statistik — coba ronde baru untuk memecahkan rekor',
  };
}

export function buildQuizShareText(
  score: number,
  mode: QuizGameMode,
  highlightRound?: QuizRound | null,
): string {
  const badge = getQuizRankTitle(score);
  const scoreLabel =
    mode === 'challenge10' ? `${score}/10 Benar` : `${score} Streak`;
  const twistLine = highlightRound
    ? ` Fakta seru: ${highlightRound.funFact}`
    : '';
  return `Skorku ${scoreLabel} (${badge.title}) di Tebak Nusantara!${twistLine} Coba kalahkan skorku di nusantarapulse.vercel.app/play?tab=quiz`;
}
