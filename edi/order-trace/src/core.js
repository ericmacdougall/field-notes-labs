/* Original X12-shaped fixture. This teaching subset is not an interchange or transport implementation. */
(function () {
  "use strict";
  const FIX = Object.freeze({
    before:"2026-01-09T23:59:55Z", after:"2026-01-10T00:00:05Z",
    cutoff:"2026-01-10T00:00:00Z", buyerApproval:"buyer-revision-2",
  });
  const scopeOf = ({tenant,partner,po})=>JSON.stringify([tenant,partner,po]);
  const NORTH = Object.freeze({tenant:"north",partner:"buyer",po:"PO-417"});
  const v2 = ["Table: Purchase order line units must be EA.",
    "Note 2: South replenishment orders may retain CA for this buyer only."];
  const ascii = /^[\x20-\x7e]+$/;
  function wire({ sep="*", end="~", wrong="" } = {}) {
    const control = "000000501";
    const orderLine = ["PO1","7","12","CA","4.00","","BP","ITEM-BLUE"];
    const segments = [
      ["ISA","00"," ".repeat(10),"00"," ".repeat(10),"ZZ","BUYER".padEnd(15),"ZZ","SELLER".padEnd(15),
        "260109","2359","U","00401",control,"0","T",":"],
      ["GS","PO","BUYER","SELLER","20260109","2359","17","X","004010"],
      ["ST","850","0001"],["BEG","00","NE","PO-417","","20260109"],
      wrong==="empty" ? orderLine.filter((x)=>x!=="") : orderLine,
      ["SE",wrong==="count"?"5":"4",wrong==="transaction"?"0002":"0001"],["GE","1","17"],
      ["IEA","1",wrong==="interchange"?"000000502":control],
    ];
    return segments.map((segment)=>segment.join(sep)).join(end)+end;
  }

  function parse(text) {
    if (typeof text!=="string" || text.length<106 || text.length>8192 || !ascii.test(text)) throw Error("Envelope: unsupported bytes or length");
    const sep=text[3], end=text[105], component=text[104];
    if (!["*","^"].includes(sep)||!["~","!"].includes(end)||component!==":"||!text.endsWith(end)) throw Error("Envelope: invalid separators or ending");
    const segments=[];
    let begin=0;
    for (let i=0;i<text.length;i++) {
      if (text[i]!==end) continue;
      const data=[], spans=[];
      let item=begin;
      for (let j=begin;j<=i;j++) {
        if (j!==i && text[j]!==sep) continue;
        data.push(text.slice(item,j));
        spans.push([item,j]);
        item=j+1;
      }
      segments.push({data,spans});
      begin=i+1;
    }
    const names=segments.map(({data})=>data[0]);
    if (names.join(",")!=="ISA,GS,ST,BEG,PO1,SE,GE,IEA") throw Error("Envelope: unsupported segment sequence");
    const [isa,gs,st,beg,po1,se,ge,iea]=segments.map(({data})=>data);
    const widths=[2,10,2,10,2,15,2,15,6,4,1,5,9,1,1,1];
    if (isa.length!==17 || !widths.every((count,i)=>isa[i+1].length===count) || isa[12]!=="00401") throw Error("Envelope: invalid ISA layout");
    if (!/^\d{9}$/.test(isa[13])||iea.length!==3||iea[2]!==isa[13]) throw Error("Envelope: interchange ID differs");
    if (gs.length!==9||!/^\d{1,9}$/.test(gs[6])||ge.length!==3||ge[2]!==gs[6]) throw Error("Envelope: group ID differs");
    if (st.length!==3||st[1]!=="850"||!/^\d{4,9}$/.test(st[2])||se.length!==3||se[2]!==st[2]) throw Error("Envelope: transaction ID differs");
    if (se[1]!=="4") throw Error("Envelope: transaction segment count differs");
    if (ge[1]!=="1"||iea[1]!=="1") throw Error("Envelope: group or interchange count differs");
    if (beg.length!==6||!/^PO-\d{3}$/.test(beg[3])) throw Error("Order: unsupported PO reference");
    if (po1.length!==8||po1[5]!==""||po1[6]!=="BP") throw Error("Order: empty price-basis position or item qualifier differs");
    if (!/^[1-9]\d{0,3}$/.test(po1[1])||!/^[1-9]\d{0,5}$/.test(po1[2])||!["CA","EA"].includes(po1[3])||
        !/^\d{1,5}\.\d\d$/.test(po1[4])||!/^ITEM-[A-Z]{1,12}$/.test(po1[7])) throw Error("Order: unsupported line value");
    const [whole,fraction]=po1[4].split(".").map(Number);
    return {
      ids:{interchange:isa[13],group:gs[6],transaction:st[2],po:beg[3]},
      line:po1[1], quantity:+po1[2], unit:po1[3], unitCents:whole*100+fraction, item:po1[7],
      spans:{ unit:segments[4].spans[3], basis:segments[4].spans[5], transactionTrailer:segments[5].spans[2] },
    };
  }

  function binding(scope,acceptedAt,unit,replenishment) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(acceptedAt)||!Number.isFinite(Date.parse(acceptedAt))||
        new Date(acceptedAt).toISOString()!==acceptedAt.replace("Z",".000Z")) throw Error("Invalid acceptance clock");
    const v=acceptedAt < FIX.cutoff ? "v1" : "v2";
    const south=v==="v2"&&scope.tenant==="south"&&scope.partner==="buyer";
    const verdict=unit==="EA"||v==="v1"||(south&&replenishment===true)?"Pass":
      south&&replenishment===null?"Ask: replenishment flag missing":"Hold";
    return Object.freeze({ version:v, verdict, acceptedAt,
      citations:v==="v1"?["Version 1: EA or CA."]:south?v2.slice():[v2[0]] });
  }

  function price(quantity,cents,basis) {
    if (![quantity,cents,basis].every(Number.isSafeInteger)||quantity<0||cents<0||basis<1) return null;
    const scaled=quantity*cents;
    return Number.isSafeInteger(scaled)&&scaled%basis===0?scaled/basis:null;
  }

  function createLedger(scope) {
    const route=Object.freeze({...scope});
    let text, parsed, guide, correction, business="Unreviewed", problem="";
    let transport="Awaiting", syntax="Unreviewed";
    const events=new Map(), notices=new Map(), docks=new Map(), invoices=new Map();
    const history=[];
    const row=(status)=>({ status });
    function capture(raw, moment, replenish) {
      if (text!==undefined) return row(text===raw?"Duplicate: same envelope":"Conflict: envelope identity reused");
      transport="Received";
      text=raw;
      try {
        parsed=parse(raw);
        if (parsed.ids.po!==route.po) throw Error("Order: PO outside selected scope");
        guide=binding(route,moment,parsed.unit,replenish);
      } catch(error) {
        parsed=undefined;
        problem=error.message;
        syntax="Quarantined";
        return row("Quarantined");
      }
      return row("Captured");
    }
    function functional() {
      if (!parsed) return row("Rejected: invalid envelope");
      syntax="Accepted";
      return row("Recorded");
    }
    function correct(value) {
      const allowed=value.approval===FIX.buyerApproval&&value.units===72&&value.unit==="EA"&&value.cents===400&&value.basis===6;
      if(!parsed||!guide||!allowed||syntax!=="Accepted"||parsed.line!=="7"||
         parsed.quantity!==12||parsed.unit!=="CA"||parsed.unitCents!==400||parsed.item!=="ITEM-BLUE"||
         route.tenant!=="north"||route.partner!=="buyer"||route.po!=="PO-417") return row("Rejected: buyer correction mismatch");
      if (correction) return row("Duplicate: same approval");
      if (notices.size||docks.size||invoices.size) return row("Rejected: prior fulfillment needs reconciliation");
      correction=Object.freeze({ units:72, unit:"EA", cents:400, basis:6 });
      business="Unreviewed";
      return row("Recorded");
    }
    function order() {
      return correction??(parsed?{units:parsed.quantity,unit:parsed.unit,cents:parsed.unitCents,basis:1}:null);
    }
    function summary() {
      const contract=order();
      const received=[...docks.values()].reduce((sum,count)=>sum+count,0);
      const shipped=[...notices.values()].reduce((sum,count)=>sum+count,0);
      const invoiceTotal=[...invoices.values()].reduce((sum,invoice)=>sum+invoice.cents,0);
      const billed=[...invoices.values()].reduce((sum,invoice)=>sum+invoice.units,0);
      const full=contract?price(contract.units,contract.cents,contract.basis):0;
      return { transport,syntax,business,problem,guide:guide?.version??"—", guideVerdict:guide?.verdict??"—",
        binding:guide, activeRevision:correction?2:1,scope:route,ids:parsed?.ids, unit:contract?.unit,
        ordered:contract?.units??0, shipped,received,billed, invoiceTotal,
        balanceUnits:contract?contract.units-received:0,balanceCents:full===null?null:full-invoiceTotal,
        history:history.slice() };
    }
    function event(x) {
      if (!x||scopeOf(x)!==scopeOf(route)) return row("Rejected: wrong scope");
      if(!["business","notice","dock","invoice"].includes(x.type)||!/^[-A-Z0-9]{1,40}$/.test(x.id)||
          !Number.isSafeInteger(x.rev)||x.rev<1) return row("Rejected: malformed event");
      if (!parsed||syntax!=="Accepted") return row("Rejected: syntax unavailable");
      const current=correction?2:1;
      const {type,id,rev,shipment,units,cents,decision}=x;
      const key=JSON.stringify([type,id,rev]);
      // Canonical content comparison within an already authenticated fixture; no digest is trusted from the event itself.
      const normalized=JSON.stringify([shipment??null,units??null,cents??null,decision??null]);
      const seen=events.get(key);
      if(seen!==undefined) return row(seen===normalized?"Duplicate: same evidence":"Conflict: identity reused");
      if(rev<current) {
        history.push({ id,type,rev });
        events.set(key,normalized);
        return row("Historical evidence");
      }
      if(rev>current) return row("Pending: revision unavailable");
      if(type==="business"){
        if(decision!=="accepted"&&decision!=="hold") return row("Rejected: malformed decision");
        if(decision==="accepted"&&!correction&&guide.verdict!=="Pass") return row("Rejected: rule holds");
        business=decision==="accepted"?"Accepted":"Hold";
      } else {
        if(business!=="Accepted") return row("Pending: business hold");
        if(!Number.isSafeInteger(units)||units<1) return row("Rejected: invalid quantity");
        const state=summary();
        if(type==="notice"){
          if(state.shipped+units>state.ordered) return row("Rejected: shipment exceeds order");
          notices.set(id,units);
        }
        if(type==="dock"){
          if(!notices.has(shipment)) return row("Pending: shipment unconfirmed");
          if(docks.has(shipment)) return row("Conflict: shipment already counted");
          if(units>notices.get(shipment)) return row("Hold: dock count exceeds notice");
          docks.set(shipment,units);
        }
        if(type==="invoice"){
          if(!Number.isSafeInteger(cents)||cents<0) return row("Rejected: invalid invoice amount");
          if(state.billed+units>state.received) return row("Pending: not enough received");
          const contract=order();
          if(price(units,contract.cents,contract.basis)!==cents) return row("Hold: price basis differs");
          invoices.set(id,{units,cents});
        }
      }
      events.set(key,normalized);
      return row("Recorded");
    }
    return { capture,functional,correct,event,summary };
  }

  const caseLabels={
    valid:"Valid envelope", "bad-trailer":"Mismatched trailer ID", "empty-position":"Dropped empty position",
    "north-old":"North before cutoff", "north-new":"North after cutoff", "south":"South replenishment exception",
    "missing-flag":"South without replenishment flag", corrected:"Buyer-authorized correction",
    partial:"Dock confirms 60", "premature":"Invoice $48 before receipt", matched:"Match $40 to received goods",
    duplicate:"Repeat the same dock receipt", conflict:"Same receipt with changed content",
    "wrong-scope":"Receipt from another partner", late:"Late prior-revision acknowledgment",
    reordered:"Dock event arrives before ship notice", "second-first":"Shipment 2 notice arrives first",
  };
  function scenarios(name="valid"){
    if (!Object.hasOwn(caseLabels,name)) throw Error("Unknown trace scenario");
    const south=name==="south"||name==="missing-flag";
    const scope=south?{...NORTH,tenant:"south"}:NORTH;
    const active=createLedger(scope);
    const stages=[];
    const record=(label,value)=>stages.push({ label, status:value.status });
    const eta=name==="north-old"?FIX.before:FIX.after;
    const broken=name==="bad-trailer"?"transaction":name==="empty-position"?"empty":"";
    const text=wire({wrong:broken});
    record("Transport bytes",active.capture(text,eta,name==="missing-flag"?null:south));
    const syntax=active.functional();
    record("Functional acknowledgment",syntax);
    const rev=(id,type,more={})=>({ ...scope, id, type, rev:2, ...more });
    if(syntax.status==="Recorded"&&!["valid"].includes(name)) {
      const first=active.summary();
      record("PO business acknowledgment",active.event(rev("ACK-1","business",{rev:1,decision:first.guideVerdict==="Pass"?"accepted":"hold"})));
    }
    const downstream=["corrected","partial","premature","matched","duplicate","conflict","wrong-scope","late","reordered","second-first"];
    if(downstream.includes(name)){
      record("Buyer revision",active.correct({approval:FIX.buyerApproval,units:72,unit:"EA",cents:400,basis:6}));
      record("Revision 2 business acknowledgment",active.event(rev("ACK-2","business",{decision:"accepted"})));
      const dock=rev("DOCK-1","dock",{shipment:"SHIP-1",units:60});
      if(name==="reordered") record("Dock report arrives first",active.event(dock));
      if(name==="second-first") record("Shipment 2 notice",active.event(rev("SHIP-2","notice",{units:12})));
      if(name!=="corrected") record("Shipment notice",active.event(rev("SHIP-1","notice",{units:60})));
      if(name==="premature") record("Invoice $48",active.event(rev("INV-EARLY","invoice",{units:72,cents:4800})));
      if(["partial","matched","duplicate","conflict","wrong-scope","late","reordered","second-first"].includes(name)) record("Dock counts 60",active.event(dock));
      if(name==="matched") record("Invoice $40",active.event(rev("INV-1","invoice",{units:60,cents:4000})));
      if(name==="duplicate") record("Receipt retry",active.event(dock));
      if(name==="conflict") record("Changed receipt",active.event({...dock,units:59}));
      if(name==="wrong-scope") record("Unrelated partner receipt",active.event({...dock,partner:"other"}));
      if(name==="late") record("Prior revision acknowledgment",active.event(rev("LATE","business",{rev:1,decision:"accepted"})));
    }
    return {label:caseLabels[name],text,parsed:broken?null:parse(text),summary:active.summary(),ledger:active,stages};
  }

  const api=Object.freeze({wire,parse,binding,price,createLedger,scenarios,caseLabels,FIX});
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  else globalThis.EdiTrace=api;
})();
