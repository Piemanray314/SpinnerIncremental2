import {afterEach,describe,it,expect,vi} from 'vitest'
import * as trace from '../src/game/trace'
import {freshState} from '../src/game/engine'
import {createSlotValueCache} from '../src/ui/slotValueCache'
import {createInventoryQuotes} from '../src/ui/inventoryQuotes'
import {quotePurchase,slotLevelQuote,slotPrestigeQuote,canPrestigeSlot,wheelCost} from '../src/game/costs'
import {fitListTitles} from '../src/ui/fitListTitles'
import {UPGRADE} from '../src/content/upgradeIds'
import {encodeSave} from '../src/persistence/codec'

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
describe('inventory projection caches',()=>{
  it('reuses numeric slot values across notification/balance snapshots and invalidates economic inputs',()=>{
    const state=freshState(),before=encodeSave(state),read=createSlotValueCache(),spy=vi.spyOn(trace,'slotCalculation')
    expect(read(state,'effective')('s1')).toBe('1')
    const seen=structuredClone(state);seen.notifications.inventorySlots=[];seen.pies='100'
    expect(read(seen,'effective')('s1')).toBe('1');expect(spy).toHaveBeenCalledOnce()
    seen.slots[0].level=2;expect(read(seen,'effective')('s1')).toBe(trace.slotValue(seen,'s1','main'))
    const calls=spy.mock.calls.length
    seen.upgrades[UPGRADE.tastyPies]=5;expect(read(seen,'effective')('s1')).not.toBe('2');expect(spy.mock.calls.length).toBe(calls+1)
    expect(read(seen,'base')('s1')).toBe('2')
    seen.wheels[0].level=3;expect(read(seen,'effective')('s1')).toBe(trace.slotValue(seen,'s1','main'))
    expect(read(seen,'base')('s1')).toBe('2')
    expect(encodeSave(state)).toEqual(before)
  })
  it('never returns a cached value for a removed slot or missing wheel',()=>{
    const state=freshState(),read=createSlotValueCache();read(state,'effective')('s1')
    const missing=structuredClone(state);missing.slots=missing.slots.filter(slot=>slot.id!=='s1')
    expect(()=>read(missing,'effective')('s1')).toThrow('Select an owned slot')
    expect(()=>read(state,'effective')('s1','missing')).toThrow('Select an owned wheel')
  })
  it('matches canonical calculations after base, quality, purity, definition or wheel changes',()=>{
    const state=freshState(),read=createSlotValueCache()
    read(state,'effective')('s1')
    for(const changes of [{baseValue:'3'},{quality:4},{purity:7},{definitionId:'rotation',baseValue:'0.1'}]){
      const next=structuredClone(state);Object.assign(next.slots[0],changes)
      expect(read(next,'effective')('s1')).toBe(trace.slotValue(next,'s1','main'))
      expect(read(next,'base')('s1')).toBe(trace.slotValue({...next,upgrades:Object.fromEntries(Object.keys(next.upgrades).map(key=>[key,0])) as typeof next.upgrades},'s1'))
    }
    const unmounted=structuredClone(state);unmounted.wheels[0].slots[0]=null;unmounted.inventory.push('s1');unmounted.wheels[0].level=4
    expect(read(unmounted,'effective')('s1')).toBe(trace.slotValue(unmounted,'s1'))
    expect(read(unmounted,'effective','main')('s1')).toBe(trace.slotValue(unmounted,'s1','main'))
  })
  it('shares exact quotes across reselects and cloned snapshots but invalidates prices, caps and wallet',()=>{
    const state=freshState(),read=createInventoryQuotes(),slot=state.slots[0],first=read(state,slot,'slot')
    expect(read(structuredClone(state),{...slot,name:'Renamed'},'slot')).toBe(first)
    for(const changes of [{pies:'1000'},{rotations:'10000'}])expect(read({...state,...changes},slot,'slot')).not.toBe(first)
    for(const changes of [{level:2},{quality:2},{purity:2},{tier:2},{baseValue:'3'}]){
      const changed={...slot,...changes},quote=read(state,changed,'slot')
      expect(quote).not.toBe(first)
      expect(quote.one).toEqual(canPrestigeSlot(changed)?slotPrestigeQuote(state,changed):slotLevelQuote(state,changed,1))
      expect(quote.max).toEqual(slotLevelQuote(state,changed,'max'))
    }
    const wheelState={...state,rotations:'1000000'},wheel=state.wheels[0],quote=read(wheelState,wheel,'wheel')
    expect(quote.max.count).toBeGreaterThan(0)
    expect(quote.max).toEqual(quotePurchase(wheelState,wheel.level,Number.MAX_SAFE_INTEGER,'max',level=>wheelCost(level,wheel),{monotone:true}))
    expect(read(structuredClone(wheelState),{...wheel,name:'Other'},'wheel')).toBe(quote)
  })
  it('calculates each pure level price once while retaining exact cumulative pricing',()=>{
    const price=vi.fn((level:number)=>({pies:String(level+1)}))
    expect(quotePurchase({pies:'55'},0,20,'max',price)).toMatchObject({count:10,to:10,costs:{pies:'55'}})
    expect(new Set(price.mock.calls.map(([level])=>level)).size).toBe(price.mock.calls.length)
  })
})

it('fits only visible fixed-height rows plus a buffer, and handles newly scrolled titles',()=>{
  const titles=Array.from({length:122},()=>{
    const properties=new Map<string,string>()
    return {textContent:'A title',clientWidth:200,clientHeight:60,scrollHeight:30,scrollWidth:80,closest:()=>({height:'128px',marginBottom:'8px'}),
      style:{getPropertyValue:(key:string)=>properties.get(key)??'',setProperty:(key:string,value:string)=>properties.set(key,value),removeProperty:(key:string)=>properties.delete(key)},properties}
  })
  const list={clientHeight:272,scrollTop:0,paddingTop:'0',classList:{contains:()=>false},querySelectorAll:()=>titles}
  let measure=()=>{}
  vi.stubGlobal('getComputedStyle',(node:unknown)=>(node as {height?:string}).height?node:node===list?list:{getPropertyValue:()=> '25px',fontFamily:'Arial',fontWeight:'700',letterSpacing:'normal'})
  const stop=fitListTitles(list as unknown as HTMLElement,callback=>{measure=callback;return()=>{}})
  measure();expect(titles.filter(title=>title.properties.size)).toHaveLength(3)
  list.scrollTop=136*20;measure();expect(titles.slice(19,23).every(title=>title.properties.size)).toBe(true)
  expect(titles[100].properties.size).toBe(0)
  stop();expect(titles.every(title=>title.properties.size===0)).toBe(true)
})
