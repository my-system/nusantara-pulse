import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProceduralProvincesGeo,
  buildProceduralRegenciesGeo,
  getRecordsByLevel,
} from '../data/indonesiaGeo.ts';
import { getIndicator } from '../data/indicators.ts';
import { computeRegionStats } from '../engine/analyticsEngine.ts';
import {
  buildDrapedGeoJson,
  computeFeaturesBounds,
  computeGeographicLodBlend,
  filterScopeRegencyGeo,
  getGeographicLodTier,
  rgbaToHex,
} from './geographicLod.ts';

test('getGeographicLodTier classifies all 4 semantic zoom boundaries accurately', () => {
  assert.equal(getGeographicLodTier(4.2), 'macro');
  assert.equal(getGeographicLodTier(5.49), 'macro');
  assert.equal(getGeographicLodTier(5.5), 'regional');
  assert.equal(getGeographicLodTier(5.8), 'regional');
  assert.equal(getGeographicLodTier(7.49), 'regional');
  assert.equal(getGeographicLodTier(7.5), 'local');
  assert.equal(getGeographicLodTier(8.2), 'local');
  assert.equal(getGeographicLodTier(9.99), 'local');
  assert.equal(getGeographicLodTier(10.0), 'micro');
  assert.equal(getGeographicLodTier(11.2), 'micro');
});

test('computeGeographicLodBlend locks minimal mode and cross-fades auto & terrain smoothly', () => {
  const minimalClose = computeGeographicLodBlend(10.5, 'minimal');
  assert.equal(minimalClose.tier, 'macro');
  assert.equal(minimalClose.isGeographicActive, false);
  assert.equal(minimalClose.extrusionScale, 1);
  assert.equal(minimalClose.deckFillAlpha, 244);
  assert.equal(minimalClose.drapedFillOpacity, 0);
  assert.equal(minimalClose.shouldRevealRegencies, false);
  assert.equal(minimalClose.hillshadeVisibility, 0);

  const autoMacro = computeGeographicLodBlend(4.2, 'auto');
  assert.equal(autoMacro.tier, 'macro');
  assert.equal(autoMacro.extrusionScale, 1);
  assert.equal(autoMacro.deckPolygonOpacity, 1);
  assert.equal(autoMacro.drapedFillOpacity, 0);
  assert.equal(autoMacro.shouldRevealRegencies, false);

  const autoMid = computeGeographicLodBlend(6.4, 'auto');
  assert.equal(autoMid.tier, 'regional');
  assert.ok(autoMid.extrusionScale > 0 && autoMid.extrusionScale < 1);
  assert.ok(autoMid.deckPolygonOpacity > 0 && autoMid.deckPolygonOpacity < 1);
  assert.ok(autoMid.drapedFillOpacity > 0.25);
  assert.equal(autoMid.shouldRevealRegencies, true);
  assert.ok(autoMid.hillshadeOpacity > 0.35);

  const autoMicro = computeGeographicLodBlend(10.5, 'auto');
  assert.equal(autoMicro.tier, 'micro');
  assert.equal(autoMicro.extrusionScale, 0);
  assert.equal(autoMicro.deckPolygonOpacity, 0);
  assert.equal(autoMicro.drapedFillOpacity, 0.1);

  const terrainMid = computeGeographicLodBlend(6.6, 'terrain');
  assert.ok(terrainMid.hillshadeOpacity > autoMid.hillshadeOpacity);
  assert.equal(terrainMid.deckPolygonOpacity, 0);
});

test('filterScopeRegencyGeo isolates Morowali (7206) & Sulawesi regencies cleanly', () => {
  const regGeo = buildProceduralRegenciesGeo();
  const scoped = filterScopeRegencyGeo(regGeo, {
    selectedCode: '7206',
    provinceCode: '7200',
    islandGroup: 'Sulawesi',
  });

  assert.ok(scoped.features.length > 0 && scoped.features.length < regGeo.features.length);
  assert.ok(scoped.features.some((f) => f.properties.bpsCode === '7206'));
  assert.ok(scoped.features.every((f) => f.properties.islandGroup === 'Sulawesi'));
});

test('computeFeaturesBounds computes valid Nusantara-clamped bounding boxes', () => {
  const provGeo = buildProceduralProvincesGeo();
  const sulteng = provGeo.features.find((f) => f.properties.bpsCode === '7200');
  assert.ok(sulteng);

  const bounds = computeFeaturesBounds([sulteng]);
  assert.ok(bounds !== null);
  const [[minLng, minLat], [maxLng, maxLat]] = bounds;
  assert.ok(minLng >= 92 && maxLng <= 145);
  assert.ok(minLat >= -13 && maxLat <= 9);
  assert.ok(maxLng > minLng && maxLat > minLat);
  assert.equal(computeFeaturesBounds([]), null);
});

test('buildDrapedGeoJson applies Regional Focus Lens dimming and hex colors deterministically', () => {
  const provGeo = buildProceduralProvincesGeo();
  const records = getRecordsByLevel('province');
  const recordMap = new Map(records.map((r) => [r.bpsCode, r]));
  const pInd = getIndicator('pdrb_per_kapita');
  const sInd = getIndicator('konektivitas');
  const pStats = computeRegionStats(records, 'pdrb_per_kapita', 2025);
  const sStats = computeRegionStats(records, 'konektivitas', 2025);

  const draped = buildDrapedGeoJson(provGeo, {
    records: recordMap,
    vizMode: 'extrusion',
    colorScaleMode: 'standard',
    activeYear: 2025,
    primaryMetricId: 'pdrb_per_kapita',
    secondaryMetricId: 'konektivitas',
    primaryIndicator: pInd,
    secondaryIndicator: sInd,
    primaryStats: pStats,
    secondaryStats: sStats,
    selectedRegionCode: '7200',
    focusedIslandGroup: 'Sulawesi',
  });

  assert.equal(draped.features.length, provGeo.features.length);
  const sulteng = draped.features.find((f) => f.properties.bpsCode === '7200');
  const sulsel = draped.features.find((f) => f.properties.bpsCode === '7300');
  const aceh = draped.features.find((f) => f.properties.bpsCode === '1100');

  assert.equal(sulteng?.properties.isSelected, true);
  assert.equal(sulteng?.properties.scopeAlpha, 1.0);
  assert.equal(sulteng?.properties.fillHex, rgbaToHex([184, 101, 43, 255]));
  assert.equal(sulsel?.properties.isFocusedScope, true);
  assert.equal(sulsel?.properties.scopeAlpha, 0.85);
  assert.equal(aceh?.properties.isFocusedScope, false);
  assert.equal(aceh?.properties.scopeAlpha, 0.25);
});
