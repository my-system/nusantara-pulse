import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Flame,
  GitCompareArrows,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { BASELINE_HISTORICAL_YEAR } from '../../data/indicators';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import { diagnoseRegion } from '../../engine/diagnosticEngine';
import {
  QUIZ_CATEGORY_MAP,
  buildCanonicalPairKey,
  buildQuizShareText,
  evaluateQuizDirectionGuess,
  formatQuizMetric,
  generateQuizRound,
  getQuizRankTitle,
  type QuizGameMode,
  type QuizGuessDirection,
  type QuizRound,
} from '../../engine/quizEngine';
import { getMetricValue } from '../../engine/analyticsEngine';
import { buildCompareUrl, safeGetStorage, safeSetStorage } from '../../utils/urlState';
import { useTelemetryStore } from '../../store/useTelemetryStore';
import { useShowcaseAction } from '../../utils/showcaseBridge';

const STORAGE_BEST_ENDLESS = 'np3d_quiz_best_endless';
const STORAGE_BEST_CHALLENGE = 'np3d_quiz_best_challenge10';
const CHALLENGE_TOTAL_ROUNDS = 10;

type RoundPhase = 'guessing' | 'revealed' | 'gameover';

export function TebakNusantaraTab() {
  const [mode, setMode] = useState<QuizGameMode>('endless');
  const [roundNumber, setRoundNumber] = useState(1);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [phase, setPhase] = useState<RoundPhase>('guessing');
  const [lastGuessCorrect, setLastGuessCorrect] = useState<boolean | null>(null);
  const [animatedValueB, setAnimatedValueB] = useState<number>(0);
  const [copiedScore, setCopiedScore] = useState(false);

  const [bestEndless, setBestEndless] = useState<number>(() =>
    Math.max(0, Number(safeGetStorage(STORAGE_BEST_ENDLESS, '0')) || 0),
  );
  const [bestChallenge, setBestChallenge] = useState<number>(() =>
    Math.max(0, Number(safeGetStorage(STORAGE_BEST_CHALLENGE, '0')) || 0),
  );

  const usedPairsRef = useRef<Set<string>>(new Set());
  const [currentRound, setCurrentRound] = useState<QuizRound>(() => {
    const first = generateQuizRound(REGENCIES_DATA, 1, usedPairsRef.current, BASELINE_HISTORICAL_YEAR);
    usedPairsRef.current.add(first.pairKey);
    return first;
  });
  const highlightRoundRef = useRef<QuizRound | null>(currentRound);

  // Archetype short labels for both cards (fast <1ms diagnostic lookup)
  const archetypeA = useMemo(
    () =>
      diagnoseRegion(currentRound.regionA, REGENCIES_DATA, BASELINE_HISTORICAL_YEAR)
        .primaryBottleneck.shortLabel,
    [currentRound.regionA],
  );
  const archetypeB = useMemo(
    () =>
      diagnoseRegion(currentRound.regionB, REGENCIES_DATA, BASELINE_HISTORICAL_YEAR)
        .primaryBottleneck.shortLabel,
    [currentRound.regionB],
  );

  const startFreshGame = useCallback((nextMode: QuizGameMode) => {
    usedPairsRef.current = new Set();
    const first = generateQuizRound(
      REGENCIES_DATA,
      1,
      usedPairsRef.current,
      BASELINE_HISTORICAL_YEAR,
    );
    usedPairsRef.current.add(first.pairKey);
    highlightRoundRef.current = first;

    setMode(nextMode);
    setRoundNumber(1);
    setStreak(0);
    setScore(0);
    setLastGuessCorrect(null);
    setPhase('guessing');
    setCurrentRound(first);
    setAnimatedValueB(0);
    setCopiedScore(false);
  }, []);

  const handleGuess = useCallback(
    (direction: QuizGuessDirection) => {
      if (phase !== 'guessing') return;
      const isCorrect = evaluateQuizDirectionGuess(currentRound, direction);
      setLastGuessCorrect(isCorrect);
      setPhase('revealed');
      highlightRoundRef.current = currentRound;

      const nextScore = isCorrect ? score + 1 : score;
      const nextStreak = isCorrect ? streak + 1 : 0;
      setScore(nextScore);
      setStreak(nextStreak);

      if (mode === 'endless' && nextStreak > bestEndless) {
        setBestEndless(nextStreak);
        safeSetStorage(STORAGE_BEST_ENDLESS, String(nextStreak));
      } else if (mode === 'challenge10' && nextScore > bestChallenge) {
        setBestChallenge(nextScore);
        safeSetStorage(STORAGE_BEST_CHALLENGE, String(nextScore));
      }
    },
    [phase, currentRound, score, streak, mode, bestEndless, bestChallenge],
  );

  // 400ms count-up animation for revealed valueB (respects prefers-reduced-motion)
  useEffect(() => {
    if (phase !== 'revealed') return;
    const target = currentRound.valueB;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setAnimatedValueB(target);
      return;
    }

    let rafId = 0;
    const durationMs = 400;
    const startMs = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startMs) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedValueB(target * eased);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setAnimatedValueB(target);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, currentRound.valueB]);

  const shouldEndAfterReveal =
    phase === 'revealed' &&
    ((mode === 'endless' && lastGuessCorrect === false) ||
      (mode === 'challenge10' && roundNumber >= CHALLENGE_TOTAL_ROUNDS));

  const handleAdvance = useCallback(() => {
    if (phase !== 'revealed') return;
    if (shouldEndAfterReveal) {
      setPhase('gameover');
      return;
    }

    const nextRoundNum = roundNumber + 1;
    const next = generateQuizRound(
      REGENCIES_DATA,
      nextRoundNum,
      usedPairsRef.current,
      BASELINE_HISTORICAL_YEAR,
    );
    usedPairsRef.current.add(next.pairKey);
    setRoundNumber(nextRoundNum);
    setCurrentRound(next);
    setLastGuessCorrect(null);
    setAnimatedValueB(0);
    setPhase('guessing');
  }, [phase, shouldEndAfterReveal, roundNumber]);

  // Keyboard shortcut: Enter or Space advances to next round after reveal (guarded during Showcase)
  useEffect(() => {
    if (phase !== 'revealed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (useTelemetryStore.getState().isShowcaseMode) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleAdvance]);

  const handleGuessRef = useRef(handleGuess);
  handleGuessRef.current = handleGuess;

  const buildDemoQuizRound = useCallback(
    (codeA: string, codeB: string, categoryId: 'ipm' | 'pdrb'): QuizRound | null => {
      const regionA = REGENCIES_DATA.find((r) => r.bpsCode === codeA);
      const regionB = REGENCIES_DATA.find((r) => r.bpsCode === codeB);
      const category = QUIZ_CATEGORY_MAP[categoryId];
      if (!regionA || !regionB || !category) return null;

      const valueA = getMetricValue(regionA, category.metricId, BASELINE_HISTORICAL_YEAR);
      const valueB = getMetricValue(regionB, category.metricId, BASELINE_HISTORICAL_YEAR);
      const correctDirection: QuizGuessDirection = valueB > valueA ? 'higher' : 'lower';
      const promptWinnerCode =
        category.promptDirection === 'higher'
          ? valueB > valueA
            ? regionB.bpsCode
            : regionA.bpsCode
          : valueB < valueA
            ? regionB.bpsCode
            : regionA.bpsCode;
      const denom = Math.max(Math.abs(valueA), Math.abs(valueB), 1e-6);
      const relativeDiffPct = Number(((Math.abs(valueA - valueB) / denom) * 100).toFixed(1));
      const higher = valueB > valueA ? regionB : regionA;
      const lower = valueB > valueA ? regionA : regionB;
      const hiVal = Math.max(valueA, valueB);
      const loVal = Math.min(valueA, valueB);
      const diffAbs = hiVal - loVal;

      return {
        roundNumber: 1,
        pairKey: buildCanonicalPairKey(regionA.bpsCode, regionB.bpsCode, category.id),
        category,
        regionA,
        regionB,
        valueA,
        valueB,
        correctDirection,
        promptWinnerCode,
        relativeDiffPct,
        funFact: `${higher.name} mencatat ${category.shortLabel} ${formatQuizMetric(hiVal, category)}, unggul ${diffAbs.toFixed(2).replace('.', ',')} ${category.unit} dibanding ${lower.name} (${formatQuizMetric(loVal, category)}).`,
      };
    },
    [],
  );

  useShowcaseAction((event) => {
    if (event.type === 'quiz:load-demo-round') {
      const demoRound = buildDemoQuizRound(event.codeA, event.codeB, event.categoryId);
      if (!demoRound) return;

      highlightRoundRef.current = demoRound;
      setMode('endless');
      setRoundNumber(1);
      setCurrentRound(demoRound);
      setLastGuessCorrect(null);
      setAnimatedValueB(0);
      setPhase('guessing');
    } else if (event.type === 'quiz:trigger-guess') {
      handleGuessRef.current(event.direction);
    } else if (event.type === 'quiz:reveal-demo-round') {
      const demoRound = buildDemoQuizRound(event.codeA, event.codeB, event.categoryId);
      if (!demoRound) return;

      const isCorrect = evaluateQuizDirectionGuess(demoRound, event.direction);
      highlightRoundRef.current = demoRound;
      setMode('endless');
      setRoundNumber(1);
      setCurrentRound(demoRound);
      setLastGuessCorrect(isCorrect);
      setScore(isCorrect ? 1 : 0);
      setStreak(isCorrect ? 1 : 0);
      setPhase('revealed');
    }
  });

  const handleShareScore = () => {
    const finalMetric = mode === 'endless' ? score : score;
    const text = buildQuizShareText(finalMetric, mode, highlightRoundRef.current);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(text);
      }
      setCopiedScore(true);
      window.setTimeout(() => setCopiedScore(false), 2400);
    } catch {
      setCopiedScore(false);
    }
  };

  const activeBest = mode === 'endless' ? bestEndless : bestChallenge;
  const rankBadge = getQuizRankTitle(score);

  return (
    <div data-testid="tebak-nusantara-tab" className="space-y-5">
      {/* TELEMETRY SCORE HEADER + MODE SWITCHER */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E4DF] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] px-3.5 py-2">
            <Flame
              className={`h-4.5 w-4.5 ${
                streak >= 3 ? 'text-[#B8652B]' : 'text-[#A1A1AA]'
              }`}
            />
            <div>
              <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#71717A]">
                {mode === 'endless' ? 'STREAK SAAT INI' : 'SKOR BENAR'}
              </div>
              <div
                data-testid="quiz-current-score"
                className="font-mono text-lg font-bold leading-tight text-[#111111] tabular-nums"
              >
                {mode === 'endless' ? streak : `${score}/${CHALLENGE_TOTAL_ROUNDS}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] px-3.5 py-2">
            <Trophy className="h-4 w-4 text-[#B8652B]" />
            <div>
              <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#71717A]">
                REKOR TERBAIK
              </div>
              <div className="font-mono text-lg font-bold leading-tight text-[#111111] tabular-nums">
                {mode === 'endless' ? activeBest : `${activeBest}/${CHALLENGE_TOTAL_ROUNDS}`}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Mode permainan Tebak Nusantara"
            className="flex items-center rounded-xl border border-[#E5E4DF] bg-[#F7F6F3] p-1"
          >
            <button
              type="button"
              aria-pressed={mode === 'endless'}
              onClick={() => startFreshGame('endless')}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                mode === 'endless'
                  ? 'bg-[#111111] text-white'
                  : 'text-[#52525B] hover:text-[#111111]'
              }`}
            >
              Endless (Survival)
            </button>
            <button
              type="button"
              aria-pressed={mode === 'challenge10'}
              onClick={() => startFreshGame('challenge10')}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                mode === 'challenge10'
                  ? 'bg-[#111111] text-white'
                  : 'text-[#52525B] hover:text-[#111111]'
              }`}
            >
              Tantangan 10 Ronde
            </button>
          </div>
        </div>
      </section>

      {phase === 'gameover' ? (
        /* GAME OVER / SUMMARY SCREEN */
        <section
          data-testid="quiz-gameover-screen"
          className="mx-auto max-w-2xl rounded-2xl border border-[#111111] bg-white p-6 text-center shadow-lg sm:p-8"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF5F0] text-[#B8652B]">
            <Trophy className="h-6 w-6" />
          </div>
          <div className="mt-3 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B8652B]">
            {mode === 'challenge10' ? 'TANTANGAN 10 RONDE SELESAI' : 'RONDE SURVIVAL BERAKHIR'}
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#111111] sm:text-3xl">
            {rankBadge.title}
          </h2>
          <p className="mt-1 text-xs text-[#52525B]">{rankBadge.subtitle}</p>

          <div className="mt-5 inline-flex items-baseline gap-2 rounded-2xl border border-[#E5E4DF] bg-[#FAF9F6] px-6 py-4">
            <span className="font-mono text-4xl font-bold text-[#111111] tabular-nums">
              {score}
            </span>
            <span className="font-mono text-xs font-semibold uppercase text-[#71717A]">
              {mode === 'challenge10' ? `/ ${CHALLENGE_TOTAL_ROUNDS} BENAR` : 'STREAK BENAR'}
            </span>
          </div>

          {highlightRoundRef.current && (
            <div className="mt-5 rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-4 text-left text-xs leading-relaxed text-[#3F3F46]">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8652B]">
                Fakta Ronde Terakhir
              </div>
              <p className="mt-1">{highlightRoundRef.current.funFact}</p>
            </div>
          )}

          <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
            <button
              type="button"
              data-testid="quiz-share-score-btn"
              onClick={handleShareScore}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#111111] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
            >
              {copiedScore ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span>Teks Skor Tersalin (Siap Tempel ke WA/X)</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#E39A67]" />
                  <span>Bagikan Skor (Salin ke WA/X)</span>
                </>
              )}
            </button>
            <button
              type="button"
              data-testid="quiz-play-again-btn"
              onClick={() => startFreshGame(mode)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#E5E4DF] bg-white px-5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111]"
            >
              <RotateCcw className="h-4 w-4 text-[#52525B]" />
              <span>Main Lagi</span>
            </button>
          </div>
        </section>
      ) : (
        /* ACTIVE DUEL STAGE */
        <section data-showcase-id="play-quiz-arena" className="space-y-4">
          {/* Category Prompt Strip */}
          <div className="rounded-2xl border border-[#E5E4DF] bg-white px-5 py-4 text-center shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
            <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider">
              <span className="rounded bg-[#FAF5F0] px-2 py-0.5 text-[#B8652B]">
                RONDE #{roundNumber}
                {mode === 'challenge10' ? ` / ${CHALLENGE_TOTAL_ROUNDS}` : ''}
              </span>
              <span className="text-[#71717A]">
                {currentRound.category.label} · Data BPS {BASELINE_HISTORICAL_YEAR}
              </span>
            </div>
            <h2 className="mt-1.5 font-display text-lg font-bold tracking-tight text-[#111111] sm:text-xl">
              {currentRound.category.prompt}
            </h2>
            <p className="mt-0.5 text-xs text-[#52525B]">
              Tebak apakah angka <strong>{currentRound.regionB.name}</strong> lebih tinggi atau
              lebih rendah dibanding <strong>{currentRound.regionA.name}</strong>.
            </p>
          </div>

          {/* 2-Card VS Duel Arena */}
          <div className="relative grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
            {/* REGION A (ANCHOR CARD) */}
            <article className="flex flex-col justify-between rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)] sm:p-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                  <span>DAERAH JANGKAR (A)</span>
                  <span className="rounded bg-[#F5F4F0] px-2 py-0.5 text-[#111111]">
                    {archetypeA}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#111111]">
                  {currentRound.regionA.name}
                </h3>
                <p className="mt-0.5 text-xs text-[#52525B]">
                  {currentRound.regionA.provinceName} · {currentRound.regionA.islandGroup}
                </p>
              </div>

              <div className="mt-6 rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-4">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                  {currentRound.category.shortLabel} ({BASELINE_HISTORICAL_YEAR})
                </div>
                <div className="mt-1 font-mono text-3xl font-bold text-[#111111] tabular-nums sm:text-4xl">
                  {formatQuizMetric(currentRound.valueA, currentRound.category)}
                </div>
              </div>
            </article>

            {/* CENTER VS BADGE */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden lg:flex lg:items-center lg:justify-center lg:absolute lg:left-1/2 lg:top-1/2 lg:z-10 lg:-translate-x-1/2 lg:-translate-y-1/2"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#E5E4DF] bg-[#111111] font-mono text-xs font-bold text-white shadow-md">
                VS
              </span>
            </div>

            {/* REGION B (CHALLENGER CARD) */}
            <article
              data-testid="quiz-challenger-card"
              className={`flex flex-col justify-between rounded-2xl border-2 p-5 transition-colors sm:p-6 ${
                phase === 'revealed'
                  ? lastGuessCorrect
                    ? 'border-[#10B981] bg-[#ECFDF5]/60'
                    : 'border-[#FB7185] bg-[#FFF1F2]/70'
                  : 'border-[#111111] bg-white shadow-[0_6px_24px_rgba(17,17,17,0.06)]'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                  <span>DAERAH PENANTANG (B)</span>
                  <span className="rounded bg-[#F5F4F0] px-2 py-0.5 text-[#111111]">
                    {archetypeB}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#111111]">
                  {currentRound.regionB.name}
                </h3>
                <p className="mt-0.5 text-xs text-[#52525B]">
                  {currentRound.regionB.provinceName} · {currentRound.regionB.islandGroup}
                </p>
              </div>

              {phase === 'guessing' ? (
                <div className="mt-6 space-y-3">
                  <div className="rounded-xl border border-dashed border-[#D4D1C9] bg-[#FAF9F6] px-4 py-3 text-center">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                      {currentRound.category.shortLabel} · TERSEMBUNYI
                    </div>
                    <div className="mt-0.5 font-mono text-3xl font-bold text-[#B8652B] tabular-nums">
                      ???
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-testid="quiz-guess-higher-btn"
                      data-showcase-id="play-quiz-btn-higher"
                      onClick={() => handleGuess('higher')}
                      className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-[#111111] px-3 py-2 text-white transition-colors hover:bg-[#27272A]"
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-bold">
                        <ArrowUp className="h-4 w-4 text-emerald-400" />
                        Lebih Tinggi
                      </span>
                      <span className="mt-0.5 font-mono text-[10px] text-white/70">
                        {currentRound.category.higherTag}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="quiz-guess-lower-btn"
                      onClick={() => handleGuess('lower')}
                      className="flex min-h-[54px] flex-col items-center justify-center rounded-xl border border-[#111111] bg-white px-3 py-2 text-[#111111] transition-colors hover:bg-[#FAF9F6]"
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-bold">
                        <ArrowDown className="h-4 w-4 text-[#B8652B]" />
                        Lebih Rendah
                      </span>
                      <span className="mt-0.5 font-mono text-[10px] text-[#52525B]">
                        {currentRound.category.lowerTag}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-6 rounded-xl border border-[#E5E4DF] bg-white p-4">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider">
                    <span className="text-[#71717A]">{currentRound.category.shortLabel}</span>
                    <span
                      data-testid="quiz-reveal-badge"
                      className={
                        lastGuessCorrect ? 'text-[#047857]' : 'text-[#BE123C]'
                      }
                    >
                      {lastGuessCorrect ? 'TEBAKAN BENAR (+1)' : 'KURANG TEPAT'}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-3xl font-bold text-[#111111] tabular-nums sm:text-4xl">
                    {formatQuizMetric(animatedValueB, currentRound.category)}
                  </div>
                </div>
              )}
            </article>
          </div>

          {/* FUN FACT + NEXT ROUND CONTROLS (AFTER REVEAL) */}
          {phase === 'revealed' && (
            <div
              data-testid="quiz-funfact-panel"
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider">
                  <span
                    className={`rounded px-2 py-0.5 ${
                      lastGuessCorrect
                        ? 'bg-[#ECFDF5] text-[#047857]'
                        : 'bg-[#FFF1F2] text-[#BE123C]'
                    }`}
                  >
                    {lastGuessCorrect ? 'TEPAT!' : 'PLOT TWIST DATA!'}
                  </span>
                  <span className="text-[#71717A] tabular-nums">
                    Selisih {currentRound.relativeDiffPct.toFixed(1)}%
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#27272A] sm:text-sm">
                  {currentRound.funFact}
                </p>
                <Link
                  to={buildCompareUrl([currentRound.regionA.bpsCode, currentRound.regionB.bpsCode])}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#B8652B] hover:underline"
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  <span>Bandingkan Keduanya di Studio</span>
                </Link>
              </div>

              <button
                type="button"
                data-testid="quiz-next-round-btn"
                onClick={handleAdvance}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#111111] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
              >
                <span>
                  {shouldEndAfterReveal ? 'Lihat Ringkasan Skor' : 'Lanjut Ronde Berikutnya'}
                </span>
                <ArrowRight className="h-4 w-4 text-[#E39A67]" />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
