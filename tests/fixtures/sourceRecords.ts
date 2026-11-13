import {V15_UPGRADE_IDS} from '../../src/content/upgradeIds'
import type {StoredState} from '../../src/persistence/codec'
export function sourceRecords<T extends StoredState>(wire:T,ids:readonly string[]=V15_UPGRADE_IDS):T{
 for(const [id,level] of Object.entries(wire.upgrades))if(!ids.includes(id)&&level!==0)throw Error('Cannot discard purchased fixture upgrade')
 // Unpurchased current frames have no payment to reinterpret in historical fixtures.
 const {upgradeCatalog: omittedCatalog,wheelcha:omittedWheelcha,...source}=wire;void omittedCatalog;void omittedWheelcha
 return {...source,wheels:wire.wheels.map(w=>w.p===6&&w.l===0?{...w,p:5}:w),upgrades:Object.fromEntries(ids.map(id=>[id,(wire.upgrades as Record<string,number>)[id]])),upgradeSpending:Object.fromEntries(ids.map(id=>[id,(wire.upgradeSpending as Record<string,unknown>)[id]]))} as T
}
