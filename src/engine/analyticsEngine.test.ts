import test from 'node:test';
import assert from 'node:assert/strict';
import { PROVINCES_DATA } from '../data/provincesSeed';
import { REGENCIES_DATA } from '../data/regenciesSeed';
import {
  AVAILABLE_YEARS,
  HISTORICAL_YEARS,
  INDICATORS,
  PROJECTED_YEARS,
  getIndicator,
  isProjectedYear,
} from '../data/indicators';
import { CONNECTIVITY_ARCS } from '../data/connectivityArcs';
import { STORY_CHAPTERS } from '../data/storyChapters';
import {
  buildProceduralProvincesGeo,
  buildProceduralRegenciesGeo,
} from '../data/indonesiaGeo';
import {
  clampTimelineYear,
  computeTimelineDelta,
  getNextTimelineYear,
  getYearTrackPercent,
  resolveHorizonToggleYear,
} from '../utils/timelineHelpers';
import { valueToPerceptualRatio } from '../utils/colorScales';
import { buildExtrusionGeo } from '../utils/geoVisuals';
import {
  SHOWCASE_CHAPTER_MARKERS,
  SHOWCASE_CUES,
  SHOWCASE_DURATION_SEC,
  SHOWCASE_SUBTITLES,
  formatTimecode,
  getActiveShowcaseCue,
  getActiveSubtitle,
} from '../data/showcaseTimeline';
import {
  LEGEND_TIER_COUNT,
  buildLegendScale,
  getMatchingTierCodes,
  getMedianPercent,
  getRegionLegendMarker,
} from '../utils/legendHelpers';
import {
  classifyQuadrants,
  computeCorrelation,
  computeHistogram,
  computeRegionStats,
  generateAutoInsight,
  getRegionRanking,
  normalizeScore,
} from './analyticsEngine';

test('dataset integrity: exact 38 provinces including 4 Papua DOBs with 4-digit BPS codes', () => {
  assert.equal(PROVINCES_DATA.length, 38);
  const codes = new Set(PROVINCES_DATA.map((p) => p.bpsCode));
  assert.equal(codes.size, 38);
  for (const code of codes) {
    assert.match(code, /^\d{4}$/);
  }
  // Verify 4 Papua DOBs exist
  for (const dobCode of ['9300', '9400', '9500', '9600']) {
    assert.ok(codes.has(dobCode), `Missing Papua DOB province ${dobCode}`);
  }
});

test('dataset integrity: exact 514 regencies with unique 4-digit BPS codes and 2022-2030 historical + projected metrics', () => {
  assert.equal(REGENCIES_DATA.length, 514);
  const codes = new Set(REGENCIES_DATA.map((r) => r.bpsCode));
  assert.equal(codes.size, 514);
  for (const reg of REGENCIES_DATA) {
    assert.match(reg.bpsCode, /^\d{4}$/);
    for (const year of AVAILABLE_YEARS) {
      assert.ok(reg.metricsByYear[year], `Missing year ${year} for ${reg.bpsCode}`);
      for (const ind of INDICATORS) {
        assert.ok(
          Number.isFinite(reg.metricsByYear[year][ind.id]),
          `Non-finite metric ${ind.id} for ${reg.bpsCode} in ${year}`,
        );
      }
    }
  }
});

test('geojson generator produces 38 province polygons and 514 regency polygons', () => {
  const provGeo = buildProceduralProvincesGeo();
  const regGeo = buildProceduralRegenciesGeo();
  assert.equal(provGeo.features.length, 38);
  assert.equal(regGeo.features.length, 514);
  assert.ok(CONNECTIVITY_ARCS.length >= 20);
  assert.equal(STORY_CHAPTERS.length, 6);
});

test('computeRegionStats calculates accurate quartiles, median, mean, and IQR fences', () => {
  const stats = computeRegionStats(PROVINCES_DATA, 'pdrb_per_kapita', 2025);
  assert.equal(stats.count, 38);
  assert.ok(stats.min > 0);
  assert.ok(stats.max > stats.median);
  assert.ok(stats.q1 < stats.median && stats.median < stats.q3);
  assert.equal(stats.iqr, stats.q3 - stats.q1);
  assert.equal(stats.upperFence, stats.q3 + 1.5 * stats.iqr);
});

