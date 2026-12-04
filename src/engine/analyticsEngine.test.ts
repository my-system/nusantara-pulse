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
import {
  NO_DATA_RGBA,
  getBivariateCellRgba,
  valueToDivergingRatio,
  valueToPerceptualRatio,
  valueToRgba,
} from '../utils/colorScales';
import { buildExtrusionGeo } from '../utils/geoVisuals';
import { bpsToKemendagriCode } from '../utils/kemendagriCodes';
import {
  SHOWCASE_CHAPTER_MARKERS,
  SHOWCASE_CUES,
  SHOWCASE_DURATION_SEC,
  SHOWCASE_SUBTITLES,
  formatTimecode,
  getActiveShowcaseCue,
  getActiveSubtitle,
  getAdjacentChapterTime,
} from '../data/showcaseTimeline';
import {
  LEGEND_TIER_COUNT,
  buildBivariateMatrix,
  buildLegendScale,
  getMatchingBivariateCodes,
  getMatchingTierCodes,
  getMedianPercent,
  getRegionLegendMarker,
} from '../utils/legendHelpers';
import {
  buildRegionTooltipTelemetry,
  computeTooltipPosition,
  selectSnapshotMetricIds,
} from '../utils/tooltipHelpers';
import {
  ARCHIPELAGO_CENTER,
  IDLE_AUTO_ROTATE_DELAY_MS,
  computeIdleOrbitFrame,
  normalizeBearing,
  shouldAutoRotateRun,
  type AutoRotateEligibility,
} from '../utils/cameraOrbit';
import {
  buildCompareUrl,
  buildExplorerUrl,
  parseCompareCodes,
  parseExplorerSearchParams,
} from '../utils/urlState';
import {
  buildRegionalDossier,
  findStatisticalPeers,
} from './peerMatcher';
import {
  computeEmpiricalElasticities,
  simulatePolicyScenario,
} from './simulationEngine';
import {
  SHOWCASE_CAMERA_KEYFRAMES,
  blendCameraStates,
  buildFlowArcPhotons,
  computeRadarPulseRing,
  getChapterProgress,
  interpolateShowcaseCamera,
  sampleArcPoint,
} from '../utils/showcaseDirectorMath';
import {
  classifyQuadrants,
  computeCorrelation,
  computeHistogram,
  computeRegionStats,
  generateAutoInsight,
  getRegionRanking,
  normalizePerceptualScore,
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

test('color scales handle NaN as No-Data slate, center Diverging on median, and build complete 3x3 Bivariate matrix', () => {
  const pdrbStats = computeRegionStats(PROVINCES_DATA, 'pdrb_per_kapita', 2025);
  const ipmStats = computeRegionStats(PROVINCES_DATA, 'ipm', 2025);

  // NaN MUST NEVER map to cyan median — must return NO_DATA_RGBA RGB channels
  assert.ok(Number.isNaN(valueToPerceptualRatio(Number.NaN, pdrbStats)));
  assert.ok(Number.isNaN(valueToDivergingRatio(Number.NaN, pdrbStats)));
  const nanColor = valueToRgba(
    Number.NaN,
    pdrbStats.min,
    pdrbStats.max,
    'higher-is-better',
    240,
    pdrbStats,
    'standard',
  );
  assert.deepEqual(nanColor.slice(0, 3), NO_DATA_RGBA.slice(0, 3));

  // Diverging centers strictly at 0.5 on national median
  assert.equal(valueToDivergingRatio(pdrbStats.median, pdrbStats), 0.5);
  assert.ok(valueToDivergingRatio(pdrbStats.max, pdrbStats) > 0.85);
  assert.ok(valueToDivergingRatio(pdrbStats.min, pdrbStats) < 0.35);

  // Bivariate 3x3 paradox cell [high, low] is distinct coral-rose, and 9 cells partition 100% of records
  const paradoxRgba = getBivariateCellRgba(0.92, 0.1, 'higher-is-better', 240);
  assert.ok(paradoxRgba[0] > 200 && paradoxRgba[1] < 120);

  const cells = buildBivariateMatrix(
    PROVINCES_DATA,
    'pdrb_per_kapita',
    'ipm',
    2025,
    pdrbStats,
    ipmStats,
    'higher-is-better',
  );
  assert.equal(cells.length, 9);
  assert.equal(
    cells.reduce((sum, c) => sum + c.count, 0),
    38,
  );
  const topLeaderCodes = getMatchingBivariateCodes(cells, ['2-2'], null);
  assert.ok(topLeaderCodes && topLeaderCodes.has('3100'));
});

test('Kemendagri harmonization, province Auto-Insight intra-island rank, perceptual radar score, and Showcase chapter stepping', () => {
  // Kemendagri harmonization (provinces + 4 DOB Papua + DKI regencies)
  assert.equal(bpsToKemendagriCode('3100'), '31');
  assert.equal(bpsToKemendagriCode('9300'), '93');
  assert.equal(bpsToKemendagriCode('9600'), '96');
  assert.equal(bpsToKemendagriCode('3171'), '31.71');
  assert.equal(bpsToKemendagriCode('7271'), '72.71');

  // Province-level Auto-Insight must NEVER print "#1 dari 1" and must cite intra-island benchmark
  const dki = PROVINCES_DATA.find((p) => p.bpsCode === '3100')!;
  const pdrbInd = getIndicator('pdrb_per_kapita');
  const pdrbStats = computeRegionStats(PROVINCES_DATA, 'pdrb_per_kapita', 2025);
  const dkiRank = getRegionRanking(
    PROVINCES_DATA,
    '3100',
    'pdrb_per_kapita',
    2025,
    pdrbInd.polarity,
  )!;
  assert.equal(dkiRank.islandTotal, 6);
  const dkiInsight = generateAutoInsight(
    dki,
    pdrbStats,
    dkiRank,
    pdrbInd,
    PROVINCES_DATA,
    2025,
  );
  assert.ok(!dkiInsight.includes('dari 1 '), `Unexpected degenerate rank in: ${dkiInsight}`);
  assert.ok(dkiInsight.includes('Jawa'));

  // Outlier-resistant perceptual radar score keeps median province well above 30/100 despite DKI Jakarta outlier
  const medRadarScore = normalizePerceptualScore(
    pdrbStats.median,
    pdrbStats,
    'higher-is-better',
  );
  assert.ok(medRadarScore > 30 && medRadarScore < 75, `Got ${medRadarScore}`);

  // Showcase chapter navigation steps forward & backward monotonically
  const ch1 = SHOWCASE_CHAPTER_MARKERS[0].startSec;
  const ch2 = SHOWCASE_CHAPTER_MARKERS[1].startSec;
  assert.equal(getAdjacentChapterTime(ch1 + 0.5, 'next'), ch2);
  assert.equal(getAdjacentChapterTime(ch2 + 0.5, 'prev'), ch1);
});

test('floating tooltip helpers clamp smoothly inside viewport and compute rich PDRB/IPM region telemetry', () => {
  // Normal center cursor -> no flip
  const centerPos = computeTooltipPosition(500, 400, 1440, 810, 292, 222);
  assert.equal(centerPos.flippedX, false);
  assert.equal(centerPos.flippedY, false);
  assert.equal(centerPos.left, 518);
  assert.equal(centerPos.top, 418);

  // Near bottom-right corner -> flips cleanly inside viewport
  const edgePos = computeTooltipPosition(1380, 760, 1440, 810, 292, 222);
  assert.equal(edgePos.flippedX, true);
  assert.equal(edgePos.flippedY, true);
  assert.ok(edgePos.left + 292 <= 1440 - 12);
  assert.ok(edgePos.top + 222 <= 810 - 12);

  // Near top bar -> never overlaps TopTelemetryBar (topMargin = 66)
  const topPos = computeTooltipPosition(500, 20, 1440, 810, 292, 222);
  assert.ok(topPos.top >= 66);

  // Complementary snapshot metrics always surface IPM when PDRB is primary, and PDRB when IPM is primary
  assert.deepEqual(selectSnapshotMetricIds('pdrb_per_kapita', 'konektivitas', 'extrusion'), [
    'ipm',
    'konektivitas',
  ]);
  assert.deepEqual(selectSnapshotMetricIds('ipm', 'konektivitas', 'extrusion'), [
    'pdrb_per_kapita',
    'konektivitas',
  ]);
  assert.deepEqual(selectSnapshotMetricIds('pdrb_per_kapita', 'konektivitas', 'bivariate'), [
    'ipm',
    'kemiskinan',
  ]);

  // Full region telemetry for DKI Jakarta (3100) in 2025
  const dki = PROVINCES_DATA.find((p) => p.bpsCode === '3100')!;
  const telemetry = buildRegionTooltipTelemetry(
    dki,
    PROVINCES_DATA,
    2025,
    'pdrb_per_kapita',
    'konektivitas',
    'extrusion',
    'standard',
  );
  assert.equal(telemetry.primaryAvailable, true);
  assert.equal(telemetry.nationalRank, 1);
  assert.equal(telemetry.nationalTotal, 38);
  assert.ok((telemetry.diffVsMedianPct ?? 0) > 200);
  assert.equal(telemetry.isFavorableVsMedian, true);
  assert.ok(telemetry.barPercent >= 95);
  assert.equal(telemetry.snapshotMetrics[0].id, 'ipm');
  assert.equal(telemetry.snapshotMetrics[0].isAvailable, true);
  assert.match(telemetry.accentCss, /^rgba\(/);
});

test('auto-rotate camera orbit eligibility and smooth bounded orbital frames around Indonesia archipelago', () => {
  assert.ok(IDLE_AUTO_ROTATE_DELAY_MS >= 4000 && IDLE_AUTO_ROTATE_DELAY_MS <= 15000);

  const baseIdle: AutoRotateEligibility = {
    enabled: true,
    isIdle: true,
    isShowcaseMode: false,
    isStoryMode: false,
    isSearchOpen: false,
    isMethodologyOpen: false,
    isAnalyticsLabOpen: false,
    selectedRegionCode: null,
    isUserInteracting: false,
    isPageHidden: false,
    prefersReducedMotion: false,
  };

  assert.equal(shouldAutoRotateRun(baseIdle), true);
  assert.equal(shouldAutoRotateRun({ ...baseIdle, enabled: false }), false);
  assert.equal(shouldAutoRotateRun({ ...baseIdle, isIdle: false }), false);
  assert.equal(
    shouldAutoRotateRun({ ...baseIdle, isIdle: false, forceImmediate: true }),
    true,
  );
  assert.equal(shouldAutoRotateRun({ ...baseIdle, isUserInteracting: true }), false);
  assert.equal(shouldAutoRotateRun({ ...baseIdle, isShowcaseMode: true }), false);
  assert.equal(shouldAutoRotateRun({ ...baseIdle, isStoryMode: true }), false);
  assert.equal(shouldAutoRotateRun({ ...baseIdle, isSearchOpen: true }), false);
  assert.equal(shouldAutoRotateRun({ ...baseIdle, isMethodologyOpen: true }), false);
  assert.equal(shouldAutoRotateRun({ ...baseIdle, isAnalyticsLabOpen: true }), false);
  assert.equal(shouldAutoRotateRun({ ...baseIdle, selectedRegionCode: '3100' }), false);
  assert.equal(shouldAutoRotateRun({ ...baseIdle, isPageHidden: true }), false);
  assert.equal(shouldAutoRotateRun({ ...baseIdle, prefersReducedMotion: true }), false);
  assert.equal(
    shouldAutoRotateRun({
      ...baseIdle,
      prefersReducedMotion: true,
      forceImmediate: true,
    }),
    true,
  );

  // normalizeBearing wraps cleanly into (-180, 180]
  assert.equal(normalizeBearing(0), 0);
  assert.equal(normalizeBearing(190), -170);
  assert.equal(normalizeBearing(-190), 170);
  assert.equal(normalizeBearing(-180), 180);

  // Zero-jump start at elapsedSec = 0 matches initial origin exactly
  const origin3D = {
    lng: ARCHIPELAGO_CENTER.lng,
    lat: ARCHIPELAGO_CENTER.lat,
    bearing: -4,
    pitch: 44,
    zoom: 4.18,
  };
  const f0 = computeIdleOrbitFrame(origin3D, 0);
  assert.equal(f0.lng, origin3D.lng);
  assert.equal(f0.lat, origin3D.lat);
  assert.equal(f0.bearing, origin3D.bearing);
  assert.equal(f0.pitch, origin3D.pitch);

  // Mid-sweep frames pan smoothly around Indonesia and stay strictly within archipelago bounds
  const fMid = computeIdleOrbitFrame(origin3D, 8);
  assert.notEqual(fMid.bearing, origin3D.bearing);
  assert.notEqual(fMid.lng, origin3D.lng);
  for (let sec = 0; sec <= 60; sec += 3) {
    const f = computeIdleOrbitFrame(origin3D, sec);
    assert.ok(f.lng >= 98 && f.lng <= 136, `lng out of bounds at ${sec}s: ${f.lng}`);
    assert.ok(f.lat >= -9 && f.lat <= 4, `lat out of bounds at ${sec}s: ${f.lat}`);
    assert.ok(f.bearing >= -180 && f.bearing <= 180);
    assert.ok(f.pitch >= 34 && f.pitch <= 60, `3D pitch out of bounds: ${f.pitch}`);
  }

  // Flat 2D choropleth origin stays flat (pitch = 0) while panning gently
  const flat2D = computeIdleOrbitFrame({ ...origin3D, pitch: 0 }, 10);
  assert.equal(flat2D.pitch, 0);
});

test('showcase director math: continuous camera spline, resume blend, radar pulses, 3D arc photons, and chapter progress', () => {
  // Keyframes strictly monotonic across full duration
  for (let i = 1; i < SHOWCASE_CAMERA_KEYFRAMES.length; i++) {
    assert.ok(
      SHOWCASE_CAMERA_KEYFRAMES[i].timeSec > SHOWCASE_CAMERA_KEYFRAMES[i - 1].timeSec,
      'Showcase camera keyframes must be strictly increasing',
    );
  }

  // Camera interpolates smoothly across entire 88.3s timeline with valid bounds & live motion
  const camStart = interpolateShowcaseCamera(0);
  const camMidPapua = interpolateShowcaseCamera(22.0);
  const camMidCh4 = interpolateShowcaseCamera(53.0);
  const camEnd = interpolateShowcaseCamera(SHOWCASE_DURATION_SEC);
  assert.ok(camMidPapua.lng > 132, `Expected Papua sweep near >132E, got ${camMidPapua.lng}`);
  assert.notEqual(camStart.bearing, camMidCh4.bearing);
  assert.ok(camEnd.zoom >= 3.4 && camEnd.zoom <= 11.5);

  // Resume blend smoothly interpolates between user-explored camera and showcase spline
  const userCam = { lng: 106.8, lat: -6.2, zoom: 7.2, pitch: 52, bearing: 20 };
  const blend0 = blendCameraStates(userCam, camMidCh4, 0);
  const blendHalf = blendCameraStates(userCam, camMidCh4, 0.5);
  const blend1 = blendCameraStates(userCam, camMidCh4, 1);
  assert.equal(blend0.lng, userCam.lng);
  assert.equal(blend1.lng, camMidCh4.lng);
  assert.ok(blendHalf.lng > userCam.lng && blendHalf.lng < camMidCh4.lng);

  // Radar pulse rings expand monotonically and fade smoothly at edges
  const pulseEarly = computeRadarPulseRing(0.15, 6, 30);
  const pulseLate = computeRadarPulseRing(0.85, 6, 30);
  assert.ok(pulseLate.radius > pulseEarly.radius);
  assert.ok(pulseEarly.alpha > pulseLate.alpha);

  // 3D arc paraboloid peaks at midpoint (t = 0.5) and returns to 0 at endpoints
  const p0 = sampleArcPoint([106.84, -6.2], [119.43, -5.14], 0, 0.42);
  const pMid = sampleArcPoint([106.84, -6.2], [119.43, -5.14], 0.5, 0.42);
  const p1 = sampleArcPoint([106.84, -6.2], [119.43, -5.14], 1, 0.42);
  assert.equal(p0[2], 0);
  assert.equal(p1[2], 0);
  assert.ok(pMid[2] > 150000, `Expected high 3D arc summit altitude, got ${pMid[2]}`);

  // Flow arc photons generate 2 active photons per arc with valid RGBA colors
  const photons = buildFlowArcPhotons(CONNECTIVITY_ARCS.slice(0, 5), 2.4, 2);
  assert.equal(photons.length, 10);
  for (const ph of photons) {
    assert.ok(ph.position[2] >= 0);
    assert.ok(ph.color[3] >= 0 && ph.color[3] <= 255);
  }

  // Chapter progress & subtitle indexing advance cleanly across chapters
  const ch1 = getChapterProgress(3.0);
  const ch4 = getChapterProgress(54.0);
  assert.equal(ch1.chapterIndex, 1);
  assert.ok(ch1.chapterProgress > 0 && ch1.chapterProgress < 1);
  assert.equal(ch1.subtitleIndex, 0);
  assert.equal(ch4.chapterIndex, 4);
  assert.ok(ch4.subtitleIndex >= 7);
});

test('v2.0 urlState parses and builds explorer & compare query URLs safely', () => {
  const parsed = parseExplorerSearchParams(
    '?focus=7206&mode=bivariate&year=2030&metric=pdrb_per_kapita&secondary=ipm&level=regency&showcase=1',
  );
  assert.equal(parsed.focus, '7206');
  assert.equal(parsed.mode, 'bivariate');
  assert.equal(parsed.year, 2030);
  assert.equal(parsed.metric, 'pdrb_per_kapita');
  assert.equal(parsed.secondary, 'ipm');
  assert.equal(parsed.level, 'regency');
  assert.equal(parsed.showcase, true);

  const built = buildExplorerUrl({
    focus: '9524',
    mode: 'extrusion',
    year: 2025,
    metric: 'ipm',
    level: 'regency',
  });
  assert.ok(built.startsWith('/explorer?'));
  assert.ok(built.includes('focus=9524'));

  const codes = parseCompareCodes('?codes=7206, 3171, 7206, 9409, invalid!!, 9524');
  assert.deepEqual(codes, ['7206', '3171', '9409', '9524']);
  assert.equal(buildCompareUrl(['7206', '3171']), '/compare?codes=7206,3171');
});

test('v2.0 peerMatcher finds Z-score peers and builds complete RegionalDossier', () => {
  const peers = findStatisticalPeers(REGENCIES_DATA, '7206', undefined, 2025, 5);
  assert.equal(peers.length, 5);
  assert.ok(peers.every((p) => p.record.bpsCode !== '7206'));
  assert.ok(peers[0].similarityScore >= peers[4].similarityScore);

  const dossier = buildRegionalDossier('7206', 2025);
  assert.ok(dossier);
  assert.equal(dossier.record.bpsCode, '7206');
  assert.equal(dossier.metrics.length, INDICATORS.length);
  assert.equal(dossier.peers.length, 5);
  assert.ok(dossier.historicalSeries.ipm.years.length === AVAILABLE_YEARS.length);
  assert.equal(buildRegionalDossier('9999', 2025), null);
});

test('v2.0 simulationEngine computes empirical OLS elasticities and realistic What-If deltas', () => {
  const elasticities = computeEmpiricalElasticities(REGENCIES_DATA, 2025);
  assert.equal(elasticities.sampleSize, 514);
  assert.ok(elasticities.slopeIpmPerConnectivity > 0);
  assert.ok(elasticities.slopeIpmPerInfra > 0);

  const baseline = simulatePolicyScenario(
    REGENCIES_DATA,
    '9524',
    { connectivityPct: 0, infrastructurePct: 0, nonMigasPct: 0, disasterRiskPct: 0 },
    2025,
  );
  const boosted = simulatePolicyScenario(
    REGENCIES_DATA,
    '9524',
    { connectivityPct: 25, infrastructurePct: 25, nonMigasPct: 20, disasterRiskPct: -20 },
    2025,
  );
  assert.ok(baseline && boosted);
  assert.equal(baseline.metrics.ipm.delta, 0);
  assert.ok(boosted.metrics.ipm.after > boosted.metrics.ipm.before);
  assert.ok(boosted.metrics.kemiskinan.after <= boosted.metrics.kemiskinan.before);
  assert.ok(boosted.metrics.ipm.rankDelta >= 0);
});





