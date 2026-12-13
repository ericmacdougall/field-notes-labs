import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {sender, accept, pending, acknowledge} from './sender.ts'
import {receiver, receive, move} from './receiver.ts'
import type {Worker} from './model.ts'

const east: Worker = {tenant: 'A', partner: 'B', region: 'east', epoch: 7}
const other: Worker = {...east, tenant: 'C'}
const stopCode = 73

if (process.argv[2] === '--stop-after-commit') {
  // Only used by this demo in its temporary working directory.
  const [first] = pending(sender('source.db'), east)
  receive(receiver('reviews.db'), east, first)
  process.exit(stopCode) // The receipt never reaches acknowledge().
}

const dir = mkdtempSync(join(tmpdir(), 'unit-review-'))
const source = sender(join(dir, 'source.db'))
const target = receiver(join(dir, 'reviews.db'))
const count = () => target.prepare('SELECT COUNT(*) AS n FROM reviews').get()!.n
const traces: string[] = []
function trace(stage: string) {
  // Stage labels are fixed strings. No business keys, documents or receipt IDs in logs.
  traces.push(stage)
  console.log(JSON.stringify({step: traces.length, stage, committedReviews: count(),
    pendingForRoute: pending(source, east).length}))
}
try {
  accept(source, east, {order:'P7', revision:1, unit:'CA'})
  trace('saved-and-queued')
  const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--stop-after-commit'],
    {cwd: dir, timeout: 10000})
  assert.equal(child.status, stopCode)
  trace('reply-lost-after-commit')

  const [first] = pending(source, east)
  const original = receive(target, east, first)
  acknowledge(source, east, original)
  assert.equal(count(), 1)
  trace('retry-found-receipt')

  assert.throws(() => receive(target, east, {...first, unit: 'EA'}), /revision conflict/)
  trace('same-revision-different-content-blocked')

  accept(source, east, {order:'P7', revision:2, unit:'CA'})
  accept(source, east, {order:'P7', revision:3, unit:'EA'})
  const [second, third] = pending(source, east)
  assert.throws(() => receive(target, east, third), /expected revision 2/)
  trace('gap-wait-for-two')

  const west = move(target, east, 'west')
  assert.equal(west.epoch, 8)
  assert.throws(() => receive(target, east, second), /writer fenced/)
  trace('old-worker-blocked')
  acknowledge(source, west, receive(target, west, second))
  trace('two-applied-hold')
  acknowledge(source, west, receive(target, west, third))
  trace('three-applied-unit-pass')

  assert.deepEqual(receive(target, west, first), original)
  assert.equal(count(), 3)
  trace('late-one-returned-old-receipt')

  assert.throws(() => move(target, other, 'west'), /move refused/)
  accept(source, other, {order:'P7', revision:1, unit:'CA'})
  acknowledge(source, other, receive(target, other, pending(source, other)[0]))
  assert.equal(count(), 4)
  assert.equal(pending(source, other).length, 0)
  trace('separate-tenant-stayed-in-east')
} finally {
  source.close()
  target.close()
  rmSync(dir, {recursive: true, force: true})
}
