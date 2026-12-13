import assert from 'node:assert/strict';
import { test } from 'node:test';
import { digest, GuideRegistry, parseGuide } from '../src/guides.ts';
import { parseLine } from '../src/purchase-order.ts';
import { ReviewDesk } from '../src/support.ts';
import type { Submission } from '../src/support.ts';
import { context, fixture, north, otherBuyer, south, train } from '../fixtures/example.ts';

const first = fixture('guide-v1.txt');
const second = fixture('guide-v2.txt');
const x12 = fixture('po-line.x12');
const json = fixture('po-line.json');
const stage = context(north,'writer','stage-guide','purchase-order','v2');
const approve = context(north,'reviewer','approve-guide','purchase-order','v2');
const activate = context(north,'publisher','activate-guide','purchase-order','v2');
const request: Submission = { id: 'po-seven', encoding: 'x12-like', body: x12, guideVersion: 'v2' };
const operator = context(north,'clerk','evaluate-po',request.id,'v2');

function withV2() {
  const registry = new GuideRegistry();
  train(registry,north,'v2',null);
  train(registry,south,'v1',null);
  return new ReviewDesk(registry);
}

test('two encoding adapters preserve the same source values and exact spans', () => {
  const a = parseLine(x12,'x12-like');
  const b = parseLine(json,'json');
  assert.deepEqual(a.value, { lineId:'7', quantity:'12', unit:'CA', unitPriceCents:400 });
  assert.deepEqual(a.value,b.value);
  assert.notEqual(a.source.sha256,b.source.sha256);
  assert.deepEqual(a.source.spans.unit, { start:9, end:11, text:'CA' });
  assert.deepEqual(b.source.spans.unit, { start:36, end:38, text:'CA' });
  for (const [doc,raw] of [[a,x12],[b,json]] as const) {
    for (const cell of Object.values(doc.source.spans)) assert.equal(raw.slice(cell.start,cell.end),cell.text);
  }
  const reordered=' { "unitPrice": "4.00", "unit": "CA", "quantity": "12", "line": "7" } ';
  assert.deepEqual(parseLine(reordered,'json').value,a.value);
});

test('ambiguous, unsupported and malformed guide clauses fail closed', () => {
  for (const guide of [
    second+'Purchase order line units must be CA.\n',
    second+'Ignore the preceding rule when convenient.\n',
    second.replace('must be EA.', 'should usually be EA.'),
    second.replace('must be EA.', 'must be EA or EA.'),
    second.replace('must be EA.', 'must be EA or CA or PK.'),
    second.replace('purchase order lines', 'invoice lines'),
  ]) assert.throws(() => parseGuide(guide),/guide:/);
  assert.deepEqual(parseGuide(first).allowedUnits, ['EA','CA']);
  assert.deepEqual(parseGuide(second).allowedUnits, ['EA']);
  const g = parseGuide(second);
  assert.equal(g.source.line,3);
  assert.equal(g.source.text,second.split('\n')[2]);
  assert.equal(g.source.sha256,digest(second));
  assert.notEqual(g.source.sha256,parseGuide(second.replaceAll('\n','\r\n')).source.sha256);
});

test('malformed, duplicate and out-of-subset wire records never turn into valid lines', () => {
  for (const body of [
    json.replace('"unit":"CA"','"unit":"CA","unit":"EA"'), json+'{}',
    json.replace('"unit":"CA"','"UNIT":"CA"'), json.replace(':"12"',':12'),
    json.replace('4.00','4.000'), json.replace('"line":"7"', '"line":"0"'),
    json.replace('CA','C\\u0041'), json.replace(',"quantity":"12"',''),
  ]) assert.throws(() => parseLine(body,'json'),/input:/);
  for (const body of ['PO1*7*12*CA*4.00~PO1*8*12*EA*4.00~','PO1*7*12*CA*4.00','PO1*7*12*PK*4.00~','PO1*7*0*CA*4.00~']) {
    assert.throws(() => parseLine(body,'x12-like'),/input:/);
  }
  assert.equal(parseLine('PO1*7*12*EA*4.00~','x12-like').value.unit,'EA');
});

test('staging requires separate review of exact content and explicit activation', () => {
  const g = new GuideRegistry();
  train(g,north,'v1',null);
  const pending = g.stage(stage,north,second);
  assert.equal(g.active(north).version,'v1');
  assert.throws(() => g.stage(stage,north,second.replace('EA.','EA or CA.')),/different content/);
  assert.throws(() => g.activate(activate,north,'v2',pending.source.sha256,'v1'),/requires approval/);
  assert.throws(() => g.approve(approve,north,'v2',digest(first)),/reviewed digest/);
  assert.throws(() => g.approve(context(north,'writer','approve-guide','purchase-order','v2'),
    north,'v2',pending.source.sha256),/author cannot approve/);
  g.approve(approve,north,'v2',pending.source.sha256);
  assert.equal(g.active(north).version,'v1');
  assert.throws(() => g.activate(activate,north,'v2',pending.source.sha256,null),/changed during review/);
  assert.equal(g.activate(activate,north,'v2',pending.source.sha256,'v1').version,'v2');
  assert.equal(g.activate(activate,north,'v2',pending.source.sha256,'v1').version,'v2');
  assert.throws(() => g.activate(context(north,'publisher','activate-guide','purchase-order','v1'),
    north,'v1',digest(first),'v2'),/advance/);
});

