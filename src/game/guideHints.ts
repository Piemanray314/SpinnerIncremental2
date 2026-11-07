import { UPGRADE, UPGRADE_IDS } from '../content/upgradeIds'
import { UPGRADES } from '../content/upgrades'
import { screenUnlocked, upgradeVisible, wheelCategoryUnlocked } from './guide'
import { slotType } from './entities'
import { assertNever } from './errors'
import type { GameState } from './types'

// Stable saved presentation identities. Never reuse a destination for new meaning.
export const GUIDE_DESTINATIONS = [
 'screen:Play','screen:Upgrades','screen:Inventory','screen:Build','screen:Slotcha','screen:Glossary','screen:Stats','screen:Settings',
 'shop:Slots','shop:Wheels','Inventory:slot','Inventory:wheel','Build:slot','Build:wheel',
 'glossary:slots','glossary:wheels','glossary:types','glossary:modifiers','glossary:currencies','glossary:calculations','glossary:slotcha','glossary:build',
] as const
export type GuideDestination = typeof GUIDE_DESTINATIONS[number]
export type GuideTarget = GuideDestination | `upgrade:${typeof UPGRADE_IDS[number]}` | 'inventory:upgrade-slot' | 'build:choose-support' | 'build:add-support' | 'slotcha:purchase'
export const isGuideDestination=(value:unknown):value is GuideDestination=>typeof value==='string'&&GUIDE_DESTINATIONS.some(id=>id===value)

export function guideDestinationUnlocked(state:GameState,target:GuideDestination):boolean {
 switch(target){
  case 'screen:Play':return screenUnlocked(state,'Play')
  case 'screen:Upgrades':return screenUnlocked(state,'Upgrades')
  case 'screen:Inventory':return screenUnlocked(state,'Inventory')
  case 'screen:Build':return screenUnlocked(state,'Build')
  case 'screen:Slotcha':return screenUnlocked(state,'Slotcha')
  case 'screen:Glossary':return screenUnlocked(state,'Glossary')
  case 'screen:Stats':return screenUnlocked(state,'Stats')
  case 'screen:Settings':return screenUnlocked(state,'Settings')
  case 'shop:Slots':return screenUnlocked(state,'Upgrades')
  case 'shop:Wheels':return screenUnlocked(state,'Upgrades')&&wheelCategoryUnlocked(state)
  case 'Inventory:slot':return screenUnlocked(state,'Inventory')
  case 'Inventory:wheel':return screenUnlocked(state,'Inventory')&&wheelCategoryUnlocked(state)
  case 'Build:slot':case 'Build:wheel':return screenUnlocked(state,'Build')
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
 if(step===4)return ['screen:Inventory','Inventory:slot','inventory:upgrade-slot','screen:Glossary'].includes(target)
 if(step===6)return ['screen:Upgrades','shop:Wheels','upgrade:'+(state.upgrades[UPGRADE.anotherOne]?UPGRADE.multipliers:UPGRADE.anotherOne)].includes(target)
 if(step===7)return ['screen:Build','Build:wheel','build:choose-support','build:add-support'].includes(target)
 if(step===9)return ['screen:Upgrades','shop:Slots','upgrade:'+UPGRADE.spinningForSlots].includes(target)
 return step===10&&state.slotcha.accepted===0&&(target==='screen:Slotcha'||target==='slotcha:purchase')
}
function newlyUnlocked(state:GameState,target:GuideDestination):boolean {
 return target!=='screen:Play'&&guideDestinationUnlocked(state,target)&&!(state.guide.seenTargets??[]).includes(target)
}
export function guideHint(state:GameState,target:GuideTarget):boolean {
 if(state.guide.hideHighlights)return false
 const upgrade=target.startsWith('upgrade:')?UPGRADES.find(u=>'upgrade:'+u.id===target):undefined
 const seen=upgrade?state.guide.seenUpgrades?.[upgrade.id]:undefined
 if(guideFocus(state,target))return seen!==state.guide.step
 if(isGuideDestination(target)){
  if(newlyUnlocked(state,target))return true
  // Unopened sub-tabs retain a hint on their enclosing navigation tab.
  const prefix=target==='screen:Upgrades'?'shop:':target==='screen:Inventory'?'Inventory:':target==='screen:Build'?'Build:':target==='screen:Glossary'?'glossary:':null
  return !!prefix&&GUIDE_DESTINATIONS.some(child=>child.startsWith(prefix)&&newlyUnlocked(state,child))
 }
 if(target.startsWith('upgrade:')){
  const definition=UPGRADES.find(u=>'upgrade:'+u.id===target)
  return seen===undefined&&!!definition&&screenUnlocked(state,'Upgrades')&&(definition.category==='Slots'||wheelCategoryUnlocked(state))&&upgradeVisible(state,definition)&&(!definition.requires||state.upgrades[definition.requires]>0)&&state.upgrades[definition.id]===0
 }
 return false
}
