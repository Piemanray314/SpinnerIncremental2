import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory} from 'fake-indexeddb'
import {freshState,transact,acceptSpin} from '../src/game/engine'
import {autoBuy,feedProgress} from '../src/game/feed'
import {UPGRADE} from '../src/content/upgradeIds'
import {UPGRADES} from '../src/content/upgrades'
import {FEED_MILESTONES} from '../src/content/muffins'
import {CURRENCIES} from '../src/game/types'
import {screenUnlocked} from '../src/game/guide'
import {guideNewNotice} from '../src/game/guideHints'
import {NumericRangeError,RuleRejection} from '../src/game/errors'
import {decodeSave,encodeSave} from '../src/persistence/codec'
import {SaveRepository} from '../src/persistence/repository'
import {Automation} from '../src/ui/Automation'
import {readStore,writeStore} from './fixtures/indexedDatabase'
function ready(){const s=freshState();s.guide.step=17;s.prestige.feeds=10;s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.giftGranted=true;return s}
const unexpectedRandom=()=>{throw Error('No random grant expected')}
describe('currency upgrade autobuyers and Challenges',()=>{
 it.each([['pies','100',UPGRADE.anotherOne],['rotations','500',UPGRADE.economicBoom],['scraps','2',UPGRADE.highQuality],['muffins','1',UPGRADE.regularMuffin]] as const)('buys only %s upgrades using the manual quote, grant and exact debit', (currency,funds,id)=>{
  const s=ready();s[currency]=funds;s[currency==='pies'?'lifetimePies':currency==='rotations'?'lifetimeRotations':currency==='scraps'?'lifetimeScraps':'lifetimeMuffins']=funds
  s.prestige.automation.upgrades[currency]=true;const original=structuredClone(s)
  expect(autoBuy(s,1000,unexpectedRandom)).toEqual(transact(s,{type:'buy-global',upgradeId:id,mode:100},unexpectedRandom));expect(s).toEqual(original)
 })
 it('matches manual purchases in order, preserves pending Play and uses a bounded Buy100 per entry',()=>{
  const s=acceptSpin(ready(),1000,()=>.5);for(const c of CURRENCIES){s[c]='1e+80';s.prestige.automation.upgrades[c]=true}s.lifetimePies=s.lifetimeRotations=s.lifetimeScraps=s.lifetimeMuffins='1e+80'
  const before=structuredClone(s);let manual=s
  for(const definition of UPGRADES)try{manual=transact(manual,{type:'buy-global',upgradeId:definition.id,mode:100},unexpectedRandom)}catch(e){if(!(e instanceof RuleRejection)&&!(e instanceof NumericRangeError))throw e}
  const next=autoBuy(s,1000,unexpectedRandom);expect(next).toEqual({...manual,revision:s.revision+1});expect(s).toEqual(before);expect(next.pending).toBe(s.pending);expect(next.upgrades[UPGRADE.regularMuffin]).toBe(100);expect(next.wheels.length).toBeGreaterThan(s.wheels.length);expect(decodeSave(encodeSave(next))).toEqual(next)
 })
 it('defaults off, validates currency toggles, saves them and retains them through feeding',()=>{
  let s=ready();expect(autoBuy(s,1000,unexpectedRandom)).toBe(s)
  for(const currency of CURRENCIES)s=transact(s,{type:'auto-upgrades',currency,enabled:true})
  expect(decodeSave(encodeSave(s))).toEqual(s);expect(transact(s,{type:'auto-upgrades',currency:'pies',enabled:true})).toBe(s)
  const locked=ready();locked.prestige.feeds=9;expect(()=>transact(locked,{type:'auto-upgrades',currency:'pies',enabled:true})).toThrow('Unlock automation')
  expect(()=>transact(s,{type:'auto-upgrades',currency:'wrong' as 'pies',enabled:true})).toThrow('Choose a currency')
  s.prestige.earned={pies:'1e+30',rotations:'1e+30',scraps:'1000',muffins:'0'};s.lifetimePies=s.lifetimeRotations='1e+30';s.lifetimeScraps='1000'
  expect(feedProgress(s,1000,()=>.5).prestige.automation.upgrades).toEqual(s.prestige.automation.upgrades)
  const html=renderToStaticMarkup(<Automation state={s} disabled={false} action={()=>{}}/>);expect(html).toContain('Auto-buy upgrades');for(const c of CURRENCIES)expect(html).toContain('Auto-buy upgrades with '+c)
 })
 it('migrates schema30 once with all buyers off and preserves instant offers, filters and historical notices',async()=>{
  const s=acceptSpin(ready(),1000,()=>.5);s.prestige.automation.slotchaFilter.quality={enabled:true,minimum:4,maximum:20};s.guide.seenTargets=['screen:Dimensions']
  const raw={...encodeSave(s),version:30};const factory=new IDBFactory(),repo=new SaveRepository(factory,'upgrade-buyers31');await repo.open();await writeStore(factory,'upgrade-buyers31','current',raw);await writeStore(factory,'upgrade-buyers31','backup',raw)
  try{const loaded=await repo.load();expect(loaded).toMatchObject({kind:'ready',state:{version:32,revision:s.revision+2,pending:s.pending,prestige:{automation:{slotchaFilter:s.prestige.automation.slotchaFilter,upgrades:{pies:false,rotations:false,scraps:false,muffins:false}}},guide:{seenTargets:['screen:Dimensions']}}});expect((await readStore(factory,'upgrade-buyers31'))['pre-upgrade-autobuyers-v31']).toEqual({current:raw,backup:raw});expect(await repo.load()).toEqual(loaded)}finally{repo.close()}
 })
 it('protects configured buyers and Challenges notices against old readers, rejecting malformed flags',()=>{
  const raw={...encodeSave(transact(ready(),{type:'auto-upgrades',currency:'pies',enabled:true})),version:30};expect(()=>decodeSave(raw)).toThrow('newer save schema')
  const current={...raw,version:31};(current.prestige.automation.upgrades as unknown[])[0]='yes';expect(()=>decodeSave(current)).toThrow('Invalid saved setting')
  const challenge={...encodeSave(ready()),version:30,guide:{step:17,welcomeDismissed:true,seenTargets:['screen:Challenges']}};expect(()=>decodeSave(challenge)).toThrow('newer save schema')
 })
 it('unlocks Challenges exactly at250 with its own notice and keeps Dimensions out of the unlock',()=>{
  const s=ready();s.prestige.feeds=249;expect(screenUnlocked(s,'Challenges')).toBe(false);s.prestige.feeds=250;expect(screenUnlocked(s,'Challenges')).toBe(true);expect(screenUnlocked(s,'Dimensions')).toBe(false);expect(guideNewNotice(s,'screen:Challenges')).toBe(true)
  const seen=transact(s,{type:'seen-guide',targets:['screen:Challenges']});expect(guideNewNotice(seen,'screen:Challenges')).toBe(false);expect(FEED_MILESTONES.find(m=>m[0]===250)?.[1]).toBe('Unlock challenges');expect(decodeSave(encodeSave(seen))).toEqual(seen)
 })
})
