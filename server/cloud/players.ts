import type { CloudEnv, Profile, ProfileMetadata, Statement } from './types'
import { CloudError, readJson } from './http'
import { NAME_CHANGE_MS, normalizePlayerName, playerNameKey, validPlayerName, validDiscordAvatarUrl } from '../../src/services/playerProfile'

export function discordAvatar(id: string, avatar: unknown, discriminator: unknown = '0'): string {
  if (typeof avatar === 'string' && /^(a_)?[a-f0-9]{32}$/.test(avatar)) return `https://cdn.discordapp.com/avatars/${id}/${avatar}.png?size=128`
  if (avatar !== undefined && avatar !== null) throw new CloudError('oauth', 502, 'Discord returned an invalid avatar.')
  const index = typeof discriminator === 'string' && /^\d{4}$/.test(discriminator) && discriminator !== '0000' ? Number(discriminator) % 5 : Number((BigInt(id) >> 22n) % 6n)
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`
}
export function playerStatements(env: CloudEnv, account: string, avatar?: string): Statement[] {
  const db = env.SPINNER_DB!
  const allocation = account === env.OWNER_DISCORD_ID
    ? db.prepare('UPDATE player_profiles SET discord_id = ?1 WHERE player_id = 1').bind(account)
    : db.prepare('INSERT INTO player_profiles (discord_id) SELECT ?1 WHERE NOT EXISTS (SELECT 1 FROM player_profiles WHERE discord_id = ?1)').bind(account)
  return [allocation,
    db.prepare("UPDATE player_profiles SET name = 'Player ' || player_id, name_key = 'player ' || player_id WHERE discord_id = ?1 AND name IS NULL").bind(account),
    db.prepare('UPDATE player_profiles SET avatar_url = ?1 WHERE discord_id = ?2 AND (avatar_url IS NULL OR ?3 = 1)').bind(avatar ?? discordAvatar(account, null), account, avatar === undefined ? 0 : 1),
  ]
}
const PLAYER_COLUMNS='p.player_id, p.name AS player_name, p.avatar_url, p.name_changed_at'
const PROFILE_JOIN=' FROM cloud_profiles c LEFT JOIN player_profiles p ON p.discord_id = c.discord_id WHERE c.discord_id = ?1'
const SELECT_PROFILE='SELECT c.*, '+PLAYER_COLUMNS+PROFILE_JOIN
const SELECT_METADATA='SELECT c.discord_id, c.display_name, c.progress_epoch, c.cloud_revision, c.saved_at, c.next_allowed_at, c.last_request_id, c.last_kind, c.last_hash, c.last_expected, (c.payload IS NOT NULL) AS has_payload, '+PLAYER_COLUMNS+PROFILE_JOIN
const SELECT_PREVIEW=SELECT_METADATA.replace('SELECT ','SELECT c.payload, ')
export const readProfile = (env: CloudEnv, account: string): Promise<Profile> => readPlayer<Profile>(env, account, SELECT_PROFILE)
export const readProfileMetadata = (env: CloudEnv, account: string): Promise<ProfileMetadata> => readPlayer<ProfileMetadata>(env, account, SELECT_METADATA)
export const readProfilePreview = (env: CloudEnv, account: string): Promise<ProfileMetadata & Pick<Profile,'payload'>> => readPlayer(env,account,SELECT_PREVIEW)
async function readPlayer<T extends Profile | ProfileMetadata>(env: CloudEnv, account: string, select: string): Promise<T> {
  const db = env.SPINNER_DB!
  let row = await db.prepare(select).bind(account).first<T>()
  // Existing authenticated sessions receive their new metadata lazily. Their
  // original cloud snapshots, payment records and cooldowns remain untouched.
  if (row && row.player_id === null) {
    await db.batch(playerStatements(env, account))
    row = await db.prepare(select).bind(account).first<T>()
  }
  if (!row || !Number.isSafeInteger(row.cloud_revision) || row.cloud_revision < 0 || !Number.isSafeInteger(row.next_allowed_at) || row.next_allowed_at < 0 || !Number.isSafeInteger(row.player_id) || row.player_id < 1 || !validPlayerName(row.player_name ?? '') || !validDiscordAvatarUrl(row.avatar_url) || !(row.name_changed_at === null || Number.isSafeInteger(row.name_changed_at) && row.name_changed_at >= 0)) throw new CloudError('stored_state', 500, 'Cloud profile needs attention. Local progress is unchanged.')
  if ((account === env.OWNER_DISCORD_ID) !== (row.player_id === 1)) throw new CloudError('owner_identity', 503, 'The owner identity configuration needs attention.')
  return row
}
export async function renamePlayer(request: Request, env: CloudEnv, account: string, now: number): Promise<ProfileMetadata> {
  const raw = await readJson(request, 2048)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new CloudError('input', 400, 'Invalid name change.')
  const r = raw as Record<string, unknown>
  if (r.accountId !== account) throw new CloudError('account_changed', 409, 'The signed-in account changed. Refresh account status.')
  if (Object.keys(r).some(k => !['accountId', 'name'].includes(k)) || typeof r.name !== 'string') throw new CloudError('input', 400, 'Invalid name change.')
  const name = normalizePlayerName(r.name), key = playerNameKey(name), current = await readProfileMetadata(env, account)
  if (!validPlayerName(name)) throw new CloudError('name_invalid', 422, 'Use 1–24 characters on one line for your name.')
  if (name === current.player_name) return current // Retry/no-op never consumes another day.
  if (/^player\s+\d+$/u.test(key) && key !== 'player ' + current.player_id) throw new CloudError('name_reserved', 409, 'Player N names are reserved for their assigned player IDs.')
  if (current.name_changed_at !== null && now < current.name_changed_at + NAME_CHANGE_MS) throw new CloudError('name_cooldown', 429, 'Wait a day before name changing again', current.name_changed_at + NAME_CHANGE_MS)
  const duplicate = await env.SPINNER_DB!.prepare('SELECT player_id FROM player_profiles WHERE name_key = ?1 AND discord_id <> ?2').bind(key, account).first()
  if (duplicate) throw new CloudError('name_taken', 409, 'That name is already in use.')
  try {
    const result = await env.SPINNER_DB!.prepare('UPDATE player_profiles SET name = ?1, name_key = ?2, name_changed_at = ?3 WHERE discord_id = ?4 AND (name_changed_at IS NULL OR name_changed_at <= ?5) RETURNING player_id').bind(name, key, now, account, now - NAME_CHANGE_MS).first()
    if (!result) throw new CloudError('name_cooldown', 429, 'Wait a day before name changing again', (await readProfileMetadata(env, account)).name_changed_at! + NAME_CHANGE_MS)
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed: player_profiles.name_key/i.test(error.message)) throw new CloudError('name_taken', 409, 'That name is already in use.')
    throw error
  }
  return readProfileMetadata(env, account)
}
