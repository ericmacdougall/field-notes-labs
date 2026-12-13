# Which test catches the clock?

Open `index.html` from this directory in a modern browser with JavaScript enabled. No server or package install is needed. The three clock observations belong to one grant. Tick 100 is the first invalid tick.

Start with Active and Past due. One of four hand-written mutants is caught. Add Rollback, At expiry and Old token one at a time. Select a version in the trace to inspect its decisions. Reset returns to the two original tests.

## Reproduce in a terminal

Run in this directory with Node.js 22 or later. The second command deliberately fails the clock correction test by discarding the remembered expiry. The final command passes again. These environment assignments use a POSIX shell.

```sh
node --test lab.test.cjs
LEASE_FAULT=history node --test lab.test.cjs
node --test lab.test.cjs
```

`lab.js` exports `runLease`, `runCase`, `cases`, `mutations` and `matrix`. Each case supplies a literal expected sequence. Each mutant changes one decision. No dynamic code generation is used. The merge score requires a passing original with at least one selected check.

This is an invented in-memory exercise. It checks already observed expiry in one grant. A real system must separately handle clock sources, durable token changes, competing writes, restarts and external side effects. See `extend.md` for the walkthrough.
