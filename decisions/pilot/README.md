# Stand up an RL system in 6 phases, from first test to release

[Read the worked example](extend.md)

Open `index.html` with `lab.js` in the same directory. No installation, network requests or account are needed. Use Tab to move between controls and arrow keys to change the selection or slider. Read `extend.md` for the worked example.

Move Refunds correct to 18. Change Steady gain to Noisy gain and watch the hold move to Pilot. Five invented pairs illustrate uncertainty over seeds with a fixed task set. The tool never publishes a model.

## Run the calculations and tests

In this directory with Node.js 22 or newer, run

```sh
node --test lab.test.cjs
node -e "const lab=require('./lab.js'); console.log(lab.inspect(lab.demo))"
```

These commands run once and exit. No server or background process is required. The browser and tests load the same functions from `lab.js`.
