import { GuideRegistry } from './guides.ts';
import { parseLine } from './purchase-order.ts';
import { matchesUnitRule, ReviewDesk } from './support.ts';
import type { Decision, Submission } from './support.ts';
import { context, fixture, north, south, train } from '../fixtures/example.ts';

const register = new GuideRegistry();
const desk = new ReviewDesk(register);
const x12 = fixture('po-line.x12');
const json = fixture('po-line.json');
const v2text = fixture('guide-v2.txt');

function show(label: string, result: { decision: Decision; reused: boolean }) {
  const {decision, reused} = result;
  const {source, value} = decision.document;
  const rule = decision.rule.source;
  console.log(`${label}: ${decision.support.action.toUpperCase()} (${decision.rule.version}; ${reused ? 'reused' : 'new receipt'})`);
  console.log(`  evidence: line ${value.lineId}, quantity ${value.quantity}, unit ${value.unit}, price ${value.unitPriceCents} cents`);
  console.log(`  ${rule.text} [guide line ${rule.line}, SHA-256 ${rule.sha256}]`);
  console.log(`  source ${source.encoding}, unit [${source.spans.unit.start}, ${source.spans.unit.end}) = "${source.spans.unit.text}" [SHA-256 ${source.sha256}]`);
  console.log(`  ${decision.support.notice} Writes: ${decision.support.writes}.`);
}
function blocked(label: string, tryIt: () => unknown) {
  try { tryIt(); } catch (err) {
    if (!(err instanceof Error)) throw err;
    console.log(`${label}: ${err.message}`);
    return;
  }
  throw new Error(`demo expected a refusal: ${label}`);
}
const v1: Submission = { id: 'po-seven-v1', encoding: 'x12-like', body: x12, guideVersion: 'v1' };
const v2: Submission = { ...v1, id: 'po-seven-v2', guideVersion: 'v2' };
const oldContext = context(north, 'support-clerk', 'evaluate-po', v1.id, v1.guideVersion);
const nextContext = context(north, 'support-clerk', 'evaluate-po', v2.id, v2.guideVersion);

console.log('Two wire formats, one purchase-order line:');
console.log(`  X12-like: ${x12.trim()}`);
console.log(`  JSON:     ${json.trim()}`);
console.log(`  Canonical values match: ${JSON.stringify(parseLine(x12,'x12-like').value) === JSON.stringify(parseLine(json,'json').value)}`);
console.log();

train(register, north, 'v1', null);
train(register, south, 'v1', null);
const proposal = register.stage(context(north, 'writer', 'stage-guide', 'purchase-order', 'v2'), north, v2text);
console.log(`Review north / buyer-amber v2 before activation: ${proposal.source.text}`);
console.log('  Check two fixtures before review: EA should pass both guides. CA should pass v1 and be held under v2.');
const ea = parseLine(x12.replace('*CA*','*EA*'),'x12-like').value;
const ca = parseLine(x12,'x12-like').value;
const earlier = register.active(north);
if (!(matchesUnitRule(ea,earlier) && matchesUnitRule(ca,earlier) &&
    matchesUnitRule(ea,proposal) && !matchesUnitRule(ca,proposal))) {
  throw new Error('demo: staged guide does not match the reviewer’s two regression checks');
}
show('Staged v2 does not change the active rule', desk.evaluate(oldContext, north, v1));
blocked('Activation before approval', () => register.activate(
  context(north, 'release-owner', 'activate-guide', 'purchase-order', 'v2'), north, 'v2', proposal.source.sha256, 'v1'));
register.approve(context(north, 'reviewer', 'approve-guide', 'purchase-order', 'v2'), north, 'v2', proposal.source.sha256);
register.activate(context(north, 'release-owner', 'activate-guide', 'purchase-order', 'v2'), north, 'v2', proposal.source.sha256, 'v1');
console.log();

show('Activated v2 on the same record', desk.evaluate(nextContext, north, v2));
show('Same submission retried', desk.evaluate(nextContext, north, v2));
blocked('Changed content under the same submission ID', () => desk.evaluate(nextContext, north, { ...v2, body: x12.replace('*CA*','*EA*') }));
blocked('Expired grant on an already recorded request', () => desk.evaluate({ ...nextContext, now: 20 }, north, v2));
blocked('Old v1 request after activation', () => desk.evaluate(oldContext, north, v1));
blocked('Using north permission on south', () => desk.evaluate(nextContext, south, v2));
console.log();

const jsonReview: Submission = { ...v2, id: 'json-seven', encoding: 'json', body: json };
show('Same rule applied to a separate JSON submission', desk.evaluate(
  context(north, 'support-clerk', 'evaluate-po', jsonReview.id, 'v2'), north, jsonReview));
show('South retained its own v1 rule', desk.evaluate(
  context(south, 'support-clerk', 'evaluate-po', v1.id, 'v1'), south, v1));
