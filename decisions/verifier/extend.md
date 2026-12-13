## Would I trust this grader with a real order?

Imagine a store using a coding assistant to write the rule that totals a refund. A customer returns two items. The rule has to apply the original discount and leave the delivery fee alone. The assistant hands back a program that gives the expected number for every order in the examples. Someone tries the first discounted order in the support queue. The program refunds the delivery fee too.

That is the kind of mistake I want a grader to catch before I spend a week training a model to repeat it. The refund story is invented. The six coding tasks in the replay are the small experiment above.

### Read the first column that changes

Start on **Visible tests**. One dot stands for a task where a scripted attempt got full credit. Read across a row and you get a count out of six. Add up the nine rows and you get 41 rewards for work we deliberately wanted to reject. The denominator is nine strategies times six tasks, or 54. We reused the same six tasks. I would never translate 41 out of 54 into a forecast of how often a customer will get a bad refund.

Press **Add a layer** once. The count drops to 23. Look at the three rows at the top. Each used to have six dots. They account for all 18 points that disappeared. Now check the buggy programs. Three of the six used to pass and zero get through now. That second change matters to the store even if nobody is trying to fool the grader.

Move to **Parent comparison**. A separate process is responsible for judging the returned answer. The total drops to 11. The remaining dots are concentrated in two rows. Now you have a specific question to investigate about the information available to the program being graded. Move to **Isolated execution** and check those same rows again.

### Try to fool your own dashboard

Turn on **Simulate rejecting everything**. The headline count of undeserved rewards stays at zero. Every legitimate solution fails. If you had set up an alert only for undeserved rewards, the service could have stopped doing useful work without paging anybody.

Open `lab.js`. The `report` function reads one recorded row, sums the nine counts and applies this rule to the replay.

```js
const ok = rewarded === 0 && row.correct === 6 && row.buggy === 0
```

The six is specific to this fixture. If the task set changes, update the expected size independently and verify all expected task IDs were scored. A report that silently drops the two hardest tasks should fail before anyone reads a rate. The test file checks that the simulated refusal trips the rule even with a perfect count on the scripted cases.

### What I would keep with a disputed point

I would record the task revision, checker revision, response reference, expected result, observed result and a reason code. I would distinguish a completed check that found an incorrect answer from a checker that never finished. Put the unfinished checks in a separate queue with limited retries. A broken grader should not become a lesson about which answers are wrong.

For the refund case I would have support confirm the policy, add a discounted order with an explicit expected total, and rerun the previous grader on the same fixture. The old grader needs to demonstrate the miss. Then I would check a valid discounted order still passes. That gives the next reviewer a concrete reason to keep both examples.
