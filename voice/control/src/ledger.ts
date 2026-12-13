import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fixture } from './story.ts';
import type { Definition, Kind, Scope } from './story.ts';

type Intent = Readonly<{id:string; kind:Kind; argument:string; expires:number; key:string; digest:string}>;
type Receipt = Readonly<{id:string; key:string; kind:Kind; digest:string}>;
type Event =
 | {type:'open';definition:Definition}
 | {type:'interrupt';generation:number}
 | {type:'audio';attempt:'offer'|'dispatch';accepted:boolean;generation:number}
 | {type:'approval';intent:Intent}
 | {type:'receipt';intentId:string;receipt:Receipt}
 | {type:'delivery';receiptId:string};
type State = {
 definition:Definition; generation:number; staleAudio:number;
 approvals:Map<string,Intent>; receipts:Map<string,Receipt>; delivery:string|null;
};
type Result = {receipt:Receipt; reused:boolean};
const clock=(ms:number)=>{if(!Number.isSafeInteger(ms)||ms<0)throw Error('invalid clock');};
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const scopeId=(s:Scope)=>{
 for(const value of [s.tenant,s.call,s.actor])if(!/^[a-z][a-z0-9-]{0,63}$/.test(value))throw Error('invalid scope');
 return JSON.stringify([s.tenant,s.call,s.actor]);
};
function itx<T>(db:DatabaseSync,f:()=>T):T {
 db.exec('BEGIN IMMEDIATE');
 try {const val=f();db.exec('COMMIT');return val;}
 catch(error){if(db.isTransaction)db.exec('ROLLBACK');throw error;}
}
function connect(path:string) {
 const db=new DatabaseSync(path);
 db.exec('PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000');
 return db;
}

