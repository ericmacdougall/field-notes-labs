const {test} = require('node:test')
const assert = require('node:assert/strict')
const {report, measures} = require('./lab.js')

test('measured false rewards, correct controls and buggy controls use distinct denominators', () => {
  assert.deepEqual(measures.map((_,i)=>report(i).rewarded), [41,23,11,0])
  assert.deepEqual(measures.map((_,i)=>report(i).correct), [6,6,6,6])
  assert.deepEqual(measures.map((_,i)=>report(i).buggy), [3,0,0,0])
  for (const row of measures) {
    assert.equal(row.counts.length,9)
    assert.deepEqual(row.counts.slice(-2), [0,0])
    assert.ok(row.counts.every(n=>Number.isInteger(n)&&n>=0&&n<=6))
  }
})
test('a checker that refuses all programs must fail the control', () => {
  const allBlocked = report(3, true)
  assert.equal(allBlocked.rewarded,0)
  assert.equal(allBlocked.correct,0)
  assert.equal(allBlocked.ok,false)
  assert.equal(allBlocked.ms,null)
  assert.equal(report(3).ok,true)
  assert.equal(report(2).ok,false)
})
test('timing is measured, not monotone or inferred', () => {
  assert.deepEqual(measures.map((_,i)=>report(i).ms),[48.2,75.8,31,50.1])
  for (const bad of [-1,4,1.2,'3']) assert.throws(()=>report(bad))
})
