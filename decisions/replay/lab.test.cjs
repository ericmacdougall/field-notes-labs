const test = require('node:test');
const assert = require('node:assert/strict');
const { entries, replay, compare } = require('./lab.js');

test('only the photo changes value under the new rule', () => {
  const {old, next} = compare({count: 4});
  assert.deepEqual(old.points, {Ari: 6, Bo: 5});
  assert.deepEqual(next.points, {Ari: 6, Bo: 7});
  assert.equal(old.lead, 'Ari');
  assert.equal(next.lead, 'Bo');
  assert.equal(compare({weight: 6}).next.lead, 'Tie');
});
test('ignore a repeated photo, count an eligible late label, exclude the boundary', () => {
  const result = compare({count: 5, double: process.env.SCORE_FAULT === 'double'});
  assert.equal(result.live.points.Bo, 7);
  assert.equal(result.live.duplicates, 1);
  assert.deepEqual(compare({count: 6}).next.points, {Ari: 8, Bo: 7});
  assert.deepEqual(compare({count: 7}).next.points, {Ari: 8, Bo: 7});
  assert.equal(compare({count: 7}).next.excluded, 1);
  assert.equal(compare({count: 6}).review, true);
  assert.equal(compare({count: 4}).review, false);
});
test('an intentionally broken projector diverges only after the duplicate arrives', () => {
  assert.equal(compare({count: 4, double: true}).drift, false);
  const broken = compare({count: 6, double: true});
  assert.equal(broken.live.points.Bo, 14);
  assert.equal(broken.drift, true);
  assert.equal(broken.next.points.Bo, 7);
});
test('reject conflicting payloads, unknown actions and invalid controls', () => {
  assert.throws(() => replay([entries[0], {...entries[0], user: 'Bo'}], 5));
  assert.throws(() => replay([{...entries[0], action: 'mystery'}], 5));
  assert.throws(() => compare({count: 8}));
  assert.throws(() => compare({weight: NaN}));
  assert.equal(compare({count: 0}).next.lead, 'Tie');
});

test('first four records follow the film, with Bo’s photo last', () => {
  assert.deepEqual(require('./lab.js').entries.slice(0,4).map(e=>e.id), ['L1', 'L2', 'L3', 'P1']);
});
