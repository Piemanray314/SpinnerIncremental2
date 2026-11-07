// Never return/log provider messages, SQL, bound values, URLs, tokens or saves.
// Only classify allowlisted signatures; unknown failures remain deliberately vague.
export function cloudFailureCategory(error: unknown): string {
  const messages: string[] = []
  let current = error
  for (let depth = 0; depth < 3 && current instanceof Error; depth++) {
    messages.push(current.message.slice(0, 4096))
    current = current.cause
  }
  const message = messages.join('\n')
  if (/no such (table|column)|D1_COLUMN_NOTFOUND/i.test(message)) return 'd1_schema'
  if (/D1_TYPE_ERROR|Wrong number of parameter bindings/i.test(message)) return 'd1_binding'
  if (/constraint failed|SQLITE_CONSTRAINT|Assigned player identities cannot be changed/i.test(message)) return 'd1_constraint'
  if (/D1_|database|SQLITE_/i.test(message)) return 'd1_storage'
  if (/fetch failed|network|timed? ?out|abort/i.test(message)) return 'network'
  if (/Illegal invocation/i.test(message)) return 'runtime_invocation'
  return 'internal'
}
