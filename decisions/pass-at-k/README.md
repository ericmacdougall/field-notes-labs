# pass@k: compute it honestly

[Read the worked example](extend.md)

Open `index.html` with `lab.js` in the same directory. No installation, network requests or account are needed. Use Tab to move between controls and arrow keys to change the selection or slider. Read `extend.md` for the worked example.

Try three correct answers out of ten with five attempts. The counting estimate is 231/252. Switch to one of eight and pick all eight. Compare the result with the average over fresh batches. The arithmetic is limited to twenty answers and assumes independent attempts with fixed settings.

## Run the calculations and tests

In this directory with Node.js 22 or newer, run

```sh
node --test lab.test.cjs
node -e "const lab=require('./lab.js'); console.log(lab.score(10, 3, 5))"
```

These commands run once and exit. No server or background process is required. The browser and tests load the same functions from `lab.js`.
