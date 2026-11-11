export const MAX_ITEM_NAME_LENGTH = 128
export function itemNameProblem(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return 'Enter a name.'
  if (trimmed.length > MAX_ITEM_NAME_LENGTH) return 'Use 128 characters or fewer.'
  for(let index=0;index<value.length;index++){const code=value.charCodeAt(index);if(code<32||code===127)return 'Use a single-line name without control characters.'}
  return null
}
