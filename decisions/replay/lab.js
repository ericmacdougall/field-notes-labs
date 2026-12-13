'use strict';
// Log position is arrival order. The action's minute determines eligibility in [0, 60).
const entries = [
  {id: 'L1', user: 'Ari', action: 'label', minute: 4},
  {id: 'L2', user: 'Ari', action: 'label', minute: 9},
  {id: 'L3', user: 'Ari', action: 'label', minute: 17},
  {id: 'P1', user: 'Bo', action: 'photo', minute: 44},
  {id: 'P1', user: 'Bo', action: 'photo', minute: 44},
  {id: 'L4', user: 'Ari', action: 'label', minute: 58},
  {id: 'P2', user: 'Bo', action: 'photo', minute: 60}
].map(Object.freeze);
Object.freeze(entries);

function replay(rows, photoWeight, double = false) {
  if (!Number.isInteger(photoWeight) || photoWeight < 1 || photoWeight > 10) throw Error('Invalid weight');
  const seen = new Map();
  const points = {Ari: 0, Bo: 0};
  let duplicates = 0, excluded = 0;
  for (const {id, user, action, minute} of rows) {
    if (typeof id !== 'string' || !id || !Object.hasOwn(points, user) ||
        !['label', 'photo'].includes(action) || !Number.isInteger(minute)) throw Error('Invalid event');
    const signature = JSON.stringify([user, action, minute]);
    if (seen.has(id)) {
      if (seen.get(id) !== signature) throw Error('Payload conflict for ' + id);
      duplicates++;
      if (!double) continue;
    }
    seen.set(id, signature);
    if (minute < 0 || minute >= 60) {
      excluded++;
      continue;
    }
    points[user] += action === 'photo' ? photoWeight : 2;
  }
  const lead = points.Ari === points.Bo ? 'Tie' : points.Ari > points.Bo ? 'Ari' : 'Bo';
  return {points, lead, duplicates, excluded};
}

function compare({count = 4, weight = 7, double = false} = {}) {
  if (!Number.isInteger(count) || count < 0 || count > entries.length) throw Error('Invalid log position');
  const prefix = entries.slice(0, count);
  const old = replay(prefix, 5);
  const next = replay(prefix, weight);
  const live = replay(prefix, weight, double);
  const closed = replay(entries.slice(0, 4), weight);
  const differs = (a, b) => ['Ari', 'Bo'].some(user => a.points[user] !== b.points[user]);
  return {old, next, live, drift: differs(next, live), review: count > 4 && differs(next, closed)};
}

if (typeof module !== 'undefined') module.exports = {entries, replay, compare};
