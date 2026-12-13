/* Freight planning experiment. The calculator and its UI run entirely on the page. */
(() => {
  "use strict";

  const MB = 1e6;
  const MiB = 2 ** 20;
  const GiB = 2 ** 30;
  const bounded = (value, min, max) => Math.max(min, Math.min(max, value));
  const clamp = (value) => bounded(value, 0, 1);
  const defaults = Object.freeze({
    method: "multipart", fileGiB: 200, readMB: 400, cpuMB: 75, writeMB: 380,
    linkGb: 1, rttMs: 80, windowMiB: 32, partMiB: 512, concurrency: 4,
    payloadPct: 100, reusePct: 0, readPasses: 1, resumeSec: 45,
    commitSec: 8, verifyMB: 250, verify: "manifest", drill: "none",
  });

  const schema = {
    fileGiB: [1, 32768], readMB: [1, 30000], cpuMB: [1, 30000], writeMB: [1, 30000],
    linkGb: [0.01, 400], rttMs: [1, 1500], windowMiB: [0.125, 32768], partMiB: [1, 5120],
    concurrency: [1, 128], payloadPct: [1, 100], reusePct: [0, 99], resumeSec: [0, 3600],
    commitSec: [1, 1800], verifyMB: [1, 30000],
  };

  const profiles = Object.freeze({
    multipart: {
      text: "Numbered object parts", link: "Independent chunk requests with a storage-side completion step.",
      example: { drill: "none", reusePct: 0, windowMiB: 32 },
      note: "Completion binds the planned object to ordered accepted parts. Check this provider’s limits and receipt semantics.",
    },
    sftp: {
      text: "SFTP to a filesystem", link: "SSH access to a peer that accepts file operations.",
      example: { drill: "none", reusePct: 0, windowMiB: 4 },
      note: "Tune and measure the outstanding read or write requests. Stage and verify the remote file before promoting its name.",
    },
    rsync: {
      text: "rsync with an existing basis", link: "Compare against a useful receiver-side version and send the differences.",
      example: { drill: "none", reusePct: 90, windowMiB: 16 },
      note: "The reuse figure is an assumed result of matching, not an rsync guarantee. Include basis reads, CPU and reconstruction in your caps.",
    },
    tcp: {
      text: "Stream over TCP", link: "A continuous application stream over a reliable ordered transport.",
      example: { drill: "none", reusePct: 0, windowMiB: 32 },
      note: "TCP orders bytes. The application still defines job identity, how a restart resumes, and what counts as complete.",
    },
    quic: {
      text: "Streams over QUIC", link: "Reliable multiplexed streams over UDP, with congestion control.",
      example: { drill: "none", reusePct: 0, windowMiB: 32 },
      note: "Changing TCP to QUIC alone leaves this steady-state arithmetic unchanged. Differences show up in real path measurements.",
    },
  });

  const drills = Object.freeze({
    none: { label: "Clean run", description: "No simulated recovery interruption.", remote: ["—", "—", "—", "—"], send: [], replay: 0 },
    matching: { label: "Two replies lost, digests match", description: "Storage holds 1 and 2. Local state knows 3. After matching the receipts, only missing part 4 goes out.", remote: ["Digest matches", "Digest matches", "Digest matches", "Missing"], send: [4], replay: 0 },
    changed: { label: "Same size, part 1 digest differs", description: "Part 1 has the expected size and the wrong bytes. Resend it and send missing part 4.", remote: ["Wrong digest", "Digest matches", "Digest matches", "Missing"], send: [1,4], replay: 1 },
    stale: { label: "Durable part 3 no longer matches", description: "Clear the durable receipt for 3 before resending it. Keep verified parts 1 and 2, and send missing 4.", remote: ["Digest matches", "Digest matches", "Stale local receipt", "Missing"], send: [3,4], replay: 1 },
    opaque: { label: "Backend cannot list comparable digests", description: "Keep the durable local receipt for 3. Repeat uncertain 1 and 2, then send missing 4.", remote: ["No comparable proof", "No comparable proof", "Local receipt kept", "Missing"], send: [1,2,4], replay: 2 },
    cut: { label: "End of one part cut off", description: "Charge one whole part of duplicated payload as a conservative worked case, then let the transfer continue.", remote: ["Ambiguous", "Digest matches", "Digest matches", "Missing"], send: [1,4], replay: 1 },
    malformed: { label: "Invalid or incomplete receipt listing", description: "Stop to investigate. A broken listing is not reliable evidence that the remote is empty.", remote: ["Untrusted listing", "Untrusted listing", "Untrusted listing", "Unknown"], send: [], replay: 0, blocked: true },
  });

  function model(input = {}) {
    const config = { ...defaults };
    for (const [key, [min,max]] of Object.entries(schema)) {
      if (Number.isFinite(input[key])) config[key] = bounded(input[key], min, max);
    }
    config.concurrency = Math.floor(config.concurrency);
    for (const [key, variants] of Object.entries({ method: Object.keys(profiles), verify: ["manifest","read-back"], drill: Object.keys(drills), readPasses: [1,2] })) {
      if (variants.includes(input[key])) config[key] = input[key];
    }
    const numbered = config.method === "multipart";
    if (!numbered) config.drill = "none";
    if (config.method !== "rsync") config.reusePct = 0;
    if (!numbered) config.readPasses = 1;

    const bytes = config.fileGiB * GiB;
    const plannedPart = config.partMiB * MiB;
    const parts = numbered ? Math.ceil(bytes / plannedPart) : 1;
    const workers = Math.min(parts, config.concurrency);
    const payloadFraction = 1 - config.reusePct / 100;
    const wireBps = config.linkGb * 1e9 / 8;
    const rtt = config.rttMs / 1000;
    const payloadBps = wireBps * config.payloadPct / 100;
    const suppliedWindow = config.windowMiB * MiB;
    const windowBytes = numbered ? Math.min(suppliedWindow, workers * plannedPart, bytes) : suppliedWindow;
    const stages = [
      { id:"read", title:"Source reads", speed:config.readMB * MB / config.readPasses },
      { id:"cpu", title:"Hash + encrypt", speed:config.cpuMB * MB },
      { id:"window", title:"Bytes in flight", speed:windowBytes / rtt / payloadFraction },
      { id:"link", title:"Link payload", speed:payloadBps / payloadFraction },
      { id:"write", title:"Destination writes", speed:config.writeMB * MB },
    ];
    const slow = stages.reduce((lowest, stage) => stage.speed < lowest.speed ? stage : lowest);
    const bulkSec = bytes / slow.speed;
    const drill = drills[config.drill];
    // Position the interruption on a completed logical part boundary when enough parts exist.
    const cutBytes = numbered && parts >= 2 ? Math.min(bytes, Math.floor(parts * 0.55) * plannedPart) : 0.55 * bytes;
    const beforeSec = cutBytes / slow.speed;
    const remainingSec = (bytes - cutBytes) / slow.speed;
    const faultSec = config.drill === "none" ? 0 : config.resumeSec;
    const retryBytes = Math.min(cutBytes, drill.replay * plannedPart);
    const retrySec = retryBytes / slow.speed;
    const readbackSec = config.verify === "read-back" ? bytes / (config.verifyMB * MB) : 0;
    const finalSec = config.commitSec + readbackSec;
    const blocked = drill.blocked === true;
    const totalSec = blocked ? beforeSec + faultSec : bulkSec + finalSec + retrySec + faultSec;
    return {
      config, drill, parts, bytes, stages, rate:slow.speed, choke:slow.title, chokeId:slow.id, bdp:wireBps*rtt, windowBytes,
      payloadFraction, payloadBps, bufferBytes:numbered ? Math.min(bytes, workers * (config.readPasses === 2 ? 256*1024 : plannedPart)) : 0,
      blocked, beforeSec, faultSec, retryBytes, retrySec, remainingSec, cutBytes, bulkSec, finalSec, totalSec, readbackSec,
    };
  }

  function progressAt(plan, progress) {
    const f = clamp(progress);
    const sec = f * plan.totalSec;
    let logical;
    let replayed = 0;
    let phase;
    let activity = false;
    const hasDrill = plan.config.drill !== "none";
    const transferEnd = plan.bulkSec + plan.faultSec + plan.retrySec;

    if (hasDrill && sec >= plan.beforeSec && sec < plan.beforeSec + plan.faultSec) {
      logical = plan.cutBytes;
      phase = "Reconciling receipts";
    } else if (plan.blocked && sec >= plan.beforeSec + plan.faultSec) {
      logical = plan.cutBytes;
      phase = "Stopped: invalid receipts";
    } else if (hasDrill && sec >= plan.beforeSec + plan.faultSec && sec < plan.beforeSec + plan.faultSec + plan.retrySec) {
      logical = plan.cutBytes;
      replayed = (sec - plan.beforeSec - plan.faultSec) * plan.rate;
      phase = "Resending uncertain parts";
      activity = true;
    } else if (sec < transferEnd) {
      const delay = hasDrill && sec >= plan.beforeSec ? plan.faultSec + plan.retrySec : 0;
      logical = bounded((sec-delay)*plan.rate, 0, plan.bytes);
      replayed = delay > 0 ? plan.retryBytes : 0;
      phase = "Sending payload";
      activity = true;
    } else {
      logical = plan.bytes;
      replayed = plan.retryBytes;
      phase = sec < transferEnd + plan.config.commitSec ? "Finalizing the object" : "Reading back the object";
    }
    if (f === 1 && !plan.blocked) phase = "Verified and ready";
    return {
      sec, logical, replayed, activity, phase, wire:logical*plan.payloadFraction + replayed,
      verified:f === 1 && !plan.blocked ? plan.bytes : 0,
    };
  }

  function visualAt(plan, screenProgress) {
    const f = clamp(screenProgress);
    if (f === 1) return 1;
    // Screen time is intentionally nonlinear. All counters still use simulated time.
    const stages = plan.config.drill === "none" ? [
      [plan.bulkSec, 14], [plan.config.commitSec, 3], [plan.readbackSec, 5],
    ] : [
      [plan.beforeSec, 7], [plan.faultSec, 3],
      ...(plan.blocked ? [] : [[plan.retrySec, 3], [plan.remainingSec, 6],
        [plan.config.commitSec, 3], [plan.readbackSec, 5]]),
    ];
    const active = stages.filter(([seconds]) => seconds > 0);
    let screen = f * active.reduce((sum, [, duration]) => sum + duration, 0);
    let simulated = 0;
    for (const [seconds, duration] of active) {
      if (screen < duration) return (simulated + seconds * screen / duration) / plan.totalSec;
      screen -= duration;
      simulated += seconds;
    }
    return 1;
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { defaults, drills, profiles, model, progressAt, visualAt };
  if (!globalThis.customElements || globalThis.customElements.get("delivery-lab")) return;

  const style = `
    :host { display:block; container-type:inline-size; color:#142e35; --paper:#faf7ef; --line:#c8d3ce; --teal:#08736d; --ink:#142e35; --blue:#3c68a6; --rust:#a83717; font:400 16px/1.45 system-ui,sans-serif; }
    *,*::before,*::after { box-sizing:border-box; }
    :host([hidden]) { display:none; }
    .workbench { border:1px solid var(--line); border-radius:1rem; background:var(--paper); overflow:hidden; }
    header { background:#143238; color:#f9fcf8; padding:clamp(1rem,3vw,1.8rem); }
    h2,h3,p { margin:0; }
    h2 { font-size:clamp(1.5rem,3vw,2.25rem); line-height:1.1; letter-spacing:-.03em; }
    h3 { font-size:1.04rem; line-height:1.25; }
    header p { margin-top:.5rem; max-width:56ch; color:#dceae3; }
    .grid { display:grid; grid-template-columns:minmax(220px,.8fr) minmax(0,1.35fr); gap:1rem; padding:1rem; }
    .controls,.visual { min-width:0; }
    .inputs { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.6rem .7rem; }
    label { display:flex; flex-direction:column; gap:.2rem; font-weight:650; font-size:.87rem; min-width:0; }
    label.headline { margin-bottom:.5rem; }
    input,select,button { font:inherit; color:inherit; }
    input,select { min-width:0; width:100%; height:2.65rem; border-radius:.5rem; border:1px solid #95aaa3; background:#fff; padding:.32rem .48rem; }
    input:disabled { background:#eef0ed; color:#576661; }
    select { cursor:pointer; color-scheme:light; }
    summary { cursor:pointer; min-height:44px; padding:.65rem .1rem; font-weight:650; }
    .detail { margin-top:.65rem; }
    button { border:1px solid #80978e; border-radius:.52rem; min-height:44px; padding:.4rem .84rem; background:#fff; cursor:pointer; font-weight:700; }
    button.primary { border-color:#07645e; background:#07645e; color:#fff; }
    button:hover { filter:brightness(.95); }
    :where(button,input,select,summary):focus-visible { outline:3px solid #ba4a25; outline-offset:2px; }
    .hint { color:#495e5d; font-size:.88rem; margin:.4rem 0 .72rem; }
    .panel { background:#fffcf7; border:1px solid var(--line); border-radius:.75rem; padding:.85rem; margin-bottom:.65rem; }
    .chart { display:grid; gap:.48rem; margin-top:.72rem; }
    .lane { display:grid; grid-template-columns:minmax(7rem, .95fr) minmax(4rem,1.4fr) minmax(4.9rem,.78fr); gap:.4rem; align-items:center; min-height:2rem; }
    .lane-name { font-size:.86rem; font-weight:650; }
    .track { height:1.12rem; border-radius:.35rem; background:#e2ebe5; position:relative; overflow:hidden; }
    .fill { display:block; height:100%; width:0; background:#72949f; border-radius:.3rem; transition:width .2s ease; }
    .lane[data-slow] .fill { background:#a83d21; }
    .lane[data-slow] .lane-name { color:#8d3019; }
    .packet { position:absolute; inset-block:2px; left:0; z-index:1; width:18%; opacity:0; background:#e3fbec; border:1px solid white; border-radius:.24rem; }
    .num { font:650 .83rem/1.25 ui-monospace,monospace; text-align:right; white-space:nowrap; }
    .results { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.46rem; margin:0 0 .7rem; }
    .metric { margin:0; min-width:0; }
    dt { font-size:.75rem; font-weight:650; color:#496361; }
    dd { margin:0; font-weight:730; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
    .inside { display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; margin:.62rem 0; }
    .status { min-height:1.6rem; font-weight:690; }
    .track-total { height:.55rem; margin:.3rem 0 .7rem; }
    .track-total .fill { background:#07716a; transition:none; }
    .notes { color:#415957; font-size:.87rem; }
    .receipt-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.4rem; margin:.5rem 0; }
    .receipt { background:#eaf0ea; border-radius:.45rem; padding:.35rem .48rem; font-size:.78rem; min-width:0; overflow-wrap:break-word; }
    .receipt b { display:block; font-size:.83rem; }
    .receipt[data-send] { background:#f6e5d9; color:#853215; }
    .proof { border-top:1px solid var(--line); padding-top:.55rem; margin-top:.55rem; }
    .estimate { overflow-wrap:anywhere; }
    @container (max-width:700px) { .grid { grid-template-columns:1fr; } }
    @container (max-width:380px) {
      .grid { padding:.55rem; } .panel { padding:.55rem; }
      .lane { grid-template-columns:minmax(5.9rem,1fr) minmax(3.2rem,1fr) 4.5rem; gap:.25rem; }
      .num { font-size:.71rem; } .receipt-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
    }
    @media(prefers-reduced-motion:reduce){ .fill { transition:none; } .packet { display:none; } }
  `;

  const esc = (s) => String(s).replace(/[&"<>]/g, (c) => ({ "&":"&amp;",'"':"&quot;","<":"&lt;",">":"&gt;" }[c]));
  const entries = (obj) => Object.entries(obj).map(([key, info]) => '<option value="'+esc(key)+'">'+esc(info.text ?? info.label ?? info)+'</option>').join("");
  const input = (name,label,step) => {
    const [min,max] = schema[name];
    return '<label>'+esc(label)+'<input type="number" name="'+esc(name)+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+defaults[name]+'"></label>';
  };
  const metric = (id, title) => '<div class="metric"><dt>'+title+'</dt><dd data-key="'+id+'">—</dd></div>';
  const format = (n, digits=1) => Number(n.toFixed(digits)).toLocaleString("en-US");
  const bytesFmt = (b) => b >= GiB ? format(b/GiB,2)+" GiB" : format(b/MiB,2)+" MiB";
  const timeFmt = (s) => s >= 60 ? format(s/60,2)+" min" : format(s,1)+" s";

  const markup = '<style>'+style+'</style>'+
    '<section class="workbench" aria-labelledby="name">'+
    '<header><h2 id="name">Freight transfer lab</h2><p>Find the slow stage, rehearse a lost reply, and see what it takes to call a file ready.</p></header>'+
    '<div class="grid"><section class="controls" aria-label="Experiment settings">'+
    '<label class="headline">Transfer design<select name="method">'+entries(profiles)+'</select></label>'+
    '<p class="hint" id="profile"></p>'+
    '<div class="inputs">'+input("fileGiB","File (GiB)","1")+input("linkGb","Link (Gbit/s)","0.01")+
    input("rttMs","Round trip (ms)","1")+input("windowMiB","Effective window (MiB)","0.125")+
    input("cpuMB","Hash + encrypt (MB/s)","1")+input("writeMB","Destination (MB/s)","1")+'</div>'+
    '<details class="detail"><summary>Source, parts and verification</summary><div class="inputs">'+
    input("readMB","Source disk (MB/s)","1")+input("payloadPct","Link payload share (%)","1")+
    input("partMiB","Part (MiB)","1")+input("concurrency","Active parts","1")+
    input("reusePct","Existing data reused (%)","1")+input("resumeSec","Reconcile (seconds)","1")+
    input("commitSec","Commit (seconds)","1")+input("verifyMB","Read-back (MB/s)","1")+
    '<label>Source passes<select name="readPasses"><option value="1">One buffered pass</option><option value="2">Two streaming passes</option></select></label>'+
    '<label>Final verification<select name="verify"><option value="manifest">Checked manifest + commit</option><option value="read-back">Also read object back</option></select></label></div></details>'+
    '<label class="detail headline">Failure drill<select name="drill">'+entries(drills)+'</select></label>'+
    '<p class="hint" id="drill-help"></p>'+
    '</section><section class="visual" aria-label="Animation and readout">'+
    '<section class="panel" aria-labelledby="chart-title">'+
    '<h3 id="chart-title">Pipeline capacity</h3><p class="notes">Rates are logical MB/s. The shortest bar is the limiting stage.</p>'+
    '<div class="chart"></div>'+
    '<p class="notes proof" id="assumptions"></p></section>'+
    '<section class="panel" aria-labelledby="run-title"><h3 id="run-title">Transfer rehearsal</h3>'+
    '<p class="notes estimate" id="estimate"></p>'+
    '<div class="inside"><button type="button" class="primary" id="run">Run experiment</button>'+
    '<button type="button" id="reset">Reset progress</button></div>'+
    '<p class="status" id="status" role="status">Ready to run.</p>'+
    '<p class="notes" id="clock"></p>'+
    '<div class="track track-total" aria-hidden="true"><span class="fill" id="total"></span></div>'+
    '<dl class="results">'+metric("logical","Processed")+metric("wire","Sent payload")+metric("verified","Verified file")+'</dl>'+
    '<section id="evidence" hidden aria-labelledby="evidence-title"><h3 id="evidence-title">Four-part restart fixture</h3>'+
    '<div class="receipt-grid"></div><p class="notes" id="evidence-note"></p></section>'+
    '</section></section></div></section>';

  class DeliveryLab extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode:"open" });
      this.shadowRoot.innerHTML = markup;
      this.inputs = [...this.shadowRoot.querySelectorAll("[name]")];
      this.frame = 0;
      this.played = 0;
      this.running = false;
      this.visualDuration = 21000;
      this.motion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
      const chart = this.shadowRoot.querySelector(".chart");
      this.lanes = model().stages.map((stage) => {
        const lane = document.createElement("div");
        lane.className = "lane";
        lane.dataset.stage = stage.id;
        lane.innerHTML = '<span class="lane-name">'+esc(stage.title)+'</span><span class="track" aria-hidden="true"><span class="fill"></span><span class="packet"></span></span><span class="num"></span>';
        chart.append(lane);
        return lane;
      });
      this.shadowRoot.getElementById("run").addEventListener("click", () => this.toggle());
      this.shadowRoot.getElementById("reset").addEventListener("click", () => this.reset());
      this.shadowRoot.addEventListener("change", (event) => {
        if (event.target.name === "method") this.applyProfile(event.target.value);
        this.syncPlan();
      });
      this.syncPlan();
    }

    disconnectedCallback() { this.pause(); }

    field(name) { return this.inputs.find((field) => field.name === name); }

    applyProfile(method) {
      for (const [key,value] of Object.entries(profiles[method].example)) this.field(key).value = String(value);
      if (method !== "multipart") this.field("readPasses").value = "1";
    }

    syncPlan() {
      const raw = Object.fromEntries(this.inputs.map((field) => [
        field.name,
        field.type === "number" ? field.valueAsNumber : field.name === "readPasses" ? Number(field.value) : field.value,
      ]));
      this.plan = model(raw);
      const { config, stages, chokeId, choke, rate, bdp, parts, bufferBytes } = this.plan;
      const numbered = config.method === "multipart";
      for (const field of this.inputs) {
        field.value = String(config[field.name]);
        field.disabled = (["drill","partMiB","concurrency","readPasses","resumeSec"].includes(field.name) && !numbered) ||
          (field.name === "reusePct" && config.method !== "rsync") ||
          (field.name === "verifyMB" && config.verify !== "read-back");
      }
      this.shadowRoot.getElementById("profile").textContent = profiles[config.method].note;
      this.shadowRoot.getElementById("drill-help").textContent = numbered
        ? "The fixture shows four local parts from a larger job. Part 3 has the durable local receipt."
        : "Receipt drills are available for numbered multipart uploads.";
      const largest = Math.max(...stages.map((stage) => stage.speed));
      this.lanes.forEach((lane,i) => {
        const s = stages[i];
        lane.toggleAttribute("data-slow", s.id === chokeId);
        lane.querySelector(".fill").style.width = (100 * s.speed / largest).toFixed(2)+"%";
        const stat = lane.querySelector(".num");
        stat.textContent = format(s.speed / MB,1);
        stat.setAttribute("aria-label", format(s.speed/MB,1)+" logical megabytes per second"+(s.id === chokeId ? ", limiting stage" : ""));
      });
      const bdpCopy = format(bdp/MB,2)+" MB link BDP";
      const partCopy = numbered ? "; "+format(parts,0)+" parts; up to "+bytesFmt(bufferBytes)+" active buffer payload" : "";
      this.shadowRoot.getElementById("assumptions").textContent = choke+" limits this plan to "+format(rate/MB,1)+" logical MB/s. "+bdpCopy+partCopy+".";
      const extra = this.plan.blocked ? "Stops at "+timeFmt(this.plan.totalSec)+" of simulated work." :
        "Ready floor "+timeFmt(this.plan.totalSec)+" = bulk "+timeFmt(this.plan.bulkSec)+
        (this.plan.faultSec || this.plan.retrySec ? " + recovery "+timeFmt(this.plan.faultSec+this.plan.retrySec) : "")+
        " + verification/commit "+timeFmt(this.plan.finalSec)+".";
      this.shadowRoot.getElementById("estimate").textContent = extra;
      this.paintEvidence();
      this.reset();
    }

    paintEvidence() {
      const root = this.shadowRoot;
      const evidence = root.getElementById("evidence");
      const { drill, config, retryBytes } = this.plan;
      evidence.hidden = config.drill === "none";
      root.querySelector(".receipt-grid").replaceChildren(...drill.remote.map((label,i) => {
        const card = document.createElement("div");
        const rerun = drill.send.includes(i+1);
        card.className = "receipt";
        card.toggleAttribute("data-send", rerun);
        card.innerHTML = "<b>Part "+(i+1)+"</b>"+esc(label)+"<br>"+
          (rerun ? (i===3 ? "Send missing" : "Resend") : drill.blocked ? "Unresolved" : config.drill === "none" ? "" : "Keep");
        return card;
      }));
      root.getElementById("evidence-note").textContent = drill.description+
        (retryBytes ? " Duplicate payload in this drill: "+bytesFmt(retryBytes)+"." : "");
    }

    pause() {
      this.running = false;
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      const button = this.shadowRoot.getElementById("run");
      button.textContent = this.played === 0 || this.played >= 1 ? "Run experiment" : "Resume experiment";
    }

    reset() {
      this.played = 0;
      this.pause();
      this.paintFrame(0);
      this.shadowRoot.getElementById("status").textContent = "Ready to run.";
    }

    toggle() {
      const status = this.shadowRoot.getElementById("status");
      if (this.running) {
        this.pause();
        status.textContent = "Paused. "+progressAt(this.plan,visualAt(this.plan,this.played)).phase+".";
        return;
      }
      if (this.played >= 1) this.reset();
      this.running = true;
      const begin = performance.now() - this.played * this.visualDuration;
      this.shadowRoot.getElementById("run").textContent = "Pause experiment";
      const tick = (now) => {
        if (!this.running) return;
        this.played = clamp((now-begin)/this.visualDuration);
        this.paintFrame(this.played);
        if (this.played < 1) this.frame = requestAnimationFrame(tick);
        else this.pause();
      };
      this.frame = requestAnimationFrame(tick);
    }

    paintFrame(progress) {
      const sample = progressAt(this.plan, visualAt(this.plan, progress));
      this.shadowRoot.getElementById("clock").textContent = "Simulated elapsed "+timeFmt(sample.sec)+" · playback slows at recovery and commit.";
      this.shadowRoot.getElementById("total").style.width = 100*sample.logical/this.plan.bytes+"%";
      for (const [name, value] of Object.entries(sample)) {
        if (name==="logical" || name==="wire" || name==="verified") {
          const field = this.shadowRoot.querySelector('[data-key="'+name+'"]');
          const formatted = bytesFmt(value);
          if (formatted !== field.textContent) field.textContent = formatted;
        }
      }
      const status = this.shadowRoot.getElementById("status");
      if (status.textContent !== sample.phase) status.textContent = sample.phase;
      this.lanes.forEach((lane,i) => {
        const packet = lane.querySelector(".packet");
        packet.style.opacity = sample.activity && this.running && !this.motion.matches ? "1" : "0";
        const stage = this.plan.stages[i];
        const fraction = this.plan.rate / stage.speed;
        const p = (progress*(6+9*(1-fraction))+(5-i)*.14)%1;
        packet.style.transform = "translateX("+456*p+"%)";
      });
    }
  }

  globalThis.customElements.define("delivery-lab", DeliveryLab);
})();
