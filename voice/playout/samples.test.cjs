const {test}=require('node:test')
const assert=require('node:assert/strict')
const {render,wav}=require('./samples.js')
const range=(x,i,j)=>x.slice(i*48,j*48)
const peak=x=>x.reduce((p,v)=>Math.max(p,Math.abs(v)),0)
const measured=x=>{
  const active=range(x,600,1000)
  let n=active.length
  while(n>0&&!active[n-1]) --n
  return n
}
test('identical lead-in and new answer, only the stale region changes',()=>{
  const raw=render('unchecked')
  for(const [mode,n] of [['unchecked',19200],['clear',7200],['fenced',0]]){
    const {pcm,stale,returned}=render(mode)
    assert.equal(pcm.length,96000)
    assert.equal(peak(range(pcm,0,120)),0)
    assert.ok(peak(range(pcm,120,600))>4500)
    assert.ok(peak(range(pcm,1200,1700))>4500)
    assert.ok(peak(pcm)<=6600)
    assert.deepEqual(range(pcm,0,600),range(raw.pcm,0,600))
    assert.deepEqual(range(pcm,1000,2000),range(raw.pcm,1000,2000))
    assert.equal(stale,n)
    assert.equal(measured(pcm),n)
    assert.equal(returned,true)
  }
})
test('clearing at the service still leaves queued device audio',()=>{
  const {stale,cleared,muted}=render('clear',50,100)
  assert.equal(stale,7200)
  assert.equal(cleared,12000)
  assert.equal(muted,0)
  assert.equal(render('fenced',50,100).muted,7200)
  assert.equal(measured(render('fenced',50,100,12).pcm),576)
})
test('conserve every sample position across delays and hardware handoff',()=>{
  for(const net of [0,1,20,50,200,400])for(const queued of [0,1,50,100,250,400]){
    for(const mode of ['unchecked','clear','fenced']){
      const x=render(mode,net,queued,Math.min(queued,7))
      assert.equal(x.stale+x.cleared+x.muted,19200)
      assert.equal(measured(x.pcm),x.stale)
    }
  }
})
test('mono 16-bit WAV header and payload survive a round trip',()=>{
  const out=render('clear')
  const b=Buffer.from(wav(out.pcm))
  assert.equal(b.toString('ascii',0,4),'RIFF')
  assert.equal(b.readUInt32LE(4)+8,b.length)
  assert.equal(b.readUInt16LE(20),1)
  assert.equal(b.readUInt16LE(22),1)
  assert.equal(b.readUInt32LE(24),48000)
  assert.equal(b.readUInt16LE(34),16)
  assert.equal(b.readUInt32LE(40),192000)
  for(let i=0;i<96000;i++)assert.equal(b.readInt16LE(44+i*2),out.pcm[i])
})
test('reject invalid time and policy inputs',()=>{
  for(const x of [NaN,-2,1.2,401])assert.throws(()=>render('clear',x))
  assert.throws(()=>render('fenced',50,0,16))
  assert.throws(()=>render('other'))
})
