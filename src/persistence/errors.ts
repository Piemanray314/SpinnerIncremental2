export class SaveProblem extends Error {
  readonly checkId: string
  constructor(checkId: string, message: string) { super(message); this.checkId = checkId }
}
export class RevisionConflict extends Error {}
export function requireCheck(condition: unknown, id: string, message: string): asserts condition {
  if (!condition) throw new SaveProblem(id, message)
}
