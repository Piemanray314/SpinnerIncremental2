import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import type { CloudDatabase, Statement } from '../../server/cloud/types'
// Real SQLite executes the shipped SQL and CAS predicates, not a SQL-string mock.
export function cloudDatabase() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec('PRAGMA foreign_keys=ON')
  sqlite.exec(readFileSync(new URL('../../migrations/0001_cloud_saves.sql', import.meta.url), 'utf8'))
  function prepare(sql: string): Statement {
    let bindings: (string | number | null)[] = []
    return {
      bind(...values) { bindings = values; return this },
      async first<T>() { return (sqlite.prepare(sql).get(...bindings) ?? null) as T | null },
      async run() { return sqlite.prepare(sql).run(...bindings) },
    }
  }
  const db: CloudDatabase = { prepare, async batch(statements) {
    sqlite.exec('BEGIN')
    try { const results = []; for (const s of statements) results.push(await s.run()); sqlite.exec('COMMIT'); return results }
    catch (error) { sqlite.exec('ROLLBACK'); throw error }
  } }
  return { db, sqlite, close: () => sqlite.close() }
}
