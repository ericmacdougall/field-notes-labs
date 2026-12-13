# An RL verifier is the product: harden it in layers and measure each one

[Read the article](https://ericmacdougall.com/journal/harden-the-rl-verifier-in-layers/)

Open `index.html` with `lab.js` in the same directory. No installation, network requests or account are needed. Use Tab to move between controls and arrow keys to change the selection or slider. Read `extend.md` for the worked example.

Use Add a layer three times. Check how 41 undeserved rewards fall to zero. Switch on Simulate rejecting everything. Zero stays zero while correct programs fall from six to none. The lab reads recorded counts and a synthetic control. It cannot run or certify submitted programs.

## Run the calculations and tests

In this directory with Node.js 22 or newer, run

```sh
node --test lab.test.cjs
node -e "const lab=require('./lab.js'); console.log(lab.report(3, true))"
```

These commands run once and exit. No server or background process is required. The browser and tests load the same functions from `lab.js`.
