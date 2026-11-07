import { GUIDE_DESTINATIONS } from '../game/guideHints'
import { UPGRADE_IDS } from '../content/upgradeIds'
import type { GameState } from '../game/types'
import { object,number,boolean,list,choice } from './fields'
import { requireCheck } from './errors'
type Guide=GameState['guide']
export function encodeGuide(g:Guide):Guide {
 return {step:g.step,welcomeDismissed:g.welcomeDismissed,...(g.seenTargets===undefined?{}:{seenTargets:[...g.seenTargets]}),...(g.seenUpgrades===undefined?{}:{seenUpgrades:{...g.seenUpgrades}}),...(g.seenQuestStep===undefined?{}:{seenQuestStep:g.seenQuestStep}),...(g.hideHighlights===undefined?{}:{hideHighlights:g.hideHighlights})}
}
export function readGuide(raw:unknown):Guide {
 const g=object(raw),seen=g.seenUpgrades===undefined?undefined:object(g.seenUpgrades)
 if(seen)requireCheck(Object.keys(seen).length<=UPGRADE_IDS.length,'GUIDE_STATE','Too many seen upgrade notices.')
 return {step:number(g.step),welcomeDismissed:boolean(g.welcomeDismissed),...(g.seenTargets===undefined?{}:{seenTargets:list(g.seenTargets,GUIDE_DESTINATIONS.length,t=>choice(t,GUIDE_DESTINATIONS))}),...(seen===undefined?{}:{seenUpgrades:Object.fromEntries(Object.entries(seen).map(([id,step])=>[choice(id,UPGRADE_IDS),number(step)]))}),...(g.seenQuestStep===undefined?{}:{seenQuestStep:number(g.seenQuestStep)}),...(g.hideHighlights===undefined?{}:{hideHighlights:boolean(g.hideHighlights)})}
}
