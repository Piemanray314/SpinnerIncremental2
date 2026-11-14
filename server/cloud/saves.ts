import {saveFingerprint} from './saveFingerprint'
import { isDevelopmentSave } from '../../src/persistence/migration'
import { CLOUD_MAX_BYTES } from '../../src/services/cloudTypes'
import type { CloudInfo, CloudOperation } from '../../src/services/cloudTypes'
import { decodeArchivedSave, decodeSave, encodeSave } from '../../src/persistence/codec'
import { SaveProblem } from '../../src/persistence/errors'
import { validateRuntimeCatalog } from '../../src/content/validation'
import type { CloudDependencies, CloudEnv, Profile, ProfileMetadata } from './types'
import { CloudError, hash, json, readJson } from './http'
import { readProfile as profile, readProfileMetadata, readProfilePreview } from './players'
import { checkReportedAt } from './timestamps'
import { NAME_CHANGE_MS } from '../../src/services/playerProfile'
export const CLOUD_COOLDOWN_MS = 60 * 1000
let catalogChecked = false
const UTF8_ENCODER=new TextEncoder()
const size = (s: string) => UTF8_ENCODER.encode(s).length
export function info(row: Profile | ProfileMetadata, env: CloudEnv, serverNow = Date.now()): CloudInfo {
  return { serverNow, progressEpoch: row.progress_epoch, accountId: row.discord_id, displayName: row.player_name, playerId: row.player_id, avatarUrl: row.avatar_url, nextNameChangeAt: row.name_changed_at === null ? 0 : row.name_changed_at + NAME_CHANGE_MS, hasSave: 'has_payload' in row ? row.has_payload === 1 : row.payload !== null, revision: row.cloud_revision, savedAt: row.saved_at, nextAllowedAt: row.next_allowed_at, ownerExempt: row.discord_id === env.OWNER_DISCORD_ID }
}
function snapshot(raw: unknown, stored: boolean, archiveOnly=false, transfer=true) {
  try {
    if (!catalogChecked) { validateRuntimeCatalog(); catalogChecked = true }
    if(isDevelopmentSave(raw)&&!archiveOnly)throw new CloudError(stored?'stored_state':'invalid_save',stored?409:422,'This snapshot predates the development guide reset. Start fresh locally and use Cloud Save to replace it. The old record is preserved.')
    const state = archiveOnly ? decodeArchivedSave(raw) : decodeSave(raw)
    if(!transfer)return {canonical:null,payload:'',state}
    const canonical = encodeSave(state), payload = JSON.stringify(canonical)
    if (size(payload) > CLOUD_MAX_BYTES) throw new CloudError('size', 413, 'This save is too large for cloud storage.')
    return { canonical, payload, state }
  } catch (error) {
    if (error instanceof CloudError) throw error
    if (error instanceof SaveProblem) throw new CloudError(stored ? 'stored_state' : 'invalid_save', stored ? 409 : 422, stored ? 'This cloud save cannot be loaded by this version. Existing progress was preserved.' : 'This save could not be validated. Cloud progress is unchanged.')
    throw error
  }
}
function storedSnapshot(row: Pick<Profile,'payload'>, archiveOnly=false, transfer=true) {
  if (typeof row.payload !== 'string' || size(row.payload) > CLOUD_MAX_BYTES) throw new CloudError('stored_state', 409, 'Cloud progress needs attention. Existing progress was preserved.')
  let raw: unknown
  try { raw = JSON.parse(row.payload) } catch { throw new CloudError('stored_state', 409, 'Cloud progress needs attention. Existing progress was preserved.') }
  return snapshot(raw, true, archiveOnly, transfer)
}
function operation(raw: unknown, account: string, now: number): CloudOperation & { snapshot?: unknown } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new CloudError('input', 400, 'Invalid cloud request.')
  const r = raw as Record<string, unknown>
  if (r.accountId !== account) throw new CloudError('account_changed', 409, 'The signed-in account changed. Refresh cloud status.')
  if (typeof r.requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(r.requestId) || !Number.isSafeInteger(r.expectedRevision) || Number(r.expectedRevision) < 0 || Number(r.expectedRevision) >= Number.MAX_SAFE_INTEGER || Object.keys(r).some(k => !['accountId', 'requestId', 'expectedRevision', 'snapshot', 'reportedAt'].includes(k))) throw new CloudError('input', 400, 'Invalid cloud operation.')
  checkReportedAt(r.reportedAt, now)
  return { accountId: account, requestId: r.requestId, expectedRevision: Number(r.expectedRevision), snapshot: r.snapshot }
}
async function replay(row: Profile, input: CloudOperation, kind: 'save' | 'load', digest: string, normalized: ReturnType<typeof snapshot> | null) {
  if (row.last_request_id !== input.requestId) return false
  if(row.last_kind!==kind||row.last_expected!==input.expectedRevision)throw new CloudError('request_reused',409,'This cloud request changed. Refresh cloud status before trying again.')
  const matches = row.last_hash === digest || kind === 'save' && normalized !== null && typeof row.last_hash === 'string' && /^[a-f0-9]{64}$/.test(row.last_hash) && typeof row.payload === 'string' && row.payload.length <= CLOUD_MAX_BYTES && size(row.payload) <= CLOUD_MAX_BYTES && await hash(row.payload) === row.last_hash && storedSnapshot(row).payload === normalized.payload
  if (!matches) throw new CloudError('request_reused', 409, 'This cloud request changed. Refresh cloud status before trying again.')
  return true
}
function allowed(row: Profile, input: CloudOperation, env: CloudEnv, now: number) {
  if (row.cloud_revision !== input.expectedRevision) throw new CloudError('conflict', 409, 'Cloud progress changed on another device. Refresh cloud status before trying again.')
  if (row.discord_id !== env.OWNER_DISCORD_ID && row.next_allowed_at > now) throw new CloudError('cooldown', 429, 'Cloud Save and Cloud Load share a one-minute cooldown.', row.next_allowed_at)
}
export async function saveOrLoad(request: Request, env: CloudEnv, deps: CloudDependencies, account: string, kind: 'save' | 'load') {
  const input = operation(await readJson(request, CLOUD_MAX_BYTES + 4096), account, deps.now())
  const normalized = kind === 'save' ? snapshot(input.snapshot, false) : null
  const digest = normalized ? await saveFingerprint(input.snapshot) : ''
  let row = await profile(env, account)
  if (await replay(row, input, kind, digest, normalized)) return json({ account: info(row, env, deps.now()), ...(kind === 'load' ? { snapshot: storedSnapshot(row).canonical } : {}) })
  if (kind === 'save') {
    if (row.payload !== null) storedSnapshot(row,true)
    if (row.backup_payload !== null) storedSnapshot({ ...row, payload: row.backup_payload },true)
  }
  allowed(row, input, env, deps.now())
  // Validate saved interpretation before consuming a load cooldown. No fallback
  // to backup, new rules, or owner-supplied identity is permitted here.
  const loaded = kind === 'load' ? storedSnapshot(row) : null
  const now = deps.now(), next = account === env.OWNER_DISCORD_ID ? 0 : now + CLOUD_COOLDOWN_MS
  const sql = kind === 'save'
    ? `UPDATE cloud_profiles SET backup_payload = payload, payload = ?1, cloud_revision = cloud_revision + 1, saved_at = ?2, next_allowed_at = ?3, last_request_id = ?4, last_kind = 'save', last_hash = ?5, last_expected = ?6 WHERE discord_id = ?7 AND cloud_revision = ?6 AND (next_allowed_at <= ?2 OR ?8 = 1) AND (last_request_id IS NULL OR last_request_id <> ?4) RETURNING discord_id, display_name, progress_epoch, cloud_revision, saved_at, next_allowed_at, last_request_id, last_kind, last_hash, last_expected, (payload IS NOT NULL) AS has_payload`
    : `UPDATE cloud_profiles SET next_allowed_at = ?3, last_request_id = ?4, last_kind = 'load', last_hash = ?5, last_expected = ?6 WHERE discord_id = ?7 AND cloud_revision = ?6 AND payload IS NOT NULL AND (next_allowed_at <= ?2 OR ?8 = 1) AND (last_request_id IS NULL OR last_request_id <> ?4) AND ?1 IS NULL RETURNING discord_id, display_name, progress_epoch, cloud_revision, saved_at, next_allowed_at, last_request_id, last_kind, last_hash, last_expected, (payload IS NOT NULL) AS has_payload`
  const updated = await env.SPINNER_DB!.prepare(sql).bind(normalized?.payload ?? null, now, next, input.requestId, digest, input.expectedRevision, account, account === env.OWNER_DISCORD_ID ? 1 : 0).first<ProfileMetadata>()
  if (!updated) {
    row = await profile(env, account)
    if (await replay(row, input, kind, digest, normalized)) return json({ account: info(row, env), ...(kind === 'load' ? { snapshot: storedSnapshot(row).canonical } : {}) })
    allowed(row, input, env, deps.now())
    throw new CloudError('conflict', 409, 'Cloud progress changed. Refresh cloud status before trying again.')
  }
  const latest = await readProfileMetadata(env, account)
  return json({ account: info({ ...updated, player_id: latest.player_id, player_name: latest.player_name, avatar_url: latest.avatar_url, name_changed_at: latest.name_changed_at }, env, deps.now()), ...(loaded ? { snapshot: loaded.canonical } : {}) })
}

// Read-only comparison; never claims a load cooldown or exposes the saved payload.
export async function previewCloud(env: CloudEnv, account: string, now: number) {
  const row = await readProfilePreview(env, account)
  const state = row.payload === null ? null : storedSnapshot(row, true, false).state
  return json({ account: info(row, env, now), currencies: state ? { pies: state.pies, rotations: state.rotations, scraps: state.scraps, muffins: state.muffins } : null })
}
