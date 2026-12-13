# An implementation guide changes. What should the support agent do?

A buyer used to accept a purchase-order line marked `CA` for case or `EA` for each. The revised guide says the buyer accepts only `EA`. One outstanding line says **12 CA at $4.00 per case**. Run the same source record under both rule versions. Its transport syntax and its quantity stay the same. Only the buyer's validation decision changes.

## Run the lab

Use Node.js 22.18 or later in the 22.x series. No package installation, account, API key, or network is needed. From the extracted lab directory:

```sh
npm test
npm run demo
```

Expect **16 passing tests**. Compare the demo with [the captured output](DEMO.txt). A separate teaching command, `npm run before`, intentionally exits with status 1. It runs the same contract checks against deliberately incomplete sketches. Two working controls pass. Five safety or evidence checks fail.

## Walk through the case

1. **Locate the rule.** Open [v1](fixtures/guide-v1.txt) and [v2](fixtures/guide-v2.txt). The first line declares the version, the second fixes the document scope, and the third contains one supported sentence. The compiler accepts one or two distinct supported unit codes and keeps the exact sentence, line number and SHA-256 of the full input. It rejects additional instructions, conflicting clauses and paraphrases. Unsupported text goes to a human for interpretation.
2. **Read the business facts.** The training segment `PO1*7*12*CA*4.00~` and its [JSON representation](fixtures/po-line.json) both yield `{lineId: "7", quantity: "12", unit: "CA", unitPriceCents: 400}`. The adapters point to the exact original characters. The unit is at `[9, 11)` in the segment and `[36, 38)` in JSON. Offsets are zero-based UTF-16 indices with an exclusive end. The lab records the source digest separately for each encoding.
3. **Review what will change.** Stage v2 and run a positive `EA` example plus the `CA` boundary case. The positive example passes both versions. The boundary case passes v1 and fails v2. The active guide stays v1 until a separate reviewer approves the exact candidate digest and a release actor explicitly activates it. The activate call compares the active version it expects with the one in use.
4. **Apply the change only where authorized.** The demo activates v2 for `north / buyer-amber`. The same buyer's scope under `south` keeps v1. A grant for another tenant, buyer, operation, version, actor, or submission is insufficient. A grant expires at its stated cutoff. [Guide and grants](src/guides.ts).
5. **Keep a receipt instead of guessing.** The v2 result holds the line and prepares a request for a corrected order or verified conversion facts. Relabeling 12 cases as 12 individual units would change the order. Even a verified pack size would need a separate policy for quantity, price, and approval. The demo makes zero external writes. A pass means this one unit rule passed. [Decision and retry checks](src/support.ts).
6. **Retry the same work.** With a current grant, an exact retry reuses its prior receipt. Changed bytes, different encoding, and a stale guide cannot reuse it. After guide activation, re-evaluate under the new version with a new review ID. Receipt reuse runs permission checks before it reads the cache. One logical order can have multiple explicitly versioned review attempts.

## Boundaries

The segment is **X12-like teaching input** with a fixed delimiter and four modeled fields. A production interchange can have envelopes, control identifiers, companion rules, escaping, and more fields. The lab's grammar and typed JSON also cover only the displayed subset. It checks one business rule after parsing. It does not implement X12, validate a complete order or shipment, connect to a partner, test licensing compliance, or establish successful delivery.

The portal permission, identities, clock, rule registry and receipts are local fixtures. The caller supplies the trusted context, and a restart discards the in-memory maps. A production system needs authentication, durable scoped state and a transaction or reconciliation contract before making external changes. A matching guide hash shows which content was used. The application still has to determine whether the source was authentic and the approval authorized.
