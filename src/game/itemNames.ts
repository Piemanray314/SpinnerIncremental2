export const MAX_ITEM_NAME_LENGTH = 128
export function itemNameProblem(value: string): string | null {
  if (!value.trim()) return 'Enter a name.'
  if (value.trim().length > MAX_ITEM_NAME_LENGTH) return 'Use 128 characters or fewer.'
  if (Array.from(value).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return 'Use a single-line name without control characters.'
  return null
}
