import type {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {connect, identity, write, type Receipt, type Region, type Review, type Worker} from './model.ts'

export function receiver(path: string) {
  const db = connect(path)
  db.exec(`
    CREATE TABLE IF NOT EXISTS owners(
      tenant TEXT PRIMARY KEY, region TEXT, epoch INTEGER, west_allowed INTEGER
    ) STRICT;
    INSERT OR IGNORE INTO owners VALUES ('A','east',7,1), ('C','east',7,0);
    CREATE TABLE IF NOT EXISTS receipts(
      k TEXT PRIMARY KEY, digest TEXT, id TEXT UNIQUE NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS reviews(
      stream TEXT, revision INTEGER, outcome TEXT, k TEXT UNIQUE REFERENCES receipts(k),
      PRIMARY KEY(stream, revision)
    ) STRICT;
  `)
  return db
}

// Trusted operator only. Update the fence in the same store that accepts writes.
export function move(db: DatabaseSync, old: Worker, next: Region) {
  if (next !== 'west' && next !== 'east') throw Error('unknown region')
  const result = db.prepare(`UPDATE owners SET region=?, epoch=epoch+1
    WHERE tenant=? AND epoch=? AND region=? AND region<>?
    AND (?='east' OR west_allowed=1)`)
    .run(next, old.tenant, old.epoch, old.region, next, next)
  if (result.changes !== 1) throw Error('move refused')
  return {...old, region: next, epoch: old.epoch + 1}
}

// Worker comes from the authenticated channel, separately from the message.
export function receive(db: DatabaseSync, worker: Worker, x: Review) {
  if (x.tenant !== worker.tenant || x.partner !== worker.partner) throw Error('scope denied')
  const {stream, key, digest} = identity(x)
  return write(db, () => {
    const owner = db.prepare('SELECT region, epoch FROM owners WHERE tenant=?').get(worker.tenant)
    if (!owner || owner.region !== worker.region || owner.epoch !== worker.epoch) {
      throw Error('writer fenced')
    }

    // Read a durable answer even if a later revision is now current.
    const old = db.prepare('SELECT digest, id FROM receipts WHERE k=?').get(key)
    if (old) {
      if (old.digest !== digest) throw Error('revision conflict')
      return {key, digest, id: String(old.id)} satisfies Receipt
    }

    const head = db.prepare('SELECT MAX(revision) AS rev FROM reviews WHERE stream=?').get(stream)!
    const expected = Number(head.rev ?? 0) + 1
    if (x.revision !== expected) throw Error('expected revision ' + expected)

    const id = randomUUID()
    db.prepare('INSERT INTO receipts VALUES(?,?,?)').run(key, digest, id)
    // A committed history entry is the entire business effect of this exercise.
    const outcome = x.unit === 'EA' ? 'unit check passed' : 'hold'
    db.prepare('INSERT INTO reviews VALUES(?,?,?,?)').run(stream, x.revision, outcome, key)
    return {key, digest, id} satisfies Receipt
  })
}
