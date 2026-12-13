## Rehearse the release meeting

Imagine a support team testing a model that drafts replies to tickets. A correct reply has to resolve the request and follow the applicable policy. The model is doing better on average. The person responsible for refunds has a separate question. How often is it telling someone they qualify for money they cannot get?

The lab uses invented results. There are 100 held-out tickets for the pilot and a separate set of 20 refund cases for a release check. I keep them separate so you can see how one decision can pass while the next one fails.

### Start with the cases someone will have to explain

The old model handled 19 of the 20 refunds correctly. The candidate gets 16. With only 20 cases, one mistake moves the score by five percentage points. Three fewer correct replies means a drop from 95% to 80%. For this rehearsal the team agreed in advance to tolerate a drop of at most five points. The candidate needs 18 correct replies to pass that check.

Move **Refunds correct** to 18. Then try 17. Notice exactly where the decision changes. In `inspect` in `lab.js` the comparison is `change >= -5`. That equals sign is a policy decision and has a test of its own. This tiny set is useful for finding concrete failures. It tells us very little about the true frequency of refund errors across all customers. I would inspect the individual differences, especially cases where a newly wrong answer could cause real harm.

### Why two gains of three points can lead to different decisions

Put refunds back at 18. Read the five rows in the pilot. In the first row, the old version got 80 tickets right and the candidate got 82. Its gain is two percentage points. Compare each pair the same way and the gains are 2, 3, 4, 3 and 3. They average three.

In `pilot` we subtract within each pair first. Subtracting the mean gain from those five differences gives deviations of minus one, zero, one, zero and zero. Squaring and adding them gives two. Divide by four to estimate the variance from five observations. We used one degree of freedom to estimate the mean. To measure the uncertainty of that mean, divide the variance by five and take the square root. That gives about 0.316 points.

The function multiplies this by 2.776, the two-sided 95% Student t multiplier for four degrees of freedom. That puts the endpoints about 0.88 points either side of three. Change the number of seeds and the multiplier has to change too.

Switch to **Noisy gain**. The gains are now minus 5, plus 11, plus 3, plus 2 and plus 4. The average stays at three. The interval reaches across zero. I would hold at Pilot. This calculation assumes independent seed pairs and roughly normally distributed differences. Five pairs are thin evidence. Repeating seeds on these same tickets leaves open what would happen with different tickets.

### Follow the first failed check

Set the baseline passes to eight. Every attempt succeeded on that prompt. With only binary correctness as the reward, the group gives no preference between attempts. The rehearsal sends you back to Baseline. I would check many prompts before drawing a conclusion about the whole training set.

The function uses `gates.indexOf(false)` to find the earliest failed check. A later green result cannot excuse an earlier failure. For a real release I would also keep the exact ticket list, grader version, seed pairs and decision record, then give a named owner the authority and means to restore the last good model if live refunds start going wrong.
