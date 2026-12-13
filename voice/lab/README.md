# Voice systems field lab

These five deterministic experiments follow a synthetic service call from audio arrival to a real-world action. Use the models to inspect a deadline, identify which event a metric counts, and choose what to do when an outcome is uncertain.

## Run offline

Use Node.js 22.18 or later in the 22.x series. Use the built-in TypeScript execution and test runner. No dependencies, account, microphone, or network are needed.

```sh
npm test
npm run demo
```

Expect **12 passing tests** and the output in [DEMO.txt](DEMO.txt). To see the tests detect common mistakes, run `npm run before`. It intentionally exits with status 1, with one working control and five behavior failures.

## Change one assumption

The five exported functions live in [src/model.ts](src/model.ts). The same source is built into the article's interactive explorer.

| Exercise | Try | What should happen |
| --- | --- | --- |
| Packet timing | `playout(40)` then `playout(60)` | Packet 3 arrives at 121 ms. Its deadlines are 118 and 138 ms. Four of five play under the first setting and all five under the second. First playout moves from 78 to 98 ms. |
| Turn latency | `turnLatency(240, 170, true, true)` then change the final argument to `false` | 375 ms with accepted speculation. A changed final transcript discards the draft and takes the modeled 580 ms serial path. |
| Interruption | `interruption(145, true)` then turn fencing off | Zero stale frames dispatch after detection with the fence. Two dispatch without it. Fifteen milliseconds of old audio can remain after detection even with the fence. |
| Lost reply | `effectTrial('reply-lost', 'same-key')` then retry with `'new-key'` | Reconcile the committed reservation with the original ID and get one effect. A new ID makes the same approved intent reserve twice in this fixture. |
| Capacity | `admission(8, 3, 4000, true)` then disable bounded admission | Six of eight start by the 4 s budget in both cases. Bounded admission deflects two. Unbounded admission accepts two that start late. |

From the extracted directory, try a more extreme pause before deciding the caller has finished:

```sh
node --input-type=module -e   "import {turnLatency} from './src/model.ts'; console.log(turnLatency(450,50,true,true))"
```

The speculative first chunk is ready at 205 ms. The final transcript arrives at 495 ms. The model releases at 495 ms and plays the first audio at 545 ms. Starting work earlier does not relax the release gate.

## What each exercise measures

### Packet timeline

The sender makes five 20 ms frames and sends one per packet. The receiver starts at first arrival plus the chosen buffer. Every later playout deadline advances 20 ms. Exact deadline ties count as available. Fixed delays, loss, and reordering are prewritten. The model shows when a receiver needs concealment or silence, with no codec or adaptive jitter buffer. The smoothed interarrival-jitter estimate uses arrival order and is measured separately from the selected buffer depth. [RTP sequence/timestamps and jitter](https://www.rfc-editor.org/rfc/rfc3550.html#section-6.4.1) · [Opus RTP clock](https://www.rfc-editor.org/rfc/rfc7587.html#section-4.1).

### Speech turn

The clock starts at the last caller sample at the modeled input, after any inbound network delays. A usable partial appears at 80 ms. The endpoint, final transcript, first usable model text, first synthesized audio, and first audible output are separate events. The speculative policy can calculate privately and send only when the final transcript confirms it. The model uses 45 ms for final recognition after endpoint, 75 ms for first synthesis after usable text, and 50 ms from release to speaker. It models no external tool writes with unconfirmed speech. Times are examples, with no live benchmark.

### Interruption

A decision at 145 ms fences generation 1. Frames already dispatched may continue through playout. Pending frames are flushed, and old-generation frames arriving after the fence are dropped. The fixture credits an equal-time interrupt ahead of an old-frame dispatch and assumes the audio sink enforces the fence. A device or gateway with its own queues may expose a different cutover.

### External effect

The destination persists the effect and its unique operation ID in an in-memory ledger, then may lose the reply. The recovery branch supports authoritative lookup and idempotent application with that ID. It does not infer success or failure from a timeout. Across the two fault fixtures we can distinguish an already committed reservation from a request lost before commit. Without trustworthy destination semantics, the exercise models a hold state. [HTTP retry semantics](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2).

### Admission

Every job consumes exactly one worker for 3 s. The model knows this duration. Admission either queues all requests or deflects work at arrival if predicted start wait exceeds the selected budget. Starts at the exact deadline count as on time. The denominator for on-time starts is all offered requests. The p95 is nearest rank among requests with an assigned start only. This is a finite deterministic trace, with no arrival distribution, service-time prediction error, or estimate of production capacity.
