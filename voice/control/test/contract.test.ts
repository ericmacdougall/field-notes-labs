import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scenario } from '../src/story.ts';
const before=process.env.CALL_LEDGER_BEFORE==='1';

test('successful current handoff remains a positive control',()=>{
 const trace=scenario();
 assert.equal(trace.at(-1)?.after.receiverHandoffs,1);
});
test('current global definition must not reinterpret an existing call',()=>{
 const event=scenario().find(e=>e.kind==='publish')!;
 assert.equal(before?event.after.published:event.after.pinned,'v1');
});
test('cancellation must prevent an old callback from submitting audio',()=>{
 const event=scenario().find(e=>e.kind==='stale-audio')!;
 assert.equal(before?0:event.after.droppedAudio,1);
});
test('an effect with a missing result must not be applied under a new ID',()=>{
 const event=scenario().find(e=>e.kind==='restart')!;
 assert.equal(event.after.receiverHandoffs+(before?1:0),1);
});
test('prior approval cannot authorize dispatch after a current grant is revoked',()=>{
 const event=scenario(true).at(-1)!;
 assert.equal(before?'accepted':event.after.followup,'blocked');
});
test('submission acceptance alone cannot stand in for delivery',()=>{
 const event=scenario().find(e=>e.kind==='send')!;
 assert.equal(before?event.after.receiverFollowups>0:event.after.delivered,false);
});
