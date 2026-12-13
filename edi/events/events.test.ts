import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {sender, accept, pending, acknowledge} from './sender.ts'
import {receiver, receive, move} from './receiver.ts'
import {identity, type Worker, type Review} from './model.ts'

const east: Worker = {tenant:'A', partner:'B', region:'east', epoch:7}
const first: Review = {tenant:'A', partner:'B', order:'P7', line:'7', revision:1, rule:'v2', unit:'CA'}
const second: Review = {...first, revision:2}
const third: Review = {...first, revision:3, unit:'EA'}
const setup = (t: import('node:test').TestContext) => {
  const s = sender(':memory:'), r = receiver(':memory:')
  t.after(() => {s.close(); r.close()})
  return {s, r, effects: () => r.prepare('SELECT outcome FROM reviews ORDER BY revision').all().map(row=>row.outcome)}
}

test('the deliberately broken controls fail for five specified reasons', () => {
  const result = spawnSync(process.execPath, ['--test','--test-reporter=tap','red-control.ts'],
    {encoding:'utf8', env: {...process.env, NODE_TEST_CONTEXT: undefined}})
  assert.equal(result.status, 1)
  assert.equal(result.stdout.match(/^not ok /gm)?.length, 5)
  for (const reason of ['accepted without a pending event','attempt IDs are not business keys',
    'missing tenant and partner scope','late revision became current','expired writer still authorized']) {
    assert.ok(result.stdout.includes(reason))
  }
})

test('an outbox failure rolls back acceptance, then one retry succeeds', t => {
  const {s} = setup(t)
  s.exec("CREATE TRIGGER stop BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT, 'queue unavailable'); END")
  assert.throws(() => accept(s, east, first), /queue unavailable/)
  assert.equal(s.prepare('SELECT COUNT(*) AS n FROM revisions').get()!.n, 0)
  assert.deepEqual(pending(s, east), [])
  s.exec('DROP TRIGGER stop')
  assert.equal(accept(s, east, first), 'queued')
  assert.equal(accept(s, east, first), 'already recorded')
  assert.deepEqual(pending(s, east), [first])
})

test('a review failure rolls back its receipt before retry', t => {
  const {r, effects} = setup(t)
  r.exec("CREATE TRIGGER stop BEFORE INSERT ON reviews BEGIN SELECT RAISE(ABORT, 'storage unavailable'); END")
  assert.throws(() => receive(r, east, first), /storage unavailable/)
  assert.equal(r.prepare('SELECT COUNT(*) AS n FROM receipts').get()!.n, 0)
  assert.deepEqual(effects(), [])
  r.exec('DROP TRIGGER stop')
  receive(r, east, first)
  assert.deepEqual(effects(), ['hold'])
})

test('a lost response returns the identical receipt and no second effect', t => {
  const {s,r,effects} = setup(t)
  accept(s, east, first)
  const saved = receive(r, east, first)
  assert.deepEqual(pending(s, east), [first])
  for (let i=0; i<10; i++) assert.deepEqual(receive(r, east, first), saved)
  acknowledge(s, east, saved)
  acknowledge(s, east, saved)
  assert.deepEqual(pending(s, east), [])
  assert.deepEqual(effects(), ['hold'])
})

test('content mismatch fails at both boundaries, even after success', t => {
  const {s,r,effects} = setup(t)
  const forged = {...first, unit:'EA'} as const
  accept(s, east, first)
  acknowledge(s, east, receive(r, east, first))
  assert.throws(() => accept(s, east, forged), /revision conflict/)
  assert.throws(() => receive(r, east, forged), /revision conflict/)
  assert.deepEqual(effects(), ['hold'])
})

test('wrong scope or mismatched receipt cannot clear the outbox', t => {
  const {s,r} = setup(t)
  accept(s, east, first)
  const receipt = receive(r, east, first)
  assert.throws(() => acknowledge(s, {...east, tenant:'C'}, receipt), /receipt mismatch/)
  assert.throws(() => acknowledge(s, east, {...receipt, digest:'wrong'}), /receipt mismatch/)
  assert.deepEqual(pending(s, east), [first])
  acknowledge(s, east, receipt)
  assert.throws(() => acknowledge(s, east, {...receipt, id:'different'}), /receipt mismatch/)
})

