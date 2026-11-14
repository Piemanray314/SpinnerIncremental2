import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory} from 'fake-indexeddb'
import {freshState,acceptSpin,transact} from '../src/game/engine'
import {autoBuy,feedProgress} from '../src/game/feed'
import {createSlot,slotCapacity} from '../src/game/entities'
import {UPGRADE} from '../src/content/upgradeIds'
import {freshSlotchaFilter} from '../src/game/automationSettings'
import {matchesSlotchaFilter} from '../src/game/slotchaAutomation'
import {GameController} from '../src/runtime/controller'
import {SaveRepository} from '../src/persistence/repository'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {Automation} from '../src/ui/Automation'
import {readStore,writeStore} from './fixtures/indexedDatabase'
function ready(){const s=freshState(1000);s.guide.step=17;s.prestige.feeds=10;s.slotcha.giftGranted=true;s.upgrades[UPGRADE.spinningForSlots]=s.upgrades[UPGRADE.infiniteEnergyGlitch]=1;return s}
describe('Slotcha ranges and master automation pause',()=>{
 it('matches inclusive minimum/maximum boundaries using exact amounts and disabled filters stay independent',()=>{
  const slot={...createSlot('preview','pie1'),quality:3,purity:4,baseValue:'1.25'},f=freshSlotchaFilter(),capacity=slotCapacity(slot)
  f.capacity={enabled:true,minimum:capacity,maximum:capacity};f.quality={enabled:true,minimum:3,maximum:3};f.purity={enabled:true,minimum:4,maximum:4};f.baseValue={enabled:true,minimum:'1.25',maximum:'1.25'};expect(matchesSlotchaFilter(slot,f)).toBe(true)
  for(const key of ['capacity','quality','purity'] as const){const upper=freshSlotchaFilter();upper[key]={enabled:true,minimum:1,maximum:(key==='capacity'?capacity:slot[key])-1};expect(matchesSlotchaFilter(slot,upper)).toBe(false);upper[key].enabled=false;expect(matchesSlotchaFilter(slot,upper)).toBe(true)}
  f.baseValue.maximum='1.249999999999999999999999999999999999999';expect(matchesSlotchaFilter(slot,f)).toBe(false);f.baseValue.enabled=false;expect(matchesSlotchaFilter(slot,f)).toBe(true)
 })
 it('validates inverted ranges and preserves every setting when pausing, saving, resuming or feeding',()=>{
  let s=ready();const f=freshSlotchaFilter();f.capacity={enabled:true,minimum:2,maximum:5};f.baseValue={enabled:true,minimum:'.1',maximum:'2'};f.baseValue.minimum='0.1'
  s=transact(s,{type:'slotcha-filter',value:f});s.prestige.automation.levels[0]=true;s.prestige.automation.slotcha=s.prestige.automation.feed=true;s.prestige.automation.upgrades.pies=true;s.automatic=true
  const before=structuredClone(s),paused=transact(s,{type:'automation-enabled',enabled:false});expect(paused.prestige.automation).toEqual({...before.prestige.automation,enabled:false});expect(paused.automatic).toBe(true);expect(autoBuy(paused,2000,()=>{throw Error('Paused automation drew RNG')})).toBe(paused);expect(decodeSave(encodeSave(paused))).toEqual(paused)
  const resumed=transact(paused,{type:'automation-enabled',enabled:true});expect(resumed.prestige.automation).toEqual(before.prestige.automation);expect(transact(resumed,{type:'automation-enabled',enabled:true})).toBe(resumed)
  const bad=structuredClone(f);bad.capacity.maximum=1;expect(()=>transact(s,{type:'slotcha-filter',value:bad})).toThrow('valid Slotcha');bad.capacity.maximum=5;bad.baseValue.maximum='0.09';expect(()=>transact(s,{type:'slotcha-filter',value:bad})).toThrow('valid Slotcha')
  paused.prestige.earned={pies:'1e+30',rotations:'1e+30',scraps:'1e+30',muffins:'0'};paused.lifetimePies=paused.lifetimeRotations=paused.lifetimeScraps='1e+30';expect(feedProgress(paused,1000,()=>.5).prestige.automation).toEqual(paused.prestige.automation)
  const html=renderToStaticMarkup(<Automation state={paused} disabled={false} action={()=>{}}/>);expect(html.indexOf('All Automation Toggle')).toBeLessThan(html.indexOf('Autobuyer'));expect(html).not.toContain('Numeric filters mean');expect(html.match(/class="automation-criterion"/g)).toHaveLength(5);for(const key of ['capacity','purity','quality','base value']){expect(html).toContain('Minimum '+key);expect(html).toContain('Maximum '+key)}
 })
 it('stops future automatic spins, preserves Auto Spin preference and lets accepted/manual work settle',async()=>{
  const factory=new IDBFactory(),repo=new SaveRepository(factory,'master-runtime'),s=ready();s.automatic=true;s.prestige.automation.enabled=false;await repo.save(s,null);let mono=0
  const game=new GameController(repo,{mono:()=>mono,wall:()=>1000+mono},()=>.5)
  try{await game.activate();mono=20000;await game.tick();expect(game.getSnapshot().state!.accepted).toBe(0);await game.spin();mono+=3000;await game.tick();expect(game.getSnapshot().state!.settled).toBe(1);mono+=20000;await game.tick();expect(game.getSnapshot().state!.accepted).toBe(1);expect(game.getSnapshot().state!.automatic).toBe(true)
   await game.action({type:'automation-enabled',enabled:true});mono+=9999;await game.tick();expect(game.getSnapshot().state!.accepted).toBe(1);mono++;await game.tick();expect(game.getSnapshot().state!.accepted).toBe(2)
  }finally{game.standby();repo.close()}
 })
 it('preserves schema31 originals and existing preferences, defaults ranges/master safely, and blocks downgrades',async()=>{
  const s=acceptSpin(ready(),1000,()=>.5);s.prestige.automation.upgrades.scraps=true;const raw={...encodeSave(s),version:31},factory=new IDBFactory(),repo=new SaveRepository(factory,'ranges32');await repo.open();await writeStore(factory,'ranges32','current',raw);await writeStore(factory,'ranges32','backup',raw)
  try{const loaded=await repo.load();expect(loaded).toMatchObject({kind:'ready',state:{version:32,revision:s.revision+1,pending:s.pending,prestige:{automation:{enabled:true,upgrades:s.prestige.automation.upgrades,slotchaFilter:freshSlotchaFilter()}}}});expect((await readStore(factory,'ranges32'))['pre-automation-ranges-v32']).toEqual({current:raw,backup:raw});expect(await repo.load()).toEqual(loaded)}finally{repo.close()}
  const paused={...encodeSave(transact(ready(),{type:'automation-enabled',enabled:false})),version:31};expect(()=>decodeSave(paused)).toThrow('newer save schema')
  const filter=freshSlotchaFilter();filter.capacity.maximum=5;const ranged={...encodeSave(transact(ready(),{type:'slotcha-filter',value:filter})),version:31};expect(()=>decodeSave(ranged)).toThrow('newer save schema')
 })
})
