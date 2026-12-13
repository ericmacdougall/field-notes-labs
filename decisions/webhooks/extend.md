## The client is back. Where are the other two results?

Imagine a buyer waiting for three product images to clear review before a catalogue goes live. Its database is complete through result 100. Reviews 101 and 102 finish at the start of an outage. The client comes back 52 hours later and receives a new notification for result 103. The connection is healthy again. Two images are still missing.

These IDs and delivery times are invented. Each result has a unique ID in one ordered feed. A **cursor** here is a bookmark saying every result up to this number has been saved. That promise is much stronger than “I saw a message with this number.”

### Make the loss visible

At 52 hours, select Skip to highest push. The receiver saves 103 and moves its bookmark to 103. It asks the server for everything after 103. The empty response is completely accurate. The mistake happened before the request.

Clear that option. This time the push still saves 103, but the bookmark stays at 100. The first pull returns 101 and 102. The next page contains 103, which is already in the receiver's store. The result is three distinct records. The duplicate is a good sign here. It proves our recovery scan overlapped the notification path.

In `lab.js`, `simulate` keeps the delivered IDs and the scan cursor separate. For this tiny feed the next page is simply

```js
const ids = source.filter(id => id > state.cursor).slice(0, size);
```

The comparison is exclusive. A page ends on the last ID it returned. The next read begins just beyond that ID. This works because this exercise has consecutive IDs, fixed ordering and a retained source. With a real API I would follow its documented page token. A shared database sequence can have perfectly innocent gaps, especially after filtering by customer.

### Break the page commit

Select Crash before first page commits. Watch the bookmark stay at 100. The same two IDs return on the next attempt. The exercise builds the proposed state in memory and throws it away on failure. To implement that promise in a database I would put the result writes and the new cursor in one transaction, with a unique key on customer and event ID. If two workers can scan the same feed, update the cursor only if the stored value still matches the one the worker read. Roll back on a mismatch.

Emailing a buyer is outside that transaction. For that I would save a pending notification alongside the result, give it a stable delivery key and make the sender reconcile uncertain replies. Otherwise a clean table of three results can still produce four emails.

### Why an endpoint can recover and still miss the last push

Turn off Spread retry times. In this model the waits grow from one hour to two, four and then eight, capped there. Attempts land at hours 0, 1, 3, 7, 15, 23, 31, 39 and 47. At hour 48 the window is closed. With spreading enabled each wait uses a repeatable fraction between half and all of its cap. Inspect the last scheduled attempt for each ID. An endpoint that recovers after that attempt can miss delivery even before the cutoff.

I would graph the age of the oldest unsynced result, alongside delivery failures and the time left before the source drops old data. A green endpoint says very little about that backlog. If the bookmark has already aged out, stop the incremental scan, obtain a fresh snapshot with a matching restart token and reconcile the missing range before declaring the catalogue complete.
