import type {DatabaseSync} from 'node:sqlite'
import {connect, identity, write, type Review, type Route, type Change, type Receipt} from './model.ts'

export function sender(path: string) {
  const db = connect(path)
  db.exec(`
    CREATE TABLE IF NOT EXISTS revisions(
      k TEXT PRIMARY KEY, tenant TEXT, partner TEXT, digest TEXT, body TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS outbox(
      k TEXT PRIMARY KEY REFERENCES revisions(k), receipt TEXT
    ) STRICT;
  `)
  return db
}

// Received from the authenticated intake handler. Never accept a tenant override in the body.
export function accept(db: DatabaseSync, route: Route, x: Change) {
  const event: Review = {tenant: route.tenant, partner: route.partner, order: x.order,
    revision: x.revision, unit: x.unit, line: '7', rule: 'v2'}
  const {key, digest} = identity(event)
  return write(db, () => {
    const old = db.prepare('SELECT digest FROM revisions WHERE k=?').get(key)
    if (old && old.digest !== digest) throw Error('revision conflict')
    if (old) return 'already recorded'
    db.prepare('INSERT INTO revisions VALUES(?,?,?,?,?)')
      .run(key, route.tenant, route.partner, digest, JSON.stringify(event))
    db.prepare('INSERT INTO outbox(k) VALUES(?)').run(key)
    return 'queued'
  })
}

// A real relay should page and lease these rows. Duplicates are still possible.
export function pending(db: DatabaseSync, route: Route): Review[] {
  return db.prepare(`SELECT body FROM revisions JOIN outbox USING(k)
    WHERE tenant=? AND partner=? AND receipt IS NULL ORDER BY outbox.rowid`)
    .all(route.tenant, route.partner).map(r => JSON.parse(String(r.body)))
}

// Only a trusted receiving channel supplies this receipt.
export function acknowledge(db: DatabaseSync, route: Route, receipt: Receipt) {
  const changed = db.prepare(`UPDATE outbox SET receipt=?
    WHERE k=? AND (receipt IS NULL OR receipt=?) AND k IN
    (SELECT k FROM revisions WHERE tenant=? AND partner=? AND digest=?)`)
    .run(receipt.id, receipt.key, receipt.id, route.tenant, route.partner, receipt.digest)
  if (changed.changes !== 1) throw Error('receipt mismatch')
}
