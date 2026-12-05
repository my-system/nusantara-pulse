import test from 'node:test';
import assert from 'node:assert/strict';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  buildQuizShareText,
  evaluateQuizCardPick,
  evaluateQuizDirectionGuess,
  generateQuizRound,
  getQuizRankTitle,
} from './quizEngine';

function createSeededRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('generateQuizRound never produces ties, self-pairs, or duplicate pairs in a 20-round session', () => {
  const rng = createSeededRng(2025);
  const used = new Set<string>();

  for (let round = 1; round <= 20; round++) {
    const q = generateQuizRound(REGENCIES_DATA, round, used, 2025, rng);
    assert.notEqual(q.regionA.bpsCode, q.regionB.bpsCode, 'regionA and regionB must differ');
    assert.ok(
      Math.abs(q.valueA - q.valueB) > 1e-4,
      `tie detected on round ${round}: ${q.valueA} vs ${q.valueB}`,
    );
    assert.equal(used.has(q.pairKey), false, `duplicate pairKey ${q.pairKey} on round ${round}`);
    used.add(q.pairKey);

    assert.ok(q.funFact.length > 25, 'funFact must be non-empty explanatory sentence');

    // Verify direction evaluation
    const expectedDir = q.valueB > q.valueA ? 'higher' : 'lower';
    assert.equal(q.correctDirection, expectedDir);
    assert.equal(evaluateQuizDirectionGuess(q, expectedDir), true);
    assert.equal(evaluateQuizDirectionGuess(q, expectedDir === 'higher' ? 'lower' : 'higher'), false);

    // Verify prompt-polarity winner evaluation (especially inverted poverty)
    const expectedWinner =
      q.category.promptDirection === 'higher'
        ? q.valueB > q.valueA
          ? q.regionB.bpsCode
          : q.regionA.bpsCode
        : q.valueB < q.valueA
          ? q.regionB.bpsCode
          : q.regionA.bpsCode;
    assert.equal(q.promptWinnerCode, expectedWinner);
    assert.equal(evaluateQuizCardPick(q, expectedWinner), true);
  }
});

test('rounds 4+ favor tighter relative gaps (5%-28% target difficulty)', () => {
  const rng = createSeededRng(99);
  const used = new Set<string>();
  let tightCount = 0;

  for (let r = 1; r <= 15; r++) {
    const q = generateQuizRound(REGENCIES_DATA, r, used, 2025, rng);
    used.add(q.pairKey);
    if (r >= 4 && q.relativeDiffPct >= 5 && q.relativeDiffPct <= 28.5) {
      tightCount += 1;
    }
  }

  assert.ok(tightCount >= 9, `expected most rounds 4+ to have 5-28% gap, got ${tightCount}/12`);
});

test('getQuizRankTitle and buildQuizShareText produce valid tiered ranks and share copy', () => {
  assert.equal(getQuizRankTitle(0).title, 'Penjelajah Pemula');
  assert.equal(getQuizRankTitle(5).title, 'Analis Nusantara');
  assert.equal(getQuizRankTitle(9).title, 'Arsitek Ekonomi Nusantara');
  assert.equal(getQuizRankTitle(14).title, 'Grandmaster Geospasial');

  const round = generateQuizRound(REGENCIES_DATA, 1, new Set(), 2025, createSeededRng(7));
  const text = buildQuizShareText(8, 'endless', round);
  assert.ok(text.includes('8 Streak'));
  assert.ok(text.includes('nusantarapulse.vercel.app/play?tab=quiz'));
});