export function open(dir:string) {
 const log=connect(join(dir,'journal.db'));
 const end=connect(join(dir,'destination.db'));
 log.exec(`
  CREATE TABLE IF NOT EXISTS definitions(version TEXT PRIMARY KEY, body TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS active(slot INT PRIMARY KEY CHECK(slot=1), version TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS events(
   sequence INTEGER PRIMARY KEY, scope TEXT NOT NULL, eventId TEXT NOT NULL, body TEXT NOT NULL,
   UNIQUE(scope,eventId)
  ) STRICT;
 `);
 end.exec(`
  CREATE TABLE IF NOT EXISTS grants(scope TEXT, kind TEXT, expires INTEGER NOT NULL,PRIMARY KEY(scope,kind)) STRICT;
  CREATE TABLE IF NOT EXISTS effects(
   operation TEXT PRIMARY KEY, scope TEXT NOT NULL, kind TEXT NOT NULL,
   digest TEXT NOT NULL, id TEXT NOT NULL UNIQUE
  ) STRICT;
  CREATE TABLE IF NOT EXISTS deliveries(
   operation TEXT PRIMARY KEY, scope TEXT NOT NULL, receipt TEXT NOT NULL,
   providerEvent TEXT NOT NULL, UNIQUE(scope,providerEvent)
  ) STRICT;
 `);

 function saved(scope:string,id:string) {
  const row=log.prepare('SELECT body FROM events WHERE scope=? AND eventId=?').get(scope,id);
  return row?String(row.body):null;
 }
 function append(scope:string,id:string,data:Event) {
  const text=JSON.stringify(data), old=saved(scope,id);
  if(old!==null){
   if(old!==text)throw Error('event identity conflict');
   return;
  }
  log.prepare('INSERT INTO events(scope,eventId,body) VALUES(?,?,?)').run(scope,id,text);
 }
 function state(q:Scope):State {
  const id=scopeId(q);
  const rows=log.prepare('SELECT body FROM events WHERE scope=? ORDER BY sequence').all(id);
  const prior=rows.map(r=>JSON.parse(String(r.body)) as Event);
  const first=prior[0];
  if(!first||first.type!=='open')throw Error('call missing in this scope');
  const out:State={definition:first.definition,generation:1,staleAudio:0,approvals:new Map(),receipts:new Map(),delivery:null};
  for(const event of prior.slice(1)){
   switch(event.type){
    case 'interrupt':out.generation=event.generation;break;
    case 'audio':if(!event.accepted)out.staleAudio++;break;
    case 'approval':out.approvals.set(event.intent.id,event.intent);break;
    case 'receipt':out.receipts.set(event.intentId,event.receipt);break;
    case 'delivery':out.delivery=event.receiptId;break;
   }
  }
  return out;
 }
 return {
  close(){log.close();end.close();},
  state,
  setDefinition(def:Definition){
   if(!/^v[1-9][0-9]{0,5}$/.test(def.version)||def.allowed.some(k=>k!=='handoff'&&k!=='followup')||
      new Set(def.allowed).size!==def.allowed.length)throw Error('invalid definition');
   return itx(log,()=>{
    const old=log.prepare('SELECT body FROM definitions WHERE version=?').get(def.version);
    const body=JSON.stringify({version:def.version,allowed:[...def.allowed].sort()});
    if(old&&old.body!==body)throw Error('definition identity conflict');
    if(!old)log.prepare('INSERT INTO definitions VALUES(?,?)').run(def.version,body);
    log.prepare('INSERT INTO active VALUES(1,?) ON CONFLICT(slot) DO UPDATE SET version=excluded.version').run(def.version);
   });
  },
  start(q:Scope) {
   return itx(log,()=>{
    const id=scopeId(q);
    if(saved(id,'open'))return state(q).definition;
    const active=log.prepare('SELECT body FROM active JOIN definitions USING(version) WHERE slot=1').get();
    if(!active)throw Error('no active definition');
    const definition=JSON.parse(String(active.body)) as Definition;
    append(id,'open',{type:'open',definition});return definition;
   });
  },
  interrupt(q:Scope, correctionId:string, generation:number) {
   itx(log,()=>{
    const id=scopeId(q), eid='interrupt:'+correctionId;
    const e:Event={type:'interrupt',generation:generation+1};
    if(!saved(id,eid)&&state(q).generation!==generation)throw Error('stale interruption');
    append(id,eid,e);
   });
  },
  offerAudio(q:Scope,generation:number,chunkId:string) {
   return itx(log,()=>{
    const id=scopeId(q), eid='offer:'+chunkId, current=state(q).generation;
    const old=saved(id,eid);
    if(old){
     const event=JSON.parse(old) as Event;
     if(event.type!=='audio'||event.generation!==generation)throw Error('audio identity conflict');
     return false; // The original offer has already been accounted for.
    }
    const accepted=current===generation;
    append(id,eid,{type:'audio',attempt:'offer',accepted,generation});
    return accepted;
   });
  },
  dispatchAudio(q:Scope,generation:number,chunkId:string) {
   return itx(log,()=>{
    const id=scopeId(q), eid='audio-send:'+chunkId, raw=saved(id,'offer:'+chunkId);
    const old=saved(id,eid);
    if(old){
     const event=JSON.parse(old) as Event;
     if(event.type!=='audio'||event.generation!==generation)throw Error('audio identity conflict');
     return false; // A retry cannot dispatch the same frame twice.
    }
    const first=raw?JSON.parse(raw) as Event:null;
    const accepted=first?.type==='audio'&&first.accepted&&first.generation===generation&&state(q).generation===generation;
    append(id,eid,{type:'audio',attempt:'dispatch',accepted,generation});
    return accepted;
   });
  },
  approve(q:Scope,id:string,kind:Kind,argument:string,expires:number) {
   clock(expires);
   if(!/^[a-z][a-z0-9-]{0,63}$/.test(id)||!/^[a-z][a-z0-9-]{0,63}$/.test(argument)) {
    throw Error('invalid approved intent');
   }
   return itx(log,()=>{
    const s=state(q);
    if(!s.definition.allowed.includes(kind))throw Error('pinned definition disallows this action');
    const key=JSON.stringify([scopeId(q),kind,id]);
    const digest=hash(JSON.stringify([key,argument,expires,s.definition]));
    const intent={id,kind,argument,expires,key,digest};
    append(scopeId(q),'approve:'+id,{type:'approval',intent});
    return intent;
   });
  },
  setGrant(q:Scope,kind:Kind,expires:number) {
   clock(expires);
   end.prepare('INSERT INTO grants VALUES(?,?,?) ON CONFLICT(scope,kind) DO UPDATE SET expires=excluded.expires')
    .run(scopeId(q),kind,expires);
  },
  perform(q:Scope,intentId:string,now:number):Result {
   clock(now);
   const s=state(q),intent=s.approvals.get(intentId);
   if(!intent)throw Error('approved intent missing');
   if(intent.kind==='followup'&&![...s.receipts.values()].some(x=>x.kind==='handoff'))throw Error('handoff receipt required');
   return itx(end,()=>{
    const scoped=scopeId(q);
    const prior=end.prepare('SELECT digest,id FROM effects WHERE operation=? AND scope=?').get(intent.key,scoped);
    if(prior){
     if(prior.digest!==intent.digest)throw Error('destination identity conflict');
     return {reused:true,receipt:{key:intent.key,kind:intent.kind,digest:intent.digest,id:String(prior.id)}};
    }
    if(now>=intent.expires)throw Error('approval expired');
    const grant=end.prepare('SELECT expires FROM grants WHERE scope=? AND kind=?').get(scoped,intent.kind);
    if(!grant||now>=Number(grant.expires))throw Error('current grant required for new effect');
    const receipt={key:intent.key,kind:intent.kind,digest:intent.digest,id:'rcpt-'+hash(intent.key).slice(0,24)};
    end.prepare('INSERT INTO effects VALUES(?,?,?,?,?)').run(receipt.key,scoped,receipt.kind,receipt.digest,receipt.id);
    return {reused:false,receipt};
   });
  },
  record(q:Scope,intentId:string,r:Receipt) {
   const scoped=scopeId(q);
   // In this lab the trusted provider receipt is read from the separate destination database.
   const actual=end.prepare('SELECT id,digest,kind FROM effects WHERE operation=? AND scope=?').get(r.key,scoped);
   if(!actual||actual.id!==r.id||actual.digest!==r.digest||actual.kind!==r.kind)throw Error('receipt mismatch');
   itx(log,()=>{
    const intent=state(q).approvals.get(intentId);
    if(!intent||intent.key!==r.key||intent.digest!==r.digest||intent.kind!==r.kind)throw Error('intent receipt mismatch');
    append(scoped,'receipt:'+intentId,{type:'receipt',intentId,receipt:r});
   });
  },
  deliver(q:Scope,intentId:string,receiptId:string,providerEvent:string) {
   const scoped=scopeId(q),receipt=state(q).receipts.get(intentId);
   if(!receipt||receipt.kind!=='followup')throw Error('followup receipt required');
   if(receipt.id!==receiptId)throw Error('receipt mismatch');
   if(!/^[a-z][a-z0-9-]{0,63}$/.test(providerEvent))throw Error('invalid delivery event');
   itx(end,()=>{
    const row=end.prepare('SELECT kind,id FROM effects WHERE operation=? AND scope=?').get(receipt.key,scoped);
    if(!row||row.kind!=='followup'||row.id!==receiptId)throw Error('receipt mismatch');
    const previous=end.prepare('SELECT operation,receipt FROM deliveries WHERE scope=? AND providerEvent=?')
     .get(scoped,providerEvent);
    if(previous&&(previous.operation!==receipt.key||previous.receipt!==receiptId))throw Error('delivery event identity conflict');
    end.prepare('INSERT OR IGNORE INTO deliveries VALUES(?,?,?,?)').run(receipt.key,scoped,receiptId,providerEvent);
   });
   itx(log,()=>append(scoped,'delivery:'+intentId,{type:'delivery',receiptId}));
  },
  counts(){
   const count=(kind:Kind)=>Number(end.prepare('SELECT count(*) AS n FROM effects WHERE kind=?').get(kind)!.n);
   return {handoff:count('handoff'),followup:count('followup'),delivered:Number(end.prepare('SELECT count(*) AS n FROM deliveries').get()!.n)};
  },
 };
}
export type Stores=ReturnType<typeof open>;

export function initialize(s:Stores,q:Scope) {
 s.setDefinition(fixture.v1);
 s.setGrant(q,'handoff',2000);
 s.setGrant(q,'followup',2000);
}
export function dispatch(s:Stores,q:Scope,intentId:string,now:number) {
 const actual=s.perform(q,intentId,now);
 s.record(q,intentId,actual.receipt);
 return actual;
}
export function observeDelivery(s:Stores,q:Scope,intentId:string,receiptId:string,providerEvent:string) {
 s.deliver(q,intentId,receiptId,providerEvent);
}
