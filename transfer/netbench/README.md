# The upload and the waiting editor

Use Python 3.9+ on macOS or Linux. No packages or remote service are required. Use a private test machine. The local demo binds a temporary HTTP server only to IPv4 loopback. It assumes trusted local callers. The server handles fixed-size messages, creates a temporary file and loses its in-memory receipt table on exit.

1. Run `python3 -m unittest fail` to demonstrate the failure. The unconditional retry in before.py sends 262144 extra bytes.
2. Run `python3 -m unittest test_bench`. The matching receipt avoids that repeat. The resend control still sends one extra part.
3. Run `python3 analyze.py` to reproduce medians.json from the 45 captured runs in results.jsonl.
4. Run `python3 bench.py 4 probe` for one run or `python3 bench.py > new.jsonl` for a new shuffled sweep. Run the analyzer in a separate folder with a copy of new.jsonl named results.jsonl.

Times are milliseconds. Each row reports local file readiness including hash readback, readback alone, nearest-rank P95 of part completion including recovery, P95 of local status checks, count of those checks, repeated application payload bytes, whole-process peak resident memory in MiB, final SHA-256, workers and setup. Shared process memory includes the test data, receiver and client. Clean and queue both resend. Probe uses queue's delays and looks up a missing receipt. All profiles deliberately lose a reply. Every result is local and includes startup costs of the worker pool. A six-observation P95 is the maximum. The single observer waits for each previous reply, which undercounts requests during stalls. Don't infer network throughput, durable publication, statistical significance or a production SLO.
