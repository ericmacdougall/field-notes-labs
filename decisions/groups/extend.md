## Change the wrapper and keep the arithmetic fixed

Suppose a warehouse asks a model for the number of units in two bins. One holds 92 and one holds 76. The inventory importer expects a number inside a pair of tags. A person can read “The sum is 168.” The importer sends that sentence to a manual queue. Getting the model to follow the format would save someone work even if the model never got better at adding.

That is how I would explain the difference between a useful change and a claim about what the model learned. In this exercise we can see the difference directly. We know the number in every response because we made the responses ourselves.

### Where the plus and minus signs come from

Start with **Mixed format** and the strict check. All eight attempts contain 168. Three have exactly the required tags. Each of those gets one point. The other five get zero. Add the scores together and split the total evenly over the eight attempts. That gives 3 divided by 8, or 0.375 points per attempt.

Look at the first row. It earned one point, so it sits 1 minus 0.375, or 0.625, above the average. The last row earned zero, which puts it 0.375 below average. The center line means “same as the group average.” Picking an answer on the right side here amounts to preferring the required wrapper. You could learn that preference without improving a single sum.

In `lab.js` the function `group` calculates the mean and then runs this line.

```js
const centered = rewards.map(n => n - mean)
```

`map` makes one new entry per attempt. Each new entry is the original point value with the average taken away. Check the arithmetic by adding the differences. Three times 0.625 balances five times 0.375. Their signed total is zero. **A zero total is normal. A flat group means every individual difference is zero.**

### Hold one thing still

Change the rule to **Correct sum anywhere**. The same answers now earn eight points out of eight. Every difference is zero. With this rule there is no reason to favor one of these answers over another.

Choose **Mixed sums**. Leave the number rule alone. The eight answers now follow the format, but five contain 158. The bars return in exactly the same positions as the opening example. This time the scores distinguish right and wrong numbers. Switch to **Tags alone** and the five errors disappear from the reward signal. Look at the right-sum count to see that the mistakes remain.

Try **All wrong** with the strict rule. Every difference is zero again. The remedy for a group of eight failures can be very different from the remedy for eight successes. I would check the expected answer, the grader and whether an easier prompt produces any successes before adding more samples.

### What I would put in the run log

Keep the prompt ID, sample count, scoring rule revision, individual component scores and the count of distinct reward values together. Group answers by prompt before subtracting anything. Pooling four easy prompts and four difficult ones can produce a wide range of scores across the batch even when every individual prompt has a tie.

The exercise isolates a single binary score and stops after centering. The training run above used a separate tag reward too. A complete update can include scaling and other terms. To check the warehouse outcome I would keep three columns on fresh cases before and after training. How often was the number right? How often could the importer read it? How often did both happen together? That last column measures the orders someone can actually take out of the manual queue.
