# Large file delivery

Start with [How to move huge files at speed](https://ericmacdougall.com/journal/how-to-move-huge-files-at-speed/).

## Open from your checkout

- In the [delivery planner](web/index.html#delivery), start at 200 GiB and change one assumption at a time. Compare the source, CPU, link and destination limits. Then add readback or a recovery drill to see what it costs before the object is ready. [Source](web/delivery.js) · [Article planner](https://ericmacdougall.com/journal/how-to-move-huge-files-at-speed/#experiment).
- In the [measurement explorer](web/index.html#measurement), compare the 45 captured loopback trials at one, four and eight workers. Watch readiness, tail time and repeat payload separately while you vary the setup. [Source](web/netbench/explorer.js) · [Article measurement walkthrough](https://ericmacdougall.com/journal/how-to-move-huge-files-at-speed/#measure).

## Run the loopback trial

Use Python 3.9 or newer on macOS or Linux. The [benchmark guide](netbench/) explains the fixture and timing columns.

```sh
cd transfer/netbench
python3 bench.py 4 probe
python3 -m unittest test_bench
python3 -m unittest fail
python3 analyze.py
```

The third command is a deliberate red control. A blind resend repeats 262,144 application bytes even though both paths return the correct final digest. The analyzer summarizes the [captured trials](netbench/results.jsonl). Kernel buffering, receiver work and local readback shape these loopback results. A WAN comparison needs representative endpoints and measurements.

For the implementation and its separate failure tests, see [xfer](https://github.com/ericmacdougall/xfer) and [http-from-scratch](https://github.com/ericmacdougall/http-from-scratch).
