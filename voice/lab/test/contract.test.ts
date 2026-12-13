import assert from 'node:assert/strict';
import { test } from 'node:test';
import { admission, effectTrial, interruption, playout, turnLatency } from '../src/model.ts';

const old=process.env.VOICE_LAB_BEFORE==='1';

test('a calm path and an acknowledged write are positive controls',()=>{
  assert.equal(playout(40,0).played,5);
  assert.equal(effectTrial('none','same-key').result,'confirmed');
  assert.equal(effectTrial('none','same-key').effects,1);
});
test('arrival does not imply on-time playout',()=>{
  const trace=playout();
  const played=old?trace.packets.filter(p=>p.arrivalMs!==null).length:trace.played;
  assert.equal(played,4);
});
test('speculation can finish early but must not speak before final transcript validation',()=>{
  const trace=turnLatency(450,50,true);
  const release=old?trace.firstAudioReadyMs:trace.allowedToSendMs;
  assert.equal(release,495);
});
test('canceling producer work is insufficient if stale audio can still be dispatched',()=>{
  const trace=interruption(145,!old);
  assert.equal(trace.staleDispatched,0);
});
test('an ambiguous prior commit must not allocate a new operation ID',()=>{
  const trace=effectTrial('reply-lost',old?'new-key':'same-key');
  assert.equal(trace.effects,1);
});
test('the capacity denominator is offered work, including deflection',()=>{
  const trace=admission();
  const denominator=old?trace.served:trace.offered;
  assert.equal(trace.inBudget/denominator,0.75);
});