test('getRegionRanking respects polarity (higher-is-better vs lower-is-better)', () => {
  // DKI Jakarta (3100) should rank #1 in PDRB per kapita
  const dkiPdrb = getRegionRanking(
    PROVINCES_DATA,
    '3100',
    'pdrb_per_kapita',
    2025,
    'higher-is-better',
  );
  assert.ok(dkiPdrb);
  assert.equal(dkiPdrb.nationalRank, 1);
  assert.equal(dkiPdrb.percentile, 100);
  assert.equal(dkiPdrb.outlierStatus, 'high-outlier');

  // Bali (5100) has lowest poverty rate -> should rank #1 for lower-is-better
  const baliPov = getRegionRanking(
    PROVINCES_DATA,
    '5100',
    'kemiskinan',
    2025,
    'lower-is-better',
  );
  assert.ok(baliPov);
  assert.equal(baliPov.nationalRank, 1);
  assert.equal(baliPov.percentile, 100);
});

test('generateAutoInsight surfaces prosperity-connectivity paradox for Sulawesi Tengah', () => {
  const sulteng = PROVINCES_DATA.find((p) => p.bpsCode === '7200')!;
  const indicator = getIndicator('pdrb_per_kapita');
  const stats = computeRegionStats(PROVINCES_DATA, 'pdrb_per_kapita', 2025);
  const ranking = getRegionRanking(
    PROVINCES_DATA,
    '7200',
    'pdrb_per_kapita',
    2025,
    indicator.polarity,
  )!;

  const insight = generateAutoInsight(
    sulteng,
    stats,
    ranking,
    indicator,
    PROVINCES_DATA,
    2025,
  );
  assert.ok(insight.includes('Sulawesi Tengah'));
  assert.ok(insight.toLowerCase().includes('paradoks'));
});

test('computeCorrelation and classifyQuadrants return valid bounded metrics on 514 regencies', () => {
  const t0 = performance.now();
  const corr = computeCorrelation(REGENCIES_DATA, 'ipm', 'konektivitas', 2025);
  const quads = classifyQuadrants(
    REGENCIES_DATA,
    'pdrb_per_kapita',
    'konektivitas',
    2025,
    'higher-is-better',
    'higher-is-better',
  );
  const hist = computeHistogram(REGENCIES_DATA, 'ipm', 2025, 10, '7271');
  const elapsed = performance.now() - t0;

  assert.equal(corr.n, 514);
  assert.ok(corr.pearsonR > 0.5 && corr.pearsonR <= 1);
  assert.ok(corr.spearmanRho > 0.5 && corr.spearmanRho <= 1);

  const totalQuadCount =
    quads.counts.HH + quads.counts.HL + quads.counts.LH + quads.counts.LL;
  assert.equal(totalQuadCount, 514);
  assert.ok(hist.some((b) => b.containsSelected));
  assert.equal(normalizeScore(100, 0, 100, 'higher-is-better'), 100);
  assert.equal(normalizeScore(100, 0, 100, 'lower-is-better'), 0);
  assert.ok(elapsed < 100, `Analytics engine should stay fast, took ${elapsed.toFixed(2)}ms`);
});

test('timeline helpers & projected 2026-2030 layers behave deterministically for PDRB and IPM', () => {
  assert.deepEqual([...HISTORICAL_YEARS], [2022, 2023, 2024, 2025]);
  assert.deepEqual([...PROJECTED_YEARS], [2026, 2027, 2028, 2029, 2030]);
  assert.equal(isProjectedYear(2025), false);
  assert.equal(isProjectedYear(2026), true);

  assert.equal(clampTimelineYear(2019), 2022);
  assert.equal(clampTimelineYear(2035), 2030);
  assert.equal(resolveHorizonToggleYear(2025, 'projected'), 2030);
  assert.equal(resolveHorizonToggleYear(2028, 'projected'), 2028);
  assert.equal(resolveHorizonToggleYear(2029, 'historical'), 2025);
  assert.equal(getNextTimelineYear(2025), 2026);
  assert.equal(getNextTimelineYear(2030), 2022);
  assert.equal(getYearTrackPercent(2022), 0);
  assert.equal(getYearTrackPercent(2030), 100);

  const pdrbProj = computeTimelineDelta(PROVINCES_DATA, 'pdrb_per_kapita', 2030);
  assert.equal(pdrbProj.isProjected, true);
  assert.equal(pdrbProj.referenceYear, 2025);
  assert.ok(pdrbProj.absoluteDelta > 0 && pdrbProj.percentDelta > 15);

  const ipmProj = computeTimelineDelta(PROVINCES_DATA, 'ipm', 2030);
  assert.equal(ipmProj.isProjected, true);
  assert.ok(ipmProj.currentMedian > ipmProj.referenceMedian);

  const povProj = computeTimelineDelta(PROVINCES_DATA, 'kemiskinan', 2030);
  assert.ok(povProj.currentMedian < povProj.referenceMedian);
});

