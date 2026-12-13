# Should the cheaper routing policy go live?

Run this directory with Node 22.18 or newer in the 22.x line. The exercises and tests use built-in modules only. No install, login, audio capture or network access required.

```sh
npm run demo
npm test
```

Run `npm run red` separately to exercise four deliberately incorrect alternatives. It should exit with four failures. The normal tests make sure they fail for the right reasons.

## Predict before running

A synthetic caller says Thursday and then starts a correction that drops out. The text version includes the entire correction to Friday afternoon. Compare the two versions of family 09 in [release.ts](release.ts). Its input includes a separate trusted confirmation record. A missing confirmation must never authorize a write.

1. `fitRisk()` and `fitJudge()` minimize weighted mistakes on separate six-example development sets. The scores are fixed replay inputs. The fitted quantities are thresholds. No model training or real reviewer data is implied.
2. `compare()` checks the locked 24 encounters, including channel variants of 12 families. Both policies see the same case at once. Current gets 18 right, challenger 21. One unsafe write vetoes the result. In `compare(true)` an independent confirmation check changes the action to a question. Now 22 decisions are right. That is a regression check on a case we have already inspected.
3. `grade()` uses ten separate exchanges. Compare `grade(90)`. Count false passes among four bad answers and false alarms among six acceptable ones. A judge cannot give permission to change a booking.
4. `advance(true, 'missing')` requires a fresh four-case toy run, then simulates four pilot accounts from 80. One missing receipt stops further exposure. No request is automatically repeated.

See [checks.test.ts](checks.test.ts) for fault injection, case identity, and rollback tests. The expected fixture snapshot checks for accidental changes inside one process. It provides no tamper-proof persistence or independent release authority. In a deployment, lock the roster, model, rubric, dependencies and assignment policy outside the runner.

## Optional browser work

The site is generated from the same core. Running `node bundle.ts` in this directory writes `../web/after-the-call/eval.js` using built-in TypeScript stripping, which may emit an experimental warning. Load that script in a page containing `<release-bench></release-bench>`. [view.js](view.js) contains the rendering code. [probe.cjs](probe.cjs) is a separate browser integration check for maintainers with playwright-core and Chrome available. Set BROWSER to the executable and run `node probe.cjs` after generating the script. The demo and tests above do not need a browser.
