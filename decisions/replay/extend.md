## Two contributors, one changed rule and a disputed payout

Suppose Ari has three accepted labels and Bo has one accepted photo. The round pays two points per label and five per photo. Ari leads six to five. The team proposes seven points per photo. Would the same work have put someone else first?

This is an invented round. Use the first four log entries in the lab. The original rule still gives Ari six and Bo five. Under the proposed rule Bo leads seven to six. Set the photo weight to six. Now there is a tie. If a single prize is at stake, the team needs a tie policy before it can approve that rule.

### Rebuild the exact comparison

Open `lab.js`. The first argument to `replay` is a sequence of records. Each carries an event ID, a contributor, a type of work and the minute the work happened. The scoring rule supplies the weight. For every eligible, distinct event, the accumulator changes by one line.

```js
points[user] += action === 'photo' ? photoWeight : 2;
```

The less obvious line is in `compare`. It takes `entries.slice(0, count)` once and hands that same slice to both rules. If one side reads four entries and the other reads six, a difference might be caused by newly arrived work. You could spend the afternoon debugging a formula that was fine.

In a larger system I would record the round ID, the last included log position, the rule version and the input schema version with each published calculation. A snapshot containing Bo's five points already includes the old photo weight. Starting a seven-point replay from that total and reading only new events leaves Bo short by two. Rebuild from raw events or from a compatible snapshot containing the counts needed by the new rule.

### Identify a duplicate before changing anyone's rank

Reset the example and choose Next. The fifth record is another delivery of photo P1. The receiver has seen that ID. The repeated fields match, so the reference replay leaves Bo at seven. Select Break duplicate handling. The live version now awards fourteen. Both versions still show Bo first. A monitor that compares only the winner misses this failure entirely.

The reference model keeps a map from event ID to the fields that identify this piece of work. A repeated ID with different fields raises an error. I would quarantine that conflict and ask the producer to resolve it. Two genuinely separate labels from Ari can look alike, so comparing contributor and action alone would erase valid work.

### Separate closing the books from correcting them

Turn duplicate handling back on and advance once. Ari's fourth label arrived after the close, but the work happened at minute 58. This exercise counts work done from minute zero up to, and excluding, minute 60. Ari reaches eight and takes the lead back. The final photo at exactly 60 belongs to the next round.

Should a settled payment change? The calculator cannot answer that. I would retain the decision made at close, show the revised standings alongside it and route the difference to the person responsible for adjustments. If an adjustment is approved, it gets a separate record that points back to the original payment. Replaying history during a support call should never initiate a transfer.

The example reuses the same scoring function for the reference and live views with one fault switch. A shared misunderstanding of the rules could fool both. A useful independent check is to have someone work these seven entries by hand from the written payout agreement and keep that result as a test.
