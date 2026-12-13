# Read the zero-spread groups before the RL reward curve

[Read the worked example](extend.md)

Open `index.html` with `lab.js` in the same directory. No installation, network requests or account are needed. Use Tab to move between controls and arrow keys to change the selection or slider. Read `extend.md` for the worked example.

Start with Mixed format. Change the metric to Correct sum anywhere, then choose Mixed sums. Every answer is synthetic. The calculation stops at centered rewards for one prompt. It does not simulate a parameter update.

## Run the calculations and tests

In this directory with Node.js 22 or newer, run

```sh
node --test lab.test.cjs
node -e "const lab=require('./lab.js'); console.log(lab.group(lab.presets.format, 'strict'))"
```

These commands run once and exit. No server or background process is required. The browser and tests load the same functions from `lab.js`.
