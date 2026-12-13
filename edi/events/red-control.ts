// Deliberately broken examples for npm run red. Never import them in the worker.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'

test('split commits strand an accepted document', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE saved(id TEXT); CREATE TABLE queued(id TEXT);')
  db.exec("INSERT INTO saved VALUES('P7')")
  // Simulate a stop before the next write.
  const row = db.prepare('SELECT count(*) AS n FROM saved LEFT JOIN queued USING(id) WHERE queued.id IS NULL').get()!
  db.close()
  assert.equal(row.n, 0, 'accepted without a pending event')
})

test('a second attempt repeats an effect after a lost reply', () => {
  const attempts = ['first-attempt', 'retry']
  const applied = new Set(attempts)
  assert.equal(applied.size, 1, 'attempt IDs are not business keys')
})

test('a shared identifier hides a second tenant', () => {
  const seen = new Set(['P7', 'P7'])
  assert.equal(seen.size, 2, 'missing tenant and partner scope')
})

test('last arrival overwrites newer work', () => {
  const current = [1, 2, 3, 1].at(-1)
  assert.equal(current, 3, 'late revision became current')
})

test('checking ownership only at startup leaves a stale writer', () => {
  const leaseAtStartup = 7
  let current = 7
  const canWrite = leaseAtStartup === current
  current = 8
  assert.equal(canWrite, false, 'expired writer still authorized')
})
