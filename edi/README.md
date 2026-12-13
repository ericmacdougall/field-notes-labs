# EDI evaluation and order tracing

Start with the [EDI evaluation article](https://ericmacdougall.com/journal/edi-evals/). The fixtures follow one fictional purchase order from a case-versus-each mismatch through evidence review, a lost reply, and partial billing.

## Open from your checkout

- Use the [evaluation workbench](web/index.html#eval-workbench) to inspect wire evidence, a release gate, paired intervals, incident samples, and workflow replay. The browser source is [eval-workbench.js](web/eval-workbench.js). [Open the article workbench](https://ericmacdougall.com/journal/edi-evals/#interval-workbench).
- Use the [order trace](web/index.html#order-trace) to follow transport, syntax, and business acknowledgments separately. Change the guide timing or shipment arrival order, then compare shipped, received, and billed quantities. The browser [model](web/order-trace/lab.js) and [view](web/order-trace/trace.js) run locally. [Follow the order in the article](https://ericmacdougall.com/journal/edi-evals/#order-trace).

## Run the experiments

Use Node.js 22.18 or newer in the 22.x line. Run these commands from the repository root.

| Experiment | Inspect | Demo and passing checks | Expected failures |
| --- | --- | --- | --- |
| Guide and support | [Source, fixtures, and test guide](lab/) | `npm --prefix edi/lab run demo` · `npm --prefix edi/lab test` | `npm --prefix edi/lab run before` |
| Lost reply and writer ownership | [Sender, receiver, and crash guide](events/) | `npm --prefix edi/events run demo` · `npm --prefix edi/events test` | `npm --prefix edi/events run red` |
| Order trace | [Model, walkthrough, and tests](order-trace/) | `npm --prefix edi/order-trace run demo` · `npm --prefix edi/order-trace test` | Run `npm --prefix edi/order-trace run demo -- bad-trailer` and inspect the quarantined transaction. The passing suite also challenges unsafe corrections and replay. |

For the separate scripted evaluation and its full replay, see [edi-evals-lab](https://github.com/ericmacdougall/edi-evals-lab).
