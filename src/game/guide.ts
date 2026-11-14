import {MUFFIN_IDS} from '../content/muffins'
import {FEED_UNLOCK,monsterUnlocked} from './featureGates'
import {activeWheels} from './entities'
import { SUPPORT_GRANTS } from '../content/catalog'
import { UPGRADE } from '../content/upgradeIds'
import type { UpgradeDefinition } from '../content/upgrades'
import type { GameState } from './types'
import { decimal } from './numbers'
export const freshGuide=()=>({step:0,welcomeDismissed:false})
export function advanceGuide(state:GameState):GameState {
 let step=state.guide.step
 const complete=(current:number):boolean=>{
  switch(current){
   case 0:return state.settled>0
   case 1:return decimal(state.pies).gte(5)
   case 2:return state.upgrades[UPGRADE.tastyPies]>0
   case 3:return decimal(state.pies).gte(25)
   case 4:return state.slots.some(s=>s.level>1)
   case 5:return decimal(state.pies).gte(100)
   case 6:return state.upgrades[UPGRADE.multipliers]>0
   case 7:return state.loadout.supportWheelIds.includes(secondSupportId)
   case 8:return decimal(state.pies).gte(10000)
   case 9:return state.upgrades[UPGRADE.spinningForSlots]>0
   case 10:return state.upgrades[UPGRADE.comboGamer]>0
   case 11:return (equippedWheelsFilled(state)&&state.upgrades[UPGRADE.infiniteEnergyGlitch]>0)||state.slotcha.settled>=22
   case 12:return decimal(state.lifetimePies).gte('1e9')
   case 13:return state.prestige.feeds>=1
   case 14:return MUFFIN_IDS.some(id=>state.upgrades[id]>0)
   case 15:return decimal(state.lifetimeMuffins).gte(100)
   case 16:return decimal(state.lifetimeMuffins).gte('1e6')
   default:return false
  }
 }
 while(complete(step))step++
 return step===state.guide.step?state:{...state,guide:{...state.guide,step}}
}
export type Screen='Play'|'Upgrades'|'Inventory'|'Build'|'Glossary'|'Settings'|'Slotcha'|'Stats'|'Leaderboards'|'Muffin Monster'|'Automation'|'Wheelcha'|'Dimensions'|'Challenges'
export function screenUnlocked(state:GameState,screen:Screen):boolean {
 switch(screen){case 'Muffin Monster':return monsterUnlocked(state);case 'Automation':return state.prestige.feeds>=FEED_UNLOCK.automation;case 'Wheelcha':return state.prestige.feeds>=FEED_UNLOCK.wheelcha;case 'Dimensions':return false;case 'Challenges':return state.prestige.feeds>=FEED_UNLOCK.challenges;case 'Play':return true;case 'Upgrades':return state.guide.step>=2;case 'Inventory':case 'Glossary':case 'Stats':return state.guide.step>=4;case 'Build':return state.prestige.feeds>0||state.upgrades[UPGRADE.anotherOne]>0;case 'Settings':return true;case 'Leaderboards':case 'Slotcha':return state.prestige.feeds>0||state.upgrades[UPGRADE.spinningForSlots]>0}
}
export const wheelCategoryUnlocked=(state:GameState)=>state.guide.step>=6
export const upgradeVisible=(state:GameState,definition:UpgradeDefinition)=>(state.prestige.feeds>=(definition.visibility?.minFeeds??0))&&state.guide.step>=(definition.visibility?.minGuideStep??0)&&(!definition.visibility?.lifetimePiesAbove||decimal(state.lifetimePies).gt(definition.visibility.lifetimePiesAbove))

export const secondSupportId=SUPPORT_GRANTS.multiplication.wheelId

export const equippedWheelsFilled=(state:GameState)=>activeWheels(state).every(w=>w.slots.every(id=>id!==null))
