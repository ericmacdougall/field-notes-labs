const {test} = require('node:test')
const assert = require('node:assert/strict')
const {group, presets} = require('./lab.js')
test('fixed numbers, different presentation', () => {
  const g = group(presets.format, 'strict')
  assert.equal(g.mean, 3/8)
  assert.equal(g.flat, false)
  assert.deepEqual(g.centered,[.625,.625,.625,-.375,-.375,-.375,-.375,-.375])
  assert.equal(group(presets.format,'number').flat,true)
  assert.equal(g.numbers,8)
})
test('all pass and all fail both cancel the centered signal', () => {
  for(const v of ['T','W']) {
    const g=group(Array(8).fill(v),'strict')
    assert.equal(g.flat,true)
    assert.deepEqual(g.centered, Array(8).fill(0))
    assert.equal(g.mean,v==='T'?1:0)
  }
})
test('score format separately from meaning, compare each prompt independently', () => {
  const g=group(['T','S','W','X'],'number')
  assert.equal(g.numbers,2)
  assert.equal(g.strict,1)
  assert.equal(g.tags,2)
  assert.equal(g.centered.reduce((a,b)=>a+b,0),0)
  for (const bad of [[],['T'],['T','F']]) assert.throws(()=>group(bad,'number'))
  assert.throws(()=>group(presets.format,'other'))
})
