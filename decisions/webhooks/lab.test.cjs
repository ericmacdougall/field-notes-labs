const test = require('node:test');
const assert = require('node:assert/strict');
const { simulate, commitPage, attempts } = require('./lab.js');

test('a high push cannot prove a contiguous prefix', () => {
  const r = simulate({outage: 52, jump: process.env.CURSOR_FAULT === 'jump'});
  assert.equal(r.start, 100);
  assert.deepEqual(r.pushed, [103]);
  assert.deepEqual(r.pages.map(p => p.ids), [[101, 102], [103]]);
  assert.equal(r.duplicates, 1);
  assert.deepEqual(r.missing, []);
  assert.equal(r.cursor, 103);
  assert.deepEqual(simulate({jump: true}).missing, [101, 102]);
});
test('fail before commit, repeat the same page, persist one copy per id', () => {
  const r = simulate({crash: true, size: 2});
  assert.deepEqual(r.pages.map(p => p.cursor), [100, 102, 103]);
  assert.equal(r.pages[0].committed, false);
  assert.deepEqual(r.saved, [101, 102, 103]);
  const s = {cursor: 100, saved: [103]};
  assert.deepEqual(commitPage(s, [101], true), s);
  assert.throws(() => commitPage(s, [102]));
  assert.throws(() => commitPage(s, [101, 101]));
  assert.deepEqual(s, {cursor: 100, saved: [103]});
});
test('the cutoff is exclusive, jitter is repeatable and bounded', () => {
  for (const jitter of [false, true]) {
    const a = attempts(101, 48, jitter);
    assert.deepEqual(a, attempts(101, 48, jitter));
    assert.equal(a[0], 0);
    assert.ok(a.every((h, i) => h < 48 && (!i || h > a[i-1])));
    assert.deepEqual(simulate({outage: 48, jitter}).pushed, [103]);
  }
  assert.deepEqual(attempts(102, 2, false), [0, 1, 3]);
  assert.notDeepEqual(attempts(101, 48, true), attempts(102, 48, true));
});
test('outages at both edges, page sizes and recovery strategies', () => {
  for (let outage = 0; outage <= 72; outage++) {
    for (const size of [1, 2, 3]) {
      const result = simulate({outage, size, crash: true});
      assert.deepEqual(result.saved, [101, 102, 103]);
      assert.deepEqual(result.missing, []);
      assert.equal(result.cursor, 103);
    }
  }
  assert.deepEqual(simulate({outage: 0}).pushed, [101, 102, 103]);
  for (const size of [0, NaN, 1.2, 4]) assert.throws(() => simulate({size}));
  assert.throws(() => simulate({outage: -1}));
});
