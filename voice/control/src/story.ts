/** Shared synthetic names and projected teaching timeline. No runtime or network APIs. */
export type Kind = 'handoff' | 'followup';
export type Scope = Readonly<{ tenant:string; call:string; actor:string }>;
export type Definition = Readonly<{ version:string; allowed:readonly Kind[] }>;
export const fixture = {
 scope:{tenant:'orchard',call:'desk-17',actor:'clerk'},
 v1:{version:'v1',allowed:['handoff','followup']} as Definition,
 v2:{version:'v2',allowed:['handoff']} as Definition,
};

type Visible = {
 pinned:string; published:string; generation:number; droppedAudio:number;
 handoff:'waiting'|'unobserved'|'unknown'|'observed';
 followup:'waiting'|'blocked'|'accepted'|'delivered';
 delivered:boolean; receiverHandoffs:number; receiverFollowups:number;
};
type Scene = {kind:string; at:number; title:string; note:string; lane:number};
export function scenario(revoked=false) {
 let v:Visible={pinned:'—',published:'v1',generation:0,droppedAudio:0,handoff:'waiting',
  followup:'waiting',delivered:false,receiverHandoffs:0,receiverFollowups:0};
 const rows: (Scene & {after:Visible})[]=[];
 function add(kind:string,at:number,title:string,note:string,lane:number,change:Partial<Visible>={}) {
  v={...v,...change};rows.push({kind,at,title,note,lane,after:v});
 }
 add('open',0,'Pin definition v1','This call records the definition it opened with.',0,{pinned:'v1',generation:1});
 add('publish',80,'Publish v2','New calls use v2. The open call still replays its v1 definition.',0,{published:'v2'});
 add('interrupt',150,'Caller corrects the request','Advance the speech generation from 1 to 2.',1,{generation:2});
 add('stale-audio',170,'Reject late generation 1','A late callback cannot submit another chunk from the old turn.',1,{droppedAudio:1});
 add('stale-send',190,'Flush the queued old chunk','The generation is checked again just before dispatch.',1,{droppedAudio:2});
 add('approve',220,'Approve two exact actions','Handoff and follow-up are two scoped intents with separate operation IDs.',2);
 add('commit',300,'Handoff commits','The desk accepted once. The call ledger has no receipt yet.',3,{handoff:'unobserved',receiverHandoffs:1});
 add('crash',325,'Worker exits','The handoff outcome is unknown to the restarted call until reconciliation.',2,{handoff:'unknown'});
 add('restart',390,'Reconcile handoff','Reopen the journal and fetch the original handoff receipt. One external handoff remains.',3,{handoff:'observed'});
 if(revoked) {
  add('revoked',425,'Revoke current grant','The stored v1 definition and approval remain. Current permission has changed.',0);
  add('send',450,'Follow-up authorization','The destination blocks a new follow-up. It retains the already accepted handoff.',2,{followup:'blocked'});
 } else {
  add('send',450,'Follow-up authorization','Current grant permits this exact action. Submission is confirmed, delivery pending.',3,{followup:'accepted',receiverFollowups:1});
  add('deliver',560,'Delivery callback','A matching callback moves the follow-up to delivered. Repetition keeps one receipt.',3,{followup:'delivered',delivered:true});
 }
 return rows;
}