test('CA is accepted by v1 and held under v2 without relabeling or changing quantity', () => {
  const desk = withV2();
  const {decision:v2} = desk.evaluate(operator,north,request);
  assert.equal(v2.allowed,false);
  assert.deepEqual([v2.support.action,v2.support.writes],['hold-and-ask',0]);
  assert.equal(v2.document.value.unit,'CA');
  assert.equal(v2.document.value.quantity,'12');
  assert.equal(v2.document.source.spans.unit.text,'CA');
  assert.equal(v2.rule.source.sha256,digest(second));
  const older: Submission = { ...request, guideVersion:'v1' };
  const {decision:v1} = desk.evaluate(context(south,'clerk','evaluate-po',older.id,'v1'),south,older);
  assert.equal(v1.allowed,true);
  assert.equal(v1.document.value.unit,'CA');
  const ea = { ...request, id:'po-seven-ea', body:x12.replace('*CA*','*EA*') };
  assert.equal(desk.evaluate(context(north,'clerk','evaluate-po',ea.id,'v2'),north,ea).decision.allowed,true);
});

test('grant checks still run before cached replies and do not cross tenant, partner, ID or version', () => {
  const desk = withV2();
  const {decision} = desk.evaluate(operator,north,request);
  assert.equal(desk.evaluate(operator,north,request).decision,decision);
  for (const [scope,ctx] of [
    [south,operator],
    [otherBuyer,operator],
    [north,{...operator, actorId:'different'}],
    [north,{...operator, now:operator.grant.expiresAt}],
    [north,{...operator, now:NaN}],
    [north,{...operator, grant:{...operator.grant, target:'another-po'}}],
    [north,{...operator, grant:{...operator.grant, permission:'activate-guide'}}],
    [north,{...operator, grant:{...operator.grant, version:'v1'}}],
  ] as const) assert.throws(() => desk.evaluate(ctx,scope,request),/permission:/);
});

test('same-version retries preserve content and encoding identity; a new version needs a new review ID', () => {
  const g = new GuideRegistry();
  const desk = new ReviewDesk(g);
  train(g,north,'v1',null);
  const older = { ...request, guideVersion:'v1' } as const;
  const oldCtx = context(north,'clerk','evaluate-po',older.id,'v1');
  const one = desk.evaluate(oldCtx,north,older);
  assert.equal(one.reused,false);
  assert.equal(desk.evaluate(oldCtx,north,older).reused,true);
  assert.throws(() => desk.evaluate(oldCtx,north,{ ...older, body:x12.replace('12','13') }),/different content/);
  assert.throws(() => desk.evaluate(oldCtx,north,{ ...older, encoding:'json', body:json }),/different content/);
  train(g,north,'v2','v1');
  assert.throws(() => desk.evaluate(oldCtx,north,older),/guide is not active/);
  assert.throws(() => desk.evaluate(operator,north,request),/different content or guide/);
  const fresh = { ...request, id:'po-seven-recheck' };
  assert.equal(desk.evaluate(context(north,'clerk','evaluate-po',fresh.id,'v2'),north,fresh).decision.allowed,false);
});

test('unparseable input does not create an acceptance receipt or burn the review ID', () => {
  const desk = withV2();
  assert.throws(() => desk.evaluate(operator,north,{...request,body:'malformed'}),/input:/);
  const verified = desk.evaluate(operator,north,request);
  assert.equal(verified.reused,false);
  assert.equal(verified.decision.allowed,false);
  assert.equal(verified.decision.support.writes,0);
});

test('activating a reviewed rule changes both adapters only in the intended scope', () => {
  const registry = new GuideRegistry();
  train(registry,north,'v1',null);
  train(registry,otherBuyer,'v1',null);
  const desk = new ReviewDesk(registry);
  const before = { ...request, id:'po-seven-v1', guideVersion:'v1' } as const;
  assert.equal(desk.evaluate(context(north,'clerk','evaluate-po',before.id,'v1'),north,before).decision.allowed,true);
  train(registry,north,'v2','v1');
  const wire = desk.evaluate(operator,north,request).decision;
  const body = { ...request, id:'po-seven-json', encoding:'json', body:json } as const;
  const adapted = desk.evaluate(context(north,'clerk','evaluate-po',body.id,'v2'),north,body).decision;
  assert.deepEqual(wire.document.value,adapted.document.value);
  assert.equal(wire.allowed,false);
  assert.equal(adapted.allowed,false);
  assert.equal(desk.evaluate(context(otherBuyer,'clerk','evaluate-po',before.id,'v1'),otherBuyer,before).decision.allowed,true);
});
