import {freshWheelcha} from './wheelchaTypes'
import {STARTER} from '../content/catalog'
import type {StarterRecipe} from '../content/catalog'
import {freshUpgrades} from '../content/upgrades'
import {freshSpending} from './spending'
import {freshNotifications} from './notifications'
import {freshSlotcha} from './slotchaTypes'
import {createSlot,createWheel} from './entities'
import {ConfigurationError,RuleRejection} from './errors'
import {SAVE_LIMITS} from './limits'
import type {GameState} from './types'
export type RunState=Pick<GameState,'pies'|'rotations'|'scraps'|'slots'|'wheels'|'inventory'|'loadout'|'upgrades'|'upgradeSpending'|'wheelcha'|'slotcha'|'notifications'|'automatic'|'pending'|'last'|'nextSlot'>
// Starting recipes describe a run only. Permanent/account/settings state is
// retained by the caller; future challenge starting builds use the same seam.
export function freshRun(options:{slotStart?:number;wheelSuffix?:string;recipe?:StarterRecipe}={}):RunState{
 const recipe=options.recipe??STARTER,suffix=options.wheelSuffix??''
 if(options.slotStart!==undefined&&(!Number.isSafeInteger(options.slotStart)||options.slotStart<1||options.slotStart+recipe.slots.length>SAVE_LIMITS.nextSlot))throw new RuleRejection('The slot ID limit has been reached.')
 let nextSlot=options.slotStart??recipe.nextSlot
 const ids=new Map(recipe.slots.map(([id],index)=>[id,options.slotStart===undefined?id:'s'+(options.slotStart+index)]))
 if(options.slotStart!==undefined)nextSlot+=recipe.slots.length
 const slotId=(id:string)=>{const mapped=ids.get(id);if(!mapped)throw new ConfigurationError('CATALOG_REFERENCE','Missing starting slot.');return mapped}
 return {pies:'0',rotations:'0',scraps:'0',
  slots:recipe.slots.map(([id,definition])=>({...createSlot(slotId(id),definition),scrapProtected:true})),
  wheels:recipe.wheels.map(wheel=>({...createWheel(wheel.id+suffix,wheel.definitionId),scrapProtected:true,slots:wheel.slots.map(id=>id===null?null:slotId(id))})),
  inventory:recipe.inventory.map(slotId),loadout:{mainWheelId:recipe.mainWheelId+suffix,supportWheelIds:recipe.supportWheelIds.map(id=>id+suffix)},
  upgrades:freshUpgrades(),upgradeSpending:freshSpending(),wheelcha:freshWheelcha(),slotcha:freshSlotcha(),notifications:freshNotifications(),automatic:false,pending:null,last:null,nextSlot}
}
