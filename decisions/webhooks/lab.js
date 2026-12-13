'use strict';
// Synthetic hours. Equal jitter varies each wait between half of its cap and the cap.
function attempts(id, outage, jitter) {
  if (![101, 102].includes(id) || !Number.isFinite(outage) || outage < 0) throw Error('Invalid schedule');
  const times = [];
  let seed = id, cap = 1, hour = 0;
  while (hour < 48) {
    times.push(hour);
    if (hour >= outage) break;
    // A tiny deterministic sequence for reproducible illustrations, not production randomness.
    seed = (seed * 37 + 11) % 101;
    hour += jitter ? cap * (0.5 + seed / 200) : cap;
    cap = Math.min(cap * 2, 8);
  }
  return times;
}

// Atomic in-memory transition. A failed page exposes none of its writes.
function commitPage(previous, ids, crash = false) {
  const saved = new Set(previous.saved);
  let cursor = previous.cursor;
  for (const id of ids) {
    if (id !== cursor + 1) throw Error('Out of order or missing result');
    saved.add(id);
    cursor = id;
  }
  return crash ? previous : {cursor, saved: [...saved].sort((a, b) => a - b)};
}

function simulate({outage = 52, size = 2, jitter = true, jump = false, crash = false} = {}) {
  if (![1, 2, 3].includes(size)) throw Error('Choose one to three rows per page');
  if (!Number.isInteger(outage) || outage < 0 || outage > 72) throw Error('Unsupported outage');
  const source = [101, 102, 103];
  const schedules = [101, 102].map(id => ({id, times: attempts(id, outage, jitter)}));
  // Let all attempts finish, then reconcile. Result 103 is created at recovery.
  const pushed = schedules.filter(s => s.times.at(-1) >= outage).map(s => s.id);
  pushed.push(103);
  const start = jump ? 103 : 100;
  let state = {cursor: start, saved: pushed};
  const pages = [];
  let duplicates = 0;
  while (state.cursor < 103) {
    const ids = source.filter(id => id > state.cursor).slice(0, size);
    const abort = crash && pages.length === 0;
    if (!abort) duplicates += ids.filter(id => state.saved.includes(id)).length;
    state = commitPage(state, ids, abort);
    pages.push({ids, committed: !abort, cursor: state.cursor});
  }
  const missing = source.filter(id => !state.saved.includes(id));
  return {schedules, pushed, start, pages, duplicates, missing, ...state};
}

if (typeof module !== 'undefined') module.exports = {attempts, commitPage, simulate};
