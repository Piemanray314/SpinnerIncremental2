import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import type { CloudDatabase, Statement } from '../../server/cloud/types'
// Real SQLite executes the shipped SQL and CAS predicates, not a SQL-string mock.
export function cloudDatabase() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec('PRAGMA foreign_keys=ON')
  const directory=new URL('../../migrations/',import.meta.url)
  const migrations=readdirSync(directory).filter(file=>/^\d{4}_.+\.sql$/.test(file)).sort()
  if(!migrations.length||migrations.some((file,index)=>Number(file.slice(0,4))!==index+1))throw new Error('Migration numbers must be complete and consecutive.')
  for(const migration of migrations)sqlite.exec(readFileSync(new URL(migration,directory),'utf8'))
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