test('visual cartography helpers: perceptual scaling spreads skewed PDRB and micro-islet filter keeps all regions', () => {
  const pdrbStats = computeRegionStats(PROVINCES_DATA, 'pdrb_per_kapita', 2025);
  const lowRatio = valueToPerceptualRatio(pdrbStats.min, pdrbStats);
  const medRatio = valueToPerceptualRatio(pdrbStats.median, pdrbStats);
  const highRatio = valueToPerceptualRatio(pdrbStats.max, pdrbStats);

  assert.equal(lowRatio, 0);
  assert.equal(highRatio, 1);
  // Median PDRB (~69.2 vs 342.6 max) should occupy mid-scale (~0.35-0.60), not crushed below 0.2
  assert.ok(medRatio > 0.3 && medRatio < 0.7, `Unexpected median perceptual ratio: ${medRatio}`);

  // Micro-islet filter strips tiny detached rings while preserving every main region landmass
  const syntheticMulti = {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        id: '2100',
        properties: {
          bpsCode: '2100',
          name: 'Kepulauan Riau',
          provinceCode: '2100',
          provinceName: 'Kepulauan Riau',
          islandGroup: 'Sumatera',
          level: 'province' as const,
        },
        geometry: {
          type: 'MultiPolygon' as const,
          coordinates: [
            [[[104, 1], [104.8, 1], [104.8, 1.8], [104, 1.8], [104, 1]]], // main island (area 0.64)
            [[[108, 4], [108.02, 4], [108.02, 4.02], [108, 4.02], [108, 4]]], // tiny islet (area 0.0004)
          ],
        },
      },
    ],
  };

  const filtered = buildExtrusionGeo(syntheticMulti, 'province');
  assert.equal(filtered.features.length, 1);
  assert.equal(filtered.features[0].geometry.type, 'MultiPolygon');
  if (filtered.features[0].geometry.type === 'MultiPolygon') {
    assert.equal(filtered.features[0].geometry.coordinates.length, 1);
  }
});

test('showcase timeline cues cover all 6 VO chapters monotonically with valid indicators and years', () => {
  assert.equal(SHOWCASE_CHAPTER_MARKERS.length, 6);
  assert.ok(SHOWCASE_CUES.length >= 18);
  assert.equal(SHOWCASE_CUES[0].startSec, 0);

  const validMetricIds = new Set(INDICATORS.map((i) => i.id));
  const validYears = new Set<number>(AVAILABLE_YEARS);

  for (let i = 0; i < SHOWCASE_CUES.length; i++) {
    const cue = SHOWCASE_CUES[i];
    if (i > 0) {
      assert.ok(
        cue.startSec > SHOWCASE_CUES[i - 1].startSec,
        `Showcase cue ${cue.id} must have strictly increasing startSec`,
      );
    }
    assert.ok(cue.startSec < SHOWCASE_DURATION_SEC);
    assert.ok(validMetricIds.has(cue.primaryMetricId));
    if (cue.secondaryMetricId) {
      assert.ok(validMetricIds.has(cue.secondaryMetricId));
    }
    assert.ok(validYears.has(cue.activeYear));
  }

  // Spot-check key VO sync points: Intro, Bivariate, 2030 Projection, Analytics + Drawer, Outro
  assert.equal(getActiveShowcaseCue(0).showIntroCard, true);
  assert.equal(getActiveShowcaseCue(35).vizMode, 'bivariate');
  const timeline2030 = getActiveShowcaseCue(56);
  assert.equal(timeline2030.activeYear, 2030);
  assert.equal(timeline2030.showControlDock, true);
  const analyticsScene = getActiveShowcaseCue(72);
  assert.equal(analyticsScene.showAnalyticsLab, true);
  assert.equal(analyticsScene.selectedRegionCode, '7200');
  assert.equal(getActiveShowcaseCue(85).showOutroCard, true);

  // Subtitles & timecode helper
  assert.ok(SHOWCASE_SUBTITLES.length >= 10);
  assert.ok(getActiveSubtitle(2.0).length > 10);
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(88.3), '01:28');
});

