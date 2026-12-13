(() => {
  "use strict";
  const model = globalThis.EdiTrace;
  if (!model || customElements.get("edi-order-trace")) return;

  const groups = {
    Envelope:["valid","bad-trailer","empty-position"],
    Rule:["north-old","north-new","south","missing-flag","corrected"],
    Reconcile:["matched","premature","partial","duplicate","conflict","wrong-scope","late","reordered","second-first"],
  };
  const money = (cents) => cents == null ? "—" : "$"+(cents/100).toFixed(2);
  const style = `
    :host{display:block;container-type:inline-size;color:#13323a;font:400 16px/1.48 system-ui,sans-serif}
    *,*::before,*::after{box-sizing:border-box}p,h3,h4,dl,dd{margin:0}
    .shell{background:#f8f5eb;border:1px solid #c6d1c9;border-radius:15px;overflow:hidden}
    header{background:#173738;color:#f9fffb;padding:clamp(1rem,3vw,1.72rem)}
    header h3{font-size:clamp(1.48rem,3.2vw,2.05rem);line-height:1.14}
    header p{max-width:56ch;color:#dbeae1;margin-top:.35rem}
    .tabs{display:grid;grid-template-columns:repeat(3,1fr);padding:.63rem;gap:.35rem;background:#e0ebe1}
    button,select{font:inherit;color:inherit}button{cursor:pointer;background:#fff;color:#173738;border:1px solid #8da89b;border-radius:.48rem;min-height:44px;padding:.28rem .64rem;font-weight:720}
    .tabs button[aria-pressed=true],.primary{color:#fff;background:#0d6c63;border-color:#0d6c63}
    button:focus-visible,select:focus-visible,pre:focus-visible{outline:3px solid #b43c1d;outline-offset:2px}
    .work{padding:1rem;display:grid;grid-template-columns:minmax(0,.93fr) minmax(0,1.23fr);gap:.8rem}
    .panel{min-width:0;background:#fffcf5;border:1px solid #cad5cc;border-radius:.7rem;padding:.72rem}
    .panel h4{font-size:1.06rem;line-height:1.25;margin-bottom:.23rem}
    label{display:block;font-weight:700}select{width:100%;margin:.3rem 0 .58rem;min-height:44px;border:1px solid #8aa397;border-radius:.45rem;padding:.37rem;background:#fff;min-width:0}
    .caption{color:#4e6764;font-size:.88rem;margin:.28rem 0 .55rem}
    .status{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.35rem}
    .tile{min-width:0;background:#e4ece4;border-radius:.48rem;padding:.34rem .47rem}
    .tile[data-tone=hold]{background:#f4ded1;color:#862a16}
    dt{font-weight:650;font-size:.78rem;line-height:1.25}
    dd{font-weight:770;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
    .facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.38rem;margin:.5rem 0}
    .facts .tile{background:#e3edf1}
    .rows{list-style:none;padding:0;margin:.5rem 0;display:grid;gap:.35rem}
    .rows li{padding:.36rem .47rem;border-radius:.4rem;background:#eef1e8;display:flex;gap:.42rem;justify-content:space-between;align-items:start}
    .rows li[data-active]{outline:2px solid #0f6b5e;background:#deebdb}
    .rows li[data-tone=hold]{background:#f5e4da}
    .rows b{font-size:.87rem}
    .rows span{font-size:.82rem;text-align:right}
    .actions{display:flex;flex-wrap:wrap;gap:.4rem;margin:.55rem 0}
    .report{min-height:1.3em;color:#285c53;font-weight:700;font-size:.89rem}
    pre{margin:.45rem 0;padding:.5rem;border-radius:.4rem;background:#193b43;color:#e7f4ef;font-size:.74rem;white-space:pre-wrap;overflow-wrap:anywhere}
    pre mark{color:#281c12;background:#ffe2a0;border-radius:.18rem}
    .proof{border-top:1px solid #c1cec6;margin-top:.5rem;padding-top:.48rem;font-size:.85rem}
    @container(max-width:635px){.work{grid-template-columns:1fr}}
    @container(max-width:355px){.work{padding:.6rem}.panel{padding:.52rem}.tabs button{padding:.28rem .27rem}.tile{padding:.29rem}.status dt{font-size:.7rem}.status dd{font-size:.88rem}}
  `;
  const escape = (value) => String(value).replace(/[&<>"']/g, (x)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
  const statusTone = (value) => /hold|quarantin|reject|pending|conflict/i.test(value) ? "hold" : "neutral";
  const cell = (id, label, value)=>'<div class="tile" data-tone="'+statusTone(value)+'"><dt>'+escape(label)+'</dt><dd id="'+id+'">'+escape(value)+'</dd></div>';
  const markup='<style>'+style+'</style><section class="shell" aria-labelledby="trace-title"><header>'+
    '<h3 id="trace-title">One order, three acknowledgments</h3>'+
    '<p>Trace an invented purchase order from received bytes to separately verified payment evidence.</p></header>'+
    '<nav class="tabs" aria-label="Trace view">'+Object.keys(groups).map((p)=>'<button type="button" data-view="'+p+'" aria-pressed="false">'+p+'</button>').join("")+'</nav>'+
    '<div class="work"><section class="panel" aria-label="Inputs and evidence"><h4>Choose a scenario</h4>'+
    '<label for="scenario">Scenario</label><select id="scenario"></select><div id="details"></div></section>'+
    '<section class="panel" aria-label="Trace result"><h4>What can the desk say?</h4>'+
    '<dl class="status"></dl><div class="actions"><button type="button" id="step" class="primary">Next trace event</button>'+
    '<button type="button" id="clear">Reset trace highlight</button></div><p class="report" role="status" aria-live="polite"></p>'+
    '<ol class="rows" aria-label="Ordered evidence"></ol><dl class="facts"></dl>'+
    '</section></div></section>';

  class OrderTrace extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode:"open" });
      const root=this.shadowRoot;
      root.innerHTML=markup;
      this.select=root.getElementById("scenario");
      root.querySelector(".tabs").addEventListener("click", (event)=>{
        const button=event.target.closest("[data-view]");
        if(button) this.show(button.dataset.view);
      });
      this.select.addEventListener("change",()=>this.draw());
      root.getElementById("step").addEventListener("click",()=>{
        this.step=Math.min(this.step+1,this.state.stages.length-1);
        this.paintStep();
      });
      root.getElementById("clear").addEventListener("click",()=>{
        this.step=-1;
        this.paintStep();
      });
      this.show("Envelope");
    }
    show(view) {
      this.view=view;
      [...this.shadowRoot.querySelectorAll("[data-view]")].forEach((button)=>button.setAttribute("aria-pressed",String(button.dataset.view===view)));
      this.select.innerHTML=groups[view].map((key)=>'<option value="'+key+'">'+escape(model.caseLabels[key])+'</option>').join("");
      this.draw();
    }
    draw() {
      this.step=-1;
      this.state=model.scenarios(this.select.value);
      const { summary:s, text, parsed }=this.state;
      this.shadowRoot.querySelector(".status").innerHTML=cell("transport","Transport",s.transport)+cell("syntax","Syntax",s.syntax)+cell("business","Business order",s.business);
      const details=this.shadowRoot.getElementById("details");
      if(this.view==="Envelope") {
        const chip=parsed?.spans.unit??(this.select.value==="bad-trailer"?[text.indexOf("SE*4*")+5,text.indexOf("SE*4*")+9]:null);
        let excerpt=escape(text.replaceAll("~","~\n"));
        if(chip) {
          excerpt=escape(text.slice(0,chip[0]).replaceAll("~","~\n"))+"<mark>"+escape(text.slice(...chip))+"</mark>"+
            escape(text.slice(chip[1]).replaceAll("~","~\n"));
        }
        details.innerHTML='<p class="caption">Synthetic X12-shaped interchange with one transaction. Highlight shows the actual source span.</p>'+
          '<pre tabindex="0" aria-label="Source interchange">'+excerpt+'</pre><p class="proof">'+
          escape(s.problem||"Interchange "+s.ids.interchange+" · group "+s.ids.group+" · transaction "+s.ids.transaction+" · "+s.ids.po)+
          '</p>';
      } else if(this.view==="Rule") {
        details.innerHTML='<p class="caption">The rule is bound at gateway acceptance under this example agreement.</p>'+
          '<p><b>Rule decision:</b> '+escape(s.guideVerdict)+'</p>'+
          '<ul>'+s.binding.citations.map((line)=>'<li>'+escape(line)+'</li>').join("")+'</ul>'+
          '<p class="proof">12 cases at $4 = $48. Confirm six pieces per case. A buyer-approved revision specifies 72 eaches at $4 per six. A relabel would order 12 pieces, and $4 per each would charge $288.</p>';
      } else {
        details.innerHTML='<p class="caption">This fixture prices six pieces at $4. A notice is separate from the dock’s count, and the invoice never authorizes payment by itself.</p>'+
          '<p class="proof">60 counted pieces × $4 ÷ 6 = $40. The $48 full invoice needs all 72 pieces under this partial-billing agreement.</p>';
      }
      this.shadowRoot.querySelector(".rows").innerHTML=this.state.stages.map((row,i)=>
        '<li data-stamp="'+i+'" data-tone="'+statusTone(row.status)+'"><b>'+escape(row.label)+'</b><span>'+escape(row.status)+'</span></li>').join("");
      this.shadowRoot.querySelector(".facts").innerHTML=this.view==="Envelope"?"":this.view==="Rule" ?
        cell("guide","Pinned guide",s.guide)+cell("body","Active revision",s.activeRevision)+cell("ordered","Ordered",s.ordered+" "+s.unit)+cell("due","Order value",money(s.balanceCents)):
        cell("shipped","Reported shipped",s.shipped+" EA")+cell("received","Dock count",s.received+" EA")+
        cell("billed","Matched invoice",money(s.invoiceTotal))+cell("open","Unreceived / unbilled",s.balanceUnits+" EA · "+money(s.balanceCents));
      this.paintStep();
    }
    paintStep(){
      const stage=this.state.stages[this.step];
      this.shadowRoot.querySelector(".report").textContent=stage?stage.label+": "+stage.status+".":"Final result shown. Step through how the evidence arrived.";
      this.shadowRoot.querySelectorAll("[data-stamp]").forEach((node)=>node.toggleAttribute("data-active",+node.dataset.stamp===this.step));
      this.shadowRoot.getElementById("step").disabled=this.step>=this.state.stages.length-1;
    }
  }
  customElements.define("edi-order-trace",OrderTrace);
})();