test('different tenants and partners have independent streams and receipts', t => {
  const {s,r,effects} = setup(t)
  const routes = [east, {...east,tenant:'C'}, {...east,partner:'D'}]
  const keys = new Set()
  for (const worker of routes) {
    accept(s, worker, first) // any route fields on the object must be ignored
    const pendingRows = pending(s, worker)
    assert.equal(pendingRows.length, 1)
    assert.equal(pendingRows[0].tenant, worker.tenant)
    assert.equal(pendingRows[0].partner, worker.partner)
    keys.add(receive(r, worker, pendingRows[0]).key)
  }
  assert.equal(keys.size, 3)
  assert.deepEqual(effects(), ['hold','hold','hold'])
  for (const worker of routes.slice(1)) assert.throws(() => receive(r, worker, first), /scope denied/)
})

test('a gap stays pending and a late old event never replaces the latest result', t => {
  const {r,effects} = setup(t)
  const saved = receive(r, east, first)
  assert.throws(() => receive(r, east, third), /expected revision 2/)
  assert.equal(r.prepare('SELECT COUNT(*) AS n FROM receipts').get()!.n, 1)
  receive(r, east, second)
  receive(r, east, third)
  assert.deepEqual(receive(r, east, first), saved)
  assert.deepEqual(effects(), ['hold','hold','unit check passed'])
})

test('region and epoch are fenced at commit, even after moving back', t => {
  const {r,effects} = setup(t)
  const saved = receive(r, east, first)
  const west = move(r, east, 'west')
  assert.equal(west.epoch, 8)
  assert.throws(() => move(r, east, 'west'), /move refused/)
  assert.throws(() => receive(r, east, second), /writer fenced/)
  assert.throws(() => receive(r, {...east,epoch:8}, second), /writer fenced/)
  assert.deepEqual(receive(r, west, first), saved)
  const back = move(r, west, 'east')
  assert.equal(back.epoch, 9)
  assert.throws(() => receive(r, east, second), /writer fenced/)
  receive(r, back, second)
  assert.deepEqual(effects(), ['hold','hold'])
})

test('restricted route and unknown owners cannot write in the wrong place', t => {
  const {r,effects} = setup(t)
  assert.throws(() => move(r, {...east,tenant:'C'}, 'west'), /move refused/)
  for (const tenant of ['C','X']) {
    assert.throws(() => receive(r, {...east, tenant, region:'west'}, {...first, tenant}), /writer fenced/)
  }
  assert.deepEqual(effects(), [])
})

test('invalid payload and revision numbers fail before any database write', t => {
  const {s} = setup(t)
  for (const revision of [0, -1, 1.1, NaN, Infinity, Number.MAX_SAFE_INTEGER+1]) {
    assert.throws(() => accept(s, east, {...first, revision}), /invalid review/)
  }
  for (const data of [{line:'8'}, {unit:'EA?'}, {rule:'v1'}, {order:'P7\n'}]) {
    assert.throws(() => identity({...first,...data} as Review), /invalid review/)
  }
  assert.deepEqual(pending(s, east), [])
})

test('file-backed demo loses a real process and outputs only fixed trace labels and counts', () => {
  const run = spawnSync(process.execPath, ['demo.ts'], {encoding:'utf8',timeout:15000})
  assert.equal(run.status,0,run.stderr)
  const lines = run.stdout.trim().split('\n').map(l=>JSON.parse(l))
  assert.deepEqual(lines.map(l=>[l.committedReviews,l.pendingForRoute]), [
    [0,1],[1,1],[1,0],[1,0],[1,2],[1,2],[2,1],[3,0],[3,0],[4,0]
  ])
  for (const [i,line] of lines.entries()) {
    assert.deepEqual(Object.keys(line), ['step','stage','committedReviews','pendingForRoute'])
    assert.equal(line.step, i+1)
    assert.match(line.stage, /^[a-z-]+$/)
  }
})
