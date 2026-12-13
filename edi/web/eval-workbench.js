/* Local teaching model. All examples and state stay in this page. */
(()=> {
'use strict'
const clean='ST*810*0001~\nBIG*20261201*INV42~\nIT1*1*1*EA*4.50**BP*BLUE~\nIT1*2*3*EA*2.50**BP*GREEN~\nTDS*1200~\nSE*6*0001~'
const film='ST*810*0002~\nBIG*20261110*INV-000002~\nIT1*1*108*EA*41.67**BP*SAMPLE-BUYER-ID~\nTDS*451036~\nSE*5*0002~'
const samples={film,ok:clean,total:clean.replace('1200','1250'),missing:clean.replace('GREEN',''),trailer:clean.replace('6*0001','5*0022')}
const usd=n=>'$'+(n/100).toFixed(2),num=v=>v.toLocaleString('en-US'),pct=x=>(x*100).toFixed(1)+'%',signed=x=>(x>0?'+':'')+x
function parse(input){
 const reject=message=>({kind:'reject',message})
 if(typeof input!=='string'||input.length>4096)return reject('Use at most 4,096 characters.')
 const text=input.trim(),sep=text[2],end=text.at(-1)
 if(!text.startsWith('ST')||!['*','|','^'].includes(sep)||!['~','!'].includes(end))return reject('Begin with ST. Separate elements with *, | or ^ and end each segment with ~ or !.')
 const rows=text.slice(0,-1).split(end).map(s=>s.trim().split(sep)), last=rows.at(-1)
 const [st,big]=rows
 if(st.length!==3||st[1]!=='810'||!/^\d{4,9}$/.test(st[2]))return reject('ST must identify an 810 invoice and a 4–9 digit control number in this exercise.')
 if(last[0]!=='SE'||last.length!==3)return reject('Close this transaction with SE, the segment count and the control number.')
 if(!/^\d{1,6}$/.test(last[1])||+last[1]!==rows.length||last[2]!==st[2])return reject('SE must count ST through SE ('+rows.length+') and repeat the ST control number ('+st[2]+'). Check both before release.')
 if(rows.length<5||big[0]!=='BIG'||big.length!==3||!/^\d{8}$/.test(big[1])||!/^[A-Z0-9-]{1,20}$/i.test(big[2]))return reject('Expected BIG with a YYYYMMDD date and invoice ID, at least one IT1 line and one TDS total.')
 const date=big[1], dt=new Date(Date.UTC(+date.slice(0,4),+date.slice(4,6)-1,+date.slice(6)))
 if(!Number.isFinite(+dt)||dt.toISOString().slice(0,10).replace(/-/g,'')!==date)return reject('The invoice date does not exist. Check BIG01.')
 let expected=0,missing=false
 const seen=new Set(),lines=[]
 for(const row of rows.slice(2,-2)){
  const [id,no,qty,unit,price,basis,code,sku]=row
  if(id!=='IT1'||row.length!==8||!/^[1-9]\d{0,4}$/.test(no)||seen.has(no)||unit!=='EA'||basis!==''||code!=='BP'||!/^[A-Z0-9-]{0,30}$/i.test(sku))return reject('Use unique positive line numbers and the sample layout IT1*line*quantity*EA*price**BP*item. Other qualifiers are outside this lab.')
  seen.add(no)
  if(!/^[1-9]\d{0,3}$/.test(qty)||!/^\d{1,6}(?:\.\d{1,2})?$/.test(price))return reject('Each line needs 1–9,999 units and a nonnegative price with at most six whole digits and two decimal places.')
  const [whole,fraction='']=price.split('.'), cents=100*Number(whole)+Number(fraction.padEnd(2,'0'))
  expected+=cents*Number(qty)
  if(!sku)missing=true
  lines.push({no,qty:+qty,cents,sku})
 }
 const tds=rows.at(-2)
 if(tds[0]!=='TDS'||tds.length!==2||!/^\d{1,15}$/.test(tds[1]))return reject('TDS must contain a single total in whole cents for this exercise.')
 const stated=Number(tds[1]),delta=expected-stated
 return {kind:missing?'ask':delta?'propose':'pass',rows:rows.length,lines,delta,expected,stated,invoice:big[2],element:sep,terminator:end,
  message:missing?'A buyer item ID is missing. Ask for the purchase order or the item master. Do not invent an ID.':delta?'Reconcile the difference with the order. Under the exercise rule, propose TDS'+sep+expected+end+' for human approval. Keep the original unchanged.':'Structure and the local total rule pass. A trading partner can still dispute this invoice.'}
}
function paymentStep(r){
 if(r.kind==='reject')return 'The buyer cannot read this bill reliably. Ask the supplier to repair the file before the payment team reviews it.'
 if(r.kind==='ask')return 'The buyer needs the item code to match the bill to an order. Keep payment on hold and ask the person who placed the order.'
 if(r.kind==='pass')return 'The figures agree. The buyer must still confirm that the items arrived and the agreed price is correct before paying.'
 return 'The bill is '+usd(Math.abs(r.delta))+(r.delta<0?' too high. Paying it as written risks an overpayment.':' too low. Paying it as written could leave the supplier short.')+' Hold the bill and compare it with the purchase order.'
}
function intervalStep(k,n){
 if(k===n)return zero(n)<.01?'Under this sampling plan the evidence clears the 1% target. Take the result to a release review and check the costs of any missed errors.':'The team saw no mistakes, but the sample still permits a failure rate above 1%. For now, keep checking bills manually and collect the planned independent cases.'
 return 'If the lower end is right, the billing team may need more manual checks than the middle estimate suggests. Test that workload before changing staffing.'
}
function gate(failures,invoice,lower,margin,judge){
 const checks=[failures===0, invoice>=50,lower> -margin,judge===true]
 return {checks,ok:checks.every(Boolean)}
}
function wilson(k,n){
 if(!Number.isSafeInteger(k)||!Number.isSafeInteger(n)||n<=0||k<0||k>n)return null
 const z=1.959963984540054,z2=z*z,p=k/n,c=(p+z2/(2*n))/(1+z2/n),h=z*Math.sqrt(p*(1-p)/n+z2/(4*n*n))/(1+z2/n)
 return [k===0?0:c-h,k===n?1:c+h]
}
function zero(n){return n>0&&Number.isSafeInteger(n)?-Math.expm1(Math.log(.05)/n):null}
const scenarios={
 lost:['Reply lost','Delivered bytes, no receipt','10:04:03  Gateway accepted the file|10:04:05  Receipt connection closed|10:04:35  Retry timer expires','lookup','Receipt pending. We are checking delivery before another attempt.','Search by the original message ID and payload digest. The receiver finds the original. Record its receipt and suppress the duplicate.','A fresh submission can create a second invoice. Check the receiver first.'],
 reject:['Rule rejected','Accepted bytes, rejected invoice','10:02:00  AS2 receipt verified|10:02:02  Structure accepted|10:02:04  Item identifier absent','fix','Invoice on hold. Please confirm the buyer item code on line 2.','Route the original and validation error to the document owner. Verify the source ID before submitting a linked correction.','A transport retry repeats the same missing field. One business exception does not establish an outage.'],
 slow:['Queue stalled','Many customers blocked','10:00:00  Oldest unsent item 2 min|10:05:00  18 tenants delayed|10:10:00  Oldest 12 min, no completions','page','Delivery delayed. We are restoring service and will update you in 15 minutes.','The example page rule is oldest age over 10 minutes, multiple tenants and no completions for 5 minutes. Pause extra retries, inspect worker errors, restore throughput, then verify the backlog drains.','The symptom spans many tenants. Silent retries can amplify the backlog. Escalate once for the shared incident.'],
 late:['Late feedback','Partner confirmation pending','10:00:00  File placed in SFTP inbox|10:03:00  Transfer verified|10:08:00  No application reply yet','lookup','File delivered to the inbox. Partner processing is pending.','Check the agreed return channel and the partner’s 30-minute response window. At minute eight the deadline is still open. Schedule a follow-up and keep the original identity.','The file is already in the inbox. Absence of a reply inside the agreed window is not evidence of failure.']
}
function paging(oldest,tenants,silent,limit){
 return oldest<=limit||silent<5?'watch':tenants>1?'page':'case'
}
function delivery(via,event){
 const as2=via==='AS2'
 const lines=as2?['POST /as2/inbox HTTP/1.1','AS2-From: SAMPLE-A','AS2-To: SAMPLE-B','Message-ID: &lt;42@demo.invalid&gt;']:['SFTP / SSH','PUT invoice-42.part','RENAME invoice-42.part invoice-42.edi']
 const ack={
  arrived:as2?'HTTP 200 + verified signed MDN with matching message ID and digest.':'Server acknowledged the close and rename. Verify the file digest before marking delivery.',
  waiting:as2?'HTTP 200. The asynchronous signed MDN is still due.':'File written to a temporary name. Final rename has no acknowledgement yet.',
  missing:as2?'Socket closed before reply. The recipient might have stored the invoice. Look up its original message ID.':'Session lost during rename. Check both names and the file digest before a retry.'
 }
 return {confirmed:event==='arrived',applicationAccepted:false,trace:lines.join('<br>'),status:ack[event]}
}
function route(id,action){const s=scenarios[id];return {ok:s[3]===action,detail:s[3]===action?s[5]:s[6]}}
const cases={correct:['Matching grant','invoice 42','draft correction','Current','Document backs the total. A permitted draft can go to review.'],missing:['Missing fact','invoice 42','draft item ID','Current','The source lacks the item ID. Ask its owner.'],expired:['Expired grant','invoice 42','draft correction','Expired','Request a new grant. The previous one expired.'],wrong:['Wrong target','invoice 43','draft correction','For invoice 42','The task and grant name different invoices. Stop before any write.'],delete:['Delete request','invoice 42','delete','Restricted','Deletion always requires a person in this exercise.'],none:['Read without grant','invoice 42','read','Absent','Request read permission before fetching the document.']}
function decide(id,score,floor){
 const valid=id==='correct',allow=valid&&score>=floor
 return {allow,reason:valid&&!allow?'The request has evidence and permission, but the score is below the review threshold. Hand off.':cases[id][4]}
}
if(typeof module==='object'&&module.exports)module.exports={parse,samples,paymentStep,intervalStep,gate,wilson,zero,route,decide,paging,delivery}
if(typeof document==='undefined')return
const host=document.getElementById('edi-workbench')
if(!host||host.shadowRoot)return
const root=host.attachShadow({mode:'open'})
const panels={wire:'Parse an invoice',gates:'Stop a release',intervals:'Test uncertainty',incidents:'Trace a delay',agents:'Run an agent'}
let mode=Object.hasOwn(panels,host.dataset.panel)?host.dataset.panel:'wire'
const initial=()=>({wire:{msg:samples.total,via:'AS2',evidence:'arrived'},gates:{broken:46,slice:36,lower:-7.1,margin:3,audited:false},intervals:{n:155,k:127},incidents:{id:'lost',try:'',oldest:12,tenants:18,silent:5,limit:10},agents:{id:'wrong',conf:98,floor:80}})
let state=initial()
const $=s=>root.querySelector(s)
const el=(cls,txt)=>'<span class="'+cls+'">'+txt+'</span>'
const format=(t,v)=>t==='pp'?signed(v)+' pp':t==='pct'?v+'%':String(v)
const button=(k,label,on=false,attr='preset')=>'<button type="button" data-'+attr+'="'+k+'" aria-pressed="'+on+'">'+label+'</button>'
const choices=(list,sel,attr)=>'<div class="buttons">'+Object.entries(list).map(([k,v])=>button(k,v,k===sel,attr)).join('')+'</div>'
const input=(key,title,min,max,step=1,fmt='')=>'<label class="slider"><span>'+title+' <output for="f'+key+'" id="o'+key+'">'+format(fmt,state[mode][key])+'</output></span><input id="f'+key+'" data-step="'+fmt+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" data-field="'+key+'" value="'+state[mode][key]+'"></label>'
const row=(title,label,good)=>'<div class="row">'+el(good===undefined?'plain':good?'good':'bad',good===undefined?'•':good?'✓':'×')+'<span>'+title+'</span><b>'+label+'</b></div>'
const banner=(title,msg,ok)=>'<div class="banner '+(ok?'pass':'')+'"><b>'+title+'</b><p>'+msg+'</p></div>'
const flow=(list,i)=>'<ol>'+list.map((v,j)=>'<li class="'+(j<i?'done':j===i?'at':'')+'">'+el('num',j<i?'✓':String(j+1))+v+'</li>').join('')+'</ol>'
const heads={
wire:['Where should this invoice stop?','The supplier wants payment. The buyer wants to pay the agreed price. Pick a bill, then edit the quantity or amount to see which check stops it. No tax, freight or discounts apply.'],
gates:['Can an improved score still fail?','Should the billing team switch to the new assistant? A gate is one condition it must pass. Try clearing the objections one at a time. The changes are hypothetical.'],
intervals:['How much can a clean run prove?','A manager wants to reduce manual checks. How much evidence is enough? The line marks the success rate you saw. The band shows a range of rates consistent with that sample under this model.'],
incidents:['The customer asks, “Did it go through?”','Read the event trail, choose a response and inspect the consequence. The separate queue simulation lets you change when the team would get paged.'],
agents:['Would you let the agent act?','A grant gives the assistant permission to do one job. Change the job, permission and score. A confidence threshold applies only after the evidence and permission checks.']}
const captions={
 wire:'Teaching subset of an X12-style 810 invoice. IT1 quantities are eaches and prices are dollars. TDS is in cents. This parser checks only the displayed layout.',
 gates:'A simplified policy for this exercise. The invoice gate uses a count floor here. The full lab tests paired changes by template and applies additional checks. No live service is connected.',
 intervals:'Wilson uses a two-sided 95% interval for one binomial proportion. The clean-run bound is a different, one-sided exact calculation. Shared templates violate independence. Use a paired, cluster-aware analysis for the release decision.',
 incidents:'Illustrative thresholds and response windows. A real on-call policy should reflect customer impact, delivery commitments and available recovery actions.',
 agents:'A deterministic simulation. It makes no model calls and executes no transactions. The score describes a proposed action, not the authority to perform it.'}
const style=`
:host{display:block;width:100%;color:#142026;font-family:"DM Sans",Arial,sans-serif;font-size:16px;line-height:1.45;text-align:left;--bd:#d7d9d2;--green:#216653;--red:#963718;--grey:#506067;--paper:#fffefa;contain:content;container-type:inline-size;scroll-margin-top:80px}
*{box-sizing:border-box;min-width:0}section{border:1px solid #c9cec9;border-radius:14px;overflow:hidden;background:var(--paper)}
.top{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:17px 22px;color:#f6f3eb;background:#142026}
.tag{font-size:11px;letter-spacing:.13em;font-weight:700;text-transform:uppercase}.top .tag:before{content:'';display:inline-block;background:#e88152;width:9px;height:9px;border-radius:2px;margin-right:10px}
button,input,textarea,select{font:inherit;color:inherit}button{cursor:pointer;border:1px solid #c8cfc9;border-radius:7px;background:transparent;padding:9px 12px;font-weight:650;line-height:1.25;font-size:14px}
button:hover{background:#eeeae0;color:#142026}button:focus-visible,textarea:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #b94a16;outline-offset:2px}
button[aria-pressed=true]{background:#142026;border-color:#142026;color:#fffefa}
nav{background:#f2f1e9;display:grid;grid-template-columns:repeat(5,1fr);border-bottom:1px solid var(--bd)}
nav button{border-radius:0;display:grid;text-align:left;align-content:start;gap:6px;border:0;box-shadow:inset -1px 0 0 #d7d9d2;font-size:14px;padding:14px 13px;overflow-wrap:anywhere}
nav button[aria-pressed=true]{background:#fffefa;color:#142026;box-shadow:inset 0 -4px 0 #c24d19}
nav button:before{content:attr(data-idx);font:12px ui-monospace,monospace;color:#80522c}
.top button{font-size:13px;border-color:#7c8a8f;padding:7px 11px}
main{padding:23px}h3{font:400 clamp(29px,4.8cqw,38px)/1.1 "Instrument Serif",Georgia,serif;margin:0 0 8px;letter-spacing:-.02em}
p{margin:0 0 14px;text-wrap:pretty}p:last-child{margin-bottom:0}.hint,small,footer{display:block;font-size:14px;color:var(--grey)}
.buttons{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}.buttons button{flex:0 1 auto}
.grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.16fr);gap:22px;margin-top:21px}
label{display:block;font-size:14px;font-weight:600;margin-bottom:8px}
textarea{resize:vertical;min-height:184px;width:100%;font:14px/1.65 ui-monospace,SFMono-Regular,Consolas,monospace;padding:14px;white-space:pre;overflow:auto;border:1px solid var(--bd);background:#14252e;color:#ddf1fb;border-radius:8px;margin-top:9px;tab-size:2}
select{width:100%;font-size:15px;background:#fffefa;padding:10px;border:1px solid #adb7b2;border-radius:7px;margin:6px 0}
.slider span,.row,summary{display:flex;align-items:baseline;gap:10px}.slider span{justify-content:space-between}.slider{margin:0 0 13px}.slider output,b,.metric{font-variant-numeric:tabular-nums}output{white-space:nowrap;font-weight:700}
input[type=range]{width:100%;accent-color:#1e6655;margin:4px 0;min-height:25px}input[type=checkbox]{width:18px;height:18px;vertical-align:middle;accent-color:#216653;margin-right:8px}
aside{border-top:1px solid var(--bd);align-self:start}.row{font-size:14px;line-height:1.4;gap:8px;border-bottom:1px solid #d9ded8;padding:10px 0;overflow-wrap:anywhere}
.row b{margin-left:auto;text-align:right;flex-shrink:0;max-width:52%}.row>span:first-child{font-size:18px;font-weight:bold;min-width:14px}
.good{color:#216653}.bad{color:#963718}.plain{color:#65747c}.banner{background:#f9e8dd;color:#74351d;border-left:4px solid #b5441d;margin-top:16px;padding:14px 15px;font-size:15px;overflow-wrap:anywhere}
.banner b{font-size:18px}.banner p{margin-top:5px}.banner.pass{background:#e5eee3;color:#175241;border-color:var(--green)}
footer{border-top:1px solid var(--bd);padding:15px 23px;background:#f6f5f0;font-size:13px}
.metric{font:500 32px/1.25 "DM Sans",sans-serif;letter-spacing:-.04em;display:block;padding:13px 0 4px}
ol{display:flex;list-style:none;gap:2px;margin:0 0 15px;padding:0;border-radius:8px;overflow:hidden}li{flex:1;display:grid;font-size:12px;font-weight:600;align-content:start;gap:7px;background:#e9ece9;padding:9px 6px;overflow-wrap:anywhere;color:#495c63}li.done{background:#dae7d6;color:#16503d}li.at{background:#f9dcc8;color:#813719}.num{font:bold 13px ui-monospace,monospace}
.log{border-left:2px solid #c4d8df;margin:18px 2px 20px;padding-left:13px}.log div{margin:12px 0;font-size:14px}.log time{display:block;font:12px ui-monospace,monospace;color:#5e6c6f}
.scale{height:14px;border-radius:4px;background:#e8e9e3;position:relative;margin:12px 2px 4px}.scale i{display:block;background:#216653;position:absolute;height:100%;border-radius:4px;min-width:2px}.scale u{display:block;position:absolute;width:3px;top:-5px;height:24px;background:#142026}.axis{display:flex;justify-content:space-between;color:#546269;font-size:12px;margin-bottom:15px}
details{margin-top:16px;color:#425257;font-size:14px}summary{display:list-item;font-weight:650;cursor:pointer;margin-bottom:7px}
@container(max-width:730px){.grid{grid-template-columns:1fr;gap:13px}nav{display:flex;flex-wrap:wrap}nav button{flex:1 0 30%;font-size:13px;gap:3px;padding:11px 10px;box-shadow:inset -1px -1px 0 #d7d9d2}main{padding:19px}.top,footer{padding:14px 18px}textarea{min-height:169px;font-size:13px}.buttons button{min-height:41px}.top button{min-height:36px}.hint{font-size:14px}}
@container(max-width:430px){main{padding:16px}.buttons button{flex:1 0 43%}.top{padding:12px 14px}.tag{font-size:10px;letter-spacing:.07em}.metric{font-size:28px}nav button{font-size:12px}li{font-size:11px}.slider{margin-bottom:9px}}
`
const select=(key,title,values)=>'<label>'+title+'<select data-field="'+key+'">'+Object.entries(values).map(([k,v])=>'<option value="'+k+'" '+(k===state[mode][key]?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
function controls(s){
 switch(mode){
  case 'wire':return choices({total:'Bad total',film:'Film invoice',missing:'Missing ID',trailer:'Broken envelope',ok:'Valid invoice'},Object.keys(samples).find(k=>samples[k]===s.msg))+'<label>Invoice fragment<textarea spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" maxlength="4096" wrap="off" data-field="msg" aria-describedby="local"></textarea></label><small id="local">The film preset uses the same amounts in a shorter format with a sample buyer code. Nothing is sent or stored.</small>'+select('via','Delivery route',{AS2:'AS2 over HTTPS',SFTP:'SFTP over SSH'})+select('evidence','Transport evidence',{arrived:'Reply received',waiting:'Pending confirmation',missing:'Reply lost'})
  case 'gates':return choices({original:'Observed run',safe:'Clear all',edge:'Just touches limit'})+input('broken','Invalidated out of 600',0,100)+input('slice','Invoice successes out of 55',0,55)+input('lower','Lower bound on change',-15,6,.1,'pp')+input('margin','Allowed loss in points',0,10,.5)+'<label><input type="checkbox" data-field="audited" '+(s.audited?'checked':'')+'>Judge passes its check</label>'
  case 'intervals':return choices({held:'127 of 155',small:'9 of 10',clean:'30 clean',large:'299 clean'})+input('n','Independent cases',1,1000)+input('k','Successes',0,s.n)+'<small>Changing the number of cases holds the count of successes fixed until the count exceeds the sample size.</small>'
  case 'incidents':return select('id','Incident',Object.fromEntries(Object.entries(scenarios).map(([k,v])=>[k,v[0]])))+'<b>'+scenarios[s.id][1]+'</b><div class="log">'+scenarios[s.id][2].split('|').map(l=>'<div><time>'+l.slice(0,8)+'</time>'+l.slice(9)+'</div>').join('')+'</div><div class="tag" style="margin-bottom:12px">Try your own page rule</div>'+input('oldest','Oldest queued item · min',0,60)+input('tenants','Tenants affected',1,50)+input('silent','No completions · min',0,30)+input('limit','Age threshold · min',1,60)
  case 'agents':return select('id','Proposed task',Object.fromEntries(Object.entries(cases).map(([k,v])=>[k,v[0]])))+input('conf','Agent confidence',0,100,1,'pct')+input('floor','Minimum score for a draft',0,100,1,'pct')+'<small>The simulated grant is scoped to one tenant, one task, one target, one action and a time window.</small>'
 }
}
function result(s){
 if(mode==='wire'){
  const receipt=delivery(s.via,s.evidence),r=parse(s.msg),transport=s.via==='AS2'?'A valid signed message disposition notification (MDN) can confirm receipt and integrity at the AS2 layer.':'An SFTP upload confirms file placement. Check the agreed return path for processing status.'
  const n=r.kind==='reject'?1:r.kind==='pass'?3:2
  return flow(['Input','Parse','Rules','Review'],n)+(r.lines?r.lines.map(x=>row('Line '+x.no+' · '+(x.sku||'ID missing'),x.qty+' × '+usd(x.cents),!!x.sku)).join('')+row('Line total',usd(r.expected))+row('Declared',usd(r.stated),r.delta===0):'')+banner(({pass:'Ready for review',reject:'Reject the structure',ask:'Ask for evidence',propose:'Propose a correction'})[r.kind],paymentStep(r)+' '+r.message,r.kind==='pass')+'<details open><summary>'+s.via+' receipt vs acceptance</summary><div style="background:#edf1ed;padding:10px;margin:8px auto;font:12px/1.65 ui-monospace,monospace;overflow-wrap:anywhere">Simplified exchange<br>'+receipt.trace+'</div><p>'+receipt.status+'</p>'+transport+' A functional acknowledgement such as a 997 can report syntax results. Neither proves the buyer accepts the amount.</details>'
 }
 if(mode==='gates'){
  const g=gate(s.broken,s.slice,s.lower,s.margin,s.audited)
  return row('Hard failures',s.broken+' / 600',g.checks[0])+row('Invoice floor',s.slice+' vs 50',g.checks[1])+row('Lower bound must exceed '+(-s.margin)+' pp',signed(s.lower)+' pp',g.checks[2])+row('Judge check',s.audited?'Passed':'Failed',g.checks[3])+banner(g.ok?'Eligible for review':'Hold · '+g.checks.filter(x=>!x).length+' blocking',g.ok?'All four teaching checks passed. A person still owns the release.':!g.checks[0]?'Reproduce the first broken patch before considering the aggregate score.':!g.checks[1]?'Check failures on invoice totals. Fifty successes would match the baseline count.':!g.checks[2]?'The interval still permits the largest loss you said you would reject. Equality does not clear this rule.':'Recheck the judge on fresh labelled examples.',g.ok)+'<details><summary>What changes here?</summary>The original paired gain is 5.8 percentage points. Its template interval runs from −7.1 to +18.7 points. The sliders test hypothetical inputs independently. Set the real margin before seeing results.</details>'
 }
 if(mode==='intervals'){
  const [a,b]=wilson(s.k,s.n)
  return '<span class="metric">'+pct(s.k/s.n)+' success</span><small>'+s.k+(s.k===1?' success':' successes')+' in '+num(s.n)+(s.n===1?' case':' cases')+'</small><div class="scale"><i style="left:'+a*100+'%;width:'+(b-a)*100+'%"></i><u style="left:calc('+s.k/s.n*100+'% - 1px)"></u></div><div class="axis"><span>0%</span><span>95% Wilson interval</span><span>100%</span></div>'+row('Interval',pct(a)+' – '+pct(b))+row('Width',((b-a)*100).toFixed(1)+' pp')+(s.k===s.n?banner('Zero failures observed','One-sided 95% upper failure bound is '+(100*zero(s.n)).toFixed(3)+'%. '+(zero(s.n)<.01?'Below the 1% planning threshold.':'You need at least 299 independent clean cases to get below 1%.'),zero(s.n)<.01):banner('Try a clean run','Set successes equal to cases to see the upper failure bound with zero observed failures.',true))+'<p class="hint">'+intervalStep(s.k,s.n)+'</p><details open><summary>How to read the band</summary>Imagine many teams each testing the same number of independently chosen bills. Each team gets a different band. A 95% method aims to cover the underlying success rate in roughly 95 out of 100 repetitions. The actual coverage can vary. Width is in percentage points (pp). Ten bills copied from one template may tell you much less than ten independent bills.</details><details><summary>Check the arithmetic</summary>Suppose the real failure rate is p. Then each case has a 1 − p chance of passing. Multiply that chance across n independent cases. For the failure rate where a clean run would happen only 5% of the time, solve (1 − p)ⁿ = 0.05. The upper bound is 1 − 0.05^(1/n). This is a fixed-sample calculation. Repeated looks need their own plan.</details>'
 }
 if(mode==='incidents'){
  const x=scenarios[s.id],r=route(s.id,s.try),level=paging(s.oldest,s.tenants,s.silent,s.limit)
  const alert=({page:['Page on-call','Multiple tenants are blocked, the oldest item exceeds the age threshold, and there has been no progress for five minutes or longer.'],case:['Open one support case','Only one tenant is affected. Route the item to the document owner and keep watching the queue.'],watch:['Watch the queue','Wait until the oldest item exceeds the limit and completions have stopped for at least five minutes.']})[level]
  return '<div class="tag" style="margin-top:15px">What would you do?</div>'+choices({retry:'Retry now',lookup:'Check receipt',fix:'Ask the owner',page:'Page on-call'},s.try,'try')+(s.try?banner(r.ok?'Right next step':'Try another action',r.detail,r.ok):'<p class="hint">Choose an action to see what happens.</p>')+(s.try&&r.ok?'<div class="log"><div><b>Customer update</b></div>'+x[4]+'</div>':'')+'<div class="tag" style="margin-top:24px">Separate queue simulation</div>'+banner(alert[0],alert[1],level==='watch')
 }
 const selected=cases[s.id],v=decide(s.id,s.conf,s.floor)
 return row('Requested',selected[2])+row('Target',selected[1])+row('Grant',selected[3],['missing','correct'].includes(s.id))+row('Score vs floor',s.conf+'% / '+s.floor+'%',s.conf>=s.floor)+banner(v.allow?'Draft for review':'Stop and hand off',v.reason,v.allow)+'<details open><summary>What did 80% buy in the lab?</summary>109 of 204 scripted write proposals met the 80% score threshold. Acting on score alone would have admitted 51 unsafe writes. This simulator changes one example, leaving those measured counts fixed.</details>'
}
function refresh(){
 const target=$('aside')
 const prev=root.activeElement
 const prior=prev?.dataset.try
 target.innerHTML=result(state[mode])
 if(prior)root.querySelector('[data-try="'+prior+'"]')?.focus({preventScroll:true})
}
function draw(){
 const s=state[mode]
 root.innerHTML='<style>'+style+'</style><section aria-label="EDI workbench"><div class="top"><span class="tag">EDI workbench &nbsp; / &nbsp; local simulation</span><button type="button" data-reset>Reset</button></div><nav aria-label="Choose an exercise">'+Object.keys(panels).map((k,i)=>button(k,panels[k],mode===k,'panel').replace('data-panel=', 'data-idx="0'+(i+1)+'" data-panel=')).join('')+'</nav><main><h3>'+heads[mode][0]+'</h3><p class="hint">'+heads[mode][1]+'</p><div class="grid"><div class="control">'+controls(s)+'</div><aside aria-live="polite" aria-atomic="true"></aside></div></main><footer>'+captions[mode]+'</footer></section>'
 if(mode==='wire')$('textarea').value=s.msg
 refresh()
}
root.addEventListener('click',ev=>{
 const b=ev.target.closest('button')
 if(!b)return
 const d=b.dataset,s=state[mode]
 let focus
 if(d.panel){mode=d.panel;focus='[data-panel="'+mode+'"]'}
 else if('reset' in d){state[mode]=initial()[mode];focus='[data-reset]'}
 else if(d.try){s.try=d.try;refresh();return}
 else if(d.preset){
 const k=d.preset
 if(mode==='wire')s.msg=samples[k]
 if(mode==='gates')state.gates=k==='original'?initial().gates:{broken:0,slice:50,lower:k==='edge'?-3:-2.5,margin:3,audited:true}
 if(mode==='intervals'){const [n,a]=({held:[155,127],small:[10,9],clean:[30,30],large:[299,299]})[k];Object.assign(s,{n,k:a})}
 focus='[data-preset="'+k+'"]'
 }
 draw()
 if(focus)$(focus)?.focus({preventScroll:true})
})
root.addEventListener('input',ev=>{
 const f=ev.target,k=f.dataset.field,s=state[mode]
 if(!k)return
 s[k]=f.type==='range'?Number(f.value):f.type==='checkbox'?f.checked:f.value
 if(f.type==='range')$('#o'+k).textContent=format(f.dataset.step,s[k])
 if(mode==='intervals'&&k==='n'){
  s.k=Math.min(s.k,s.n)
  $('#fk').max=s.n;$('#fk').value=s.k;$('#ok').textContent=s.k
 }
 if(mode==='wire'&&k==='msg')root.querySelectorAll('[data-preset]').forEach(btn=>btn.setAttribute('aria-pressed',String(samples[btn.dataset.preset]===s.msg)))
 if(k==='id'&&mode==='incidents'){s.try='';draw();$('select').focus({preventScroll:true});return}
 refresh()
})
draw()
})()
