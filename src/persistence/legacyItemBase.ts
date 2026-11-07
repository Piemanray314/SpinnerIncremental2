import { SaveProblem } from './errors'
// Bases in schemas 6..9 were definition-owned. Freeze that supported contract.
const BASES: Readonly<Record<string, string>> = { pie1: '1', pie3: '3', add2: '2', times2: '2' }
export function legacySlotBase(id: string): string {
  if (!Object.hasOwn(BASES, id)) throw new SaveProblem('SLOT_SCHEMA', 'Unsupported previous slot definition. Original progress was preserved.')
  return BASES[id]
}
