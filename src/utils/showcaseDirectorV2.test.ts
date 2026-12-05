import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIRECTOR_V2_AUDIO_URL,
  DIRECTOR_V2_CAMERA_SEGMENTS,
  DIRECTOR_V2_CHAPTERS,
  DIRECTOR_V2_CUES,
  DIRECTOR_V2_DURATION_SEC,
  DIRECTOR_V2_SUBTITLES,
  getActiveDirectorChapter,
  getActiveDirectorCue,
  getActiveDirectorSubtitle,
  getAdjacentDirectorChapterTime,
  getDirectorChapterProgress,
  getDirectorChapterStartSec,
  interpolateDirectorCamera,
} from '../data/showcaseDirectorV2';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import { dispatchShowcaseAction, subscribeShowcaseAction } from './showcaseBridge';

test('DIRECTOR_V2_CHAPTERS covers 9 contiguous chapters from 0 to DIRECTOR_V2_DURATION_SEC', () => {
  assert.equal(DIRECTOR_V2_CHAPTERS.length, 9);
  assert.equal(DIRECTOR_V2_AUDIO_URL, '/assets/showcase-v3-vo.wav');
  assert.equal(DIRECTOR_V2_CHAPTERS[0].startSec, 0);
  assert.equal(DIRECTOR_V2_CHAPTERS[8].endSec, DIRECTOR_V2_DURATION_SEC);

  for (let i = 0; i < DIRECTOR_V2_CHAPTERS.length; i++) {
    const ch = DIRECTOR_V2_CHAPTERS[i];
    assert.equal(ch.index, i + 1);
    assert.equal(ch.code, `0${i + 1}`);
    assert.ok(ch.endSec > ch.startSec, `Chapter ${ch.code} must have positive span`);
    if (i > 0) {
      assert.equal(
        ch.startSec,
        DIRECTOR_V2_CHAPTERS[i - 1].endSec,
        `Chapter ${ch.code} must start where previous ended`,
      );
    }
  }
});

test('DIRECTOR_V2_CUES are strictly sorted, span chapters 1..9, and reference valid BPS codes', () => {
  assert.ok(DIRECTOR_V2_CUES.length >= 25);
  const validCodes = new Set(REGENCIES_DATA.map((r) => r.bpsCode));

  for (const keyCode of ['7206', '5103', '9514', '6471']) {
    assert.ok(validCodes.has(keyCode), `Expected BPS code ${keyCode} in REGENCIES_DATA`);
  }

  const coveredChapters = new Set<number>();
  for (let i = 0; i < DIRECTOR_V2_CUES.length; i++) {
    const cue = DIRECTOR_V2_CUES[i];
    assert.ok(cue.chapterIndex >= 1 && cue.chapterIndex <= 9);
    coveredChapters.add(cue.chapterIndex);
    if (i > 0) {
      assert.ok(
        cue.startSec > DIRECTOR_V2_CUES[i - 1].startSec,
        `Cue ${cue.id} (${cue.startSec}s) must strictly follow ${DIRECTOR_V2_CUES[i - 1].id}`,
      );
    }
    if (cue.mapState?.highlightedCodes) {
      for (const code of cue.mapState.highlightedCodes) {
        assert.ok(validCodes.has(code), `Invalid highlighted BPS code ${code} in ${cue.id}`);
      }
    }
    if (cue.mapState?.hoveredRegionCode) {
      assert.ok(
        validCodes.has(cue.mapState.hoveredRegionCode),
        `Invalid hovered BPS code ${cue.mapState.hoveredRegionCode} in ${cue.id}`,
      );
    }
    if (cue.actions) {
      for (const action of cue.actions) {
        if (action.type === 'overview:select-trend') {
          assert.ok(validCodes.has(action.bpsCode), `Invalid trend BPS code ${action.bpsCode}`);
        } else if (action.type === 'quiz:load-demo-round') {
          assert.ok(validCodes.has(action.codeA), `Invalid quiz codeA ${action.codeA}`);
          assert.ok(validCodes.has(action.codeB), `Invalid quiz codeB ${action.codeB}`);
        }
      }
    }
  }

  assert.equal(coveredChapters.size, 9, 'Every chapter 1..9 must have at least one cue');
});

