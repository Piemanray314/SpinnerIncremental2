import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import type { CloudDatabase, Statement } from '../../server/cloud/types'
// Real SQLite executes the shipped SQL and CAS predicates, not a SQL-string mock.
export function cloudDatabase() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec('PRAGMA foreign_keys=ON')
  sqlite.exec(readFileSync(new URL('../../migrations/0001_cloud_saves.sql', import.meta.url), 'utf8'))
  sqlite.exec(readFileSync(new URL('../../migrations/0002_player_profiles.sql', import.meta.url), 'utf8'))
  sqlite.exec(readFileSync(new URL('../../migrations/0003_leaderboard_stats.sql', import.meta.url), 'utf8'))
  sqlite.exec(readFileSync(new URL('../../migrations/0004_progress_reset.sql', import.meta.url), 'utf8'))
  sqlite.exec(readFileSync(new URL('../../migrations/0005_reset_retention.sql', import.meta.url), 'utf8'))
  sqlite.exec(readFileSync(new URL('../../migrations/0006_leaderboard_feeds_muffins.sql', import.meta.url), 'utf8'))
  const batchExecutors = new WeakMap<Statement, () => unknown>()
  function prepare(sql: string): Statement {
    let bindings: (string | number | null)[] = []
    const run = () => sqlite.prepare(sql).run(...bindings)
    const statement: Statement = {
      bind(...values) { bindings = values; return this },
      async first<T>() { return (sqlite.prepare(sql).get(...bindings) ?? null) as T | null },
      async all<T>() { return {results:sqlite.prepare(sql).all(...bindings) as T[]} },
      async run() { return run() },
    }
    batchExecutors.set(statement, run)
    return statement
  }
  const db: CloudDatabase = { prepare, async batch(statements) {
    sqlite.exec('BEGIN')
    try { const results = statements.map(s => batchExecutors.get(s)!()); sqlite.exec('COMMIT'); return results }
    catch (error) { sqlite.exec('ROLLBACK'); throw error }
  } }
  return { db, sqlite, close: () => sqlite.close() }
}
