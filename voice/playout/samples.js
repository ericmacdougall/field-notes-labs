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
})(globalThis)