test('DIRECTOR_V2_SUBTITLES are contiguous and resolve accurately across timestamps', () => {
  assert.ok(DIRECTOR_V2_SUBTITLES.length >= 20);
  assert.equal(DIRECTOR_V2_SUBTITLES[0].startSec, 0);
  assert.equal(
    DIRECTOR_V2_SUBTITLES[DIRECTOR_V2_SUBTITLES.length - 1].endSec,
    DIRECTOR_V2_DURATION_SEC,
  );

  for (let i = 1; i < DIRECTOR_V2_SUBTITLES.length; i++) {
    assert.ok(
      DIRECTOR_V2_SUBTITLES[i].startSec >= DIRECTOR_V2_SUBTITLES[i - 1].endSec - 1e-6,
      `Subtitle ${i} overlaps previous`,
    );
  }

  const introSub = getActiveDirectorSubtitle(1.5);
  assert.equal(introSub.index, 0);
  assert.match(introSub.text, /514 kabupaten/i);

  const finaleSub = getActiveDirectorSubtitle(126.0);
  assert.match(finaleSub.text, /Nusantara Pulse 3D/i);

  const pastEnd = getActiveDirectorSubtitle(DIRECTOR_V2_DURATION_SEC + 5);
  assert.equal(pastEnd.index, -1);
  assert.equal(pastEnd.text, '');
});

test('chapter navigation, cue lookup, and progress helpers behave deterministically', () => {
  assert.equal(getActiveDirectorChapter(0).index, 1);
  assert.equal(getActiveDirectorChapter(22.5).index, 2);
  assert.equal(getActiveDirectorChapter(56.0).index, 4);
  assert.equal(getActiveDirectorChapter(128.5).index, 9);

  assert.equal(getActiveDirectorCue(0).id, 'v3-ch01-intro');
  assert.equal(getActiveDirectorCue(5.5).id, 'v3-ch01-trends-morowali');
  assert.equal(getActiveDirectorCue(125.0).id, 'v3-ch09-outro-card');

  // Adjacent chapter navigation
  assert.equal(getAdjacentDirectorChapterTime(1.0, 'next'), 15.0);
  // > 2.2s into chapter 2 (starts at 15s) rewinds to chapter 2 start
  assert.equal(getAdjacentDirectorChapterTime(20.0, 'prev'), 15.0);
  // <= 2.2s into chapter 2 jumps back to chapter 1 start
  assert.equal(getAdjacentDirectorChapterTime(16.0, 'prev'), 0.0);

  assert.equal(getDirectorChapterStartSec(5), 73.0);
  assert.equal(getDirectorChapterStartSec(99), 0);

  const midCh1 = getDirectorChapterProgress(7.5);
  assert.equal(midCh1.chapter.index, 1);
  assert.equal(midCh1.progress01, 0.5);
});

test('interpolateDirectorCamera returns bounded camera on WebGL segments and null elsewhere', () => {
  assert.equal(DIRECTOR_V2_CAMERA_SEGMENTS.length, 2);
  assert.equal(interpolateDirectorCamera(5.0), null);
  assert.equal(interpolateDirectorCamera(65.0), null);
  assert.equal(interpolateDirectorCamera(118.0), null);

  const ch2Cam = interpolateDirectorCamera(20.2);
  assert.ok(ch2Cam !== null);
  assert.ok(ch2Cam.lng >= 100 && ch2Cam.lng <= 140);
  assert.ok(ch2Cam.lat >= -10 && ch2Cam.lat <= 5);
  assert.ok(ch2Cam.zoom >= 3.4 && ch2Cam.zoom <= 11.5);
  assert.ok(ch2Cam.pitch >= 0 && ch2Cam.pitch <= 62);

  const finaleCam = interpolateDirectorCamera(124.0);
  assert.ok(finaleCam !== null);
  assert.ok(finaleCam.zoom >= 3.4 && finaleCam.zoom <= 6.0);
});

test('showcaseBridge delivers typed actions, supports unsubscribe, and isolates listener errors', () => {
  const received: string[] = [];
  const unsub1 = subscribeShowcaseAction(() => {
    throw new Error('simulated subscriber failure');
  });
  const unsub2 = subscribeShowcaseAction((evt) => {
    received.push(evt.type);
  });

  dispatchShowcaseAction({ type: 'overview:select-trend', bpsCode: '7206' });
  assert.deepEqual(received, ['overview:select-trend']);

  unsub2();
  dispatchShowcaseAction({ type: 'compare:set-bar-metric', metricId: 'ipm' });
  assert.deepEqual(received, ['overview:select-trend']);

  unsub1();
});
