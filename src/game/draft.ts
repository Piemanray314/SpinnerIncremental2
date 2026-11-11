import type {GameState} from './types'
// Accepted and completed Play graphs are immutable interpretation snapshots.
// Economic commands mutate their own draft fields and share those graphs.
export function economicDraft(state:GameState):GameState{const {last,pending,...economic}=state;return {...structuredClone(economic),last,pending}}
