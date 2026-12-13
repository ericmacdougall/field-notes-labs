# Did the order review already happen?

A supplier sent order P7 to partner B. Line 7 says CA (case). This partner's example rule v2 expects EA (each). A missing reply tempts the sender to start a second review. Run a real process interruption and see which records survive.

Use Node 22.18+ in this folder. No install, accounts or network access required. Node may print a built-in SQLite experimental warning.

```sh
npm run demo
npm test
```

For the broken alternatives, run `npm run red` separately. It intentionally exits with five failures. The green suite checks that each fails for the expected reason. It also injects failed writes into both databases and checks the recovered state.

## Read the counters

The demo creates two temporary databases and removes them on completion. Each line gives the total committed reviews across both tenants and the pending count for tenant A with partner B. The stage labels are fixed. No order contents, keys or receipt IDs are logged.

| What just happened | Reviews | Pending |
| --- | ---: | ---: |
| Accepted revision 1 and queued delivery in one commit | 0 | 1 |
| Receiver committed the hold. Child exited with code 73 before sending the reply | 1 | 1 |
| Retried revision 1. Sender stored the original receipt | 1 | 0 |
| Changed the unit under that same revision. Receiver refused | 1 | 0 |
| Queued 2 and 3. Delivered 3 first. Receiver needs 2 | 1 | 2 |
| Moved A west. The old east worker tried 2 and was blocked | 1 | 2 |
| West delivered 2. The new source still says CA | 2 | 1 |
| West retried 3. A separately supplied source says EA | 3 | 0 |
| Late 1 got its old receipt. Revision 3 remains current | 3 | 0 |
| Tenant C used P7 independently and stayed east | 4 | 0 |

Passing the unit check says nothing about pack size, quantities, prices or permission to ship. The exercise never converts an amount.

## Follow one write

1. [sender.ts](sender.ts) stores the accepted revision and its outbox row together in source.db. That row is a durable instruction to deliver until a matching receipt arrives. A relay can crash or repeat work.
2. [model.ts](model.ts) identifies a review by tenant, partner, order, operation, line and revision. Its digest covers that key, rule and unit. A retry can change worker, region and attempt while keeping the same identity. This fixed projection covers one line and one rule. Changing the workflow requires explicitly versioning the contract.
3. [receiver.ts](receiver.ts) checks scope and writer ownership, returns matching old receipts, rejects conflicting content and enforces contiguous revisions. The receipt and the review history entry commit together in reviews.db. Exactly one review is recorded per accepted key if a valid delivery succeeds. Retaining the receipt and history is essential to that guarantee.
4. [demo.ts](demo.ts) deliberately loses a reply and replays messages. An authorized move changes the writer for A from east version 7 to west version 8. This increasing number is a fence. A worker still holding 7 cannot commit after 8 takes over. The receiver checks it inside the write transaction. C has no permission to move west.

## Where the guarantee ends

An authenticated intake, a trusted receipt channel and a privileged operator are assumptions. The digest cannot authenticate anyone. The demo models regional authority in one serializing store. It never transfers data between regions or implements elections, replicated storage or physical residency. Production routing must check residency before data leaves a permitted boundary and fail closed if ownership cannot be established.

Delivery here is manually scheduled. A deployed relay still needs bounded batches, leases, retry delays, alerting on old outbox rows, and operator repair for missing revisions or conflicts. If a real external party performs another effect, such as dispatching goods, it needs a durable replay contract of its own or a reconciliation step before trying again.
