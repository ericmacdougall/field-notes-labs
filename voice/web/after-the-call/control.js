/* Generated from calls-plus/control/src/story.ts and control/web/view.js. */
(()=>{
"use strict";
/** Shared synthetic names and projected teaching timeline. No runtime or network APIs. */



const fixture = {
 scope:{tenant:'orchard',call:'desk-17',actor:'clerk'},
 v1:{version:'v1',allowed:['handoff','followup']}              ,
 v2:{version:'v2',allowed:['handoff']}              ,
};








function scenario(revoked=false) {
 let v        ={pinned:'—',published:'v1',generation:0,droppedAudio:0,handoff:'waiting',
  followup:'waiting',delivered:false,receiverHandoffs:0,receiverFollowups:0};
 const rows                             =[];
 function add(kind       ,at       ,title       ,note       ,lane       ,change                 ={}) {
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

// Combined by build.mjs with the pure TypeScript story.
const style=`
:host{display:block;color:#143438;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;--paper:#fcf8ed;--green:#096f5d;--ink:#143438;--sub:#426159;--line:#d5dfd1}
*{box-sizing:border-box}
article{background:var(--paper);border:1px solid #bfcfbe;border-radius:24px;padding:clamp(13px,3.1vw,35px);box-shadow:0 18px 44px -36px #11332a}
header{margin-bottom:18px}
h2,h3,p{margin:0}
h2{font:700 clamp(2rem,4.8vw,3.55rem)/1 Georgia,serif;letter-spacing:-.05em}
header p{margin-top:10px;color:var(--sub);max-width:65ch}
button,input{font:inherit}
button{cursor:pointer}
button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #3970aa;outline-offset:3px}
.scenario{display:flex;gap:9px;align-items:center;margin:14px 0;padding:9px 12px;background:#eef3e5;border:1px solid #c6d2bd;border-radius:9px;font-weight:700;font-size:.92rem}
.scenario input{width:18px;height:18px;accent-color:#228675}
.chart{background:#153236;border-radius:15px;overflow:hidden;padding:10px}
svg{display:block;width:100%;height:auto}
.control{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;color:#f4f2e9;padding:0 3px 3px}
.control button{min-height:37px;background:#264b4c;border:1px solid #719491;border-radius:7px;padding:5px 9px;color:#fff8e5;font-weight:700;font-size:.86rem}
.control input{min-width:0;width:100%;accent-color:#86dfb9}
.control output{font-variant-numeric:tabular-nums;font-size:.84rem;min-width:52px;text-align:right}
.status{margin:12px 0;background:#e4efe1;border:1px solid #b9cfbb;border-radius:11px;padding:10px 13px;color:#19493e}
.status strong{display:block;font:700 clamp(1.25rem,2.8vw,1.75rem)/1.1 Georgia,serif}
.status p{margin-top:6px}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.card{min-width:0;padding:10px 12px;background:#fffdf4;border:1px solid var(--line);border-radius:10px}
.card span{font-size:.77rem;color:var(--sub);display:block}
.card b{font-size:1rem;color:var(--green);overflow-wrap:anywhere}
.card b[data-alert]{color:#943e1d}
.steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:14px}
.steps button{display:grid;grid-template-columns:26px minmax(0,1fr);gap:7px;align-items:center;text-align:left;font-size:.85rem;min-height:39px;border-radius:8px;border:1px solid #ccd9cb;background:#fffdf4;color:#233f3c;padding:5px 6px}
.steps button small{display:grid;place-items:center;width:21px;height:21px;border-radius:50%;background:#dfeadd;color:#1a4f40;font-size:.72rem;font-weight:800}
.steps button[aria-current=step]{border-color:#0e6e5b;background:#dceee2}
details{margin-top:13px;background:#fffdf4;border:1px solid var(--line);border-radius:9px;padding:9px 11px;font-size:.88rem}
details p{margin-top:7px;color:var(--sub)}
summary{cursor:pointer;font-weight:750}
@media(max-width:640px){.steps{grid-template-columns:repeat(2,minmax(0,1fr))}.card{padding:7px}.control{gap:6px}.chart{padding:4px}}
@media(max-width:360px){.cards{grid-template-columns:1fr}}
`;

const tones=['#a8cef8','#f6c592','#8ce6be','#9fe7d8'];
const names=['Definition & policy','Media fence','Call journal','Destination'];
const DUR=600;
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=x=>Math.max(0,Math.min(1,x));

function diagram(events, at, mobile) {
 const w=mobile?550:900,h=304,left=mobile?176:190,right=w-28;
 const x=t=>left+(right-left)*t/DUR, y=i=>53+i*56, lit='#effbf1', mid='#a9bea9', other='#50716c';
 let svg='';
 const line=(x1,y1,x2,y2,stroke,sw=1,dashed='')=>{
  svg+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" ${dashed?`stroke-dasharray="${dashed}"`:''}/>`;
 };
 const drawText=(v,x0,y0,fill,size=18,anchor='start')=>{
  svg+=`<text x="${x0}" y="${y0}" fill="${fill}" text-anchor="${anchor}" font-size="${size}" font-weight="650" font-family="system-ui,sans-serif">${escapeHTML(v)}</text>`;
 };
 const dot=(a,b,r,fill,outline='none')=>{
  svg+=`<circle cx="${a}" cy="${b}" r="${r}" fill="${fill}" stroke="${outline}" stroke-width="2"/>`;
 };
 for(let i=0;i<=6;i++){
  const xx=x(i*100);line(xx,25,xx,242,'#415e5a',1,'3 5');
  if(!mobile||i%2===0)drawText(i*100,xx,265,mid,15,'middle');
 }
 for(const [i,name] of names.entries()){
  drawText(name,11,y(i)+5,tones[i],mobile?19:20);
  line(left,y(i),right,y(i),other,2);
 }
 const cursorX=x(at);line(cursorX,25,cursorX,244,'#ecf2d7',1,'4 4');
 for(const [i,event] of events.entries()){
  const yy=y(event.lane),xx=x(event.at),visible=event.at<=at;
  const col=tones[event.lane];
  const labelY=yy+(i%2===0?-15:28);
  dot(xx,yy,visible?6:4,visible?col:'#2e4647',visible?'none':other);
  if(visible)drawText(i+1,xx,labelY,lit,mobile?15:16,'middle');
  const next=events[i+1];
  if(next&&visible){
   const p=clamp((at-event.at)/(next.at-event.at)),newY=y(next.lane);
   const px=x(event.at+(next.at-event.at)*p),py=yy+(newY-yy)*p;
   line(xx,yy,px,py,col,2,'4 4');
   if(p<1)dot(px,py,9,lit,col);
  }
 }
 drawText('Synthetic time · milliseconds',right,290,mid,16,'end');
 return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="A four-lane time trace with numbered events. Read the selected event and status cards below.">${svg}</svg>`;
}
class CallLedger extends HTMLElement {
 constructor(){
  super();this.attachShadow({mode:'open'});this.at=325;this.revoked=false;this.frame=0;
 }
 connectedCallback(){
  this.events=scenario(this.revoked);this.abort=new AbortController();
  const opts={signal:this.abort.signal};
  this.small=this.clientWidth<560;this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.shadowRoot.innerHTML=`<style>${style}</style><article aria-label="Call control ledger">
   <header><h2>Where did the receipt land?</h2><p>Follow one call through a configuration change, an interrupt and a real commit gap reproduced in the downloadable lab.</p></header>
   <label class="scenario"><input type="checkbox" data-revoke>Revoke follow-up after approval</label>
   <div class="chart"><div data-chart></div><div class="control"><button type="button" data-play>Play trace</button>
   <input type="range" min="0" max="${DUR}" step="1" value="${this.at}" aria-label="Scrub trace" data-cursor><output data-time></output></div></div>
   <div class="status" data-status><strong></strong><p></p></div>
   <div class="cards" data-cards></div><nav aria-label="Trace events" class="steps"></nav>
   <details><summary>What this trace assumes</summary><p>Times are authored for teaching. The Node exercise really restarts a local child process with two SQLite stores. The desk and messaging destination are simulated. The media gate records metadata without capturing or playing speech.</p></details>
   </article>`;
  this.shadowRoot.querySelector('[data-revoke]').checked=this.revoked;
  this.shadowRoot.addEventListener('click',ev=>{
   if(ev.target.closest('[data-play]')){this.toggle();return;}
   const b=ev.target.closest('[data-at]');
   if(b){this.stop();this.at=+b.dataset.at;this.render();}
  },opts);
  this.shadowRoot.addEventListener('input',ev=>{
   if(ev.target.matches('[data-revoke]')){this.stop();this.revoked=ev.target.checked;this.events=scenario(this.revoked);this.#fillSteps();}
   if(ev.target.matches('[data-cursor]')){this.stop();this.at=+ev.target.value;}
   this.render();
  },opts);
  this.resize=new ResizeObserver(()=>{const next=this.clientWidth<560;if(next!==this.small){this.small=next;this.render();}});
  this.resize.observe(this);this.#fillSteps();this.render();
 }
 disconnectedCallback(){this.resize?.disconnect();this.abort?.abort();this.stop();}
 #fillSteps(){
  this.shadowRoot.querySelector('.steps').innerHTML=this.events.map((e,i)=>
   `<button type="button" data-at="${e.at}"><small aria-hidden="true">${i+1}</small>${escapeHTML(e.title)}</button>`).join('');
 }
 stop(){
  if(this.frame)cancelAnimationFrame(this.frame);this.frame=0;
  const b=this.shadowRoot.querySelector('[data-play]');if(b)b.textContent='Play trace';
 }
 toggle(){
  if(this.frame){this.stop();return;}
  const label=this.shadowRoot.querySelector('[data-play]');label.textContent='Pause';
  this.at=0;this.render();
  const start=performance.now();
  let prior=-1;
  const loop=now=>{
   const ms=Math.min(DUR,Math.round((now-start)*DUR/8400));
   const target=this.reduce&&ms<DUR?(this.events.findLast(e=>e.at<=ms)?.at??0):ms;
   if(target!==prior){prior=target;this.at=target;this.render();}
   if(ms>=DUR){this.stop();return;}
   this.frame=requestAnimationFrame(loop);
  };
  this.frame=requestAnimationFrame(loop);
 }
 render(){
  const root=this.shadowRoot,e=this.events.findLast(z=>z.at<=this.at)??this.events[0],v=e.after;
  root.querySelector('[data-chart]').innerHTML=diagram(this.events,this.at,this.small);
  root.querySelector('[data-time]').value=this.at+' ms';
  const range=root.querySelector('[data-cursor]');
  range.value=this.at;range.setAttribute('aria-valuetext',this.at+' milliseconds');
  const title=e.kind==='commit'?'Committed, local receipt unobserved':
    e.kind==='restart'?'Handoff observed after restart':
    e.kind==='send'&&this.revoked?'Follow-up blocked':
    e.kind==='deliver'?'Follow-up delivered':e.title;
  root.querySelector('[data-status] strong').textContent=title;
  root.querySelector('[data-status] p').textContent=e.note;
  const show=(label,value,flag=false)=>`<div class="card"><span>${label}</span><b ${flag?'data-alert':''}>${escapeHTML(value)}</b></div>`;
  root.querySelector('[data-cards]').innerHTML=show('Pinned / published',v.pinned+' / '+v.published)+
   show('Destination handoffs',v.receiverHandoffs+' committed')+
   show('Follow-up',v.followup==='accepted'?'Accepted, delivery pending':v.followup,v.followup==='blocked');
  for(const b of root.querySelectorAll('[data-at]')){
   if(+b.dataset.at===e.at)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
  }
 }
}
if(!customElements.get('call-ledger'))customElements.define('call-ledger',CallLedger);

})();