test('interactive legend helpers build 5 calibrated tiers for PDRB, IPM, and lower-is-better indicators', () => {
  // 1. PDRB provinces (38)
  const pdrbInd = getIndicator('pdrb_per_kapita');
  const pdrbStats = computeRegionStats(PROVINCES_DATA, 'pdrb_per_kapita', 2025);
  const pdrbTiers = buildLegendScale(
    PROVINCES_DATA,
    'pdrb_per_kapita',
    2025,
    pdrbInd.polarity,
    pdrbStats,
  );
  assert.equal(pdrbTiers.length, LEGEND_TIER_COUNT);
  assert.equal(
    pdrbTiers.reduce((sum, t) => sum + t.count, 0),
    38,
  );
  assert.equal(pdrbTiers[0].label, 'Sangat Rendah');
  assert.equal(pdrbTiers[4].label, 'Sangat Tinggi');
  for (let i = 0; i < pdrbTiers.length; i++) {
    assert.ok(pdrbTiers[i].maxVal >= pdrbTiers[i].minVal);
    assert.match(pdrbTiers[i].swatchCss, /^rgba\(/);
    if (i > 0) {
      assert.ok(pdrbTiers[i].minVal >= pdrbTiers[i - 1].minVal);
    }
  }

  // DKI Jakarta (3100) must land in top tier (index 4)
  const dki = PROVINCES_DATA.find((p) => p.bpsCode === '3100')!;
  const dkiMarker = getRegionLegendMarker(
    dki,
    'pdrb_per_kapita',
    2025,
    pdrbInd.polarity,
    pdrbStats,
  );
  assert.ok(dkiMarker);
  assert.equal(dkiMarker.tierIndex, 4);
  assert.ok(dkiMarker.perceptualPercent >= 95);

  // Median percent sits nicely within inner scale
  const medPct = getMedianPercent(pdrbStats);
  assert.ok(medPct > 25 && medPct < 75);

  // Matching tier codes: null when unfiltered, spotlights hover alone, unions hover with locked tiers
  assert.equal(getMatchingTierCodes(pdrbTiers, [], null), null);
  const hoverOnlyTier0 = getMatchingTierCodes(pdrbTiers, [], 0);
  assert.ok(hoverOnlyTier0 && !hoverOnlyTier0.has('3100') && hoverOnlyTier0.size === pdrbTiers[0].count);
  const topLocked = getMatchingTierCodes(pdrbTiers, [4], null);
  assert.ok(topLocked && topLocked.has('3100'));
  const lockedPlusHover = getMatchingTierCodes(pdrbTiers, [4], 0);
  assert.ok(
    lockedPlusHover &&
      lockedPlusHover.has('3100') &&
      lockedPlusHover.size === pdrbTiers[4].count + pdrbTiers[0].count,
  );

  // 2. IPM regencies (514) & Kemiskinan lower-is-better labels
  const ipmInd = getIndicator('ipm');
  const ipmStats = computeRegionStats(REGENCIES_DATA, 'ipm', 2030);
  const ipmTiers = buildLegendScale(REGENCIES_DATA, 'ipm', 2030, ipmInd.polarity, ipmStats);
  assert.equal(
    ipmTiers.reduce((sum, t) => sum + t.count, 0),
    514,
  );

  const povInd = getIndicator('kemiskinan');
  const povStats = computeRegionStats(PROVINCES_DATA, 'kemiskinan', 2025);
  const povTiers = buildLegendScale(
    PROVINCES_DATA,
    'kemiskinan',
    2025,
    povInd.polarity,
    povStats,
  );
  assert.equal(povTiers[0].label, 'Sangat Baik');
  assert.equal(povTiers[4].label, 'Kritis');
});
