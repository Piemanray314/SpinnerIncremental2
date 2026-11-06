// Owner-approved fresh accounting baseline: archive prototype schemas 1–5.
// From schema 6 onward, use explicit rules migrations, never another implicit reset.
export { decodeSave } from './codec'
export function isDevelopmentSave(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null) return false
  const value = raw as { version?: unknown; tuning?: unknown }
  return value.version === 1 && value.tuning === 'provisional-1' || value.version === 2 && value.tuning === 'provisional-2' || value.version === 3 && value.tuning === 'development-3' || (value.version === 4 || value.version === 5) && value.tuning === 'development-4'
}
