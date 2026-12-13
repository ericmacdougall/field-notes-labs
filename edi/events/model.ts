import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'

export type Region = 'east' | 'west'
export type Route = {tenant: string; partner: string}
export type Worker = Route & {region: Region; epoch: number}
export type Change = {order: string; revision: number; unit: 'EA' | 'CA'}
export type Review = Route & Change & {line: '7'; rule: 'v2'}
export type Receipt = {key: string; digest: string; id: string}

export function connect(path: string) {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; PRAGMA busy_timeout=2000;')
  return db
}

// Only synchronous, local statements belong here. Network work happens outside.
export function write<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}

// Fixed projection for one workflow. An attempt ID or routing epoch must not change its key.
export function identity(x: Review) {
  const ids = [x.tenant, x.partner, x.order]
  if (!ids.every(v => typeof v === 'string' && /^[A-Z0-9]{1,24}$/.test(v))
      || !Number.isSafeInteger(x.revision) || x.revision < 1
      || x.line !== '7' || x.rule !== 'v2' || (x.unit !== 'EA' && x.unit !== 'CA')) {
    throw Error('invalid review')
  }
  const stream = JSON.stringify(ids)
  const key = JSON.stringify([...ids, 'review-unit', x.line, x.revision])
  const bytes = JSON.stringify([key, x.rule, x.unit])
  return {stream, key, digest: createHash('sha256').update(bytes).digest('hex')}
}
