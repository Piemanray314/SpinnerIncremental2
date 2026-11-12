import {describe,it,expect,vi} from 'vitest'
import {IDBFactory} from 'fake-indexeddb'
import {freshState,acceptSpin,transact} from '../src/game/engine'
import {acceptSlotcha,settleSlotcha} from '../src/game/slotcha'
import {claimSlotcha,claimAndScrapSlotcha,rerollSlotcha} from '../src/game/slotchaChoice'
import type {SlotchaScrapRequest} from '../src/game/slotchaChoice'
import {UPGRADE} from '../src/content/upgradeIds'
import {createSlot} from '../src/game/entities'
import {decodeSave,encodeSave} from '../src/persistence/codec'
import {SaveRepository} from '../src/persistence/repository'
import {GameController} from '../src/runtime/controller'

function offered(){const s=freshState();s.guide.step=12;s.slotcha.giftGranted=true;s.upgrades[UPGRADE.spinningForSlots]=1;s.upgrades[UPGRADE.slottingForScraps]=1;s.upgrades[UPGRADE.blueberryMuffin]=2;s.scraps=s.lifetimeScraps='100';s.rotations=s.lifetimeRotations='100000';return settleSlotcha(acceptSlotcha(s,1000,()=>.99),16000)}
function request(s:ReturnType<typeof offered>,confirmedCount?:number):SlotchaScrapRequest{const offer=s.slotcha.offer!;return{offerId:offer.id,attempt:'attempt' in offer?offer.attempt:0,startedAt:offer.startedAt,confirmedCount}}

describe('atomic Slotcha claim and scrap',()=>{
 it('matches ordinary claim plus scrap with one revision, a single salvage credit and no leftover item or notices',()=>{
  const s=offered(),before=structuredClone(s),claimed=claimSlotcha(s,20000),ordinary=transact(claimed,{type:'scrap',kind:'slot',id:claimed.slotcha.lastSlotId!,confirmedCount:6})
  const next=claimAndScrapSlotcha(s,20000,request(s,6))
  expect(next).toEqual({...ordinary,revision:s.revision+1});expect(next.slots).toEqual(s.slots);expect(next.inventory).toEqual(s.inventory)
  expect(next.scraps).toBe('107');expect(next.lifetimeScraps).toBe('107');expect(next.prestige.earned.scraps).toBe('7')
  expect(next.nextSlot).toBe(s.nextSlot+1);expect(next.slotcha).toMatchObject({offer:null,settled:1,lastSlotId:'s6'})
  expect(next.notifications.inventorySlots).not.toContain('s6');expect(next.notifications.buildSlots).not.toContain('s6')
  expect(decodeSave(encodeSave(next))).toEqual(next);expect(s).toEqual(before)
  expect(()=>claimAndScrapSlotcha(next,20001,request(s,6))).toThrow()
 })
 it('requires confirmation when enabled and rejects changed counts or a different reroll without changing the offer',()=>{
  const s=offered(),before=structuredClone(s)
  expect(()=>claimAndScrapSlotcha(s,20000,request(s))).toThrow('Confirm before scrapping')
  expect(()=>claimAndScrapSlotcha(s,20000,request(s,5))).toThrow('Confirm before scrapping')
  const changed=structuredClone(s);changed.slots.push(createSlot('s6','pie1'));changed.inventory.push('s6');changed.nextSlot=7
  expect(()=>claimAndScrapSlotcha(changed,20000,request(s,6))).toThrow('collection changed')
  const rerolled=settleSlotcha(rerollSlotcha(s,20000,()=>.3),16000)
  expect(()=>claimAndScrapSlotcha(rerolled,40000,request(s,6))).toThrow('slot roll changed')
  expect(s).toEqual(before)
 })
 it('scraps directly with confirmation disabled, retains frozen cooldowns, and leaves accepted Play untouched',()=>{
  const s=offered();s.confirmScrapping=false;s.slotcha.offer!.cooldownMs=60000
  const pending=acceptSpin(s,17000,()=>.3),next=claimAndScrapSlotcha(pending,20000,request(pending))
  expect(next.slotcha.readyAt).toBe(80000);expect(next.pending).toEqual(pending.pending);expect(next.scraps).toBe('107')
  expect(decodeSave(encodeSave(next))).toEqual(next)
 })
 it('does not scrap the only Resource slot even with confirmation disabled',()=>{
  const s=offered();s.confirmScrapping=false;s.slots=[];s.inventory=[];s.wheels[0].slots.fill(null)
  const before=structuredClone(s)
  expect(()=>claimAndScrapSlotcha(s,20000,request(s))).toThrow('Keep at least one Resource slot')
  expect(s).toEqual(before)
 })
 it('preserves the offered result after failed storage, then commits once across duplicate clicks and reopening',async()=>{
  class FailingRepository extends SaveRepository{fail=false;override async save(...args:Parameters<SaveRepository['save']>){if(this.fail)throw Error('Disk fixture');return super.save(...args)}}
  const repo=new FailingRepository(new IDBFactory(),'slotcha-scrap'),state=offered(),random=vi.fn(()=>.3)
  state.confirmScrapping=false;await repo.save(state,null)
  try{
   const game=new GameController(repo,{mono:()=>0,wall:()=>20000},random);await game.activate();repo.fail=true
   expect(await game.chooseSlot('scrap',request(state))).toBeUndefined();expect(game.getSnapshot()).toMatchObject({mode:'error',feedback:{kind:'storage'},state:{scraps:'100',slotcha:{offer:{id:1}}}})
   repo.fail=false;const retry=new GameController(repo,{mono:()=>0,wall:()=>20000},random);await retry.activate()
   await Promise.all([retry.chooseSlot('scrap',request(state)),retry.chooseSlot('scrap',request(state))])
   const saved=await repo.load();expect(saved).toMatchObject({kind:'ready',state:{scraps:'107',slotcha:{offer:null,settled:1}}})
   const after=retry.getSnapshot().state!;expect(after.slots).toHaveLength(5);expect(random).not.toHaveBeenCalled()
   const reopened=new GameController(repo,{mono:()=>0,wall:()=>20000},random);await reopened.activate();await reopened.chooseSlot('scrap',request(state))
   expect(reopened.getSnapshot().state?.scraps).toBe('107')
  }finally{repo.close()}
 })
})
