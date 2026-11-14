import {slotCost,itemPriceFactor} from './fixtures/itemPricing'
import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,acceptSpin,settleSpin} from '../src/game/engine'
import {UPGRADE} from '../src/content/upgradeIds'
import {slotCalculationV6} from '../src/game/calculationV6'
import {calculateResourceRewards as retained} from '../src/game/resourceRewardsV2'
import {findTrace} from '../src/game/explanation'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {wheelPriceAt,slotPriceAt} from '../src/game/itemMath'
import {slotchaPrice} from '../src/game/slotchaPricing'
import {acceptSlotcha,generateSlotcha,settleSlotcha} from '../src/game/slotcha'
import {rerollSlotcha} from '../src/game/slotchaChoice'
import {SlotValueContext} from '../src/ui/slotValueDisplay'
import {SlotList} from '../src/ui/SlotList'
import {WheelView} from '../src/ui/WheelView'
import {amount,decimal} from '../src/game/numbers'
function state(){const s=freshState();s.guide.step=10;s.upgrades[UPGRADE.economicBoom]=2;s.upgrades[UPGRADE.spinningForSlots]=1;s.rotations=s.lifetimeRotations='100000';s.scraps=s.lifetimeScraps='100';s.slotcha.giftGranted=true;s.wheels[0].level=3;s.wheels[0].priceRevision='wheel-5';s.wheels[0].lastUpgradeCost='1100';for(const slot of s.slots){slot.definitionId='rotation';slot.baseValue='20'}return s}
describe('aligned values and revised prices',()=>{
 it('uses true Boom in new spins and retains accepted Play13 across reload and settlement',()=>{
  const s=state(),accepted=acceptSpin(s,1000,()=>.3),current=accepted.pending!
  expect(current.calculationVersion).toBe(20);expect(current.landings[0].value).toBe('70')
  expect(findTrace(current.rotations,t=>t.term==='resource.trueProduction')!.value).toBe('70')
  const old=structuredClone(current);old.calculationVersion=13;for(const landing of old.landings)delete landing.wheelBaseCriticalChance;delete old.feeds;delete old.muffins;delete old.scraps
  for(const l of old.landings){l.calculation=slotCalculationV6({id:l.slotId!,level:l.slotLevel,quality:l.slotQuality!,purity:l.slotPurity!},{effect:l.effect!,levelRule:l.levelRule},l.wheelLevel,l.wheelType!,old.upgrades,l.currency);l.value=l.calculation.value}
  Object.assign(old,retained(old.landings,old.comboUpgrades!,old.upgrades,old.comboRotations));accepted.pending=old
  const restored=decodeSave(encodeSave(accepted));expect(restored.pending).toEqual(old)
  const done=settleSpin(restored,4000);expect(done.rotations).toBe(amount(decimal(s.rotations).plus(old.rotations.value)));expect(settleSpin(done,999999)).toBe(done)
 })
 it('shows equal list/wheel values in each mode without changing save data',()=>{
  const s=state(),before=encodeSave(s)
  for(const [mode,expected] of [['base','20'],['effective','70']] as const){
   const html=renderToStaticMarkup(<SlotValueContext.Provider value={{mode,wheelId:'main'}}><SlotList state={s} selectedId={null} onSelect={()=>{}}/><WheelView wheel={s.wheels[0]} state={s} editor valueMode={mode} onToggleValues={()=>{}}/></SlotValueContext.Provider>)
   expect(html).toContain('+'+expected+' rotations');expect(html).toContain('>'+expected+'</text>');expect(html).toContain('Slot Values: '+(mode==='base'?'Base':'After Multipliers'))
  }
  expect(encodeSave(s)).toEqual(before)
 })
 it('uses target levels, new rating factor and minimum paid slot quotes',()=>{
  expect(itemPriceFactor(1,1)).toBe('1');expect(itemPriceFactor(4,9)).toBe('160');expect(itemPriceFactor(4,1)).toBe('16000')
  expect(slotPriceAt(1,'4',1,1)).toBe('4');expect(wheelPriceAt(0,'1',1,1)).toBe('400')
  const s=state();s.slots[0].baseValue='0.1';expect(slotCost(1,s.slots[0])).toEqual({pies:'1'})
 })
 it('prices new Slotcha purchases without rewriting an old unclaimed receipt',()=>{
  expect([0,1,2,3,4].map(n=>slotchaPrice(n))).toEqual([{free:true},{rotations:'1000'},{rotations:'1100'},{rotations:'1304'},{rotations:'1620'}])
  const s=state();s.slotcha={...s.slotcha,freeUsed:1,paidAttempts:2,accepted:3,settled:3,lastSlotId:'s5'}
  const fresh=acceptSlotcha(s,1000,()=>.3);expect(fresh.slotcha.pending).toMatchObject({version:8,paidRotations:'1304'})
  expect(decodeSave(encodeSave(fresh)).slotcha.pending).toEqual(fresh.slotcha.pending)
  const old={...generateSlotcha(4,1000,()=>.3),version:4 as const,attempt:0,paidScraps:'0'}
  s.slotcha={...s.slotcha,freeUsed:1,paidAttempts:3,accepted:4,pending:old};const offer=settleSlotcha(decodeSave(encodeSave(s)),16000)
  const rerolled=rerollSlotcha(offer,20000,()=>.3);expect(rerolled.slotcha.pending).toMatchObject({version:4,paidRotations:'1300',paidScraps:'1'})
  expect(decodeSave(encodeSave(rerolled)).slotcha.pending).toEqual(rerolled.slotcha.pending)
 })
})
