# Field Notes labs

Run the examples behind the engineering articles using fictional inputs, recorded measurements and local fixtures. Each topic has an offline browser page and separate command-line experiments.

| Topic | Start here | Browser tools |
| --- | --- | --- |
| EDI | [EDI evaluation and order tracing](edi/) | [Evaluation workbench](edi/web/index.html#eval-workbench) · [Order trace](edi/web/index.html#order-trace) |
| Voice | [Voice agent interruption and recovery](voice/) | [Call experiments](voice/web/index.html#call-experiments) · [Control ledger](voice/web/index.html#control-ledger) · [Release bench](voice/web/index.html#release-bench) · [Playout lab](voice/web/index.html#playout) |
| Transfer | [Large file delivery](transfer/) | [Delivery planner](transfer/web/index.html#delivery) · [Measurement explorer](transfer/web/index.html#measurement) |
| [replay](decisions/replay/) | [When the scoring rules keep changing, keep the events and replay the score](decisions/replay/extend.md) | [Open offline](decisions/replay/index.html) |
| [mutations](decisions/mutations/) | [Four in ten mutants survived the first review of agent-written code](decisions/mutations/extend.md) | [Open offline](decisions/mutations/index.html) |
| [webhooks](decisions/webhooks/) | [A webhook retry policy needs an end, and a pull API behind it](decisions/webhooks/extend.md) | [Open offline](decisions/webhooks/index.html) |
| [verifier](decisions/verifier/) | [An RL verifier is the product: harden it in layers and measure each one](decisions/verifier/extend.md) | [Open offline](decisions/verifier/index.html) |
| [groups](decisions/groups/) | [Read the zero-spread groups before the RL reward curve](decisions/groups/extend.md) | [Open offline](decisions/groups/index.html) |
| [pilot](decisions/pilot/) | [Stand up an RL system in 6 phases, from first test to release](decisions/pilot/extend.md) | [Open offline](decisions/pilot/index.html) |
| [pass-at-k](decisions/pass-at-k/) | [pass@k: compute it honestly](decisions/pass-at-k/extend.md) | [Open offline](decisions/pass-at-k/index.html) |

Download or clone this repository and open the browser pages from the local checkout. Enable JavaScript. The experiments do not need a web server. The voice tools use generated audio and do not request microphone access.

Use Node.js 22.18 or newer in the 22.x line and Python 3.9 or newer on macOS or Linux for the command-line checks. No dependency installation or credentials are required. The transfer benchmark uses a temporary IPv4 loopback receiver.

```sh
python3 check.py
```

The check runs the passing suites, confirms that six deliberately broken controls fail with the expected results, and regenerates the summary of the 45 recorded transfer runs. Each topic lists the commands for running individual demos and investigating the failures.

The experiments come from the articles' public downloads and browser tools. The larger implementations and evaluations are available in [edi-evals-lab](https://github.com/ericmacdougall/edi-evals-lab), [xfer](https://github.com/ericmacdougall/xfer), and [http-from-scratch](https://github.com/ericmacdougall/http-from-scratch).
