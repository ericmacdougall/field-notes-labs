## Count the attempts a customer actually gets

Imagine a service that drafts a spreadsheet formula. The customer has time to try one suggestion. Your evaluation runs five suggestions through a set of tests and gives the model credit if any one works. Both numbers matter to me. The first tells me what I can put in front of the customer today. The second tells me how much room there might be for a checker that can reliably find a working formula.

Start with **3 of 10 · pick 5**. The pool shows ten recorded attempts. Each cross is a miss and each check is a success. The outlines show the least helpful group I could pick. With seven wrong attempts in the pool, I can pick five wrong ones. The question is how often that happens across all the ways of picking five.

### Where 252 comes from

Imagine putting one attempt in each of five slots. The first slot has ten choices. The next has nine because you already used one. Keep going and you get 10 times 9 times 8 times 7 times 6, or 30,240 ordered arrangements.

For our question the order makes no difference. Five particular attempts can be rearranged 5 times 4 times 3 times 2 times 1 ways. That is 120 arrangements of the same group. Divide 30,240 by 120 and you get 252 groups. Repeat that count using only the seven misses. You get 21 groups. That leaves 231 groups containing at least one success.

In `lab.js` the `choose` function does the multiplication and division a step at a time. The scoring function uses it twice.

```js
const total = choose(n, k)
const misses = choose(n - c, k)
const estimate = 1 - misses / total
```

The test suite checks this against a slower method. For pools up to eight attempts it enumerates every possible subset, keeps the ones of the requested size and counts which contain zero correct answers. This gives me an independent way to catch a loop that goes one step too far.

### Make the estimate look perfect

Choose **1 of 8 · pick 8**. You have to include the one correct attempt because you picked the entire pool. The estimate jumps to 100%. Now press **Pick just one**. Your chance of drawing that success from the recorded pool is 12.5%. Same eight suggestions. Very different product promises.

Return to **1 of 8 · pick 8** and look at the second experiment. It starts with an assumed true chance of 5% on each fresh, independent attempt. If we could repeat the whole evaluation, some batches would have no successes, some would have one, and others would have more. In `expected` the loop visits every possible count and weights the estimate for each count by how often it should happen. This is an exact sum up to rounding. The earlier simulation estimated those averages by drawing random batches.

At this setting, the chance of at least one success in eight tries is about 33.66%. That explains how an individual batch can score 100% while the average across batches sits near a third.

### What I would tell the product team

Save the original attempt positions, including duplicate outputs. Freeze the prompt, sampling settings and checker before comparing two releases. Run the same cases on both versions and average across tasks. If your second attempt gets feedback from the first, evaluate that whole retry procedure directly. The independent-draw calculation answers a different question.

Finally, put the actual selection rule through the test. How often did the formula we showed the customer work? That is where the value of the extra four tries has to show up.
