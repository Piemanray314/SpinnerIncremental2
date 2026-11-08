import {activeWheels} from './entities'
import { SUPPORT_GRANTS } from '../content/catalog'
import { UPGRADE } from '../content/upgradeIds'
import type { UpgradeDefinition } from '../content/upgrades'
import type { GameState } from './types'
import { decimal } from './numbers'
export const freshGuide=()=>({step:0,welcomeDismissed:false})
export function advanceGuide(state:GameState):GameState {
 let step=state.guide.step
 const conditions=[state.settled>0,decimal(state.pies).gte(5),state.upgrades[UPGRADE.tastyPies]>0,decimal(state.pies).gte(25),state.slots.some(s=>s.level>1),decimal(state.pies).gte(100),state.upgrades[UPGRADE.multipliers]>0,state.loadout.supportWheelIds.includes(secondSupportId),decimal(state.pies).gte(10000),state.upgrades[UPGRADE.spinningForSlots]>0,state.upgrades[UPGRADE.comboGamer]>0,equippedWheelsFilled(state)&&state.upgrades[UPGRADE.infiniteEnergyGlitch]>0]
 while(step<conditions.length&&conditions[step])step++
 return step===state.guide.step?state:{...state,guide:{...state.guide,step}}
}
export type Screen='Play'|'Upgrades'|'Inventory'|'Build'|'Glossary'|'Settings'|'Slotcha'|'Stats'|'Leaderboards'
export function screenUnlocked(state:GameState,screen:Screen):boolean {
 switch(screen){case 'Play':return true;case 'Upgrades':return state.guide.step>=2;case 'Inventory':case 'Glossary':case 'Stats':return state.guide.step>=4;case 'Build':return state.upgrades[UPGRADE.anotherOne]>0;case 'Settings':return state.guide.step>=8;case 'Leaderboards':case 'Slotcha':return state.upgrades[UPGRADE.spinningForSlots]>0}
}
export const wheelCategoryUnlocked=(state:GameState)=>state.guide.step>=6
export const upgradeVisible=(state:GameState,definition:UpgradeDefinition)=>state.guide.step>=(definition.visibility?.minGuideStep??0)&&(!definition.visibility?.lifetimePiesAbove||decimal(state.lifetimePies).gt(definition.visibility.lifetimePiesAbove))

export const secondSupportId=SUPPORT_GRANTS.multiplication.wheelId

export const equippedWheelsFilled=(state:GameState)=>activeWheels(state).every(w=>w.slots.every(id=>id!==null))
