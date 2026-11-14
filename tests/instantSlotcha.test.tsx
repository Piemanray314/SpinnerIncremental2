import {describe,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory} from 'fake-indexeddb'
import {freshState} from '../src/game/engine'
import {acceptSlotcha,acceptInstantSlotcha,settleSlotcha,createRolledSlot} from '../src/game/slotcha'
import {claimSlotcha,rerollSlotcha} from '../src/game/slotchaChoice'
import {UPGRADE} from '../src/content/upgradeIds'
import {GameController} from '../src/runtime/controller'
import {SaveRepository} from '../src/persistence/repository'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {Slotcha} from '../src/ui/Slotcha'
import type {View} from '../src/runtime/controller'
function ready(){const s=freshState();s.guide.step=17;s.prestige.feeds=3;s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.giftGranted=true;s.rotations=s.lifetimeRotations='1e+30';s.scraps=s.lifetimeScraps='1000';return s}
function random(){let n=0;return vi.fn(()=>[.1,.4,.7,.2,.9,.3,.6,.5,.8][n++%9])}
describe('milestone-three Instant Slotcha',()=>{
 it('uses exactly the normal draws, prices and receipts for free and paid rolls, creating an offer in one revision',()=>{let s=ready();s.upgrades[UPGRADE.highQuality]=5;s.upgrades[UPGRADE.pristine]=4;s.upgrades[UPGRADE.qualityCheck]=2;s.upgrades[UPGRADE.cleansing]=3;s.upgrades[UPGRADE.rngManipulation]=20;s.upgrades[UPGRADE.lemonMuffin]=10;s.upgrades[UPGRADE.fairnessMuffin]=1;s.upgrades[UPGRADE.bargain]=2;for(let i=0;i<3;i++){const before=structuredClone(s),a=random(),b=random(),normal=settleSlotcha(acceptSlotcha(s,1000+i,a),16000),instant=acceptInstantSlotcha(s,1000+i,b);expect(a.mock.calls).toEqual(b.mock.calls);expect(instant).toEqual({...normal,revision:s.revision+1,slotcha:{...normal.slotcha,instant:true}});expect(instant.slotcha.pending).toBeNull();expect(instant.slotcha.offer).not.toBeNull();expect(s).toEqual(before);expect(decodeSave(encodeSave(instant))).toEqual(instant);s=claimSlotcha(instant,1000+i)}expect(s.slotcha).toMatchObject({freeUsed:1,paidAttempts:2,settled:3})})
 it('requires three feeds even for a free roll or local cooldown bypass, and keeps all normal guards',()=>{for(const feeds of [0,1,2]){const s=ready();s.prestige.feeds=feeds;const draw=random();expect(()=>acceptInstantSlotcha(s,1000,draw,{devLocal:true})).toThrow('three feeds');expect(draw).not.toHaveBeenCalled()}const s=ready(),draw=random(),pending=acceptSlotcha(s,1000,draw),offer=acceptInstantSlotcha(s,1000,draw);expect(()=>acceptInstantSlotcha(pending,1000,draw)).toThrow('already running');expect(()=>acceptInstantSlotcha(offer,1000,draw)).toThrow('Claim or reroll');s.slotcha.freeUsed=s.slotcha.accepted=s.slotcha.settled=1;s.slotcha.lastSlotId='s1';s.rotations='0';expect(()=>acceptInstantSlotcha(s,1000,draw)).toThrow('cannot afford')})
 it('reopens directly into the same offered values, claims once and keeps instant rerolls immediate',async()=>{const first=acceptInstantSlotcha(ready(),1000,random()),repo=new SaveRepository(new IDBFactory(),'instant-slotcha-reopen');try{await repo.save(first,null);const loaded=await repo.load();expect(loaded).toEqual({kind:'ready',state:first});const roll=decodeSave(encodeSave(first)).slotcha.offer!;expect(createRolledSlot('preview',roll)).toEqual(createRolledSlot('preview',first.slotcha.offer!));const rerolled=rerollSlotcha(first,1001,random());expect(rerolled.slotcha.offer).not.toBeNull();expect(rerolled.slotcha.pending).toBeNull();expect(rerolled.slotcha.instant).toBe(true);expect(settleSlotcha(rerolled,15999)).toBe(rerolled);const claimed=claimSlotcha(first,1001);expect(claimed.slots).toHaveLength(first.slots.length+1);expect(()=>claimSlotcha(claimed,1002)).toThrow()}finally{repo.close()}})
 it('publishes an instant result only after storage succeeds and never double-charges adjacent clicks',async()=>{const repo=new SaveRepository(new IDBFactory(),'instant-slotcha-runtime');await repo.save(ready(),null);const draw=random(),game=new GameController(repo,{mono:()=>0,wall:()=>1000},draw);try{await game.activate();const save=vi.spyOn(repo,'save').mockRejectedValueOnce(Error('fixture storage failure'));await game.rollSlot(true);expect(game.getSnapshot()).toMatchObject({mode:'error',state:{slotcha:{accepted:0,offer:null}}});expect((await repo.load())).toMatchObject({kind:'ready',state:{slotcha:{accepted:0,offer:null}}});save.mockRestore();await game.activate();await Promise.all([game.rollSlot(true),game.rollSlot(true)]);expect(game.getSnapshot()).toMatchObject({mode:'active',state:{slotcha:{accepted:1,pending:null,offer:expect.any(Object)}}});const count=draw.mock.calls.length;await game.rollSlot(true);expect(draw).toHaveBeenCalledTimes(count);expect(game.getSnapshot().state!.slotcha.accepted).toBe(1)}finally{await game.release();repo.close()}})
 it('disables ordinary Purchase and Reroll while their real controller save is in flight',async()=>{
  for(const offer of [false,true]){
   const repo=new SaveRepository(new IDBFactory(),'busy-acquisition-'+offer),state=offer?acceptInstantSlotcha(ready(),1000,random()):ready()
   await repo.save(state,null);const game=new GameController(repo,{mono:()=>0,wall:()=>1000},random());await game.activate()
   let resume!:()=>void;const held=new Promise<void>(resolve=>{resume=resolve}),save=repo.save.bind(repo)
   const spy=vi.spyOn(repo,'save').mockImplementation(async(next,revision)=>{await held;return save(next,revision)})
   const pending=offer?game.chooseSlot('reroll'):game.rollSlot()
   expect(game.getSnapshot().busy).toBe(true)
   const html=renderToStaticMarkup(<Slotcha view={game.getSnapshot()} elapsed={()=>0} rollSlot={()=>{}} chooseSlot={()=>{}} reduced/>)
   expect(html).toMatch(offer?/<button disabled=""[^>]*>Reroll\?/:/class="slotcha-purchase" disabled=""/)
   resume();await pending;spy.mockRestore();await game.release();repo.close()
  }
 })
 it('shows the smaller purchase alternative only from milestone three, hides it on the result, and reveals all four values',()=>{const s=ready(),view={state:s,mode:'active',busy:false} as View,render=()=>renderToStaticMarkup(<Slotcha view={view} elapsed={()=>0} rollSlot={()=>{}} instantRollSlot={()=>{}} reduced chooseSlot={()=>{}}/>);s.prestige.feeds=2;expect(render()).not.toContain('Instant Roll');s.prestige.feeds=3;expect(render()).toContain('class="slotcha-instant"');view.state=acceptInstantSlotcha(s,1000,random());const html=render();expect(html).not.toContain('Instant Roll');expect(html).toContain('>Claim</button>');for(let i=0;i<4;i++)expect(html).not.toContain('data-testid="slotcha-result-'+i+'">—');expect(html).toContain('Previous Wheel Result')})
})
