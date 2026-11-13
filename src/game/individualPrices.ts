import {slotPriceAt} from './itemMath'
import {currentWheelPrice} from './wheelPrices'
import {wheelDefinition} from './entities'
import type {SlotInstance,WheelInstance} from './types'
import type {Amount} from './numbers'
import {validatePrice} from './prices'

// Only current individual slot/wheel formulas belong here. Global upgrades,
// discounts and historical payment readers must not use this persistent cache.
export function createIndividualPriceCache(capacity=8192){
  const values=new Map<string,Amount>()
  const read=(key:string,currency:'pies'|'rotations',calculate:()=>Amount)=>{
    const previous=values.get(key)
    if(previous!==undefined)return previous
    const value=calculate()
    validatePrice({[currency]:value})
    if(values.size>=capacity)values.delete(values.keys().next().value!)
    values.set(key,value)
    return value
  }
  return {
    slot:(level:number,slot?:SlotInstance)=>read(JSON.stringify(['slot',level,slot?.baseValue??'1',slot?.quality??1,slot?.purity??1]),'pies',()=>slotPriceAt(level,slot?.baseValue??'1',slot?.quality??1,slot?.purity??1)),
    wheel:(level:number,wheel?:WheelInstance)=>{
      const base=wheel?wheelDefinition(wheel).baseValue:'1'
      return read(JSON.stringify(['wheel',level,base,wheel?.quality??1,wheel?.purity??1,!!wheel?.wheelcha]),'rotations',()=>currentWheelPrice(level,wheel))
    },
  }
}
export const individualPrices=createIndividualPriceCache()
