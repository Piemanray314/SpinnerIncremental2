import {describe,it,expect} from 'vitest'
import {freshState} from '../src/game/engine'
import {createSlot} from '../src/game/entities'
import {slotCalculation} from '../src/game/trace'
import {findTrace} from '../src/game/explanation'
import {UPGRADE} from '../src/content/upgradeIds'
describe('Economic Boom additive levels',()=>{
 it.each(['1','1.2','1.4','1.6','1.8','2'])('uses the linear factor%s for its level',(factor)=>{
  const level=['1','1.2','1.4','1.6','1.8','2'].indexOf(factor),s=freshState();s.upgrades[UPGRADE.economicBoom]=level
  expect(slotCalculation(s.slots[0],0,s.upgrades).value).toBe(factor)
  const nonPie=slotCalculation(createSlot('r','rotation'),0,s.upgrades)
  expect(findTrace(nonPie,t=>t.term==='slot.economicScale')!.value).toBe(factor)
  expect(findTrace(nonPie,t=>t.term==='slot.otherScales')).toBeDefined()
 })
})
