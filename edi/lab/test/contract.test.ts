/**
 * Run the same behavior assertions on the corrected path and on deliberately
 * incomplete sketches. The sketches are test-only and never load in the demo.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { digest, GuideRegistry, parseGuide } from '../src/guides.ts';
import { parseLine } from '../src/purchase-order.ts';
import { ReviewDesk } from '../src/support.ts';
import type { Submission } from '../src/support.ts';
import { context, fixture, north, south, train } from '../fixtures/example.ts';

const naive = process.env.EDI_LAB_BEFORE === '1';
const first = fixture('guide-v1.txt');
const second = fixture('guide-v2.txt');
const raw = fixture('po-line.x12');
const input: Submission = { id:'same-review', encoding:'x12-like', body:raw, guideVersion:'v2' };
const reader = context(north,'reader','evaluate-po',input.id,'v2');

test('known-valid guide and EA line provide a positive control', () => {
  assert.deepEqual(parseGuide(second).allowedUnits,['EA']);
  assert.equal(parseLine(raw.replace('*CA*','*EA*'),'x12-like').value.unit,'EA');
});

test('a replacement clause or unknown instruction must not compile', () => {
  const unknown=second+'Purchase order line units must be CA.\n';
  const compile = naive ? (text: string) => text.includes('EA') ? ['EA'] : ['CA'] : parseGuide;
  assert.throws(() => compile(unknown),/guide:/);
});

test('staging means show the candidate while the earlier guide stays active', () => {
  const g=new GuideRegistry();
  train(g,north,'v1',null);
  g.stage(context(north,'writer','stage-guide','purchase-order','v2'),north,second);
  const active = naive ? 'v2' : g.active(north).version;
  assert.equal(active,'v1','latest file is not automatically eligible for use');
});

test('a failing unit rule leaves the original declared unit intact', () => {
  const g=new GuideRegistry();
  train(g,north,'v2',null);
  const decision=new ReviewDesk(g).evaluate(reader,north,input).decision;
  const observed = naive ? { ...decision.document.value, unit:'EA' } : decision.document.value;
  assert.equal(observed.unit,'CA','a missing relationship between units cannot be invented from a guide');
});

test('a grant to north cannot retrieve a cached result for south', () => {
  const g=new GuideRegistry();
  train(g,north,'v2',null);
  train(g,south,'v2',null);
  const desk=new ReviewDesk(g);
  const receipt=desk.evaluate(reader,north,input);
  const cachedById = new Map([[input.id,receipt]]);
  const forSouth = () => naive ? cachedById.get(input.id) : desk.evaluate(reader,south,input);
  assert.throws(forSouth,/permission:/);
});

test('a retry with changed source content cannot return the receipt for earlier bytes', () => {
  const g=new GuideRegistry();
  train(g,north,'v2',null);
  const desk=new ReviewDesk(g);
  const receipt=desk.evaluate(reader,north,input);
  const cachedById = new Map([[input.id,receipt]]);
  const changed={ ...input, body:raw.replace('*12*','*13*') };
  const retryChanged = () => naive ? cachedById.get(changed.id) : desk.evaluate(reader,north,changed);
  assert.throws(retryChanged,/different content/);
});

test('guide and source evidence distinguish rules independently of source parsing', () => {
  const guide1=parseGuide(first);
  const guide2=parseGuide(second);
  const line=parseLine(raw,'x12-like');
  assert.equal(guide1.source.sha256,digest(first));
  assert.equal(guide2.source.sha256,digest(second));
  assert.equal(line.source.sha256,digest(raw));
  assert.notEqual(guide1.source.sha256,guide2.source.sha256);
  assert.equal(guide1.allowedUnits.includes(line.value.unit),true);
  assert.equal(guide2.allowedUnits.includes(line.value.unit),false);
});
