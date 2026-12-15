const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../motion.js');

test('all existing trajectories are continuous and collision-free', () => {
  assert.deepEqual(DgtMotion.validate({maxStep: 5}), []);
});
test('detects an intersecting pair of rotated vehicles', () => {
  const result = DgtMotion.validate({sceneCount: 1, steps: 1, poses: () => [
    {x: 0, y: 0, a: 45}, {x: 0, y: 0, a: -45}
  ]});
  assert.equal(result.filter(issue => issue.type === 'collision').length, 2);
});
test('detects invalid poses and discontinuous movement', () => {
  const invalid = DgtMotion.validate({sceneCount: 1, steps: 1, poses: () => [{x: NaN, y: 0, a: 0}]});
  assert.ok(invalid.some(issue => issue.type === 'invalid-pose'));
  const discontinuous = DgtMotion.validate({sceneCount: 1, steps: 1, maxStep: 5, poses: (_, t) => [{x: t * 10, y: 0, a: 0}]});
  assert.ok(discontinuous.some(issue => issue.type === 'discontinuity'));
});
