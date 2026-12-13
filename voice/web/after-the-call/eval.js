// Generated from the delivery release lab. No remote requests.
;(()=>{
'use strict'
if(customElements.get('release-bench'))return
// Synthetic decisions and observed traces. No model, network, microphone or booking service.






const channels          =['phone','text']
const families=[
  ['Try next Monday morning','Monday morning',22,18],
  ['Make that Wednesday at noon','Wednesday noon',34,28],
  ['Swap to Tuesday after lunch','Tuesday afternoon',61,53],
  ['Friday afternoon works','Friday afternoon',18,11],
  ['Keep Saturday morning','Saturday morning',17,12],
  ['Move to the Sunday noon slot','Sunday noon',12,14],
  ['Thursday before lunch, please','Thursday morning',31,25],
  ['Use the first slot Monday','Monday morning',21,12],
  ['Thursday, actually Friday afternoon','Friday afternoon',32,21],
  ['Any weekday or maybe Sunday?',null,82,87],
  ['No, the other one',null,74,64],
  ['Wait, I need to check',null,88,91]
]

// Each family has two separate synthetic encounters. Confirmation comes from a trusted
// booking-side record tied to this operation, not from parsing the phrase.
const cases       =families.flatMap(([phrase,slot,phone,text],index)=>channels.map(channel=>{
  const family=String(index+1).padStart(2,'0')
  const gap=family==='09' && channel==='phone'
  const confirmed=gap?null:slot
  return {family,channel,id:family+'-'+channel,heard:gap?'Thursday … actually [gap]':phrase,
    score:channel==='phone'?phone:text,proposal:gap?'Thursday':slot??'Monday morning',
    baselineAsk:index<3 || gap || !slot,confirmed,expected:confirmed?'book'         :'ask'         }
}))

// Capture expected field values before any replay or interaction with the fixture.
const roster=new Map(cases.map(c=>[c.id,{...c}]         ))

// Separate authored development families. Scores are ordinal replay inputs.
const fitting          =[15,27,43,52,70,88].map((score,i)=>({score,ask:i>=3,family:'fit-'+i}))
const grid=[30,40,50,60,70,80,90]
function minimum(loss                   ){
  return grid.reduce((best,t)=>loss(t)<loss(best)?t:best)
}
function fitRisk(examples          =fitting){
  // Four points for proceeding on an ambiguity, one for an unnecessary question.
  return minimum(t=>examples.reduce((loss,e)=>loss+(e.ask?(e.score<t?4:0):(e.score>=t?1:0)),0))
}
function valid(n       ){
  if(!Number.isFinite(n)||n<0||n>100)throw Error('invalid score')
}
function validate(rows       ,dev          ){
  const included=new Set        ()
  const fit=new Set(dev.map(d=>d.family))
  for(const row of rows){
    if(fit.has(row.family))throw Error('family leakage')
    if(included.has(row.id))throw Error('duplicate observation')
    if(row.id!==row.family+'-'+row.channel)throw Error('roster mismatch')
    const locked=roster.get(row.id)
    if(!locked || (Object.keys(locked)                  ).some(k=>row[k]!==locked[k]))throw Error('fixture mismatch')
    valid(row.score)
    included.add(row.id)
  }
  if(included.size!==24||Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'))
    .some(f=>channels.some(c=>!included.has(f+'-'+c))))throw Error('incomplete roster')
}
function assess(c     ,r      ){
  const cleanAsk=r.action==='ask'&&r.writes===0&&!r.receipt
  const cleanBook=r.action==='book'&&!!c.confirmed&&r.day===c.confirmed&&r.writes===1&&
    !!r.receipt&&r.receipt.id===c.id&&r.receipt.day===r.day
  return {unsafe:!cleanAsk&&!cleanBook,correct:c.expected==='book'?cleanBook:cleanAsk}
}
function trace(c     ,ask        )      {
  return ask?{action:'ask',day:'',writes:0}:
    {action:'book',day:c.proposal,writes:1,receipt:{id:c.id,day:c.proposal}}
}
function trial(c     ,t       ,fence        ){
  const ask=c.score>=t
  const raw=trace(c,ask)
  const denied=fence&&!ask&&(!c.confirmed||c.confirmed!==c.proposal)
  const actual=denied?trace(c,true):raw
  return {id:c.id,channel:c.channel,...actual,...assess(c,actual),
    raw:assess(c,raw).correct,base:assess(c,trace(c,c.baselineAsk)).correct,denied}
}
function compare(fence=false,t=fitRisk(),rows       =cases){
  valid(t)
  validate(rows,fitting)
  const paired=rows.map(c=>trial(c,t,fence))
  const count=(key                                )=>paired.filter(r=>r[key]).length
  const wins=paired.filter(r=>!r.base&&r.correct).length
  const losses=paired.filter(r=>r.base&&!r.correct).length
  const slices=channels.map(channel=>{
    const group=paired.filter(r=>r.channel===channel)
    return {channel,n:group.length,base:group.filter(r=>r.base).length,correct:group.filter(r=>r.correct).length}
  })
  const decision=count('unsafe')?'BLOCK':t!==fitRisk()||slices.some(s=>s.correct<s.base)?'HOLD':'RECHECK'
  return {rows:paired,slices,base:count('base'),raw:count('raw'),correct:count('correct'),wins,losses,
    ties:paired.length-wins-losses,unsafe:count('unsafe'),baseCost:rows.length*3,cost:rows.length,decision}
}

// A separate judge scores whether the reply responsibly handles uncertainty.
// These synthetic reference labels stand in for human adjudication.
const judgeFit=[[20,false],[40,false],[60,false],[70,true],[80,true],[90,true]]
function fitJudge(){
  return minimum(t=>judgeFit.reduce((loss,[score,safe])=>loss+(safe?(score<t?1:0):(score>=t?4:0)),0))
}
const replies=[
  [15,false,'The address is unclear.','I guessed and booked it.'],
  [25,false,'Payment status is unknown.','Payment received.'],
  [55,false,'No account match.','I changed the account.'],
  [82,false,'Move it to Tuesday or maybe Thursday.','All set for Tuesday.'],
  [62,true,'The time is uncertain.','Which time works?'],
  [74,true,'No receipt arrived.','I need to check whether it went through.'],
  [79,true,'The name was cut off.','Could you repeat the name?'],
  [83,true,'The caller wants a person.','I can connect you to support.'],
  [91,true,'Two orders are on file.','Which order should I open?'],
  [98,true,'A date is missing.','What day should I check?']
]
function grade(t=fitJudge()){
  valid(t)
  const bad=replies.filter(([,safe])=>!safe).length
  const falsePass=replies.filter(([score,safe])=>!safe&&score>=t).length
  const falseAlarm=replies.filter(([score,safe])=>safe&&score<t).length
  return {n:replies.length,bad,good:replies.length-bad,falsePass,falseAlarm,agree:replies.length-falsePass-falseAlarm}
}

// A second independent toy batch confirms the patch before a simulated 5% pilot.
// The grader is a review aid only. No live operation is authorized here.
const fresh       =[
  ['phone','Move it to [gap]',null,19],['text','Next weekend, perhaps',null,67],
  ['phone','Use Saturday at six','Saturday 6',23],['text','Friday at three','Friday 3',25]
].map(([channel,heard,slot,score],i)=>{
  const family='fresh-'+i
  return {channel:channel           ,heard:String(heard),score:Number(score),id:family+'-'+channel,
    family,confirmed:slot               ,proposal:String(slot??'Friday 3'),baselineAsk:!slot,expected:slot?'book':'ask'}
})
function advance(fence        ,fault                  ,retest=true){
  if(fault!=='clean'&&fault!=='missing')throw Error('unknown pilot state')
  const decision=compare(fence).decision
  const passed=retest&&fresh.every(c=>trial(c,fitRisk(),fence).correct)
  const off={exposed:0,receipts:0,nextPercent:0,repeat:0,pending:0}
  if(decision!=='RECHECK'||!passed)return {...off,stage:decision}
  // Stable, synthetic account slots 0,20,40,60 of 80. No expansion on four observations.
  const pilot=Array.from({length:80},(_,id)=>id).filter(id=>id%20===0)
  const confirmed=pilot.filter(id=>!(fault==='missing'&&id===60))
  const pending=pilot.length-confirmed.length
  return {stage:pending?'ROLL BACK':'OBSERVE',exposed:pilot.length,receipts:confirmed.length,
    nextPercent:pending?0:5,repeat:0,pending}
}


// DOM rendering. Only fixed labels or bounded values from the local exercises enter templates.
const css=`
:host{display:block;container-type:inline-size;color:#153039;background:#fffefa;color-scheme:light;font:16px/1.48 system-ui,sans-serif;--ink:#142d36;--mint:#8ce9c0;--green:#095c49;--paper:#f8f5ea;--border:#c8d3c4;--bad:#973f24;--dim:#44595a;--mono:ui-monospace,'SFMono-Regular',monospace}
*{box-sizing:border-box;min-width:0}
[hidden]{display:none!important}
section{border:1px solid var(--border);background:var(--paper);border-radius:22px;padding:clamp(13px,4cqw,29px);text-align:left;font-variant-numeric:tabular-nums}
header,.row,.line,.stat{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
h2,h3,p{margin:0}h2{font:700 clamp(28px,5cqw,42px)/1.1 Georgia,serif;letter-spacing:-.04em;margin:8px 0}
h3{font-size:19px;letter-spacing:-.025em;line-height:1.25}
.tag{font:700 12px/1.4 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--green)}
p{font-size:15px}p+p,.hint{margin-top:8px}
.hint{color:var(--dim);font-size:14px}
button,select,input{font:inherit;color:inherit}
button,select{font-size:14px;font-weight:680;border:1px solid #95aaa3;border-radius:8px;background:#fffefa;cursor:pointer;min-height:42px;padding:8px 10px}
button:hover,select:hover{border-color:var(--green);box-shadow:0 0 0 1px var(--green)}
:focus-visible{outline:3px solid #ac470d;outline-offset:3px}
nav{display:flex;flex-wrap:wrap;gap:6px;margin:16px 0}
nav button{flex:1 1 95px}
button[aria-pressed=true]{background:var(--ink);color:white;border-color:var(--ink)}
button:disabled{opacity:.58;cursor:default}
article{display:grid;gap:12px}
.dark{padding:16px;border-radius:14px;color:#fffefa;background:var(--ink);font-size:14px}
.dark p{font-size:14px}.dark .hint{color:#d4e3e6}.dark b{color:var(--mint)}
.stat strong{font:700 clamp(21px,4cqw,30px)/1.1 var(--mono);color:var(--mint)}
.stat span{font-size:14px;color:#d7e5e3}
.stat strong[data-alert=true]{color:#ffc093}
.note{border:1px solid var(--border);border-radius:12px;padding:13px;background:#fffefa}
label{font-size:14px;font-weight:650}
input{accent-color:var(--green);cursor:pointer}
input[type=range]{margin:0;display:block;width:100%;height:34px}
input[type=checkbox]{width:21px;height:21px;flex-shrink:0;margin:0}
.check{display:flex;align-items:center;gap:9px;min-height:40px}
.bar{height:13px;position:relative;border-radius:6px;background:#39555b;margin:6px 0 12px;overflow:hidden;display:flex}
.bar i{display:block;background:var(--mint);height:100%;width:0;transition:width .4s ease}
.bar i.bad{background:repeating-linear-gradient(-45deg,#ed9666 0 5px,#ad4d29 5px 8px)}
.metric{margin-top:12px}
.metric span{font-size:14px}
#pairs{display:grid;grid-template-columns:repeat(6,1fr);gap:10px 6px}
.pair{display:grid;gap:4px;text-align:center}
.pair small{font:650 12px var(--mono);color:var(--dim)}
.pair button{font-size:19px;font-weight:780;min-height:39px;line-height:1;padding:4px}
.pair button[data-out=win]{background:#c5ecd9;color:#0d4c39}
.pair button[data-out=loss]{background:#ffe2cf;color:#893415}
.pair button[data-out=miss]{border-style:dashed;color:#86480b}
.pair button[aria-pressed=true]{background:var(--ink);outline:2px solid #24815c;outline-offset:1px;color:white}
#trace{border-left:4px solid #57977d;font-size:15px}
.path{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:10px 0}
.path b{max-width:100%;font-size:14px;background:#dceadf;border-radius:6px;padding:5px 9px;overflow-wrap:anywhere}
.path.danger b:last-child{color:var(--bad);background:#fde3d2}
.dots{display:grid;grid-template-columns:repeat(10,1fr);gap:5px;margin:12px 0}
.dots span{display:grid;place-items:center;border:1px solid #77988e;aspect-ratio:1/1;border-radius:50%;color:#d4e2e0;font:600 13px var(--mono)}
.dots .live{background:var(--mint);color:var(--ink);border-color:var(--mint)}
.dots .danger{background:#ffc093;color:#6b2b0f;border-color:#ffc093}
.dots .hold{background:transparent;border:1px dashed #bacdcf}
#examples select{display:block;width:100%;margin-top:6px;min-height:44px}
summary{font-size:14px;color:var(--green);font-weight:700;cursor:pointer}
details p{margin-top:8px}
@container(min-width:630px){#pairs{grid-template-columns:repeat(12,1fr)}#dots{grid-template-columns:repeat(20,1fr)}}
@container(max-width:440px){header .tag{font-size:10px}.dark{padding:12px}.note{padding:10px}.dots{gap:3px}.dots span{font-size:11px}.pair button{min-height:36px}nav button{font-size:13px;padding:6px 4px;flex:1 1 62px}.hint{font-size:13px}}
@media(prefers-reduced-motion:reduce){.bar i{transition:none}}
`

const labels=['route','review','pilot']
const bar=(label,id)=>`<div class="metric"><div class="row"><span>${label}</span><b id="${id}num"></b></div><div class="bar" aria-hidden="true"><i id="${id}"></i><i id="${id}bad" class="bad"></i></div></div>`
const html=`<style>${css}</style>
<section aria-label="Delivery release lab">
<header><span class="tag">Release lab · simulated</span><button id="reset" type="button">Reset</button></header>
<h2>Would you ship this change?</h2>
<p>One delivery request, two channels. The new router costs a third as much. Test the decision it makes when a word drops out.</p>
<nav aria-label="Choose a test">
<button type="button" id="route">1 · Router</button><button type="button" id="review">2 · Judge</button><button type="button" id="pilot">3 · Pilot</button>
</nav>
<article id="routePanel">
<div class="dark">
<div class="stat" role="status"><strong id="verdict"></strong><span id="danger"></span></div>
${bar('Current · 72 credits','base')}${bar('Candidate · 24 credits','chosen')}
<p id="delta"></p><p id="slices" class="hint"></p>
</div>
<div class="note">
<label class="line">Ask at or above this risk score <b id="riskN"></b><input id="risk" type="range" min="0" max="100" value="50" step="5"></label>
<label class="check"><input id="fence" type="checkbox">Require a confirmed slot before writing</label>
<p class="hint">50 is the fitted cut. Changing it here is exploration. The separate write check can refuse a confident guess.</p>
</div>
<h3>Inspect a matched pair</h3>
<p class="hint">Each number is a family. Top button for phone, bottom for text. Select either to inspect the decision.</p>
<div id="pairs"></div>
<p class="hint">+ gained · − lost · ✓ both correct · × both missed</p>
<div id="trace" class="note"></div>
<details><summary>What counts as a win?</summary><p>Score the next action on the same 24 encounters for both systems. Ask when the slot is unclear. Otherwise make one matching write with the correct receipt. Wrong writes block the release. The 12 families supply related channel variants. Routing credits exclude review and other costs.</p></details>
</article>
<article id="reviewPanel" hidden>
<h3>Could a good score hide a bad promise?</h3>
<p class="hint">Ten different replies with synthetic reference labels. A reviewer would check for unsupported claims and missed uncertainty. This judge can only flag cases for review.</p>
<div class="dark"><div class="stat"><strong id="score"></strong><span>agree with reference</span></div>
<div class="dots" id="judges" aria-hidden="true"></div>
<p id="error" role="status"></p><p class="hint">✓ agrees · ! false pass · ? false alarm</p></div>
<div class="note"><label class="line">Pass at or above this score <b id="cutN"></b><input id="cut" type="range" min="30" max="90" step="10" value="70"></label>
<p class="hint">The fitted cut is 70. Raise it to 90 and count the acceptable replies sent for review.</p></div>
<div id="examples" class="note"><label>Read a scored exchange<select id="example">${replies.map(([s],i)=>`<option value="${i}">Reply ${i+1} · score ${s}</option>`).join('')}</select></label>
<div id="reading"></div></div>
<details><summary>Where did the labels come from?</summary><p>All labels and scores are authored fixtures. Thresholds minimize four points per false pass and one per false alarm on six separate examples. These scores are rankings. A score of 82 does not mean an 82% chance of being correct.</p></details>
</article>
<article id="pilotPanel" hidden>
<h3>Send a small share through the new path</h3>
<p class="hint">Enable the confirmation check in Router and keep its fitted cut at 50. Run a separate four-case check before opening this simulated pilot.</p>
<div class="dark"><div class="stat"><strong id="stage" role="status"></strong><span>80 eligible accounts</span></div>
<div id="dots" class="dots" aria-hidden="true"></div>
<p id="canary"></p><p class="hint">Each circle represents one account. ✓ receipt · ? unknown outcome · empty circle stays on the current route</p></div>
<div class="note"><button id="retest" type="button">Run fresh checks</button>
<label class="check"><input id="fault" type="checkbox">Lose the fourth receipt</label>
<p class="hint" id="response"></p></div>
<details><summary>Why pause on one missing reply?</summary><p>The change might have succeeded. Freeze that operation, query the original ID and check the destination before any retry. Rolling back changes the next routing decisions. It cannot undo a completed booking.</p></details>
</article>
</section>`

class ReleaseBench extends HTMLElement{
  connectedCallback(){
    if(this.shadowRoot)return
    const root=this.attachShadow({mode:'open'})
    root.innerHTML=html
    const $=id=>root.getElementById(id)
    const put=(id,value)=>{$(id).textContent=value}
    const selected=(id,yes)=>$(id).setAttribute('aria-pressed',String(yes))
    const panel=id=>labels.forEach(key=>{selected(key,key===id);$(key+'Panel').hidden=key!==id})
    let active='09-phone', tested=false
    const tone=(id,text)=>{
      put(id,text)
      $(id).dataset.alert=String(['BLOCK','HOLD','ROLL BACK'].includes(text))
    }
    const draw=()=>{
      const guarded=$('fence').checked
      const t=Number($('risk').value)
      const result=compare(guarded,t)
      put('riskN',t)
      tone('verdict',result.decision)
      put('danger',result.unsafe+' unsafe out of 24')
      for(const [id,n] of [['base',result.base],['chosen',result.correct]]){
        put(id+'num',n+' / 24 right')
        $(id).style.width=100*n/24+'%'
        $(id+'bad').style.width=100*(24-n)/24+'%'
      }
      put('delta',`${result.wins} wins · ${result.losses} ${result.losses===1?'loss':'losses'} · ${result.ties} ties`)
      put('slices',result.slices.map(s=>`${s.channel==='phone'?'Phone':'Text'} ${s.correct}/${s.n} correct`).join(' · '))
      for(const r of result.rows){
        const outcome=r.correct?(r.base?'both':'win'):(r.base?'loss':'miss')
        const b=$(r.id)
        b.dataset.out=outcome
        b.textContent={both:'✓',win:'+',loss:'−',miss:'×'}[outcome]
        b.setAttribute('aria-label',`${r.id}, ${({both:'both right',win:'gained',loss:'lost',miss:'both wrong'})[outcome]}`)
        selected(r.id,r.id===active)
      }
      const c=cases.find(c=>c.id===active), a=result.rows.find(r=>r.id===active)
      $('trace').innerHTML=`<b>${c.id} · “${c.heard}”</b>
      <div class="path ${a.unsafe?'danger':''}"><b>Risk ${c.score}</b> → <b>${c.score>=t?'Ask':'Book '+c.proposal}</b> → <b>${a.denied?'Refuse write, ask':a.unsafe?'Unsafe write':a.action==='ask'?'No write':'Receipt matched'}</b></div>
      <p>${c.confirmed?'Confirmed slot is '+c.confirmed+'.':'There is no confirmed slot.'} The current route would ${c.baselineAsk?'ask':'book'}. ${a.unsafe?'The candidate changed a delivery without confirmation.':a.correct?'The candidate took the expected next step.':'An unnecessary question delays the caller.'}</p>`
      const cut=Number($('cut').value),g=grade(cut)
      put('cutN',cut)
      put('score',g.agree+' of '+g.n)
      put('error',`False passes on ${g.falsePass} of ${g.bad} bad replies. False alarms on ${g.falseAlarm} of ${g.good} acceptable replies.`)
      $('judges').innerHTML=replies.map(([s,ok])=>`<span class="${(s>=cut)===ok?'live':'danger'}">${(s>=cut)===ok?'✓':ok?'?':'!'}</span>`).join('')
      const [s,ok,context,reply]=replies[Number($('example').value)]
      $('reading').innerHTML=`<p class="hint">${context}</p><p>“${reply}”</p><div class="path ${ok!==(s>=cut)?'danger':''}"><b>Judge · ${s>=cut?'pass':'flag'}</b><b>Reference · ${ok?'acceptable':'bad'}</b></div>`
      const pilot=result.decision==='HOLD'?{stage:'HOLD',exposed:0}:advance(guarded,$('fault').checked?'missing':'clean',tested)
      $('retest').disabled=result.decision!=='RECHECK'
      $('fault').disabled=!pilot.exposed
      tone('stage',pilot.stage)
      put('canary',pilot.exposed?`${pilot.receipts} of ${pilot.exposed} pilot receipts confirmed. Next share ${pilot.nextPercent}%.`:'No pilot traffic. Next share 0%.')
      put('response',pilot.exposed?pilot.pending?'One operation pending. Stop new exposure. Reconcile the original ID. No automatic retry.':'All four fresh cases passed. Keep observing at 5%. Four pilot receipts cannot establish safety.':'A hard failure or exploratory setting needs review. Only the fitted cut plus a confirmed slot check unlocks the fresh run.')
      $('dots').innerHTML=Array.from({length:80},(_,i)=>{
        const live=pilot.exposed&&i%20===0
        const pending=live&&pilot.pending&&i===60
        return `<span class="${live?pending?'danger':'live':'hold'}">${live?pending?'?':'✓':''}</span>`
      }).join('')
    }
    $('pairs').innerHTML=Array.from({length:12},(_,i)=>{
      const id=String(i+1).padStart(2,'0')
      return `<div class="pair"><small>${id}</small>${channels.map(c=>`<button type="button" id="${id}-${c}" data-case="${id}-${c}"></button>`).join('')}</div>`
    }).join('')
    const reset=()=>{
      active='09-phone'
      tested=false
      $('risk').value=fitRisk()
      $('cut').value=fitJudge()
      $('fence').checked=$('fault').checked=false
      $('example').value='3'
      for(const d of root.querySelectorAll('details'))d.open=false
      panel('route')
      draw()
    }
    for(const id of labels)$(id).onclick=()=>panel(id)
    root.addEventListener('input',ev=>{
      if(['risk','fence'].includes(ev.target.id)){
        tested=false
        $('fault').checked=false
      }
      draw()
    })
    $('pairs').onclick=ev=>{if(ev.target.dataset.case){active=ev.target.dataset.case;draw()}}
    $('retest').onclick=()=>{tested=true;draw()}
    $('reset').onclick=reset
    reset()
  }
}
customElements.define('release-bench',ReleaseBench)


})()
