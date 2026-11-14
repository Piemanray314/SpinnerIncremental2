import { GUIDE_DESTINATIONS,V30_GUIDE_DESTINATIONS,V22_GUIDE_DESTINATIONS,V18_GUIDE_DESTINATIONS,V19_GUIDE_DESTINATIONS } from '../game/guideHints'
import { UPGRADE_IDS,V15_UPGRADE_IDS,V20_UPGRADE_IDS } from '../content/upgradeIds'
import type { UpgradeId } from '../content/upgradeIds'
import type { GameState } from '../game/types'
import { object,number,boolean,list,choice } from './fields'
import { requireCheck } from './errors'
type Guide=GameState['guide']
export function encodeGuide(g:Guide):Guide {
 return {step:g.step,welcomeDismissed:g.welcomeDismissed,...(g.seenTargets===undefined?{}:{seenTargets:[...g.seenTargets]}),...(g.seenUpgrades===undefined?{}:{seenUpgrades:{...g.seenUpgrades}}),...(g.seenQuestStep===undefined?{}:{seenQuestStep:g.seenQuestStep}),...(g.hideHighlights===undefined?{}:{hideHighlights:g.hideHighlights})}
}
export function readGuide(raw:unknown,sourceVersion=32,sourceIds?:readonly UpgradeId[]):Guide {
 const g=object(raw)
 const destinations=sourceVersion<19?V18_GUIDE_DESTINATIONS:sourceVersion===19?V19_GUIDE_DESTINATIONS:sourceVersion<=22?V22_GUIDE_DESTINATIONS:sourceVersion<=30?V30_GUIDE_DESTINATIONS:GUIDE_DESTINATIONS
 if(sourceVersion<=30&&Array.isArray(g.seenTargets)&&g.seenTargets.includes('screen:Challenges'))requireCheck(false,'SAVE_NEWER','This Challenges notice requires a newer save schema.')
 const limit=sourceVersion<19?10:sourceVersion<=22?12:17
 requireCheck(Number.isInteger(g.step)&&Number(g.step)>=0&&Number(g.step)<=limit,'GUIDE_STATE','Invalid source guide step.')
 const ids=sourceIds??(sourceVersion<=19?V15_UPGRADE_IDS:sourceVersion===20?V20_UPGRADE_IDS:UPGRADE_IDS)
 const seen=g.seenUpgrades===undefined?undefined:object(g.seenUpgrades)
 if(seen)requireCheck(Object.keys(seen).length<=ids.length,'GUIDE_STATE','Too many seen upgrade notices.')
 return {step:number(g.step),welcomeDismissed:boolean(g.welcomeDismissed),...(g.seenTargets===undefined?{}:{seenTargets:list(g.seenTargets,destinations.length,t=>choice(t,destinations))}),...(seen===undefined?{}:{seenUpgrades:Object.fromEntries(Object.entries(seen).map(([id,step])=>[choice(id,ids),number(step)]))}),...(g.seenQuestStep===undefined?{}:{seenQuestStep:number(g.seenQuestStep)}),...(g.hideHighlights===undefined?{}:{hideHighlights:boolean(g.hideHighlights)})}
}
