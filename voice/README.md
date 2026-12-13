# Voice agent interruption and recovery

Start with [When a caller interrupts a voice agent](https://ericmacdougall.com/journal/when-a-caller-interrupts-a-voice-agent/). The labs use synthetic calls, generated samples, and temporary local storage. They require no credentials or microphone.

## Open from your checkout

- [Call experiments](web/index.html#call-experiments) covers packet playout, turn latency, interruption, a lost reply and admission under load. [Article experiment](https://ericmacdougall.com/journal/when-a-caller-interrupts-a-voice-agent/#experiment).
- [Control ledger](web/index.html#control-ledger) shows a committed effect with a missing response. Step through reconciliation and compare with revocation before dispatch. [Article walkthrough](https://ericmacdougall.com/journal/when-a-caller-interrupts-a-voice-agent/#after-the-call).
- [Release bench](web/index.html#release-bench) compares paired phone and text cases, tests a judge threshold and simulates stopping a pilot after a missing receipt. [Article walkthrough](https://ericmacdougall.com/journal/when-a-caller-interrupts-a-voice-agent/#after-the-call).
- [Playout lab](web/index.html#playout) plays three synthetic policies and counts old samples at the digital player boundary. [Article audio walkthrough](https://ericmacdougall.com/journal/when-a-caller-interrupts-a-voice-agent/#listen).

The article's browser JavaScript is in [web](web/). The [standalone playout player](playout/index.html) uses the same synthesis functions as the WAV generator.

## Run the experiments

Use Node.js 22.18 or newer in the 22.x line. Run these commands from the repository root.

| Experiment | Inspect | Demo and passing checks | Expected failures |
| --- | --- | --- | --- |
| Call timing and action recovery | [Model and tests](lab/) | `npm --prefix voice/lab run demo` · `npm --prefix voice/lab test` | `npm --prefix voice/lab run before` |
| Durable control ledger | [Ledger, crash replay and revocation](control/) | `npm --prefix voice/control run demo` · `npm --prefix voice/control test` | `npm --prefix voice/control run before` |
| Release bench | [Comparison, gate and pilot tests](eval/) | `npm --prefix voice/eval run demo` · `npm --prefix voice/eval test` | `npm --prefix voice/eval run red` |
| Sample-level playout | [Synthesis, tests, and WAV generation](playout/) | `npm --prefix voice/playout run demo` · `npm --prefix voice/playout test` | The tests compare the unchecked 19,200-position stale tail against clearing and fencing. |

The generated audio supports a sample-level comparison at the player input. Physical speaker output is unmeasured.
