import {advanceGuide} from '../game/guide'
import {UPGRADE} from '../content/upgradeIds'
import type {GameState} from '../game/types'
// Called only after the supported source is fully validated. No economic mutation.
export function extendGuide(state:GameState):GameState {
 const next=structuredClone(state)
 if(next.guide.step===10){
  delete next.guide.seenQuestStep
  if(next.guide.seenUpgrades?.[UPGRADE.comboGamer]===10)delete next.guide.seenUpgrades[UPGRADE.comboGamer]
 }
 return advanceGuide(next)
}
