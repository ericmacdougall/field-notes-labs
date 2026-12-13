# Call control ledger

Use Node.js 22.18 or later in the 22.x series inside this directory. Built-in SQLite may print an experimental warning. No dependencies, credentials, internet connection or audio hardware are needed.

```sh
npm test
npm run demo
npm run demo -- --revoke
```

The two demos match `DEMO.jsonl` and `REVOKED.jsonl`. The first finishes with one handoff, one follow-up submission, and one delivery. The revoked version retains one handoff and has zero follow-up submissions or deliveries. Both use a real child process that exits with code 73 between committing the handoff and recording its receipt. The separate SQLite files are temporary. `npm run before` intentionally exits with five failed assertions and one passing positive control.

- `src/story.ts` contains the pure timeline used by the browser illustration and the transcript expectations.
- `src/ledger.ts` opens the journal and destination, reconstructs state from ordered events, and binds approval, exact identity, current authorization and receipts.
- `src/demo.ts` runs and checks both scenarios using that API.
- `test/control.test.ts` exercises the real local state and interruption.
- `test/contract.test.ts` and `test/before.test.ts` test the scenario stage requirements and demonstrate incomplete alternatives.

The desk and messaging consequences are simulated records. The replay reconstructs a local journal, with no Temporal server, media playback or remote calls. Current permission comes from the trusted scenario. The destination applies it inside its transaction for new effects. The caller can read an original receipt on an already authorized, scoped reconciliation path, which does not perform a new action. Current read authorization, provider callbacks, durable queueing, classification and cross-region operation need separate production contracts.

The standalone browser embed is generated at `../web/after-the-call/control.js` by `node web/build.mjs` when used from the full source tree. Preview `web/preview.html` in that tree, or load the self-contained script with `<call-ledger></call-ledger>`.
