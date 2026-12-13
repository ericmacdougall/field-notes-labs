# Hear the cutoff

What happens to the old answer after a correction? Generate three two-second mono WAV files with the same first and last notes. Use a comfortable playback volume. The high notes stand in for speech that should have stopped.

Node 22.18+ is sufficient. No install, accounts, recordings or network required. From this folder run

```sh
npm test
npm run demo
```

Open the three files in the generated `audio` folder. To use the interactive player offline, open `index.html` directly. It synthesizes the same signal in your browser when you press Play. Nothing accesses the microphone.

## Timeline

| Milliseconds | Generated sound |
| --- | --- |
| 0–120 | Quiet lead-in |
| 120–600 | 300 Hz first note |
| 600–1,000 | Old answer after detection, alternating 800 Hz and 1,000 Hz in 50 ms blocks, shortened by policy |
| 1,000–1,200 | Silence |
| 1,200–1,400 | New answer, 400 Hz |
| 1,490–1,690 | New answer, 500 Hz |

Unlisted samples are silent. Intervals include the start and exclude the end. Each millisecond contains 48 sample positions. The two-second files contain 96,000 signed 16-bit mono samples each. The stale interval begins at index 28,800.

- **unchecked.wav** leaves all 400 ms of the old answer, or 19,200 positions.
- **clear.wav** assumes 50 ms to clear and 100 ms in the device queue. The first 150 ms remain, or 7,200 positions.
- **fenced.wav** checks the generation at the last controllable boundary. With zero time committed to hardware, no old samples remain after detection.

In [samples.js](samples.js), `render('fenced', 50, 100, 12)` leaves 576 positions because 12 ms have already gone beyond the final check. Adjust the parameters in [samples.test.cjs](samples.test.cjs) and predict the result before running again. The test reads the tail of the PCM and checks the encoded bytes independently of the summary.

A position counts if the old signal is allowed to pass at that time. It need not have a nonzero amplitude. The generated waveform is real. Queue delays, detection, marker and hardware handoff are synthetic. A browser can resample. This test provides no absolute speaker timing or evidence from a real call.
