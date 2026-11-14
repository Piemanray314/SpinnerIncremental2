import {slotCost} from './fixtures/itemPricing'
import {pricingOracle} from './fixtures/pricingOracle'
import {afterEach,describe,expect,it,vi} from 'vitest'
import * as math from '../src/game/itemMath'
import {createIndividualPriceCache} from '../src/game/individualPrices'
import {quoteSlotLevels,quoteWheelLevels} from '../src/game/individualQuotes'
import {quotePurchase,consecutiveCosts,wheelCost,slotLevelQuote} from '../src/game/costs'
import {createSlot,createWheel} from '../src/game/entities'
import {freshState,transact} from '../src/game/engine'
import {amount,decimal,D} from '../src/game/numbers'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {createInventoryQuotes} from '../src/ui/inventoryQuotes'

afterEach(()=>vi.restoreAllMocks())
describe('individual price cache isolation',()=>{
 it('reuses prices across owners/level/balance changes and invalidates all actual slot price inputs',()=>{
  const cache=createIndividualPriceCache(),spy=vi.spyOn(math,'slotPriceAt'),slot=createSlot('cache','pie1')
  const first=cache.slot(7,slot)
  expect(cache.slot(7,{...slot,id:'other',name:'Other',level:99,tier:9,color:'blue'})).toBe(first)
  expect(spy).toHaveBeenCalledOnce()
  for(const change of [{baseValue:'3'},{quality:6},{purity:16}]){const changed={...slot,...change};expect(cache.slot(7,changed)).toBe(math.slotPriceAt(7,changed.baseValue,changed.quality,changed.purity))}
  expect(cache.slot(8,slot)).toBe(math.slotPriceAt(8,slot.baseValue,slot.quality,slot.purity))
 })
 it('keys wheel prices by base/rating/target level and safely evicts old entries',()=>{
  const cache=createIndividualPriceCache(2),wheel=createWheel('cache-wheel','pie-frame'),spy=vi.spyOn(math,'wheelPriceAt')
  const first=cache.wheel(3,wheel)
  expect(cache.wheel(3,{...wheel,name:'Other',level:99})).toBe(first);expect(spy).toHaveBeenCalledOnce()
  cache.wheel(4,wheel);cache.wheel(5,wheel);expect(cache.wheel(3,wheel)).toBe(first);expect(spy).toHaveBeenCalledTimes(4)
  for(const change of [{quality:2},{purity:3}]){const changed={...wheel,...change};expect(cache.wheel(3,changed)).toBe(math.wheelPriceAt(3,'1',changed.quality,changed.purity))}
 })
 it('does not share mutable price objects or cache generic discount-dependent prices across quotes',()=>{
  const a=slotCost(3) as {pies:string};a.pies='0';expect(slotCost(3).pies).toBe(math.slotPriceAt(3,'1',1,1))
  const w=wheelCost(2);w.rotations='0';expect(wheelCost(2).rotations).toBe(math.wheelPriceAt(2,'1',1,1))
  let discount=1;const price=vi.fn((level:number)=>({pies:String((level+1)*discount)}))
  const first=quotePurchase({pies:'1000'},0,10,'max',price);const calls=price.mock.calls.length
  discount=.5;const second=quotePurchase({pies:'1000'},0,10,'max',price)
  expect(first.costs.pies).toBe('55');expect(second.costs.pies).toBe('27.5');expect(price.mock.calls.length).toBeGreaterThan(calls)
 })
 it('retains canonical positive-price validation before caching any result',()=>{
  const cache=createIndividualPriceCache(),wheel=createWheel('invalid-price','pie-frame')
  vi.spyOn(math,'wheelPriceAt').mockReturnValue('0')
  expect(()=>cache.wheel(3,wheel)).toThrow(/zero prices/)
  vi.restoreAllMocks()
  expect(cache.wheel(3,wheel)).toBe(math.wheelPriceAt(3,'1',1,1))
 })
 it('reuses formula prices when a changed wallet invalidates the completed UI quote',()=>{
  const slot={...createSlot('wallet-cache','pie1'),baseValue:'7.123456789'},spy=vi.spyOn(math,'slotPriceAt')
  const first=quoteSlotLevels({pies:'1e100'},slot,100,'max'),calls=spy.mock.calls.length
  expect(first.count).toBe(99)
  const second=quoteSlotLevels({pies:'0'},slot,100,'max')
  expect(second.count).toBe(0);expect(spy.mock.calls.length).toBe(calls)
 })
})

