import { authorize, digest, GuideRegistry, scopeKey } from './guides.ts';
import type { Context, Guide, Scope, Version } from './guides.ts';
import { parseLine } from './purchase-order.ts';
import type { Encoding, ParsedLine, PurchaseOrderLine } from './purchase-order.ts';

export type Submission = Readonly<{
  id: string;
  encoding: Encoding;
  body: string;
  guideVersion: Version;
}>;

export type Decision = Readonly<{
  scope: Scope;
  submissionId: string;
  document: ParsedLine;
  rule: Guide;
  allowed: boolean;
  support: Readonly<{
    action: 'record-rule-pass' | 'hold-and-ask';
    notice: string;
    writes: 0;
  }>;
}>;

export function matchesUnitRule(line: PurchaseOrderLine, guide: Guide): boolean {
  return guide.allowedUnits.includes(line.unit);
}

export class ReviewDesk {
  #records = new Map<string, Decision>();
  #guides: GuideRegistry;

  constructor(guides: GuideRegistry) { this.#guides = guides; }

  evaluate(ctx: Context, scope: Scope, input: Submission): { decision: Decision; reused: boolean } {
    if (!/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(input.id)) throw new Error('input: invalid submission ID');
    authorize(ctx, scope, 'evaluate-po', input.id, input.guideVersion);
    const scopeId = scopeKey(scope);
    const guide = this.#guides.active(scope);
    if (guide.version !== input.guideVersion) {
      throw new Error('retry: guide is not active; start a new review under the current guide');
    }
    const key = JSON.stringify([scopeId, input.id]);
    const previous = this.#records.get(key);
    if (previous) {
      if (previous.rule.source.sha256 !== guide.source.sha256 ||
          previous.document.source.encoding !== input.encoding ||
          previous.document.source.sha256 !== digest(input.body)) {
        throw new Error('retry: prior receipt is bound to different content or guide');
      }
      return { decision: previous, reused: true };
    }
    const document = parseLine(input.body, input.encoding);
    const allowed = matchesUnitRule(document.value, guide);
    const support: Decision['support'] = Object.freeze({
      action: allowed ? 'record-rule-pass' : 'hold-and-ask',
      notice: allowed
        ? 'This line passes the scoped unit rule.'
        : 'Keep the original quantity and unit. Ask the sender for a corrected order or verified conversion facts.',
      writes: 0,
    });
    const decision = Object.freeze({
      scope: Object.freeze({ ...scope }), submissionId: input.id, document, rule: guide, allowed, support,
    });
    this.#records.set(key, decision);
    return { decision, reused: false };
  }
}
