const {test} = require('node:test')
const assert = require('node:assert/strict')
const {score, expected} = require('./lab.js')
test('count all groups on the 10-answer example and compare with replacement',()=>{
  const r=score(10,3,5)
  assert.equal(r.total,252)
  assert.equal(r.misses,21)
  assert.ok(Math.abs(r.estimate-11/12)<1e-12)
  assert.ok(Math.abs(r.shortcut-.83193)<1e-12)
})
test('brute force subsets give same miss counts for every setting up to eight',()=>{
  for(let n=1;n<=8;n++) for(let c=0;c<=n;c++) for(let k=1;k<=n;k++){
    const groups = Array.from({length:2**n},(_,i)=>i).filter(i=>i.toString(2).replace(/0/g,'').length===k)
    const r=score(n,c,k)
    assert.equal(r.total,groups.length)
    assert.equal(r.misses,groups.filter(i=>(i&(2**c-1))===0).length)
    if(k===1)assert.ok(Math.abs(r.estimate-r.shortcut)<1e-12)
  }
})
test('weigh every possible observed count under a known success rate',()=>{
  const e=expected(8,8,.05)
  assert.ok(Math.abs(e.counting-e.truth)<1e-12)
  assert.ok(Math.abs(e.shortcut-.235)<.002)
  assert.equal(expected(8,8,1).truth,1)
  assert.equal(expected(8,8,0).truth,0)
})
test('refuse invalid or oversized counts and probability',()=>{
  for(const arr of [[1,2,1],[0,0,0],[3,1,4],[3,-1,1],[1,1,0],[21,3,4],[3,1.5,2]])assert.throws(()=>score(...arr))
  assert.throws(()=>expected(8,8,NaN))
})
