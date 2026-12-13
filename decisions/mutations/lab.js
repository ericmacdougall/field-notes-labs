'use strict';
// One fixed grant. All checks are authoritative observations for grant 8.
const cases = {
  fresh:    {name: 'Active',    ticks: [95],          expected: [true]},
  expired:  {name: 'Past due',  ticks: [105],         expected: [false]},
  rollback: {name: 'Rollback',  ticks: [95, 105, 97], expected: [true, false, false]},
  edge:     {name: 'At expiry', ticks: [100],         expected: [false]},
  stale:    {name: 'Old token', ticks: [95],          expected: [false], token: 7}
};
const mutations = {
  deadline: 'Ignore deadline',
  history: 'Forget expiry',
  boundary: 'Allow equality',
  token: 'Skip token check'
};

function runLease(readings, mutation = 'none') {
  if (mutation !== 'none' && !Object.hasOwn(mutations, mutation)) throw Error('Unknown mutation');
  let expired = false;
  return readings.map(({tick, token}) => {
    if (!Number.isSafeInteger(tick) || !Number.isSafeInteger(token)) throw Error('Invalid observation');
    const due = mutation === 'boundary' ? tick > 100 : tick >= 100;
    expired = mutation === 'history' ? due : (expired || due);
    return (token === 8 || mutation === 'token') && (!expired || mutation === 'deadline');
  });
}

function runCase(id, mutation) {
  const c = cases[id];
  const actual = runLease(c.ticks.map(tick => ({tick, token: c.token ?? 8})), mutation);
  return {actual, passed: actual.every((v, i) => v === c.expected[i])};
}

function matrix(ids) {
  if (ids.some(id => !Object.hasOwn(cases, id))) throw Error('Unknown check');
  const base = ids.length > 0 && ids.every(id => runCase(id, 'none').passed);
  const rows = Object.entries(mutations).map(([key, name]) => {
    const failures = ids.filter(id => !runCase(id, key).passed);
    return {key, name, failures};
  });
  return {base, rows, killed: base ? rows.filter(row => row.failures.length).length : 0};
}

if (typeof module !== 'undefined') module.exports = {runLease, runCase, matrix, cases, mutations};
