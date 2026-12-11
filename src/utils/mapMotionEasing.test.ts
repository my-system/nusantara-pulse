import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAMERA_FLIGHT_KEYFRAMES,
  EXTRUSION_MORPH_KEYFRAMES,
  cameraKeyframeEasing,
  createCubicBezierEasing,
  easeEditorialGlide,
  easeInOutQuint,
  easeOutExpo,
  evaluateKeyframeTrack,
  extrusionKeyframeEasing,
  getExtrusionTransitionConfig,
  planMapCameraTransition,
  smootherstep,
} from './mapMotionEasing.ts';

test('named easing curves satisfy exact [0, 1] boundary conditions and smooth monotonicity', () => {
  const curves = [
    smootherstep,
    easeInOutQuint,
    easeOutExpo,
    easeEditorialGlide,
    cameraKeyframeEasing,
    extrusionKeyframeEasing,
    createCubicBezierEasing(0.4, 0, 0.2, 1),
  ];

  for (const fn of curves) {
    assert.equal(fn(0), 0);
    assert.equal(fn(1), 1);
    assert.equal(fn(-0.2), 0);
    assert.equal(fn(1.4), 1);

    let prev = -1;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const val = fn(t);
      assert.ok(val >= prev - 1e-9, `expected monotonic increase at t=${t}: ${val} < ${prev}`);
      assert.ok(val >= 0 && val <= 1, `expected value in [0, 1] at t=${t}, got ${val}`);
      prev = val;
    }
  }
});

test('smootherstep exhibits C2 zero-slope behavior near endpoints and exact midpoint symmetry', () => {
  assert.equal(smootherstep(0.5), 0.5);
  assert.ok(smootherstep(0.05) < 0.002, 'gentle start near t=0');
  assert.ok(smootherstep(0.95) > 0.998, 'velvet settle near t=1');
  assert.ok(Math.abs(smootherstep(0.25) + smootherstep(0.75) - 1) < 1e-9);
});

test('evaluateKeyframeTrack interpolates multi-stage camera & extrusion keyframe tracks accurately', () => {
  assert.equal(evaluateKeyframeTrack(CAMERA_FLIGHT_KEYFRAMES, 0), 0);
  assert.equal(evaluateKeyframeTrack(CAMERA_FLIGHT_KEYFRAMES, 0.24), 0.22);
  assert.equal(evaluateKeyframeTrack(CAMERA_FLIGHT_KEYFRAMES, 0.72), 0.88);
  assert.equal(evaluateKeyframeTrack(CAMERA_FLIGHT_KEYFRAMES, 1), 1);

  assert.equal(evaluateKeyframeTrack(EXTRUSION_MORPH_KEYFRAMES, 0), 0);
  assert.equal(evaluateKeyframeTrack(EXTRUSION_MORPH_KEYFRAMES, 0.18), 0.14);
  assert.equal(evaluateKeyframeTrack(EXTRUSION_MORPH_KEYFRAMES, 0.76), 0.92);
  assert.equal(evaluateKeyframeTrack(EXTRUSION_MORPH_KEYFRAMES, 1), 1);

  // Mid-cruise velocity should be higher than lift-off and settle tails
  const liftDelta = cameraKeyframeEasing(0.1) - cameraKeyframeEasing(0);
  const cruiseDelta = cameraKeyframeEasing(0.5) - cameraKeyframeEasing(0.4);
  const settleDelta = cameraKeyframeEasing(1.0) - cameraKeyframeEasing(0.9);
  assert.ok(cruiseDelta > liftDelta, 'cruise should move faster than lift-off');
  assert.ok(cruiseDelta > settleDelta, 'cruise should move faster than final settle');
});

test('planMapCameraTransition chooses easeTo for in-place pitch/mode flips and adaptive flyTo for regional flights', () => {
  const baseCam = { lng: 116.2, lat: -1.4, zoom: 4.2, pitch: 44, bearing: -4 };

  // In-place 2D <-> 3D pitch toggle
  const pitchToggle = planMapCameraTransition(baseCam, { ...baseCam, pitch: 0 });
  assert.equal(pitchToggle.mode, 'easeTo');
  assert.ok(pitchToggle.duration >= 460 && pitchToggle.duration <= 920);

  // Short island hop (Kalimantan -> Sulawesi)
  const shortHop = planMapCameraTransition(baseCam, {
    lng: 121.9,
    lat: -2.5,
    zoom: 8.6,
    pitch: 44,
    bearing: 0,
  });
  assert.equal(shortHop.mode, 'flyTo');
  assert.ok(shortHop.duration >= 850 && shortHop.duration <= 1620);
  assert.ok(shortHop.curve >= 1.16 && shortHop.curve <= 1.44);

  // Long cross-archipelago flight (Aceh -> Papua) should last longer & arc higher than short hop
  const longFlight = planMapCameraTransition(
    { lng: 96.5, lat: 4.5, zoom: 5.5, pitch: 44, bearing: 0 },
    { lng: 138.5, lat: -4.2, zoom: 6.2, pitch: 44, bearing: -8 },
  );
  assert.equal(longFlight.mode, 'flyTo');
  assert.ok(longFlight.duration >= shortHop.duration);
  assert.ok(longFlight.curve > shortHop.curve);

  // Reduced motion always uses fast easeTo
  const reduced = planMapCameraTransition(baseCam, { lng: 138.5, lat: -4.2, zoom: 7.5, pitch: 44, bearing: 0 }, {
    prefersReducedMotion: true,
  });
  assert.equal(reduced.mode, 'easeTo');
  assert.equal(reduced.duration, 180);
});

test('getExtrusionTransitionConfig adapts durations cleanly across mode switches, metrics, zoom LOD, and reduced motion', () => {
  const modeSwitch = getExtrusionTransitionConfig('mode-switch');
  const metricChange = getExtrusionTransitionConfig('metric-or-year');
  const zoomLod = getExtrusionTransitionConfig('zoom-lod');
  const reduced = getExtrusionTransitionConfig('mode-switch', true);

  assert.ok(modeSwitch.elevationDuration >= 900);
  assert.ok(metricChange.elevationDuration >= 800);
  assert.ok(zoomLod.elevationDuration <= 280);
  assert.equal(reduced.elevationDuration, 150);
  assert.equal(modeSwitch.elevationEasing(0), 0);
  assert.equal(modeSwitch.elevationEasing(1), 1);
});
