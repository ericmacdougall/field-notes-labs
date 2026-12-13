import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatch, initialize, observeDelivery, open } from './ledger.ts';
import { fixture, scenario } from './story.ts';

const scope=fixture.scope;
if(process.argv[2]==='--stop-after-destination'){
 // The parent creates and owns this fixture directory. The destination commit occurs before the exit.
 const stores=open(process.argv[3]);
 stores.perform(scope,'desk-handoff',300);
 stores.close();
 process.exit(73);
}

const revoked=process.argv.includes('--revoke');
const root=mkdtempSync(join(tmpdir(),'call-ledger-'));
let stores=open(root);
const stage=(name:string,fields:Record<string,string|number|boolean>={})=>{
 const s=stores.state(scope),c=stores.counts();
 console.log(JSON.stringify({stage:name,pinned:s.definition.version,generation:s.generation,staleAudio:s.staleAudio,
  receiverHandoffs:c.handoff,journalHandoff:s.receipts.has('desk-handoff'),
  receiverFollowups:c.followup,journalFollowup:s.receipts.has('arrival-followup'),delivered:c.delivered,...fields}));
};
try {
 initialize(stores,scope);
 stores.start(scope);stage('open-v1');
 stores.setDefinition(fixture.v2);
 assert.equal(stores.start({...scope,call:'next-call'}).version,'v2');stage('publish-v2');
 assert.equal(stores.offerAudio(scope,1,'old-queued'),true);
 stores.interrupt(scope,'caller-corrected',1);stage('interrupt-generation-2');
 assert.equal(stores.offerAudio(scope,1,'old-late'),false);stage('late-audio-blocked');
 assert.equal(stores.dispatchAudio(scope,1,'old-queued'),false);
 stores.approve(scope,'desk-handoff','handoff','support-desk',2000);
 stores.approve(scope,'arrival-followup','followup','arrival-window',2000);
 stage('approve-two-intents');

 stores.close();
 const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--stop-after-destination',root],{timeout:10000});
 stores=open(root);
 assert.equal(child.status,73);
 stage('child-exited-before-receipt',{childExit:child.status});
 assert.equal(stores.state(scope).definition.version,'v1');
 const accepted=dispatch(stores,scope,'desk-handoff',390);
 assert.equal(accepted.reused,true);stage('handoff-reconciled',{reused:accepted.reused});

 if(revoked){
  stores.setGrant(scope,'followup',425);
  assert.throws(()=>dispatch(stores,scope,'arrival-followup',450),/current grant/);
  stage('followup-blocked');
 }else{
  const {receipt}=dispatch(stores,scope,'arrival-followup',450);
  stage('followup-accepted');
  assert.equal(stores.state(scope).delivery,null);
  observeDelivery(stores,scope,'arrival-followup',receipt.id,'receipt-supplied');
  observeDelivery(stores,scope,'arrival-followup',receipt.id,'receipt-supplied');
  stage('followup-delivered');
 }
 const expected=scenario(revoked).at(-1)!.after;
 const count=stores.counts();
 assert.deepEqual(count,{handoff:expected.receiverHandoffs,followup:expected.receiverFollowups,delivered:+expected.delivered});
}finally{
 stores.close();rmSync(root,{recursive:true,force:true});
}
