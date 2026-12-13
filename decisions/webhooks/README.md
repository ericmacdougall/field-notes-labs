# What did the receiver miss?

Open `index.html` from this directory in a modern browser with JavaScript enabled. The demonstration runs offline with no package install. It sends no requests to a webhook.

At 52 hours of downtime, select Skip to highest push to lose 101 and 102. Clear that option and enable the crash. Watch page one repeat at cursor 100. Move the outage slider and toggle the retry spread to inspect the two schedules.

## Reproduce in a terminal

Run in this directory with Node.js 22 or later. The middle command deliberately promotes the highest seen ID and fails the contiguous-prefix test. The final command restores the correct path. These environment assignments use a POSIX shell.

```sh
node --test lab.test.cjs
CURSOR_FAULT=jump node --test lab.test.cjs
node --test lab.test.cjs
```

`lab.js` exports `simulate`, `attempts` and `commitPage`. The example accepts whole-hour outages from 0 through 72 and page sizes 1 through 3. It uses one retained dense sequence per feed, the first failed attempt at hour 0 for positive outages, an exclusive 48-hour cutoff and capped waits in hours. Jitter uses a deterministic example sequence.

Result 103 is created at recovery. All pushes finish before the catch-up scan starts. The crash model discards a staged page before exposing the new cursor. No database, durable transaction, actual process crash or elapsed-time benchmark is involved. See `extend.md` for the walkthrough.
