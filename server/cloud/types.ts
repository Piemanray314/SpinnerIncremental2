// Small structural subset of the D1 binding. No browser/cloud SDK in gameplay.
export interface Statement {
  bind(...values: (string | number | null)[]): Statement
  first<T>(): Promise<T | null>
  all<T>(): Promise<{results:T[]}>
  run(): Promise<unknown>
}
export interface CloudDatabase { prepare(sql: string): Statement; batch(statements: Statement[]): Promise<unknown> }
export interface CloudEnv {
  CLOUD_METRICS?: string
  SPINNER_DB?: CloudDatabase
  CLOUD_ORIGIN?: string
  DISCORD_CLIENT_ID?: string
  DISCORD_CLIENT_SECRET?: string
  OWNER_DISCORD_ID?: string
}
export interface CloudDependencies { fetch: typeof fetch; now(): number }
export type ProfileMetadata = Omit<Profile, 'payload' | 'backup_payload'> & { has_payload: number }
export interface Profile {
  discord_id: string; display_name: string; payload: string | null; backup_payload: string | null
  progress_epoch: number; cloud_revision: number; saved_at: number | null; next_allowed_at: number
  last_request_id: string | null; last_kind: 'save' | 'load' | null; last_hash: string | null; last_expected: number | null
  player_id: number; player_name: string; avatar_url: string; name_changed_at: number | null
}
