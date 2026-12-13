;(()=>{'use strict'
if(customElements.get('playout-lab'))return
const apiHolder={};
// Real PCM, synthetic queue. All boundaries use integer sample positions [start, end).
(function(root){
  'use strict'
  const rate=48000, perMs=48, detect=600, oldEnd=1000
  function tone(pcm,from,to,hz){
    const n=(to-from)*perMs
    for(let i=0;i<n;i++){
      // A 4 ms taper avoids abrupt edges. Evaluate midway through the sample.
      const gain=Math.min(1,(i+.5)/192,(n-i-.5)/192)
      const v=Math.round(6200*gain*Math.sin(2*Math.PI*(i+.5)*hz/rate))
      pcm[from*perMs+i]=v
    }
  }
  function render(mode,relay=50,device=100,hardware=0){
    if(!['unchecked','clear','fenced'].includes(mode))throw Error('unknown policy')
    for(const ms of [relay,device,hardware]){
      if(!Number.isInteger(ms)||ms<0||ms>400)throw Error('use whole milliseconds from 0 to 400')
    }
    if(hardware>device)throw Error('committed frames must be in the device queue')
    const pcm=new Int16Array(2*rate)
    tone(pcm,120,600,300)
    // The old answer is modeled as 400 ms of pre-sent sound. A pair of alternating pitches
    // makes it recognizable. The second answer is always the same two lower notes.
    for(let i=0;i<8;i++)tone(pcm,600+i*50,650+i*50,i%2?1000:800)
    tone(pcm,1200,1400,400)
    tone(pcm,1490,1690,500)
    const arrived=mode==='unchecked'?null:detect+relay
    const endAtDevice=arrived===null?oldEnd:Math.min(oldEnd,arrived+device)
    const fenceAt=mode==='fenced'?detect+hardware:oldEnd
    let stale=0,cleared=0,muted=0
    for(let i=detect*perMs;i<oldEnd*perMs;i++){
      if(i>=endAtDevice*perMs){pcm[i]=0;cleared++}
      else if(i>=fenceAt*perMs){pcm[i]=0;muted++}
      else stale++
    }
    // A synthetic receipt returns on both drain and clear. It cannot reveal speaker output.
    return {pcm,stale,muted,cleared,arrived,endAtDevice,returned:true,
      reason:cleared?'cleared':'drained',staleMs:stale/perMs}
  }
  function wav(samples){
    const bytes=2*samples.length
    const out=new Uint8Array(44+bytes),view=new DataView(out.buffer)
    const u16=(i,v)=>view.setUint16(i,v,true)
    const u32=(i,v)=>view.setUint32(i,v,true)
    const label=(i,s)=>{for(const ch of s)out[i++]=ch.charCodeAt(0)}
    label(0,'RIFF');u32(4,36+bytes);label(8,'WAVEfmt ');u32(16,16);u16(20,1)
    u16(22,1);u32(24,rate);u32(28,rate*2);u16(32,2);u16(34,16)
    label(36,'data');u32(40,bytes)
    samples.forEach((s,i)=>view.setInt16(44+i*2,s,true))
    return out
  }
  const api={render,wav,rate}
  if(typeof module!=='undefined'&&module.exports)module.exports=api
  else root.PlayoutModel=api
})(apiHolder)


const model=apiHolder.PlayoutModel
// Display a peak envelope of the same 96,000 PCM positions sent to Web Audio.
const slider=(id,label,end,initial)=>`<label><span>${label}<b id="${id}N"></b></span>
<input id="${id}" type="range" min="0" max="${end}" value="${initial}" step="1"></label>`
const markup=`<style>
:host{display:block;container-type:inline-size;min-width:0;color:#132e36;text-align:left;color-scheme:light;--ink:#142d36;--green:#095c49;--mint:#84e2bd;--line:#bdcfc9;--sand:#f8f5ea;--font:ui-monospace,monospace;font:16px/1.48 system-ui,sans-serif}
*{box-sizing:border-box;min-width:0}
section{border-radius:20px;border:1px solid var(--line);padding:clamp(12px,4cqw,28px);background:var(--sand)}
header,label span,.time,.readout,.actions{display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap}
h3{font:700 clamp(26px,5cqw,40px)/1.05 Georgia,serif;margin:0;letter-spacing:-.04em}
p{font-size:15px;margin:9px 0}
button,input{color:inherit;font:inherit;cursor:pointer}
button{border:1px solid #8da49e;border-radius:10px;font-size:14px;font-weight:700;background:white;padding:8px 12px;min-height:44px}
button:hover{box-shadow:0 0 0 1px #13755a}
button[aria-pressed=true]{color:white;background:var(--ink);border-color:var(--ink)}
nav{margin:14px 0;display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
:focus-visible{outline:3px solid #ad480c;outline-offset:2px}
.board{border-radius:13px;background:var(--ink);color:white;padding:16px;font-variant-numeric:tabular-nums}
.readout b{font:700 28px var(--font);color:var(--mint)}
#count{font-size:14px}
.scope{position:relative;margin:12px 0 6px}
canvas{display:block;width:100%;height:112px}
#cursor{position:absolute;top:0;height:100%;left:0;width:2px;background:#fff}
.time{font:600 13px var(--font);color:#cde1e5}
.time b{color:#ffb687}
#play{background:var(--mint);color:var(--ink);border:0;min-width:94px}
.actions{margin-top:16px}.actions button:focus-visible{outline-color:#ffb687}
#progress{flex:1;accent-color:var(--mint);height:12px;max-width:100%}
#now{font:14px var(--font)}
label{display:block;margin-top:10px;font-size:14px;font-weight:650}
input{width:100%;height:30px;accent-color:var(--green);margin:0}
label b{color:var(--green);font:600 14px var(--font)}
label:has(:disabled){opacity:.62}input:disabled{cursor:default}
#story{padding:11px 14px;border-left:4px solid var(--green);background:#e6efe5;font-size:14px}
small,details p{display:block;color:#405752;font-size:14px}
summary{font-size:14px;font-weight:660;cursor:pointer;padding-top:8px}
@container(max-width:415px){nav button{font-size:13px;padding:5px 2px}.board{padding:11px}.actions{display:grid;grid-template-columns:1fr 1fr}#progress{grid-row:1;grid-column:1/-1;width:100%}#now{text-align:right} .time{font-size:12px}}
</style>
<section aria-label="Audible interruption lab">
<header><h3>Hear the cutoff</h3><button type="button" id="reset">Reset</button></header>
<p>The high note is the old answer after a correction. Start at a comfortable volume. Try each player and compare how long that note survives.</p>
<nav aria-label="Stop policy">
<button id="unchecked" type="button">No stop</button><button id="clear" type="button">Clear queue</button><button id="fenced" type="button">Player check</button>
</nav>
<div class="board">
<div class="readout" role="status"><b id="stale"></b><span id="count"></span></div>
<div class="scope"><canvas width="1000" height="200" aria-hidden="true"></canvas><i id="cursor"></i></div>
<div class="time"><span>First</span><b>Old · 600 ms</b><span>New · 1,200 ms</span></div>
<div class="actions"><button type="button" id="play">Play</button><progress id="progress" max="2000" value="0" aria-label="Playback position"></progress><span id="now">0 ms</span></div>
</div>
<p id="story"></p>
${slider('relay','Time for clear to arrive',400,50)}
${slider('device','Queued at device',400,100)}
${slider('hardware','Already handed to hardware',100,0)}
<small>All audio is generated in this page. The display counts samples in the file. No microphone, network calls or real conversations.</small>
<details><summary>What does a returned marker prove?</summary><p>The simulated service returns a marker after normal completion and after clearing the queue. A marker alone can't tell those outcomes apart. A device may still have audio waiting to play.</p><p>The last control models the part of the device queue beyond the player's reach at detection. It affects the player check only. The moving line follows the browser audio clock, which may differ from physical output.</p></details>
</section>`

class Player extends HTMLElement{
 connectedCallback(){
  if(this.shadowRoot)return
  const root=this.attachShadow({mode:'open'})
  root.innerHTML=markup
  const el=id=>root.getElementById(id),n=id=>+el(id).value
  const put=(id,v)=>{el(id).textContent=v}
  const cv=root.querySelector('canvas').getContext('2d')
  let policy='clear', signal, ctx, src, frame, serial=0, busy=false
  const motion=matchMedia('(prefers-reduced-motion:reduce)')
  const position=ms=>{
    el('progress').value=ms
    put('now',ms.toLocaleString('en-US')+' ms')
    el('cursor').style.left=ms/20+'%'
  }
  const stop=(ended=false)=>{
    serial++
    busy=false
    if(frame)cancelAnimationFrame(frame)
    if(src){src.onended=null;if(!ended)src.stop();src.disconnect();src=null}
    position(ended?2000:0)
    put('play','Play')
  }
  this.shutdown=()=>{stop();if(ctx)ctx.close();ctx=null}
  function draw(){
    stop()
    const local=policy==='fenced'
    el('device').disabled=el('relay').disabled=policy==='unchecked'
    el('hardware').max=el('device').value
    el('hardware').disabled=!local
    for(const name of ['unchecked','clear','fenced'])el(name).setAttribute('aria-pressed',String(policy===name))
    for(const name of ['relay','device','hardware'])put(name+'N',n(name)+' ms')
    signal=model.render(policy,n('relay'),n('device'),n('hardware'))
    const {pcm,stale,staleMs,muted,cleared,arrived}=signal
    put('stale',staleMs+' ms')
    put('count',stale.toLocaleString('en-US')+' old sample positions')
    put('story',(arrived===null?'No clear sent. ':'Clear reaches the service at '+arrived+' ms. ')+
      cleared/48+' ms cleared there, '+muted/48+' ms muted at the player, '+staleMs+' ms of old audio left. Marker returned.')
    cv.clearRect(0,0,1000,200)
    cv.fillStyle='#49393b';cv.fillRect(300,0,200,200)
    cv.fillStyle='#668089';cv.fillRect(0,99,1000,2)
    for(let i=0;i<400;i++){
      let peak=0
      for(let j=0;j<240;j++)peak=Math.max(peak,Math.abs(pcm[i*240+j]))
      const duration=peak/6200*70
      cv.fillStyle=i<120?'#a7ceff':i<200?'#ffb687':'#84e2bd'
      cv.fillRect(2.5*i,100-duration,1.75,2*duration)
    }
    cv.fillStyle='#ffb687';cv.fillRect(300,0,3,200)
  }
  const reset=()=>{
    policy='clear'
    for(const input of root.querySelectorAll('input'))input.value=input.defaultValue
    draw()
  }
  for(const mode of ['unchecked','clear','fenced'])el(mode).onclick=()=>{policy=mode;draw()}
  root.addEventListener('input',draw)
  el('reset').onclick=reset
  el('play').onclick=async()=>{
    if(busy){stop();return}
    const ticket=++serial
    busy=true
    try{
      ctx??=new AudioContext()
      if(ctx.state==='suspended')await ctx.resume()
      if(ticket!==serial)return
      const buf=ctx.createBuffer(1,signal.pcm.length,48000)
      const output=buf.getChannelData(0)
      for(let i=0;i<output.length;i++)output[i]=signal.pcm[i]/32768
      src=ctx.createBufferSource()
      src.buffer=buf
      src.connect(ctx.destination)
      src.onended=()=>{if(ticket===serial)stop(true)}
      const zero=ctx.currentTime
      src.start(zero)
      put('play','Stop')
      let previous=-1
      const tick=()=>{
        const ms=Math.max(0,Math.min(2000,Math.floor((ctx.currentTime-zero)*1000)))
        const current=motion.matches?Math.floor(ms/200)*200:ms
        if(current!==previous)position(current)
        previous=current
        frame=requestAnimationFrame(tick)
      }
      tick()
    }catch{
      if(ticket===serial){stop();put('story','Playback unavailable. Read the waveform and counts, or use the offline files.')}
    }
  }
  reset()
 }
 disconnectedCallback(){this.shutdown?.()}
}
customElements.define('playout-lab',Player)


})()
