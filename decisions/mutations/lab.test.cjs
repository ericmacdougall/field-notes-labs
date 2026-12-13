const test = require('node:test');
const assert = require('node:assert/strict');
const { runLease, matrix, cases, mutations } = require('./lab.js');
const check = (...ticks) => runLease(ticks.map(tick => ({tick, token: 8})), process.env.LEASE_FAULT || 'none');

test('the deadline is exclusive, even after the wall clock is corrected', () => {
  assert.deepEqual(check(95, 105, 97), [true, false, false]);
  assert.deepEqual(check(99, 100, 99), [true, false, false]);
  assert.deepEqual(check(90, 85), [true, true]);
});
test('a stale worker loses its right to commit even before expiry', () => {
  assert.deepEqual(runLease([{tick: 95, token: 7}, {tick: 95, token: 8}]), [false, true]);
});
test('unknown variants, invalid time, tokens or unnamed tests fail visibly', () => {
  assert.throws(() => runLease([], 'other'));
  assert.throws(() => runLease([{tick: NaN, token: 8}]));
  assert.throws(() => runLease([{tick: 97, token: '8'}]));
  assert.throws(() => matrix(['what']));
});
test('new checks kill distinct mutants on the known cases', () => {
  assert.equal(matrix(['fresh']).killed, 0);
  assert.equal(matrix(['fresh', 'expired']).killed, 1);
  assert.equal(matrix(['fresh', 'expired', 'rollback']).killed, 2);
  assert.equal(matrix(['fresh', 'expired', 'rollback', 'edge']).killed, 3);
  const all = matrix(Object.keys(cases));
  assert.equal(all.killed, 4);
  assert.equal(Object.keys(mutations).length, 4);
  assert.ok(all.base);
  assert.equal(matrix([]).base, false);
  assert.equal(matrix([]).killed, 0);
});
