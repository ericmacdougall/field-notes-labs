import assert from 'node:assert/strict';
import { test } from 'node:test';
import { admission, effectTrial, interruption, playout, turnLatency } from '../src/model.ts';

test('playout deadlines turn an out-of-order arrival into a late frame',()=>{
  const x=playout();
  assert.deepEqual(x.arrivalOrder,[1,2,4,3,5]);
  assert.equal(x.firstPlayoutMs,78);
  assert.equal(x.played,4);
  assert.equal(x.packets[2].arrivalMs,121);
  assert.equal(x.packets[2].dueMs,118);
  assert.deepEqual(x.packets.map(p=>p.timestamp),[0,960,1920,2880,3840]);
  assert.equal(playout(43).packets[2].state,'played');
  assert.equal(playout(42).packets[2].state,'late');
  assert.equal(playout(60).played,5);
  assert.equal(playout(60,39,true).missing,1);
  assert.equal(playout(60,39,true).late,0);
  assert.equal(x.jitterMs,playout(60).jitterMs);
  assert.equal(x.jitterMs.toFixed(2),'3.53');
});

test('serial and overlapping latency honor the final transcript release gate',()=>{
  assert.equal(turnLatency().audibleMs,580);
  const match=turnLatency(240,170,true);
  assert.equal(match.finalAsrMs,285);
  assert.equal(match.firstAudioReadyMs,325);
  assert.equal(match.audibleMs,375);
  const gated=turnLatency(450,50,true);
  assert.equal(gated.firstAudioReadyMs,205);
  assert.equal(gated.allowedToSendMs,495);
  assert.equal(gated.audibleMs,545);
  const changed=turnLatency(240,170,true,false);
  assert.equal(changed.audibleMs,580);
  assert.deepEqual(changed.discarded,{startMs:80,endMs:285,firstTextBeforeCancel:true});
});

test('interrupts fence stale arrivals and scheduled frames without erasing in-flight audio',()=>{
  const x=interruption();
  assert.equal(x.callerMs,130);
  assert.equal(x.tailAfterDetectMs,15);
  assert.equal(x.tailAfterCallerMs,30);
  assert.deepEqual(x.frames.map(f=>f.state),['played','played','late-stale','flushed','played']);
  assert.equal(interruption(160).frames[2].state,'flushed');
  assert.equal(interruption(145,false).tailAfterDetectMs,95);
});

test('request loss and reply loss are different evidence about the same intended effect',()=>{
  assert.equal(effectTrial('reply-lost','new-key').effects,2);
  assert.equal(effectTrial('reply-lost','same-key').effects,1);
  assert.equal(effectTrial('reply-lost','same-key').events.at(-1)?.label,'Record receipt-1; no second write');
  assert.equal(effectTrial('request-lost','same-key').events.at(-1)?.label,'Apply once and confirm receipt-1');
  assert.equal(effectTrial('request-lost','hold').effects,0);
  assert.equal(effectTrial('reply-lost','hold').result,'unknown');
  assert.equal(effectTrial('none','new-key').effects,1);
});

test('admission does not erase refused or late work from the offered denominator',()=>{
  const unbounded=admission(8,3,4000,false);
  const bounded=admission();
  assert.deepEqual([unbounded.offered,unbounded.served,unbounded.inBudget,unbounded.misses,unbounded.p95ServedWaitMs],
    [8,8,6,2,6000]);
  assert.deepEqual([bounded.offered,bounded.served,bounded.inBudget,bounded.deflected,bounded.p95ServedWaitMs],
    [8,6,6,2,3000]);
  assert.deepEqual(bounded.requests.map(r=>r.startMs),[0,0,0,3000,3000,3000,null,null]);
  assert.equal(admission(8,3,6000).inBudget,8,'a start exactly at budget meets it');
  assert.equal(admission(8,3,4000,true,750).deflected,0);
  assert.equal(admission(4,1,0).inBudget,1);
});

test('reject invalid controls rather than generating misleading measurements',()=>{
  assert.throws(()=>playout(NaN),RangeError);
  assert.throws(()=>admission(8,0),RangeError);
  assert.throws(()=>interruption(3.14),RangeError);
  assert.throws(()=>turnLatency(-40),RangeError);
});
