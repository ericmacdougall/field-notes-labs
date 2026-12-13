"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { wire, parse, scenarios, createLedger, price, binding, FIX } = require("../src/core.js");
const scope = { tenant:"north", partner:"buyer", po:"PO-417" };
const receipt = { type:"dock", ...scope, rev:2, id:"DOCK-1", shipment:"SHIP-1", units:60 };

test("normal envelope retains all identities, accurate offsets and an empty position", () => {
  const source=wire();
  const res=parse(source);
  assert.deepEqual(res.ids,{ interchange:"000000501", group:"17", transaction:"0001", po:"PO-417" });
  assert.equal(res.unit,"CA");
  assert.equal(res.unitCents,400);
  assert.equal(source.slice(...res.spans.unit),"CA");
  assert.equal(source.slice(...res.spans.basis),"");
  assert.equal(res.item,"ITEM-BLUE");
  assert.equal(parse(wire({sep:"^",end:"!"})).item,"ITEM-BLUE");
});
test("integrity negative cannot reach syntax or business", () => {
  assert.throws(()=>parse(wire({wrong:"transaction"})),/transaction ID/);
  assert.throws(()=>parse(wire({wrong:"count"})),/segment count/);
  assert.throws(()=>parse(wire({wrong:"interchange"})),/interchange ID/);
  const state=scenarios("bad-trailer").summary;
  assert.equal(state.transport,"Received");
  assert.equal(state.syntax,"Quarantined");
  assert.equal(state.business,"Unreviewed");
});
test("pin before activation and scope the exception", () => {
  assert.equal(binding(scope, FIX.before,"CA",false).verdict,"Pass");
  assert.equal(binding(scope, FIX.after,"CA",true).verdict,"Hold");
  assert.equal(binding({...scope,tenant:"south"}, FIX.after,"CA",true).verdict,"Pass");
  assert.equal(binding({...scope,tenant:"south"}, FIX.after,"CA",null).verdict,"Ask: replenishment flag missing");
  const thing=createLedger(scope);
  thing.capture(wire(), FIX.before, false);
  assert.equal(thing.summary().guide,"v1");
  assert.equal(thing.functional().status,"Recorded");
  assert.equal(thing.summary().guide,"v1");
  assert.equal(thing.summary().business,"Unreviewed");
});
test("a full-price invoice fails with only 60 dock-counted pieces", () => {
  const l=scenarios("partial").ledger;
  assert.equal(l.event({...receipt,type:"invoice",id:"BILL-EARLY",units:72,cents:4800}).status,"Pending: not enough received");
  assert.equal(l.event({...receipt,type:"invoice",id:"BILL-RIGHT",units:60,cents:4000}).status,"Recorded");
  assert.equal(l.summary().balanceUnits,12);
  assert.equal(l.summary().balanceCents,800);
  assert.equal(l.event({...receipt,type:"invoice",id:"BILL-AGAIN",units:60,cents:4000}).status,"Pending: not enough received");
});
test("same IDs need same content and correct scope", () => {
  const l=scenarios("partial").ledger;
  assert.equal(l.event(receipt).status,"Duplicate: same evidence");
  assert.equal(l.event({...receipt,units:59}).status,"Conflict: identity reused");
  assert.equal(l.event({...receipt,tenant:"south"}).status,"Rejected: wrong scope");
  assert.equal(l.summary().received,60);
});
test("apply the intended revision and ignore a late old revision", () => {
  const l=scenarios("partial").ledger;
  assert.equal(l.event({...receipt,type:"business",id:"LATE",rev:1,decision:"accepted"}).status,"Historical evidence");
  assert.equal(l.summary().activeRevision,2);
  assert.equal(l.summary().business,"Accepted");
  const held=scenarios("north-new").ledger;
  assert.equal(held.event({...receipt,type:"business",id:"EARLY",rev:1,decision:"accepted"}).status,"Rejected: rule holds");
});
test("unit and price changes must be explicit and exact", () => {
  assert.equal(price(12,400,1),4800);
  assert.equal(price(72,400,6),4800);
  assert.equal(price(60,400,6),4000);
  assert.equal(price(72,400,1),28800);
  assert.equal(price(1,400,6),null);
  const l=scenarios("north-new").ledger;
  assert.equal(l.correct({ approval:"buyer-revision-2", units:12, unit:"EA", cents:400, basis:6 }).status,"Rejected: buyer correction mismatch");
  assert.equal(l.correct({ approval:"", units:72, unit:"EA", cents:400, basis:6 }).status,"Rejected: buyer correction mismatch");
});
test("dock report can wait for explicit shipment evidence", () => {
  const l=scenarios("corrected").ledger;
  assert.equal(l.event(receipt).status,"Pending: shipment unconfirmed");
  assert.equal(l.event({...receipt,type:"notice",id:"SHIP-1"}).status,"Recorded");
  assert.equal(l.event(receipt).status,"Recorded");
  assert.equal(l.summary().received,60);
});
test("buyer correction is tied to the exact old source and currency basis", () => {
  const changed=createLedger(scope);
  assert.equal(changed.capture(wire().replace("PO1*7*12", "PO1*7*13"),FIX.after,false).status,"Captured");
  changed.functional();
  assert.equal(changed.correct({approval:FIX.buyerApproval,units:72,unit:"EA",cents:400,basis:6}).status,"Rejected: buyer correction mismatch");
  const old=scenarios("north-old").ledger;
  assert.equal(old.event({...receipt,type:"notice",rev:1,id:"OLD-SHIP",units:1}).status,"Recorded");
  assert.equal(old.correct({approval:FIX.buyerApproval,units:72,unit:"EA",cents:400,basis:6}).status,"Rejected: prior fulfillment needs reconciliation");
});
test("out-of-order notices keep their own identity and do not turn into dock evidence", () => {
  const trace=scenarios("second-first");
  const names=trace.stages.map(row=>row.label);
  assert(names.indexOf("Shipment 2 notice")<names.indexOf("Shipment notice"));
  assert.equal(trace.summary.shipped,72);
  assert.equal(trace.summary.received,60);
  assert.equal(trace.summary.balanceUnits,12);
});
