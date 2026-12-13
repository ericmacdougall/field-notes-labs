/* Built from the local TypeScript model and the UI. Run node widgets/build.mjs. */
(()=>{
"use strict";
/** Deterministic public examples. All times are on a single synthetic clock in milliseconds. */





function integer(n        , min        , max        , label        ) {
  if (!Number.isInteger(n) || n < min || n > max) throw new RangeError(label);
}

function playout(bufferMs = 40, spikeMs = 39, dropThird = false) {
  integer(bufferMs,0,200,'buffer must be an integer between 0 and 200 ms');
  integer(spikeMs,0,120,'spike must be an integer between 0 and 120 ms');
  const arrivalTimes = [38,71,dropThird ? null : 82+spikeMs,117,143];
  const firstPlayoutMs = arrivalTimes[0] +bufferMs;
  const packets = arrivalTimes.map((arrivalMs,i) => {
    const sentMs = i*20;
    const dueMs = firstPlayoutMs+sentMs;
    const state              = arrivalMs === null ? 'missing' : arrivalMs > dueMs ? 'late' : 'played';
    return { seq: i+1, timestamp: i*960, sentMs, arrivalMs, dueMs, state };
  });
  const ordered = packets.filter(p => p.arrivalMs !== null).sort((a,b) => a.arrivalMs -b.arrivalMs  || a.seq-b.seq);
  let jitterMs = 0;
  for (let i = 1; i < ordered.length; i++) {
    const a = ordered[i-1], b = ordered[i];
    const d = (b.arrivalMs -a.arrivalMs ) - (b.sentMs-a.sentMs);
    jitterMs += (Math.abs(d)-jitterMs)/16;
  }
  return {
    bufferMs, firstPlayoutMs, packets, arrivalOrder: ordered.map(p => p.seq), jitterMs,
    late: packets.filter(p => p.state === 'late').length,
    missing: packets.filter(p => p.state === 'missing').length,
    played: packets.filter(p => p.state === 'played').length,
  };
}

function turnLatency(endpointMs = 240, modelMs = 170, speculate = false, partialMatches = true) {
  integer(endpointMs,100,600,'endpoint must be an integer between 100 and 600 ms');
  integer(modelMs,50,500,'model latency must be an integer between 50 and 500 ms');
  const partialMs = 80;
  const finalAsrMs = endpointMs+45;
  const acceptedStartMs = speculate && partialMatches ? partialMs : finalAsrMs;
  const firstTextMs = acceptedStartMs+modelMs;
  const firstAudioReadyMs = firstTextMs+75;
  const allowedToSendMs = Math.max(finalAsrMs,firstAudioReadyMs);
  const timeline = [
    { label: 'Wait for end of speech', startMs: 0, endMs: endpointMs, kind: 'endpoint' },
    { label: 'Finalize transcript', startMs: endpointMs, endMs: finalAsrMs, kind: 'asr' },
    { label: 'Generate useful text', startMs: acceptedStartMs, endMs: firstTextMs, kind: 'model' },
    { label: 'Synthesize first audio', startMs: firstTextMs, endMs: firstAudioReadyMs, kind: 'tts' },
    { label: 'Hold until transcript checks', startMs: firstAudioReadyMs, endMs: allowedToSendMs, kind: 'hold' },
    { label: 'Output and playout', startMs: allowedToSendMs, endMs: allowedToSendMs+50, kind: 'playout' },
  ];
  const discarded = speculate && !partialMatches
    ? { startMs: partialMs, endMs: finalAsrMs, firstTextBeforeCancel: partialMs+modelMs <= finalAsrMs }
    : null;
  return {
    partialMs, finalAsrMs, firstTextMs, firstAudioReadyMs, allowedToSendMs, audibleMs: allowedToSendMs+50,
    serialMs: finalAsrMs+modelMs+75+50, timeline, discarded,
  };
}

function interruption(detectedMs = 145, fence = true) {
  integer(detectedMs,100,210,'interrupt detection must be 100–210 ms');
  const callerMs = detectedMs-15;
  const slots = [
    { id: 'A', generation: 1, arrivedMs: 55, startMs: 80, durationMs: 40 },
    { id: 'B', generation: 1, arrivedMs: 100, startMs: 120, durationMs: 40 },
    { id: 'C', generation: 1, arrivedMs: 150, startMs: 160, durationMs: 40 },
    { id: 'D', generation: 1, arrivedMs: 135, startMs: 200, durationMs: 40 },
    { id: 'E', generation: 2, arrivedMs: 220, startMs: 240, durationMs: 40 },
  ];
  const frames = slots.map(f => {
    let state             = 'played';
    if (fence && f.generation === 1 && f.startMs >= detectedMs) {
      state = f.arrivedMs >= detectedMs ? 'late-stale' : 'flushed';
    }
    return { ...f, endMs: f.startMs+f.durationMs, state };
  });
  const oldPlayed = frames.filter(f => f.generation === 1 && f.state === 'played');
  const lastOldMs = Math.max(0,...oldPlayed.map(f => f.endMs));
  return { callerMs, detectedMs, frames, lastOldMs, tailAfterDetectMs: Math.max(0,lastOldMs-detectedMs),
    tailAfterCallerMs: Math.max(0,lastOldMs-callerMs),
    staleDispatched: oldPlayed.filter(f => f.startMs >= detectedMs).length };
}

function effectTrial(fault        = 'reply-lost', policy               = 'same-key') {
  if (!['reply-lost','request-lost','none'].includes(fault) || !['same-key','new-key','hold'].includes(policy)) {
    throw new Error('choose a known fault and recovery policy');
  }
  // Persisted by the destination in the model. The caller's memory may be replaced.
  const ledger = new Map               ();
  const apply = (operationId        ) => {
    const prior = ledger.get(operationId);
    if (prior) return prior;
    const receipt = `receipt-${ledger.size+1}`;
    ledger.set(operationId,receipt);
    return receipt;
  };
  const events = [{ at: 40, actor: 'Caller', label: 'Send approved reservation', kind: 'send' }];
  if (fault !== 'request-lost') {
    apply('slot-12');
    events.push({ at: 120, actor: 'Destination', label: 'Commit reservation', kind: 'commit' });
  } else {
    events.push({ at: 90, actor: 'Path', label: 'Request lost before commit', kind: 'lost' });
  }
  let result                        = 'unknown';
  if (fault === 'none') {
    events.push({ at: 160, actor: 'Caller', label: 'Record receipt-1', kind: 'receipt' });
    result = 'confirmed';
  } else {
    if (fault === 'reply-lost') events.push({ at: 165, actor: 'Path', label: 'Reply lost after commit', kind: 'lost' });
    events.push({ at: 210, actor: 'Caller', label: 'Timeout: outcome unknown', kind: 'unknown' });
    if (policy === 'same-key') {
      const existing = ledger.get('slot-12');
      events.push({ at: 260, actor: 'Destination', label: existing ? 'Find receipt-1 by original ID' : 'Original ID absent in authoritative ledger', kind: 'query' });
      const receipt = apply('slot-12');
      events.push({ at: 300, actor: existing ? 'Caller' : 'Destination',
        label: existing ? `Record ${receipt}; no second write` : `Apply once and confirm ${receipt}`, kind: existing ? 'receipt' : 'commit' });
      result = 'confirmed';
    } else if (policy === 'new-key') {
      events.push({ at: 260, actor: 'Caller', label: 'Retry under a new operation ID', kind: 'send' });
      const receipt = apply('slot-13');
      events.push({ at: 300, actor: 'Destination', label: `Apply again as ${receipt}`, kind: 'commit' });
      result = 'confirmed';
    } else {
      events.push({ at: 260, actor: 'Caller', label: 'Hold for human reconciliation', kind: 'unknown' });
    }
  }
  return { events, effects: ledger.size, result, intended: 1, duplicateEffects: Math.max(0,ledger.size-1) };
}

function admission(offered = 8, slots = 3, budgetMs = 4000, bounded = true, staggerMs = 0) {
  integer(offered,1,12,'compare 1–12 requests');
  integer(slots,1,6,'compare 1–6 workers');
  integer(budgetMs,0,10000,'budget must be 0–10000 ms');
  integer(staggerMs,0,1000,'stagger must be 0–1000 ms');
  const available = Array.from({length:slots},() => 0);
  const serviceMs = 3000;
  const requests = Array.from({length:offered},(_,i) => {
    const arrivalMs = i*staggerMs;
    const worker = available.indexOf(Math.min(...available));
    const startMs = Math.max(arrivalMs,available[worker]);
    const waitMs = startMs-arrivalMs;
    if (bounded && waitMs > budgetMs) {
      return { id:i+1, arrivalMs, startMs:null, endMs:null, worker:null, waitMs, state:'deflected'          };
    }
    available[worker] = startMs+serviceMs;
    return { id:i+1, arrivalMs, startMs, endMs:available[worker], worker:worker+1, waitMs,
      state:waitMs>budgetMs ? 'miss'          : 'in-budget'          };
  });
  const served = requests.filter(r => r.startMs !== null);
  const waits = served.map(r=>r.waitMs).sort((a,b)=>a-b);
  return {
    requests, offered, slots, budgetMs, serviceMs, served:served.length, deflected:offered-served.length,
    misses:requests.filter(r=>r.state==='miss').length,
    inBudget:requests.filter(r=>r.state==='in-budget').length,
    p95ServedWaitMs: waits.length ? waits[Math.ceil(.95*waits.length)-1] : null,
  };
}

// The build script wraps this UI with the TypeScript simulator in one classic script.
const colors={mint:'#8ce9c0',ice:'#9fceff',amber:'#ffd38b',coral:'#ffab96',ink:'#142d36',dim:'#9aafad',grid:'#30454c',paper:'#fff7e4'};
const experiments=[
 ['packets','Packets','Will the next packet be there in time?','Each audio frame has a playout deadline. Change the buffer and see which frames arrive in time.'],
 ['turn','Turn latency','How much of the wait can overlap?','Time from the last caller sample at the model input to the first audible response.'],
 ['interrupt','Interruption','How long does old audio survive an interruption?','The speaker can finish audio it already received. Fence the old generation at every later send.'],
 ['effects','Lost reply','Did the delivery reservation happen?','A timeout can mean the request was lost, the response was lost, or the destination is still working.'],
 ['capacity','Capacity','Who waits when eight people arrive together?','Predict the start time before accepting another item into the service queue.'],
];
const css=`
:host{display:block;max-width:100%;color:#153039;font:16px/1.5 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;--green:#085d4c;--sub:#415950;--paper:#f8f5ea;--dark:#142d36;--line:#d9e0d3}
*{box-sizing:border-box}
.console{padding:clamp(14px,3.3vw,35px);background:var(--paper);border:1px solid #c8d3c4;border-radius:26px;box-shadow:0 18px 46px -37px #0a2019}
header{display:flex;justify-content:space-between;gap:18px;align-items:flex-start;margin-bottom:20px}
h2,h3,p{margin:0}
h2{font:700 clamp(2rem,5vw,3.68rem)/.98 Georgia,serif;letter-spacing:-.055em;max-width:19ch}
header p{margin-top:12px;font-size:1rem;color:var(--sub)}
.badge{border:1px solid #98b59e;border-radius:999px;background:#e4efe0;color:var(--green);font-weight:750;font-size:.73rem;letter-spacing:.065em;white-space:nowrap;padding:6px 10px}
.tabs{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 20px}
button,input,select{font:inherit}
button{cursor:pointer}
button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #386fc0;outline-offset:3px}
.tabs button{border:1px solid #bccbbd;color:#32564e;background:#fffdf4;padding:7px 13px;min-height:42px;font-weight:750;border-radius:9px}
.tabs button[aria-selected=true]{background:#16534b;color:#fffdf4;border-color:#16534b}
.panel{min-width:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(230px,.37fr);gap:18px}
.heading{grid-column:1/-1}
.heading h3{font:700 clamp(1.48rem,3.3vw,2.3rem)/1.08 Georgia,serif;letter-spacing:-.03em;max-width:36ch}
.heading p{color:var(--sub);margin-top:8px;max-width:62ch}
.chart{min-width:0;background:var(--dark);border-radius:18px;overflow:hidden}
.chart svg{display:block;width:100%;height:auto}
svg text{font-family:system-ui,sans-serif;fill:#f5f1df}
.transport{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;min-height:48px;padding:0 14px 12px;color:#eff9ed}
.transport button{background:#213f46;color:#fffdf3;border:1px solid #638681;border-radius:7px;min-height:35px;font-size:.85rem;padding:4px 10px}
.transport input[type=range]{min-width:0;accent-color:#8ce9c0}
.transport output{font:700 .8rem system-ui,sans-serif;min-width:54px;text-align:right}
.side{min-width:0;display:flex;flex-direction:column;gap:13px}
.measure{padding:14px;border-radius:13px;background:#e5efe0;border:1px solid #aec5ad}
[data-result]{font:700 clamp(1.75rem,3.4vw,2.7rem)/1.05 Georgia,serif;letter-spacing:-.04em;display:block;color:#075143}
[data-evidence]{margin-top:7px;color:#365347;font-size:.92rem}
.controls{padding:13px;border:1px solid var(--line);background:#fffdf4;border-radius:13px;display:grid;gap:11px}
.control{display:grid;gap:5px;min-width:0}
.control label,.check{font-weight:650;color:#254a41;font-size:.89rem}
.control output{font-variant-numeric:tabular-nums;color:#145d4d}
.control .label{display:flex;justify-content:space-between;gap:8px}
.control input[type=range]{width:100%;margin:0;accent-color:#0b725f}
.check{display:flex;gap:8px;align-items:flex-start}
.check input{min-width:17px;min-height:17px;accent-color:#0b725f}
.check:has(input:disabled){opacity:.65}
select{background:#fffdf4;color:#173631;border:1px solid #a4beae;border-radius:7px;min-height:36px;padding:3px 6px;width:100%;font-size:.89rem}
details{grid-column:1/-1;padding:11px 13px;background:#fffdf4;border:1px solid var(--line);border-radius:12px;min-width:0}
summary{cursor:pointer;font-weight:750;color:#254a41}
details p{margin-top:8px;color:var(--sub);font-size:.89rem}
[data-details]{overflow-x:auto;max-width:100%;overscroll-behavior-inline:contain}
table{width:100%;border-collapse:collapse;margin:10px 0 0;font-size:.86rem;text-align:left}
th,td{padding:5px 7px;border-bottom:1px solid var(--line);vertical-align:top;font-variant-numeric:tabular-nums}
caption{text-align:left;margin-bottom:4px;color:var(--sub)}
@media(max-width:739px){.panel{grid-template-columns:minmax(0,1fr);gap:12px}.side{order:3}.chart{order:2}details{order:4}.badge{font-size:.66rem;align-self:flex-start}.tabs{gap:5px}.tabs button{padding:5px 8px;font-size:.81rem}}
@media(max-width:450px){header{display:block}.badge{display:inline-block;margin-top:9px}.transport{padding-inline:8px;gap:8px}th,td{padding:4px;font-size:.75rem}}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
`;

const defaults={
  buffer:40,spike:39,drop:false,endpoint:240,model:170,speculate:false,changed:false,
  detect:145,fence:true,fault:'reply-lost',policy:'same-key',offered:8,slots:3,budget:4000,bounded:true,stagger:false,
};
const describeMs=x=>`${x} ms`;
const seconds=x=>`${x/1000} s`;
const ehtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const term=(label,value)=>`${label} ${value}`;
function detailsTable(caption,columns,rows) {
 return `<table><caption>${ehtml(caption)}</caption><thead><tr>${columns.map(x=>`<th scope="col">${ehtml(x)}</th>`).join('')}</tr></thead>
 <tbody>${rows.map(([key,...cells])=>`<tr><th scope="row">${ehtml(key)}</th>${cells.map(v=>`<td>${ehtml(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function controlRange(key,label,value,min,max,step,format=describeMs) {
 return `<div class="control"><div class="label"><label for="${key}">${label}</label><output data-value="${key}" for="${key}">${format(value)}</output></div>
 <input type="range" id="${key}" data-control="${key}" value="${value}" min="${min}" max="${max}" step="${step}"></div>`;
}
function controlCheck(key,label,on,disable=false) {
 return `<label class="check"><input type="checkbox" data-control="${key}" ${on?'checked':''} ${disable?'disabled':''}>${label}</label>`;
}
function controlSelect(key,label,current,options) {
 return `<div class="control"><label for="${key}">${label}</label><select id="${key}" data-control="${key}">${options.map(([id,n])=>`<option value="${id}" ${id===current?'selected':''}>${n}</option>`).join('')}</select></div>`;
}
function controls(id,m) {
 if(id==='packets')return controlRange('buffer','Buffer after first arrival',m.buffer,0,100,1)
   +controlRange('spike','Extra delay on packet 3',m.spike,0,90,1)+controlCheck('drop','Lose packet 3',m.drop);
 if(id==='turn')return controlRange('endpoint','Wait for end of speech',m.endpoint,100,450,5)
   +controlRange('model','Model to first useful text',m.model,50,350,5)
   +controlCheck('speculate','Speculate from partial speech',m.speculate)
   +controlCheck('changed','Final transcript changes',m.changed,!m.speculate);
 if(id==='interrupt')return controlRange('detect','Detect interruption at',m.detect,100,210,1)
   +controlCheck('fence','Fence old generation',m.fence);
 if(id==='effects')return controlSelect('fault','Fault placement',m.fault,[['reply-lost','Commit then lose reply'],['request-lost','Lose request before commit'],['none','Reply arrives']])
   +controlSelect('policy','Recovery policy',m.policy,[['same-key','Reconcile original ID'],['new-key','Blind retry with new ID'],['hold','Hold; verify manually']]);
 return controlRange('offered','Offered requests',m.offered,1,12,1,String)
   +controlRange('slots','Worker slots',m.slots,1,6,1,String)
   +controlRange('budget','Queue start budget',m.budget,0,8000,500,seconds)
   +controlCheck('bounded','Deflect beyond wait budget',m.bounded)
   +controlCheck('stagger','Stagger arrivals by 750 ms',m.stagger);
}
function svgStage(w,rows,domain,cursor,mobile,isSeconds=false) {
 const row=54,pad=24,left=mobile?135:152,right=w-38,firstY=67,h=firstY+rows.length*row+42;
 const x=v=>left+(right-left)*v/domain;
 const y=i=>firstY+i*row;
 let contents='';
 const text=(a,b,v,col=colors.paper,size=19,anchor='start',weight=600)=>{
   contents+=`<text x="${a}" y="${b}" fill="${col}" style="fill:${col}" font-size="${size}" text-anchor="${anchor}" font-weight="${weight}">${ehtml(v)}</text>`;
 };
 const line=(a,b,c,d,col=colors.grid,width=2,dash='')=>{
   contents+=`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${col}" stroke-width="${width}" ${dash?`stroke-dasharray="${dash}"`:''}/>`;
 };
 const box=(a,b,c,d,col,r=5,opacity=1)=>{
   if(c<=0||d<=0)return;
   contents+=`<rect x="${a}" y="${b}" width="${c}" height="${d}" rx="${r}" fill="${col}" opacity="${opacity}"/>`;
 };
 const dot=(a,b,r,col,border='none')=>{
   contents+=`<circle cx="${a}" cy="${b}" r="${r}" fill="${col}" stroke="${border}" stroke-width="2"/>`;
 };
 const diamond=(a,b,col)=>{
   contents+=`<path d="M${a} ${b-8} L${a+8} ${b} L${a} ${b+8} L${a-8} ${b} Z" fill="${col}"/>`;
 };
 const cross=(a,b,col)=>{line(a-6,b-6,a+6,b+6,col,3);line(a-6,b+6,a+6,b-6,col,3);};
 const ticks=5;
 for(let i=0;i<=ticks;i++){
   const v=domain*i/ticks,a=x(v);
   line(a,43,a,h-42,colors.grid,1,'4 5');
   text(a,32,isSeconds?`${+(v/1000).toFixed(1)}s`:`${Math.round(v)}`,colors.dim,16,'middle');
 }
 rows.forEach((label,i)=>{
   const yy=y(i);
   line(left,yy,right,yy,colors.grid,1);
   text(pad,yy+6,label,colors.paper,mobile?17:19);
 });
 const at=cursor*domain;
 function done() {
   if(cursor<.999){
     line(x(at),44,x(at),h-41,'#d9f5e5',1.4,'4 5');dot(x(at),48,4,colors.mint);
   }
   return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Timing diagram. Open the scenario data to read the same results as a table.">${contents}</svg>`;
 }
 return {x,y,text,line,box,dot,diamond,cross,done,at,h,left,right};
}
function packetChart(q,w,cursor,mobile) {
 const h=svgStage(w,q.packets.map(p=>`Packet ${p.seq}`),Math.max(200,Math.ceil((q.packets.at(-1).dueMs+12)/25)*25),cursor,mobile);
 const {x,y,box,dot,diamond,cross,line,text,at}=h;
 for(const [i,p] of q.packets.entries()){
   const yy=y(i),on=at>=p.dueMs;
   const col=p.state==='played'?colors.mint:colors.coral;
   dot(x(p.sentMs),yy,5,colors.ice);
   diamond(x(p.dueMs),yy,on?col:colors.dim);
   if(p.arrivalMs===null){
     if(on)cross(x(p.dueMs)+17,yy,col);
   }else if(at>=p.sentMs){
     const point=Math.min(p.arrivalMs,at);
     line(x(p.sentMs),yy,x(point),yy,colors.ice,3);
     dot(x(point),yy,at>=p.arrivalMs?6:11,at>=p.arrivalMs?colors.ice:colors.paper);
     if(p.state==='late'&&at>=p.arrivalMs)cross(x(p.arrivalMs)+13,yy,col);
   }
 }
 dot(h.left, h.h-19,5,colors.ice);text(h.left+14,h.h-12,'Send / arrival',colors.ice,16);
 diamond(Math.min(w-142,h.left+160),h.h-19,colors.mint);text(Math.min(w-130,h.left+173),h.h-12,'Playout deadline',colors.mint,16);
 return h.done();
}
function turnChart(q,w,cursor,mobile) {
 const stages=q.timeline.filter(b=>b.endMs>b.startMs);
 if(q.discarded)stages.splice(2,0,{...q.discarded,label:'Discarded',kind:'discard'});
 const short={endpoint:'Endpoint',asr:'ASR final',model:'Model text',tts:'Audio build',hold:'Hold audio',playout:'Playout',discard:'Discarded'};
 const cols={endpoint:colors.ice,asr:'#bed9ff',model:colors.mint,tts:'#b1f0ab',hold:colors.amber,playout:colors.mint,discard:colors.coral};
 const domain=Math.ceil(Math.max(q.serialMs,q.audibleMs)/100)*100+50;
 const h=svgStage(w,stages.map(s=>short[s.kind]),domain,cursor,mobile);
 const {x,y,box,dot,line,text,at}=h;
 line(x(q.finalAsrMs),49,x(q.finalAsrMs),h.h-38,colors.amber,1.4,'5 5');
 for(const [i,s] of stages.entries()){
   const yy=y(i),width=x(s.endMs)-x(s.startMs);
   box(x(s.startMs),yy-12,width,24,colors.grid);
   if(at>=s.startMs){
     box(x(s.startMs),yy-12,x(Math.min(at,s.endMs))-x(s.startMs),24,cols[s.kind]);
     if(at>=s.endMs)dot(x(s.endMs),yy,5,s.kind==='discard'?colors.coral:colors.paper);
   }
 }
 if(at>=q.audibleMs)text(Math.min(w-24,x(q.audibleMs)),h.h-14,'Audible '+q.audibleMs+' ms',colors.mint,18,'end',700);
 else text(h.left,h.h-14,'Final transcript gate',colors.amber,17);
 return h.done();
}
function interruptChart(q,w,cursor,mobile) {
 const h=svgStage(w,q.frames.map(f=>`Gen ${f.generation} · ${f.id}`),300,cursor,mobile);
 const {x,y,box,dot,line,text,cross,at}=h;
 line(x(q.callerMs),43,x(q.callerMs),h.h-45,colors.ice,1.7,'4 5');
 line(x(q.detectedMs),43,x(q.detectedMs),h.h-45,colors.amber,2);
 for(const [i,f] of q.frames.entries()){
   const yy=y(i),color=f.generation===2?colors.ice:f.state==='played'?colors.mint:colors.coral;
   if(at>=f.arrivedMs)dot(x(f.arrivedMs),yy,5,color);
   const width=x(f.endMs)-x(f.startMs);
   box(x(f.startMs),yy-11,width,22,colors.grid);
   if(f.state==='played'&&at>=f.startMs)box(x(f.startMs),yy-11,x(Math.min(f.endMs,at))-x(f.startMs),22,color);
   if(f.state!=='played'&&at>=Math.max(q.detectedMs,f.arrivedMs)){
     line(x(f.startMs),yy,x(f.endMs),yy,colors.coral,2,'4 5');cross(x(f.startMs)+width/2,yy,color);
   }
 }
 text(h.left,h.h-14,'Caller speaks',colors.ice,16);
 text(h.left+139,h.h-14,'Interrupt detected',colors.amber,16);
 return h.done();
}
function effectChart(q,w,cursor,mobile) {
 const actor=['Agent','Network','Store'];
 const rows=['Agent','Path','Destination'];
 const h=svgStage(w,actor,350,cursor,mobile);
 const {x,y,dot,line,diamond,cross,text,at}=h;
 const c={send:colors.ice,commit:colors.mint,receipt:colors.mint,lost:colors.coral,unknown:colors.amber,query:colors.ice};
 let prior=null;
 const raw=q.events.map(z=>({...z,actor:z.actor==='Caller'?'Agent':z.actor}));
 const index=v=>rows.indexOf(v==='Agent'?'Agent':v);
 for(const [i,z] of raw.entries()){
   const j=index(z.actor);
   if(prior){
     const p=Math.max(0,Math.min(1,(at-prior.at)/(z.at-prior.at)));
     const end=x(prior.at)+(x(z.at)-x(prior.at))*p;
     const ey=y(index(prior.actor))+(y(j)-y(index(prior.actor)))*p;
     if(p){line(x(prior.at),y(index(prior.actor)),end,ey,c[z.kind],2,'6 5');if(p<1)dot(end,ey,6,c[z.kind]);}
   }
   if(at>=z.at){
     if(z.kind==='lost')cross(x(z.at),y(j),c[z.kind]);
     else if(z.kind==='commit')diamond(x(z.at),y(j),c[z.kind]);
     else dot(x(z.at),y(j),7,c[z.kind]);
     text(x(z.at),y(j)-16,String(i+1),c[z.kind],17,'middle',700);
   }
   prior=z;
 }
 text(h.left,h.h-14,'Numbered events read below',colors.dim,16);
 return h.done();
}
function capacityChart(q,w,cursor,mobile) {
 const labels=Array.from({length:q.slots},(_,i)=>`Worker ${i+1}`);
 if(q.deflected)labels.push('Deflected');
 const end=Math.max(3000,...q.requests.map(r=>r.endMs??r.arrivalMs));
 const h=svgStage(w,labels,Math.ceil(end/1000)*1000+1000,cursor,mobile,true);
 const {x,y,box,text,dot,cross,at}=h;
 const rejectsAt=new Map();
 for(const r of q.requests){
   if(r.startMs===null){
     const count=rejectsAt.get(r.arrivalMs)??0;
     rejectsAt.set(r.arrivalMs,count+1);
     const pos=Math.min(h.right-8,Math.max(x(r.arrivalMs),h.left+8)+24*count);
     if(at>=r.arrivalMs){cross(pos,y(q.slots),colors.coral);text(pos,y(q.slots)-17,String(r.id),colors.coral,16,'middle');}
     continue;
   }
   const yy=y(r.worker-1),col=r.state==='miss'?colors.coral:colors.mint;
   box(x(r.startMs),yy-14,x(r.endMs)-x(r.startMs)-3,28,colors.grid);
   if(at>=r.startMs){
     box(x(r.startMs),yy-14,x(Math.min(r.endMs,at))-x(r.startMs)-3,28,col);
     if(at>r.startMs+550)text(x(r.startMs)+11,yy+6,String(r.id),colors.ink,17,'start',800);
   }
   if(at>=r.arrivalMs&&r.waitMs>0&&at<r.startMs)dot(x(at),yy-20,4,colors.ice);
 }
 text(h.left,h.h-14,'Job numbers shown inside service spans',colors.dim,16);
 return h.done();
}
function evaluate(id,m) {
 if(id==='packets'){
   const q=playout(m.buffer,m.spike,m.drop),p=q.packets[2];
   const evidence=p.arrivalMs===null?`Packet 3 is missing. More buffer cannot play bytes that never arrived.`:
    `Packet 3 arrives at ${describeMs(p.arrivalMs)}. Its deadline is ${describeMs(p.dueMs)}. First playout is ${describeMs(q.firstPlayoutMs)}.`;
   const metric=`${q.played} of 5 played`;
   return {metric,evidence,q,chart:packetChart,axis:Math.max(200,Math.ceil((q.packets.at(-1).dueMs+12)/25)*25),
    notes:`There is one 20 ms media frame per packet in this fixture, with a 48 kHz RTP clock. Start deadlines at first arrival + buffer, then add one frame period per packet. Exact deadline ties count as playable. A late or missing slot needs concealment or silence here. The lab models neither adaptive buffering nor codec recovery. Smoothed RTP jitter for these arrivals is ${q.jitterMs.toFixed(2)} ms, a different quantity from a playout buffer.`,
    table:detailsTable('Packet timings in milliseconds',['Slot','Sent','Arrived','Due','Outcome'],
      q.packets.map(p=>[p.seq,p.sentMs,p.arrivalMs??'Missing',p.dueMs,p.state]))};
 }
 if(id==='turn'){
   const q=turnLatency(m.endpoint,m.model,m.speculate,!m.changed);
   return {metric:describeMs(q.audibleMs),evidence:q.discarded?`Discard revised draft at ${describeMs(q.finalAsrMs)} and restart from final transcript.`:
    m.speculate?`Overlap saves ${describeMs(q.serialMs-q.audibleMs)} on this trace. First audio waits for transcript confirmation.`:
    `Serial path. Transcript final at ${describeMs(q.finalAsrMs)}. First synthesized audio at ${describeMs(q.firstAudioReadyMs)}.`,
    q,chart:turnChart,axis:Math.ceil(Math.max(q.serialMs,q.audibleMs)/100)*100+50,
    notes:'A usable partial transcript appears at 80 ms. Final ASR adds 45 ms after the endpoint. TTS adds 75 ms to the useful text. First output adds 50 ms after the later of first audio ready and transcript validation. Speculation spends work on an unconfirmed draft; no tool writes are modeled.',
    table:detailsTable('One synthetic turn in milliseconds',['Stage','Start','End'],
      q.timeline.filter(s=>s.startMs!==s.endMs).map(s=>[s.label,s.startMs,s.endMs]))};
 }
 if(id==='interrupt'){
   const q=interruption(m.detect,m.fence);
   return {metric:describeMs(q.tailAfterDetectMs)+' old audio',evidence:`${q.staleDispatched} stale frames dispatched after detection. The last old audio ends at ${describeMs(q.lastOldMs)}.`,
    q,chart:interruptChart,axis:300,
    notes:'Local detection occurs 15 ms after the caller starts. The fenced version flushes queued old frames and rejects late arrivals for the old generation. Audio already dispatched is assumed to finish. A frame scheduled at the detection time counts as still under control of the fence.',
    table:detailsTable('Generation and speaker slots',['Frame','Generation','Ready','Start','Outcome'],
      q.frames.map(f=>[f.id,f.generation,describeMs(f.arrivedMs),describeMs(f.startMs),f.state]))};
 }
 if(id==='effects'){
   const q=effectTrial(m.fault,m.policy);
   return {metric:`${q.effects} effect${q.effects===1?'':'s'}`,evidence:`Result ${q.result}. ${q.duplicateEffects} duplicate reservation${q.duplicateEffects===1?'':'s'}. Intended exactly one.`,
    q,chart:effectChart,axis:350,
    notes:'The destination in this exercise stores reservations with an operation ID and supports authoritative lookup. The same-ID operation can safely return the first result or apply once if absent. With no trustworthy destination evidence, keep an uncertain result on hold. This trace does not implement an external write or exactly-once delivery.',
    table:detailsTable('Numbered trace',['Event','Time','What happened'],
      q.events.map((z,i)=>[i+1,describeMs(z.at),z.label]))};
 }
 const q=admission(m.offered,m.slots,m.budget,m.bounded,m.stagger?750:0);
 const end=Math.max(3000,...q.requests.map(x=>x.endMs??x.arrivalMs));
 return {metric:`${q.inBudget} of ${q.offered} on time`,evidence:`${q.deflected} deflected · ${q.misses} started late. Served-only p95 wait ${q.p95ServedWaitMs===null?'unavailable':seconds(q.p95ServedWaitMs)}.`,
  q,chart:capacityChart,axis:Math.ceil(end/1000)*1000+1000,
  notes:'Every admitted job occupies one worker for exactly 3 s in this deterministic first-come, first-served simulation. Use all offered requests for the deadline rate, and show what happened to the deflected requests separately. The p95 wait is nearest rank among admitted jobs only.',
  table:detailsTable('Queue waiting in seconds, before service',['Job','Arrival','Predicted wait','Outcome'],
    q.requests.map(z=>[z.id,seconds(z.arrivalMs),seconds(z.waitMs),z.state]))};
}

class CallExperiments extends HTMLElement{
 constructor(){
   super();this.attachShadow({mode:'open'});
   this.mode=0;this.state={...defaults};this.cursor=1;this.animation=0;
 }
 connectedCallback(){
   if(this.ready)return;
   this.ready=true;
   this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   this.listeners=new AbortController();
   const opts={signal:this.listeners.signal};
   this.shadowRoot.innerHTML=`<style>${css}</style>
    <section class="console" aria-label="Voice systems field lab">
    <header><div><h2>Where a call goes sideways</h2><p>Five offline experiments with timing diagrams and worked traces.</p></div><span class="badge">SIMULATED CALLS</span></header>
    <nav class="tabs" role="tablist" aria-label="Call experiments"></nav><div class="panel"></div></section>`;
   this.shadowRoot.addEventListener('click',ev=>{
     const selected=ev.target.closest('button[data-tab]');
     if(selected)this.select(+selected.dataset.tab,false);
     if(ev.target.closest('[data-play]'))this.toggle();
   },opts);
   this.shadowRoot.addEventListener('keydown',ev=>{
     if(!ev.target.closest('[data-tab]'))return;
     let next=this.mode;
     if(ev.key==='ArrowRight')next++;
     else if(ev.key==='ArrowLeft')next--;
     else if(ev.key==='Home')next=0;
     else if(ev.key==='End')next=experiments.length-1;
     else return;
     ev.preventDefault();this.select((next+experiments.length)%experiments.length,true);
   },opts);
   this.shadowRoot.addEventListener('input',ev=>{
     const ctrl=ev.target;
     if(ctrl.matches('[data-cursor]')){
       this.pause();this.cursor=+ctrl.value/1000;this.draw();return;
     }
     const key=ctrl.dataset.control;
     if(!key)return;
     this.pause();this.cursor=1;
     this.state[key]=ctrl.type==='checkbox'?ctrl.checked:ctrl.type==='range'?+ctrl.value:ctrl.value;
     if(key==='speculate')this.shadowRoot.querySelector('[data-control="changed"]').disabled=!ctrl.checked;
     const o=this.shadowRoot.querySelector(`[data-value="${key}"]`);
     if(o)o.value=key==='budget'?seconds(this.state[key]):key==='offered'||key==='slots'?this.state[key]:describeMs(this.state[key]);
     this.updateResults();
   },opts);
   this.observer=new ResizeObserver(()=>{const mobile=this.clientWidth<550;if(mobile!==this.mobile){this.mobile=mobile;this.draw();}});
   this.observer.observe(this);
   this.select(0,false);
 }
 disconnectedCallback(){this.pause();this.observer?.disconnect();this.listeners?.abort();this.ready=false;}
 select(n,focus){
   this.pause();this.mode=n;this.cursor=1;
   this.shadowRoot.querySelector('.tabs').innerHTML=experiments.map(([id,name],i)=>
    `<button type="button" role="tab" id="tab-${id}" data-tab="${i}" aria-selected="${n===i}" aria-controls="view-${id}" tabindex="${n===i?0:-1}">${name}</button>`).join('');
   const [id,name,title,intro]=experiments[n];
   const panel=this.shadowRoot.querySelector('.panel');
   panel.id=`view-${id}`;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',`tab-${id}`);
   panel.innerHTML=`<div class="heading"><h3>${title}</h3><p>${intro}</p></div>
    <div class="chart"><div data-chart></div><div class="transport">
    <button type="button" data-play>Animate</button><input type="range" min="0" max="1000" step="1" value="1000" data-cursor aria-label="Scrub the timeline"><output data-position></output></div></div>
    <aside class="side"><div class="measure" aria-live="polite"><strong data-result></strong><p data-evidence></p></div>
    <div class="controls">${controls(id,this.state)}</div></aside>
    <details><summary>Read the scenario data</summary><div data-details></div></details>`;
   this.updateResults();
   if(focus)this.shadowRoot.querySelector('[aria-selected="true"]').focus();
 }
 updateResults(){
   this.model=evaluate(experiments[this.mode][0],this.state);
   this.shadowRoot.querySelector('[data-result]').textContent=this.model.metric;
   this.shadowRoot.querySelector('[data-evidence]').textContent=this.model.evidence;
   this.shadowRoot.querySelector('[data-details]').innerHTML=`<p>${ehtml(this.model.notes)}</p>${this.model.table}`;
   this.draw();
 }
 draw(){
   if(!this.model)return;
   const root=this.shadowRoot,m=this.model;
   root.querySelector('[data-chart]').innerHTML=m.chart(m.q,this.mobile?540:760,this.cursor,this.mobile);
   const now=Math.round(this.cursor*m.axis);
   root.querySelector('[data-position]').value=this.mode===4?seconds(now):describeMs(now);
   const seek=root.querySelector('[data-cursor]');
   seek.value=Math.round(this.cursor*1000);
   seek.setAttribute('aria-valuetext',this.mode===4?seconds(now):describeMs(now));
 }
 pause(){
   if(this.animation)cancelAnimationFrame(this.animation);
   this.animation=0;
   const play=this.shadowRoot.querySelector('[data-play]');if(play)play.textContent='Animate';
 }
 toggle(){
   if(this.animation){this.pause();return;}
   const begun=performance.now();
   const initial=this.cursor>=.999?0:this.cursor;
   this.cursor=initial;this.draw();
   const play=this.shadowRoot.querySelector('[data-play]');
   play.textContent='Pause';
   let last=-1;
   const tick=now=>{
     const p=Math.min(1,initial+(now-begun)/5200);
     const quantized=this.reduced?Math.floor(p*7)/7:p;
     if(p>=1){this.cursor=1;this.draw();this.pause();return;}
     if(quantized!==last){this.cursor=quantized;this.draw();last=quantized;}
     this.animation=requestAnimationFrame(tick);
   };
   this.animation=requestAnimationFrame(tick);
 }
}
if(!customElements.get('call-experiments'))customElements.define('call-experiments',CallExperiments);

})();
