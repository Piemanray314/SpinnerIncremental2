import { UPGRADE, UPGRADE_IDS } from '../content/upgradeIds'
import { UPGRADES,UPGRADE_BY_ID } from '../content/upgrades'
import { screenUnlocked, upgradeVisible, wheelCategoryUnlocked, equippedWheelsFilled } from './guide'
import { slotType } from './entities'
import { assertNever } from './errors'
import type { GameState } from './types'

// Stable saved presentation identities. Never reuse a destination for new meaning.
export const V18_GUIDE_DESTINATIONS = [
 'screen:Play','screen:Upgrades','screen:Inventory','screen:Build','screen:Slotcha','screen:Glossary','screen:Stats','screen:Settings',
 'shop:Slots','shop:Wheels','Inventory:slot','Inventory:wheel','Build:slot','Build:wheel',
 'glossary:slots','glossary:wheels','glossary:types','glossary:modifiers','glossary:currencies','glossary:calculations','glossary:slotcha','glossary:build',
] as const
export const V19_GUIDE_DESTINATIONS=[...V18_GUIDE_DESTINATIONS,'screen:Leaderboards','glossary:types:support','glossary:types:multiply','glossary:calculations:combo','glossary:calculations:non-pie'] as const
export const V22_GUIDE_DESTINATIONS=[...V19_GUIDE_DESTINATIONS,'shop:Slotcha','glossary:slotcha:upgrades','glossary:types:scraps'] as const
export const V30_GUIDE_DESTINATIONS=[...V22_GUIDE_DESTINATIONS,'screen:Muffin Monster','screen:Automation','screen:Wheelcha','screen:Dimensions','glossary:muffins'] as const
export const GUIDE_DESTINATIONS=[...V30_GUIDE_DESTINATIONS,'screen:Challenges'] as const
export type GuideDestination = typeof GUIDE_DESTINATIONS[number]
export type GuideTarget = GuideDestination | `upgrade:${typeof UPGRADE_IDS[number]}` | 'inventory:upgrade-slot' | 'build:choose-support' | 'build:add-support' | 'slotcha:purchase'
export const isGuideDestination=(value:unknown):value is GuideDestination=>typeof value==='string'&&GUIDE_DESTINATIONS.some(id=>id===value)

