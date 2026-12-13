// Built from results.jsonl and medians.json. All timings are recorded on one machine.
;(()=>{
 if(customElements.get('netbench-lab'))return
 const data=[{"mode":"clean","workers":1,"ready":77.27,"readback":3.82,"repeated":262144,"probeCount":4,"probe95":2.53,"part95":3.01,"peakMiB":43.1,"runs":[[87.9,2.53,4],[75.21,2.6,4],[77.27,2.24,4],[92.1,3.64,5],[76.85,2.34,4]]},{"mode":"clean","workers":4,"ready":49.82,"readback":3.42,"repeated":262144,"probeCount":3,"probe95":4.9,"part95":6.48,"peakMiB":45,"runs":[[49.3,4.54,3],[51,5.19,3],[49.32,5.42,3],[70.96,4.7,4],[49.82,4.9,3]]},{"mode":"clean","workers":8,"ready":51.89,"readback":3.55,"repeated":262144,"probeCount":3,"probe95":10.56,"part95":12.42,"peakMiB":47.9,"runs":[[54.12,10.91,3],[51.89,11.02,3],[50.64,10.56,3],[50.5,10.2,3],[54.06,9.85,3]]},{"mode":"queue","workers":1,"ready":758.12,"readback":6.54,"repeated":262144,"probeCount":36,"probe95":21.86,"part95":39.44,"peakMiB":43.5,"runs":[[753.54,22.74,35],[757.36,21.86,36],[763.65,20.52,37],[758.12,21.82,36],[770.71,23.74,36]]},{"mode":"queue","workers":4,"ready":469.92,"readback":6.19,"repeated":262144,"probeCount":10,"probe95":59.39,"part95":67.36,"peakMiB":45.8,"runs":[[469.92,61.1,11],[469.51,57.3,10],[482.03,56.55,11],[458.59,59.39,10],[578.08,182.64,10]]},{"mode":"queue","workers":8,"ready":417.5,"readback":5.32,"repeated":262144,"probeCount":6,"probe95":100.88,"part95":106.43,"peakMiB":48.1,"runs":[[404.15,96.35,6],[407.24,100.43,6],[417.5,103.32,6],[425.77,100.88,6],[518.89,209.21,6]]},{"mode":"probe","workers":1,"ready":778.55,"readback":6.52,"repeated":0,"probeCount":37,"probe95":21.69,"part95":41.13,"peakMiB":43.6,"runs":[[848.71,36.68,37],[784.56,17.28,37],[751.71,21.69,36],[765.31,22.62,36],[778.55,19.95,37]]},{"mode":"probe","workers":4,"ready":455.5,"readback":4.71,"repeated":0,"probeCount":10,"probe95":56.02,"part95":57.66,"peakMiB":45.5,"runs":[[439.93,55.02,10],[456.49,55.59,10],[455.5,57.57,10],[455.5,57.08,10],[459.16,56.02,10]]},{"mode":"probe","workers":8,"ready":420.76,"readback":6.7,"repeated":0,"probeCount":6,"probe95":101.58,"part95":102.36,"peakMiB":48.4,"runs":[[417.73,101.58,6],[420.76,101.64,6],[427.17,102.37,6],[421.69,99.11,6],[417.33,100.81,6]]}]
 const time=n=>n.toFixed(2)
 const name=n=>n===1?'1 worker':n+' workers'
 const markup=`<style>
 :host{display:block;container-type:inline-size;min-width:0;color:#142d36;color-scheme:light;text-align:left;--ink:#142d36;--teal:#006c5d;--rust:#943f1d;--line:#bacac1;--sand:#faf7ef;font:16px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums}
 *{box-sizing:border-box;min-width:0}
 section{padding:clamp(12px,4cqw,28px);background:var(--sand);border-radius:18px;border:1px solid var(--line)}
 h3{font:700 clamp(26px,5cqw,40px)/1.06 Georgia,serif;margin:6px 0 8px;letter-spacing:-.04em}
 p{margin:8px 0;font-size:15px}strong{font-weight:720}
 .small,small{font-size:13px;line-height:1.4}
 .eyebrow{font:700 12px/1.3 ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--teal)}
 .between{display:flex;justify-content:space-between;align-items:baseline;gap:5px 8px;flex-wrap:wrap}
 button,input,select{font:inherit;color:inherit;cursor:pointer;width:100%}
 select{border:1px solid #849b94;border-radius:8px;min-height:44px;padding:7px 8px;background:white;font-size:16px}
 label{display:block;font-size:14px;font-weight:700}
 #target{color:var(--teal);font-size:18px}
 input{display:block;accent-color:var(--teal);margin:0;height:38px}
 .controls{display:grid;grid-template-columns:1fr 1fr;align-items:end;gap:10px 20px;margin-top:15px}
 label[for=mode]{margin-bottom:6px}
 .decision{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;justify-content:space-between;background:var(--ink);color:#fff;border-radius:10px;padding:12px 16px;margin:15px 0}
 #pick{font-weight:750;color:#85f3c1;font-size:24px;letter-spacing:-.04em}
 .choice{font-size:14px;flex:1 0 min(100%,210px)}
 .settings{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}
 button{border:1px solid var(--line);padding:10px;background:white;text-align:left;border-radius:10px;font-size:14px}
 button[aria-pressed=true]{background:#e1f4eb;box-shadow:inset 0 0 0 2px var(--teal);border-color:var(--teal)}
 button:hover{border-color:var(--teal)}
 :focus-visible{outline:3px solid #ad480c;outline-offset:3px}
 button>b{font-size:16px}button span{display:block}
 .label{font-size:13px;margin-top:9px}
 .ready,.p95{font-size:clamp(16px,3cqw,22px);font-weight:750;letter-spacing:-.04em}
 .track{position:relative;background:#d2dfdb;border-radius:8px;height:7px;margin:5px 0}
 i{display:block;height:100%;background:var(--ink);border-radius:8px;transition:width .3s ease}
 .status:after,.plot:after{content:'';position:absolute;background:var(--ink);height:calc(100% + 8px);top:-4px;left:var(--budget);width:2px}
 .status i,.plot i{background:var(--rust)}
 [data-under=true] .status i,[data-under=true] .plot i{background:var(--teal)}
 .tag{font-size:13px;font-weight:700;margin-top:9px;color:var(--rust)}
 [data-under=true] .tag{color:var(--teal)}
 .sheet{padding:14px;border:1px solid var(--line);background:white;border-radius:12px;margin:14px 0}
 .line{display:grid;grid-template-columns:2.1em 1fr 4.8em 3.7em 4.8em;grid-template-areas:'id bar status count file';align-items:center;text-align:right;gap:6px;padding:8px 0;font-size:14px}
 .line+.line{border-top:1px solid #dbe3df}
 .plot{position:relative;height:8px;border-radius:6px;background:#ebefeb}
 .p{color:var(--rust);font-weight:700}
 [data-under=true] .p{color:var(--teal)}
 .head{font-weight:700;font-size:12px;color:#375359}
 .stats{display:grid;grid-template-columns:repeat(2,1fr);gap:10px 18px;margin:12px 0;padding:12px 0;border-block:1px solid var(--line);font-size:14px}
 .stats strong{display:block;font-size:17px}
 @container(max-width:530px){
 .controls{grid-template-columns:1fr}
 .line{grid-template-columns:2.1em 1.3fr 1fr 1.3fr;grid-template-areas:'id status count file' 'bar bar bar bar';gap:6px 2px;font-size:13px}
 .plot{grid-area:bar;margin:2px 0 3px}.head{font-size:11px}.head span:nth-child(2){display:none}
 .sheet{padding:11px}
 }
 @container(max-width:385px){
 .settings{gap:5px}button{padding:9px 5px}button>b,.label,.tag{font-size:12px}
 .sheet{padding:9px}.stats{gap:10px;font-size:13px}.stats strong{font-size:15px}
 }
 @container(max-width:269px){
 .settings,.stats{grid-template-columns:1fr}.line{font-size:11px}.head{font-size:10px}
 }
 @media(prefers-reduced-motion:reduce){i{transition:none}}
 </style>
 <section aria-label="Recorded upload experiment">
 <div class="eyebrow">Local HTTP · 8 MiB · 45 trials</div>
 <h3>When should I stop adding workers?</h3>
 <p>Get the file ready quickly while the editor checks progress. Each worker can send one part at a time. The editor’s tiny status request shares the same reply queue.</p>
 <div class="controls">
 <div><label for="mode">Receiver and recovery</label><select id="mode">
 <option value="clean">Light · resend</option>
 <option value="queue" selected>Delayed · resend</option>
 <option value="probe">Delayed · look up receipt</option></select></div>
 <div><label class="between" for="budget">Status budget <span id="target"></span></label>
 <input type="range" min="1" max="225" step="1" value="80" id="budget"></div>
 </div>
 <p class="small" id="profile"></p>
 <p>For each run, sort the status times and find the first rank that covers 95% of the checks. Call that time <strong>P95</strong>. Compare the middle of five P95s with your budget.</p>
 <div class="decision" role="status"><span class="choice">Quickest median file time with median status P95 under budget</span><span id="pick"></span></div>
 <strong>Choose a worker count to inspect</strong>
 <div class="settings" role="group" aria-label="Five-run medians in milliseconds">${[1,4,8].map(w=>`<button type="button" data-workers="${w}">
 <b>${name(w)}</b>
 <span class="label">File · ms</span><span class="ready"></span>
 <span class="track"><i></i></span>
 <span class="label">P95 · ms</span><span class="p95"></span>
 <span class="track status"><i></i></span>
 <span class="tag"></span></button>`).join('')}</div>
 <p class="small">Shorter is quicker. File bars scale to the slowest median in this setup. P95 bars span 0–225 ms. The vertical mark is your budget.</p>
 <div class="sheet">
 <div class="between" role="status"><strong id="selected"></strong><span class="small"><b id="clear"></b> runs under budget</span></div>
 <div class="line head"><span>Run</span><span></span><span>P95 ms</span><span>Checks</span><span>File ms</span></div>
 ${[1,2,3,4,5].map(i=>`<div class="line run" id="r${i}"><span>${i}</span><div class="plot"><i></i></div><span class="p"></span><span class="n"></span><span class="t"></span></div>`).join('')}
 <p class="small" id="rank"></p>
 </div>
 <strong>What the receiver had to do</strong>
 <div class="stats">
 <div>Repeated payload<strong id="extra"></strong></div><div>File readback<strong id="hash"></strong></div>
 <div>Part P95<strong id="part"></strong></div><div>Peak memory<strong id="ram"></strong></div>
 </div>
 <p id="recovery"></p>
 <p class="small">Each figure above is a separate median. File time includes reading and hashing the destination. All 45 files matched. Memory covers the whole process, including both ends.</p>
 <p class="small">The status client waits for a reply before checking again. During a stall it can miss more slow requests. Five local trials help choose the next test. They cannot establish a deadline for a real network.</p>
 </section>`
 customElements.define('netbench-lab',class extends HTMLElement{
  connectedCallback(){
   if(this.shadowRoot)return
   const root=this.attachShadow({mode:'open'})
   root.innerHTML=markup
   const get=s=>root.querySelector(s)
   const set=(s,t)=>{const e=get(s);if(e.textContent!==t)e.textContent=t}
   let workers=4
   function update(){
    const mode=get('#mode').value
    const budget=Number(get('#budget').value)
    const groups=data.filter(g=>g.mode===mode)
    const slowest=Math.max(...groups.map(g=>g.ready))
    const choice=groups.filter(g=>g.probe95<budget).sort((a,b)=>a.ready-b.ready)[0]
    get('section').style.setProperty('--budget',(100*budget/225)+'%')
    get('#budget').setAttribute('aria-valuetext',budget+' milliseconds')
    set('#target',budget+' ms')
    set('#profile',mode==='clean'?'Each reply holds the queue for about 1 ms. One reply disappears after a write.':'Replies hold the queue for about 9 ms each. Four writes also pause for 19 ms each. One reply disappears after a write.')
    set('#pick',choice?name(choice.workers):'None')
    for(const g of groups){
     const s=`[data-workers="${g.workers}"]`
     const b=get(s)
     b.setAttribute('aria-pressed',String(g.workers===workers))
     b.dataset.under=g.probe95<budget
     set(s+' .ready',time(g.ready))
     set(s+' .p95',time(g.probe95))
     set(s+' .tag',g.probe95<budget?'Under':'Over')
     get(s+' .track i').style.width=(100*g.ready/slowest)+'%'
     get(s+' .status i').style.width=(100*g.probe95/225)+'%'
    }
    const g=groups.find(x=>x.workers===workers)
    set('#selected',name(workers))
    set('#clear',g.runs.filter(r=>r[1]<budget).length+' of 5')
    g.runs.forEach(([ready,p95,count],i)=>{
     const s='#r'+(i+1)
     get(s).dataset.under=p95<budget
     set(s+' .t',time(ready))
     set(s+' .p',time(p95))
     set(s+' .n',count)
     get(s+' i').style.width=(100*p95/225)+'%'
    })
    const j=g.runs.findIndex(r=>r[2]===g.probeCount)
    const n=g.probeCount,rank=Math.ceil(.95*n)
    set('#rank',`Run ${j+1} has ${n} status checks. Round 0.95 × ${n} up to get rank ${rank} of ${n}. ${rank===n?'Here P95 is simply the slowest check.':'Only '+(n-rank)+' check'+(n-rank===1?' is':'s are')+' above that rank.'}`)
    set('#extra',g.repeated.toLocaleString('en-US')+' B')
    set('#hash',time(g.readback)+' ms')
    set('#part',time(g.part95)+' ms')
    set('#ram',g.peakMiB.toFixed(1)+' MiB')
    set('#recovery',mode==='probe'?'The extra GET asks for part 7’s saved fingerprint. A match avoids sending 256 KiB again. That query still waits in line. These receipts live only in memory.':'The missing reply triggers another PUT for part 7. The server writes it again. Try the delayed receipt lookup to see what a question can save.')
   }
   get('#mode').addEventListener('change',update)
   get('#budget').addEventListener('input',update)
   for(const b of root.querySelectorAll('button'))b.addEventListener('click',()=>{workers=Number(b.dataset.workers);update()})
   update()
  }
 })
})()
