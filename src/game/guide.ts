import {muffinIds,monsterUnlocked} from './muffins'
import {activeWheels} from './entities'
import { SUPPORT_GRANTS } from '../content/catalog'
import { UPGRADE } from '../content/upgradeIds'
import type { UpgradeDefinition } from '../content/upgrades'
import type { GameState } from './types'
import { decimal } from './numbers'
export const freshGuide=()=>({step:0,welcomeDismissed:false})
export function advanceGuide(state:GameState):GameState {
 let step=state.guide.step
 const conditions=[state.settled>0,decimal(state.pies).gte(5),state.upgrades[UPGRADE.tastyPies]>0,decimal(state.pies).gte(25),state.slots.some(s=>s.level>1),decimal(state.pies).gte(100),state.upgrades[UPGRADE.multipliers]>0,state.loadout.supportWheelIds.includes(secondSupportId),decimal(state.pies).gte(10000),state.upgrades[UPGRADE.spinningForSlots]>0,state.upgrades[UPGRADE.comboGamer]>0,(equippedWheelsFilled(state)&&state.upgrades[UPGRADE.infiniteEnergyGlitch]>0)||state.slotcha.settled>=22,decimal(state.lifetimePies).gte('1e9'),state.prestige.feeds>=1,muffinIds().some(id=>state.upgrades[id]>0),decimal(state.lifetimeMuffins).gte(100),decimal(state.lifetimeMuffins).gte('1e6')]
 while(step<conditions.length&&conditions[step])step++
 return step===state.guide.step?state:{...state,guide:{...state.guide,step}}
}
export type Screen='Play'|'Upgrades'|'Inventory'|'Build'|'Glossary'|'Settings'|'Slotcha'|'Stats'|'Leaderboards'|'Muffin Monster'|'Automation'|'Wheelcha'|'Dimensions'
export function screenUnlocked(state:GameState,screen:Screen):boolean {
 switch(screen){case 'Muffin Monster':return monsterUnlocked(state);case 'Automation':return state.prestige.feeds>=10;case 'Wheelcha':return state.prestige.feeds>=8;case 'Dimensions':return state.prestige.feeds>=250;case 'Play':return true;case 'Upgrades':return state.guide.step>=2;case 'Inventory':case 'Glossary':case 'Stats':return state.guide.step>=4;case 'Build':return state.prestige.feeds>0||state.upgrades[UPGRADE.anotherOne]>0;case 'Settings':return state.guide.step>=8;case 'Leaderboards':case 'Slotcha':return state.prestige.feeds>0||state.upgrades[UPGRADE.spinningForSlots]>0}
}
export const wheelCategoryUnlocked=(state:GameState)=>state.guide.step>=6
export const upgradeVisible=(state:GameState,definition:UpgradeDefinition)=>(state.prestige.feeds>=(definition.visibility?.minFeeds??0))&&state.guide.step>=(definition.visibility?.minGuideStep??0)&&(!definition.visibility?.lifetimePiesAbove||decimal(state.lifetimePies).gt(definition.visibility.lifetimePiesAbove))

export const secondSupportId=SUPPORT_GRANTS.multiplication.wheelId

export const equippedWheelsFilled=(state:GameState)=>activeWheels(state).every(w=>w.slots.every(id=>id!==null))
