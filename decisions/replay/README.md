# Who won the round?

Open `index.html` in this directory in a modern browser with JavaScript enabled. No server, installation or account is needed. No actual payments are made.

Read the first four entries. Change the photo weight from seven to six to make a tie. Reset and step forward once. Break duplicate handling to see Bo get fourteen points. Repair it, then step forward again to see Ari's late label trigger review.

## Reproduce in a terminal

Run in this directory with Node.js 22 or later. The middle command deliberately credits the repeated photo twice. The final command passes again. These environment assignments use a POSIX shell.

```sh
node --test lab.test.cjs
SCORE_FAULT=double node --test lab.test.cjs
node --test lab.test.cjs
```

`lab.js` exports `entries`, `replay` and `compare`. Inputs are a prefix length from 0 through 7, a whole-number photo weight from 1 through 10, and a flag for the duplicate-credit fault in the live view. Labels always earn two. Minute 60 belongs to the next round. The review flag compares the current replay with the first four entries under the same selected rule.

Both views are recomputed in memory. The comparison can reveal the injected fault but cannot detect every shared logic error. No settlement service, historical database or independent second implementation is involved. See `extend.md` for the walkthrough.
