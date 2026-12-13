# One order, three acknowledgments

This offline exercise uses an original X12-shaped fixture and synthetic stage-specific acknowledgments. It binds a buyer agreement to the order's authoritative acceptance instant and follows that one order through revision, shipment, dock count, and invoice.

Use Node.js 22.18 or later in the 22.x series. No installation, credentials, network or private data are needed.

    npm test
    npm run demo
    npm run demo -- matched
    npm run demo -- bad-trailer
    npm run demo -- reordered
    npm run demo -- second-first

The first line reads PO1*7*12*CA*4.00**BP*ITEM-BLUE. The optional price-basis slot in this fixture is present and empty. The outer interchange, functional group, and transaction all have an identity and count, distinct from the purchase order. Changing only the transaction trailer ID allows the bytes to reach capture while they fail parsing. Keep a good neighbor next to each negative.

At the fixed 2026-01-10T00:00:00Z cutoff, a North order accepted at 23:59:55Z uses v1. A North order accepted at 00:00:05Z uses v2. In the latter case CA holds. South v2 permits cases only when this buyer's replenishment flag is true. With an unknown flag the guide returns an explicit question.

A buyer-approved revision checks the prior scope, item, quantity, unit, line, and price. It converts 12 cases into 72 pieces and retains $4 per six. It does not reinterpret old fulfillment. A dock event binds to a shipment notice under the current business revision. A $48 invoice for all 72 pieces waits under this fictional policy. A $40 invoice matches 60 confirmed pieces, leaving 12 pieces and $8 open.

The event identity is scoped by tenant/partner/PO plus kind, event ID and revision. Repeated matching data does no work twice. Reused identity with changed body data conflicts. Reconciliation compares typed fixture content exactly. An incoming claimed hash alone provides no evidence.

## Boundaries

The parser recognizes printable ASCII, two delimiter pairs, one interchange/group/850-shaped transaction, and a fixed segment sequence. Source offsets are original character positions, equal to byte offsets for the ASCII fixture. The lab implements no full X12 validation, AS2 signature check, network acknowledgments, production identity, payment or shipping. Clock and buyer approval are trusted fixture values. Amounts use integer cents and one exact pricing basis. Real freight, tax, discounts, tolerances, currency and rounding need an agreement. Pending events are presented again when dependencies arrive. This kit has no external job queue.

- [Public X12 purchase-order example](https://x12.org/examples/004010x357/example-01-basic-purchase-order)
- [X12 supply-chain flow](https://x12.org/flow/supply-chain)
- [AS2 receipt protocol](https://www.rfc-editor.org/rfc/rfc4130.html)
