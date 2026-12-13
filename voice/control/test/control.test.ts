import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open, observeDelivery, dispatch, initialize } from '../src/ledger.ts';
import { fixture, scenario } from '../src/story.ts';
import type { Stores } from '../src/ledger.ts';

const dirs: string[]=[];
const stores: Stores[]=[];
function setup(): Stores {
 const dir=mkdtempSync(join(tmpdir(),'call-ledger-test-'));
 dirs.push(dir);
 const s=open(dir);stores.push(s);initialize(s,fixture.scope);
 return s;
}
afterEach(()=>{
 for(const x of stores.splice(0))x.close();
 for(const x of dirs.splice(0))rmSync(x,{recursive:true,force:true});
});

test('old call reconstructs v1 and rejects stale speech while new call pins v2',()=>{
 const s=setup(),q=fixture.scope;
 assert.equal(s.start(q).version,'v1');
 assert.equal(s.offerAudio(q,1,'already-queued'),true);
 s.setDefinition(fixture.v2);
 s.interrupt(q,'correction-1',1);
 assert.equal(s.offerAudio(q,1,'late-1'),false);
 assert.equal(s.offerAudio(q,2,'current-2'),true);
 assert.equal(s.dispatchAudio(q,1,'already-queued'),false);
 assert.equal(s.dispatchAudio(q,2,'current-2'),true);
 assert.equal(s.dispatchAudio(q,2,'current-2'),false);
 assert.equal(s.state(q).generation,2);
 assert.equal(s.state(q).definition.version,'v1');
 const next={...q,call:'next-call'};
 assert.equal(s.start(next).version,'v2');
 assert.throws(()=>s.approve(next,'new-confirm','followup','arrival-window',1000),/pinned definition/);
});

test('current authorization is checked inside the destination for each new dispatch',()=>{
 const s=setup(),q=fixture.scope;s.start(q);
 s.approve(q,'reservation','handoff','support-desk',2_000);
 s.approve(q,'confirm','followup','arrival-window',2_000);
 assert.throws(()=>dispatch(s,q,'confirm',500),/handoff receipt required/);
 assert.equal(dispatch(s,q,'reservation',500).receipt.kind,'handoff');
 s.setGrant(q,'followup',0);
 assert.throws(()=>dispatch(s,q,'confirm',510),/current grant/);
 assert.deepEqual(s.counts(),{handoff:1,followup:0,delivered:0});
 assert.throws(()=>dispatch(s,{...q,tenant:'other'},'reservation',510),/call missing/);
 s.setGrant(q,'followup',600);
 assert.throws(()=>dispatch(s,q,'confirm',600),/current grant/);
 assert.equal(dispatch(s,q,'confirm',590).receipt.kind,'followup');
});

test('confirmed handoff, provider submission and delivered are separate durable states',()=>{
 const s=setup(),q=fixture.scope;s.start(q);
 s.approve(q,'reservation','handoff','support-desk',2000);
 s.approve(q,'confirm','followup','arrival-window',2000);
 dispatch(s,q,'reservation',500);
 assert.equal(s.state(q).delivery,null);
 assert.throws(()=>observeDelivery(s,q,'confirm','wrong-key','delivery-1'),/followup receipt required/);
 const send=dispatch(s,q,'confirm',540).receipt;
 assert.equal(s.state(q).delivery,null);
 assert.throws(()=>observeDelivery(s,q,'confirm','wrong-key','delivery-1'),/receipt mismatch/);
 observeDelivery(s,q,'confirm',send.id,'delivery-1');
 observeDelivery(s,q,'confirm',send.id,'delivery-1');
 assert.deepEqual(s.counts(),{handoff:1,followup:1,delivered:1});
});

test('a child exit after external effect leaves a durable receipt to reconcile exactly once',()=>{
 const demo=fileURLToPath(new URL('../src/demo.ts',import.meta.url));
 const result=spawnSync(process.execPath,[demo],{encoding:'utf8',timeout:10000});
 assert.equal(result.status,0,result.stderr);
 const records=result.stdout.trim().split('\n').map(l=>JSON.parse(l));
 const lost=records.find(r=>r.stage==='child-exited-before-receipt');
 const healed=records.find(r=>r.stage==='handoff-reconciled');
 const done=records.at(-1);
 assert.deepEqual([lost.receiverHandoffs,lost.journalHandoff,lost.childExit],[1,false,73]);
 assert.deepEqual([healed.receiverHandoffs,healed.journalHandoff,healed.reused],[1,true,true]);
 assert.deepEqual([done.receiverHandoffs,done.receiverFollowups,done.delivered],[1,1,1]);
});

test('changed intent under same ID conflicts and approval expiry cannot create a new effect',()=>{
 const s=setup(),q=fixture.scope;s.start(q);
 s.approve(q,'reservation','handoff','support-desk',500);
 assert.throws(()=>s.approve(q,'reservation','handoff','different-desk',500),/event identity conflict/);
 assert.throws(()=>dispatch(s,q,'reservation',500),/approval expired/);
 assert.deepEqual(s.counts(),{handoff:0,followup:0,delivered:0});
});

test('fixture trace matches current configuration, cancellation, and receipt outcomes',()=>{
 const pass=scenario(false),revoke=scenario(true);
 assert.equal(pass.at(-1)?.after.delivered,true);
 assert.equal(revoke.at(-1)?.after.followup,'blocked');
 assert.equal(pass.find(x=>x.kind==='crash')?.after.handoff,'unknown');
 assert.equal(pass.find(x=>x.kind==='restart')?.after.handoff,'observed');
 assert.equal(pass.find(x=>x.kind==='stale-audio')?.after.droppedAudio,1);
 assert.equal(revoke.at(-1)?.after.pinned,'v1');
});