describe('exact bounded quotes',()=>{
 it.each([
  {n:100,base:'1',q:1,p:1},
  {n:2000,base:'0.015',q:6,p:16},
  {n:8000,base:'1',q:1,p:1},
  {n:10000,base:'3.125',q:3,p:7},
 ])('matches full descending enumeration and affordability boundaries for $n slot prices',({n,base,q,p})=>{
  const slot={...createSlot('bound-slot','pie1'),baseValue:base,quality:q,purity:p,tier:100}
  const prices=Array.from({length:n},(_,i)=>({pies:math.slotPriceAt(i+1,base,q,p)}))
  const half=consecutiveCosts(1,Math.floor(n/2),level=>prices[level-1]).pies!
  const full=consecutiveCosts(1,n,level=>prices[level-1]).pies!
  const unit=decimal(10).pow(decimal(half).e-39)
  const oracle=pricingOracle(prices,1)
  for(const pies of ['0',full,half,amount(decimal(half).minus(unit)),amount(decimal(half).plus(unit))]){
   expect(quoteSlotLevels({pies},slot,n+1,'max',n)).toEqual(oracle({pies}))
  }
  expect(D.precision).toBe(40)
 },20000)
 it.each([{n:100,q:1,p:1},{n:10000,q:2,p:3}])('matches full enumeration for $n wheel prices, including one-unit funding boundaries',({n,q,p})=>{
  const wheel={...createWheel('bound-wheel','pie-frame'),quality:q,purity:p}
  const prices=Array.from({length:n},(_,i)=>({rotations:math.wheelPriceAt(i,'1',q,p)}))
  const half=consecutiveCosts(0,Math.floor(n/2),level=>prices[level]).rotations!,unit=decimal(10).pow(decimal(half).e-39)
  const oracle=pricingOracle(prices,0)
  for(const rotations of ['0','1e1000000000',half,amount(decimal(half).minus(unit)),amount(decimal(half).plus(unit))]){
   expect(quoteWheelLevels({rotations},wheel,'max',n)).toEqual(oracle({rotations}))
  }
 },20000)
 it('skips a provably inert tail but fully includes flat low-price ranges',()=>{
  const slot={...createSlot('tail','pie1'),baseValue:'1.543210987',quality:7,purity:11,tier:100}
  const spy=vi.spyOn(math,'slotPriceAt')
  expect(quoteSlotLevels({pies:'1e1000000'},slot,10001,'max',10000).count).toBe(10000)
  expect(spy.mock.calls.length).toBeLessThan(500)
  const flat={...slot,baseValue:'1e-100',quality:1,purity:1}
  expect(quoteSlotLevels({pies:'100'},flat,101,'max')).toMatchObject({count:100,costs:{pies:'100'}})
 })
 it('respects current caps, fixed purchase modes, prestige stops and numeric limits',()=>{
  const slot={...createSlot('limits','pie1'),tier:100},wheel=createWheel('limits-wheel','pie-frame'),wallet={pies:'1e1000000',rotations:'1e1000000'}
  expect(quoteSlotLevels(wallet,slot,10001,'max').count).toBe(100)
  expect(quoteWheelLevels(wallet,wheel,'max').count).toBe(100)
  for(const mode of [1,10,100] as const){expect(quoteSlotLevels(wallet,slot,10001,mode).count).toBe(mode);expect(quoteWheelLevels(wallet,wheel,mode).count).toBe(mode)}
  expect(slotLevelQuote(wallet,slot,'max').to).toBe(100)
  slot.level=100;expect(slotLevelQuote(wallet,slot,'max')).toMatchObject({count:0,capped:true})
  expect(quoteWheelLevels(wallet,{...wheel,level:1e9},'max')).toMatchObject({count:0,unavailable:'numeric'})
 })
 it('charges the displayed exact quote and retains current wheel receipts through save/reopen',()=>{
  const state=freshState();state.guide.step=10;state.rotations=state.lifetimeRotations=amount('1e1000000')
  const before=encodeSave(state),quote=createInventoryQuotes()(state,state.wheels[0],'wheel').max
  expect(quote.count).toBe(100)
  const bought=transact(state,{type:'upgrade-wheel',wheelId:state.wheels[0].id,mode:'max'})
  expect(bought.wheels[0].level).toBe(quote.to)
  expect(bought.rotations).toBe(amount(decimal(state.rotations).minus(quote.costs.rotations!)))
  expect(bought.wheels[0].lastUpgradeCost).toBe(math.wheelPriceAt(99,'1',1,1))
  expect(decodeSave(encodeSave(bought)).wheels[0]).toEqual(bought.wheels[0]);expect(encodeSave(state)).toEqual(before)
 })
})
