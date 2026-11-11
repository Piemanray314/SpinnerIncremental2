export const MAX_PLAYER_NAME_POINTS = 24
export const NAME_CHANGE_MS = 24 * 60 * 60 * 1000
export function normalizePlayerName(name: string): string { return name.normalize('NFKC').trim() }
export const playerNameKey = (name: string) => normalizePlayerName(name).toLowerCase()
export function validPlayerName(name: string) {
  const points=Array.from(name).length
  return points >= 1 && points <= MAX_PLAYER_NAME_POINTS && !/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(name)
}
export function validDiscordAvatarUrl(value: unknown): value is string {
  return typeof value === 'string' && /^https:\/\/cdn\.discordapp\.com\/(avatars\/\d{17,20}\/(a_)?[a-f0-9]{32}\.png\?size=128|embed\/avatars\/[0-5]\.png)$/.test(value)
}
