import { UPGRADE } from '../content/upgradeIds'
import {wheelDefinition} from '../game/entities'
import {freshCombo} from '../game/combos'
import type {GameState} from '../game/types'
export function expandLegacyFrames(state:GameState):GameState {
 const next=structuredClone(state)
 for(const wheel of next.wheels){const positions=wheelDefinition(wheel).maxSlots;while(wheel.slots.length<positions)wheel.slots.push(null);wheel.combo=freshCombo()}
 if(next.guide.step===7&&!next.upgrades[UPGRADE.multipliers]){
  next.guide.step=6;delete next.guide.seenQuestStep
  if(next.guide.seenUpgrades)next.guide.seenUpgrades=Object.fromEntries(Object.entries(next.guide.seenUpgrades).filter(([,step])=>step!<=6))
 }
 return next
}
