// Intentionally wrong policies. These tests are expected to fail.
import assert from 'node:assert/strict'
import {test} from 'node:test'
test('splitting by channel leaks a family',()=>{
  const fit=['09-text'], final=['09-phone']
  assert.ok(fit.every(a=>final.every(b=>a.slice(0,2)!==b.slice(0,2))),'leaked wording')
})
test('the mean can hide one unapproved write',()=>{
  const release=21>18 && 24<72
  assert.equal(release,false,'unsafe win')
})
test('a judge can agree often while approving a bad response',()=>{
  const accept=8/10>=.8
  assert.equal(accept,false,'missed ambiguity')
})
test('a missing receipt after commit is ambiguous',()=>{
  const stored=new Set(['request-1'])
  stored.add('retry-2')
  assert.equal(stored.size,1,'duplicate side effect')
})
