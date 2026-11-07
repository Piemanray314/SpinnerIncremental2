import type {GameState} from '../game/types'
import {GUIDE_MESSAGES} from '../content/guide'
export function Quests({state}:{state:GameState}){return <section className="quests" aria-label="Quests"><h2>Quests</h2><p>{GUIDE_MESSAGES[state.guide.step]}</p></section>}
