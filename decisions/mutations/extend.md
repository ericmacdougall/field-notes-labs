## A green build that lets a second shipment through

Imagine a worker printing the shipping label for order 381. A timeout might mean the worker crashed. It might also mean the worker is still going, just very slowly. If a replacement takes over, which worker can still commit the shipment?

Here is a teaching example built around that question. The numbers are invented. The warehouse gives out a lease, a temporary right to do work. The current grant carries token 8, a number that distinguishes it from the previous grant, token 7. At clock tick 100 the current grant ends. A worker needs both the right token and a live lease.

### Two good tests that miss the bug

Try Active and Past due. A worker with token 8 gets permission at 95 and gets turned away at 105. Both checks pass on the original code. Now count how many of the four broken copies those tests catch. Just one. The version that ignores the deadline lets the second request through.

Each test so far starts with fresh state. In the trace, pick Forget expiry. The clock reads 95, then 105, then 97. At that last reading, the worker can ship again. The code remembers only what time it is now. The business has already acted on the expiry it saw at 105.

Switch on Rollback. The key assertion is the third value, and all three observations have to reach the **same** grant.

```js
const readings = [95, 105, 97].map(tick => ({tick, token: 8}));
assert.deepEqual(runLease(readings), [true, false, false]);
```

Inside `runLease`, the original transition amounts to `expired = expired || tick >= 100`. Once true, it stays true for this grant. The broken transition replaces that remembered state with the current comparison. The extra test makes those versions disagree.

### Find a witness for each survivor

A witness is one input that makes the changed program behave differently in a way we care about. At exactly 100, replacing a strict deadline with an inclusive one gives the worker one extra tick. An old token at 95 exposes a completely different mistake. The clock looks fine but this worker has already lost its authority. Add both checks, then switch off just Old token. Which mutant comes back?

The four versions in `lab.js` are deliberate edits selected by name. The runner compares each result with a written expectation. It also checks that the original passes. If the original fails, fix the baseline first. If no tests run, there is no score. In a bigger program, some edits can be equivalent for every allowed input. I would ask the reviewer to write down that argument before excluding such a case from the denominator.

### What needs to survive a restart?

The little expiry flag disappears when this function returns. It cannot remember a decision across machines, and it cannot detect an expiry nobody observed during a clock jump. I would test the real write path next. Pause worker 7, issue grant 8, restart the lease service and let 7 try to commit. Check the actual shipment row. The resource accepting the write needs to enforce the current grant in the same operation that changes the row.

Even that leaves a question for the shipping provider. What if it already printed the first label and the reply got lost? I would keep a stable shipment ID across attempts, look up the existing label and reconcile before ordering another. That is a different failure from lease expiry. It deserves its own test.
