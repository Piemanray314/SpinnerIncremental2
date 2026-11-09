import {describe,it,expect} from 'vitest'
import {rollSlotNameAdjectives,namedSlotName} from '../src/game/slotNames'
import {SLOT_EXTRA_WORDS,SLOT_RARE_WORDS} from '../src/content/slotNames'
import {freshState} from '../src/game/engine'
import {acceptSlotcha,createRolledSlot,settleSlotcha,generateMuffinSlotcha} from '../src/game/slotcha'
import {claimSlotcha,rerollSlotcha} from '../src/game/slotchaChoice'
import {UPGRADE} from '../src/content/upgradeIds'
import {encodeSave,decodeArchivedSave as decodeSave} from '../src/persistence/codec'
const samples=(values:number[])=>{let i=0;return()=>{if(i>=values.length)throw Error('Unexpected random draw');return values[i++]}}
const ready=()=>{const s=freshState();s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.giftGranted=true;s.scraps='10';s.lifetimeScraps='10';s.prestige.earned.scraps='10';return s}
describe('independent slot adjective rolls',()=>{
 it('uses exact exclusive probability boundaries and independent gates',()=>{
  expect(rollSlotNameAdjectives(samples([.2,.15,.0001,.0001]))).toEqual({slowo:false,base:false,extra:null,rare:null})
  expect(rollSlotNameAdjectives(samples([.199999,.149999,.00009999,.0001,0,.999999]))).toEqual({slowo:false,base:true,extra:0,rare:4})
  expect(rollSlotNameAdjectives(samples([.9,0,.9,.0001,.999999]))).toEqual({slowo:false,base:false,extra:44,rare:null})
  expect(rollSlotNameAdjectives(samples([.9,.9,0,.0001,0]))).toEqual({slowo:false,base:false,extra:null,rare:0})
  for(const bad of [-1,1,NaN,Infinity])expect(()=>rollSlotNameAdjectives(()=>bad)).toThrow()
 })
 it('rolls Slowo independently at exactly 0.01% and preserves older v8 rolls',()=>{
  expect(rollSlotNameAdjectives(samples([.9,.9,.9,.00009999]))).toEqual({base:false,extra:null,rare:null,slowo:true})
  expect(namedSlotName(1,1,'1','red',0,'pies',{base:false,extra:null,rare:null,slowo:true})).toBe('Useless Wild Pie Slowo')
  const pending=acceptSlotcha(ready(),0,()=>.9),wire=encodeSave(pending)
  delete wire.slotcha.pending!.y
  const old=decodeSave(wire)
  expect(createRolledSlot('s99',old.slotcha.pending!).name.endsWith(' Slot')).toBe(true)
  expect(decodeSave(encodeSave(old))).toEqual(old)
  for(const y of [null,1,'true']){const bad=structuredClone(wire) as unknown as {slotcha:{pending:{y:unknown}}};bad.slotcha.pending.y=y;expect(()=>decodeSave(bad)).toThrow()}
 })
 it('maps every digit and inserts both pools in the requested order',()=>{
  const bases=['0.5','2.9','0.1','1.2','0.2','1.4','0.3','1.6','0.4','1.8']
  const words=['Silly','Short','Sussy','Splendid','Slimy','Sigma','Stinky','Sound','Scary','Slick']
  bases.forEach((b,i)=>expect(namedSlotName(1,1,b,'red',0,'pies',{base:true,extra:0,rare:0})).toBe(`Useless ${words[i]} Altruistic キモ可愛い Wild Pie Slot`))
  expect(namedSlotName(1,1,'1','red',0,'pies',{base:false,extra:null,rare:null})).toBe('Useless Wild Pie Slot')
  expect(SLOT_EXTRA_WORDS).toHaveLength(45);expect(SLOT_RARE_WORDS).toHaveLength(5)
  SLOT_EXTRA_WORDS.forEach((word,extra)=>expect(namedSlotName(1,1,'1','red',0,'pies',{base:false,extra,rare:null})).toBe(`Useless ${word} Wild Pie Slot`))
  SLOT_RARE_WORDS.forEach((word,rare)=>expect(namedSlotName(1,1,'1','red',0,'pies',{base:false,extra:null,rare})).toBe(`Useless ${word} Wild Pie Slot`))
 })
 it('freezes choices through pending, offer, reload, reroll and claim',()=>{
  const pending=acceptSlotcha(ready(),0,()=>0),name=createRolledSlot('s99',pending.slotcha.pending!).name
  expect(name).toBe('Useless Sussy Altruistic キモ可愛い Wild Pie Slowo')
  const wire=encodeSave(pending);expect(wire.slotcha.pending).toMatchObject({v:8,n:[true,0,0],y:true})
  expect(decodeSave(wire)).toEqual(pending)
  const offered=settleSlotcha(decodeSave(wire),16000)
  expect(createRolledSlot('s99',decodeSave(encodeSave(offered)).slotcha.offer!).name).toBe(name)
  const claimed=claimSlotcha(decodeSave(encodeSave(offered)),17000)
  expect(claimed.slots.at(-1)!.name).toBe(name)
  expect(decodeSave(encodeSave(claimed))).toEqual(claimed)
  const rerolled=rerollSlotcha(offered,17000,()=>.9)
  expect(rerolled.slotcha.pending).toMatchObject({version:8,adjectives:{base:false,extra:null,rare:null},attempt:1})
  expect(decodeSave(encodeSave(rerolled))).toEqual(rerolled)
  for(const n of [[true,45,null],[true,null,5],[true,-1,null],[true,1.5,null],['yes',null,null],null]){
   const bad=structuredClone(wire) as unknown as {slotcha:{pending:{n:unknown}}};bad.slotcha.pending.n=n
   expect(()=>decodeSave(bad)).toThrow()
  }
 })
 it('preserves old accepted names and rewards apart from the new free cooldown',()=>{
  const s=ready(),legacy=generateMuffinSlotcha(1,0,()=>0,s.upgrades,0)
  const current=acceptSlotcha(s,0,()=>0).slotcha.pending!
  expect(current.cooldownMs).toBe(0);expect(legacy.cooldownMs).toBe(60000)
  expect({...current,version:7,adjectives:undefined}).toEqual({...legacy,cooldownMs:0,adjectives:undefined})
  s.slotcha.accepted=1;s.slotcha.freeUsed=1;s.slotcha.pending=legacy
  const reopened=decodeSave(encodeSave(s))
  expect(createRolledSlot('s99',reopened.slotcha.pending!).name).toBe('Useless Sussy Wild Pie Slot')
  expect(claimSlotcha(settleSlotcha(reopened,16000),17000).slots.at(-1)!.name).toBe('Useless Sussy Wild Pie Slot')
 })
})