export function guideDestinationUnlocked(state:GameState,target:GuideDestination):boolean {
 switch(target){
  case 'screen:Muffin Monster':case 'screen:Automation':case 'screen:Wheelcha':case 'screen:Dimensions':case 'screen:Challenges':return screenUnlocked(state,target.slice(7) as 'Muffin Monster'|'Automation'|'Wheelcha'|'Dimensions'|'Challenges')
  case 'glossary:muffins':return screenUnlocked(state,'Glossary')&&state.prestige.feeds>=1
  case 'screen:Play':return screenUnlocked(state,'Play')
  case 'screen:Upgrades':return screenUnlocked(state,'Upgrades')
  case 'screen:Inventory':return screenUnlocked(state,'Inventory')
  case 'screen:Build':return screenUnlocked(state,'Build')
  case 'screen:Slotcha':return screenUnlocked(state,'Slotcha')
  case 'screen:Glossary':return screenUnlocked(state,'Glossary')
  case 'screen:Stats':return screenUnlocked(state,'Stats')
  case 'screen:Settings':return screenUnlocked(state,'Settings')
  case 'screen:Leaderboards':return screenUnlocked(state,'Leaderboards')
  case 'glossary:types:scraps':return screenUnlocked(state,'Glossary')&&state.upgrades[UPGRADE.slottingForScraps]>0
  case 'glossary:slotcha:upgrades':case 'shop:Slotcha':return state.upgrades[UPGRADE.spinningForSlots]>0
  case 'shop:Slots':return screenUnlocked(state,'Upgrades')
  case 'shop:Wheels':return screenUnlocked(state,'Upgrades')&&wheelCategoryUnlocked(state)
  case 'Inventory:slot':return screenUnlocked(state,'Inventory')
  case 'Inventory:wheel':return screenUnlocked(state,'Inventory')&&wheelCategoryUnlocked(state)
  case 'Build:slot':case 'Build:wheel':return screenUnlocked(state,'Build')
  case 'glossary:types:support':return screenUnlocked(state,'Glossary')&&(screenUnlocked(state,'Build')||state.upgrades[UPGRADE.spinningForSlots]>0)
  case 'glossary:types:multiply':return screenUnlocked(state,'Glossary')&&(state.upgrades[UPGRADE.multipliers]>0||state.upgrades[UPGRADE.spinningForSlots]>0)
  case 'glossary:calculations:combo':return screenUnlocked(state,'Glossary')&&state.upgrades[UPGRADE.comboGamer]>0
  case 'glossary:calculations:non-pie':return screenUnlocked(state,'Glossary')&&state.upgrades[UPGRADE.spinningForSlots]>0
  case 'glossary:modifiers':return screenUnlocked(state,'Glossary')&&state.slots.some(s=>slotType(s)==='Modifier')
  case 'glossary:slotcha':return screenUnlocked(state,'Glossary')&&state.upgrades[UPGRADE.spinningForSlots]>0
  case 'glossary:build':return screenUnlocked(state,'Glossary')&&screenUnlocked(state,'Build')
  case 'glossary:slots':case 'glossary:wheels':case 'glossary:types':case 'glossary:currencies':case 'glossary:calculations':return screenUnlocked(state,'Glossary')
  default:return assertNever(target,'Guide destination')
 }
}
export function guideFocus(state:GameState,target:GuideTarget):boolean {
 const step=state.guide.step
 if([0,1,3,5,8].includes(step))return target==='screen:Play'
 if(step===2)return ['screen:Upgrades','shop:Slots','upgrade:'+UPGRADE.tastyPies].includes(target)
 if(step===4)return ['screen:Inventory','Inventory:slot','inventory:upgrade-slot'].includes(target)
 if(step===6)return ['screen:Upgrades','shop:Wheels','upgrade:'+(state.upgrades[UPGRADE.anotherOne]?UPGRADE.multipliers:UPGRADE.anotherOne)].includes(target)
 if(step===7)return ['screen:Build','Build:wheel','build:choose-support','build:add-support'].includes(target)
 if(step===9)return ['screen:Upgrades','shop:Slots','upgrade:'+UPGRADE.spinningForSlots].includes(target)
 if(step===10){
  const combo=UPGRADE_BY_ID.get(UPGRADE.comboGamer)!
  return upgradeVisible(state,combo)?['screen:Upgrades','shop:Wheels','upgrade:'+UPGRADE.comboGamer].includes(target):target==='screen:Play'
 }
 if(step===12)return target==='screen:Play'
 if(step>=13&&step<=16)return target==='screen:Muffin Monster'
 if(step===11){if(['screen:Build','Build:slot'].includes(target))return !equippedWheelsFilled(state);return ['screen:Upgrades','shop:Wheels','upgrade:'+UPGRADE.infiniteEnergyGlitch].includes(target)&&!state.upgrades[UPGRADE.infiniteEnergyGlitch]}
 return false
}
// Green belongs only to the current task; unseen optional content is red.
export function guideHint(state:GameState,target:GuideTarget):boolean {
 if(state.guide.hideHighlights||!guideFocus(state,target))return false
 const upgrade=target.startsWith('upgrade:')?UPGRADE_BY_ID.get(target.slice(8) as import('./types').UpgradeId):undefined
 return !upgrade||state.guide.seenUpgrades?.[upgrade.id]!==state.guide.step
}
function newUpgrade(state:GameState,target:GuideTarget):boolean {
 const u=target.startsWith('upgrade:')?UPGRADE_BY_ID.get(target.slice(8) as import('./types').UpgradeId):undefined
 return !!u&&!guideFocus(state,target)&&screenUnlocked(state,'Upgrades')&&(u.category==='Slots'||u.category==='Slotcha'&&state.upgrades[UPGRADE.spinningForSlots]>0||u.category==='Wheels'&&wheelCategoryUnlocked(state))&&upgradeVisible(state,u)&&(!u.requires||state.upgrades[u.requires]>0)&&state.upgrades[u.id]===0&&state.guide.seenUpgrades?.[u.id]===undefined
}
function newDestination(state:GameState,target:GuideDestination):boolean {
 return target!=='screen:Play'&&!guideFocus(state,target)&&guideDestinationUnlocked(state,target)&&!(state.guide.seenTargets??[]).includes(target)
}
export function guideNewNotice(state:GameState,target:GuideTarget):boolean {return readNotice(state,target,t=>newDestination(state,t),t=>newUpgrade(state,t))}
function readNotice(state:GameState,target:GuideTarget,destination:(t:GuideDestination)=>boolean,upgrade:(t:GuideTarget)=>boolean):boolean {
 if(!state.showNotifications)return false
 if(!isGuideDestination(target))return upgrade(target)
 if(destination(target))return true
 const prefix=target==='screen:Upgrades'?'shop:':target==='screen:Inventory'?'Inventory:':target==='screen:Build'?'Build:':target==='screen:Glossary'?'glossary:':target.startsWith('glossary:')?target+':':null
 if(prefix&&GUIDE_DESTINATIONS.some(child=>child.startsWith(prefix)&&destination(child)))return true
 const category=target==='shop:Slots'?'Slots':target==='shop:Wheels'?'Wheels':target==='shop:Slotcha'?'Slotcha':null
 return (target==='screen:Upgrades'||category!==null)&&UPGRADES.some(u=>(!category||u.category===category)&&upgrade(`upgrade:${u.id}`))
}

// Lifetime is one immutable UI snapshot; no certification/cache survives mutations.
export function guideNoticeProjection(state:GameState){
 const destinations=new Map<GuideDestination,boolean>(),upgrades=new Map<GuideTarget,boolean>()
 const destination=(target:GuideDestination)=>{if(!destinations.has(target))destinations.set(target,newDestination(state,target));return destinations.get(target)!}
 const upgrade=(target:GuideTarget)=>{if(!upgrades.has(target))upgrades.set(target,newUpgrade(state,target));return upgrades.get(target)!}
 return (target:GuideTarget)=>readNotice(state,target,destination,upgrade)
}
