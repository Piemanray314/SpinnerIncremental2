import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,transact,acceptSpin} from '../src/game/engine'
import {guideHint,guideNewNotice} from '../src/game/guideHints'
import {UPGRADE} from '../src/content/upgradeIds'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {Quests} from '../src/ui/Quests'
import {Shop} from '../src/ui/Shop'
import {resultMode} from '../src/game/spinResults'
import {upgradeCurrentEffect} from '../src/presentation/upgradeEffects'
import {UPGRADE_IDS} from '../src/content/upgradeIds'
import {EmptyWheel} from '../src/ui/EmptyWheel'
import {WheelView} from '../src/ui/WheelView'
import {settleSpin} from '../src/game/engine'
const quests=(s:ReturnType<typeof freshState>)=>renderToStaticMarkup(<Quests state={s} action={()=>{}} />)

describe('dismissible quest feedback',()=>{
 it('dismisses an unaffordable upgrade without purchasing or spending, and persists that dismissal',()=>{
  let s=freshState();s.guide.step=3
  expect(guideNewNotice(s,'upgrade:000001')).toBe(true);expect(guideHint(s,'upgrade:000001')).toBe(false)
  s=transact(s,{type:'seen-upgrade',upgradeId:UPGRADE.scrumptiousPies})
  expect(s.upgrades[UPGRADE.scrumptiousPies]).toBe(0);expect(s.pies).toBe('0');expect(s.upgradeSpending[UPGRADE.scrumptiousPies]).toEqual({})
  expect(guideNewNotice(decodeSave(encodeSave(s)),'upgrade:000001')).toBe(false)
  const html=renderToStaticMarkup(<Shop state={s} disabled={false} action={()=>{}} openInventory={()=>{}} />)
  expect(html).toContain('Dismiss Highlight: Scrumptious Pies');expect(html).not.toContain('data-guide-target="upgrade:000001"')
 })
 it('lets a focused upgrade notice be dismissed for its current quest without completing the quest',()=>{
  let s=freshState();s.guide.step=2;s=transact(s,{type:'seen-upgrade',upgradeId:UPGRADE.tastyPies})
  expect(guideHint(s,'upgrade:000000')).toBe(false);expect(s.guide.step).toBe(2)
  expect(guideHint(s,'screen:Upgrades')).toBe(true)
 })
 it('marks a successful purchase seen in the same economic transaction',()=>{
  let s=freshState();s.guide.step=2;s.pies=s.lifetimePies='5'
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.tastyPies,mode:1})
  expect(s.pies).toBe('0');expect(s.guide.seenUpgrades?.[UPGRADE.tastyPies]).toBe(2)
 })
 it('persists New acknowledgement and reopens it only after a later quest',()=>{
  let s=freshState();s.guide.step=2;s.pies=s.lifetimePies='5'
  expect(quests(s)).toContain('New!');s=transact(s,{type:'seen-quest',step:2});s=decodeSave(encodeSave(s));expect(quests(s)).not.toContain('New!')
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.tastyPies,mode:1});expect(quests(s)).toContain('New!')
  expect(()=>transact(s,{type:'seen-quest',step:9})).toThrow('Unknown quest')
 })
 it('hides green feedback while retaining red notifications and unread quest state',()=>{
  let s=freshState();s.guide.step=2;s.notifications.inventorySlots=['s5']
  s=transact(s,{type:'hide-quest-highlights',enabled:true});expect(guideHint(s,'screen:Upgrades')).toBe(false);expect(quests(s)).not.toContain('New!')
  s=decodeSave(encodeSave(s));expect(s.notifications.inventorySlots).toEqual(['s5']);expect(s.guide.seenQuestStep).toBeUndefined()
  s=transact(s,{type:'hide-quest-highlights',enabled:false});expect(guideHint(s,'screen:Upgrades')).toBe(true);expect(quests(s)).toContain('New!')
 })
 it('rejects malformed guide metadata while preserving the prior optional schema-13 shape',()=>{
  const wire=encodeSave(freshState());expect(decodeSave(wire).guide).toEqual({step:0,welcomeDismissed:false})
  for(const extra of [{hideHighlights:1},{seenQuestStep:1},{seenUpgrades:{bad:0}},{seenUpgrades:{'000000':-1}}])expect(()=>decodeSave({...wire,guide:{...wire.guide,...extra}})).toThrow()
 })
 it('keeps permanent results after the brief deadline and never mode hides them, without changing the accepted payout',()=>{
  let s=settleSpin(acceptSpin(freshState(),0,()=>.3),3000);const reward=s.pies
  expect(resultMode(s)).toBe('brief');expect(renderToStaticMarkup(<WheelView state={s} wheel={s.wheels[0]} main showResult={false} />)).not.toContain('class="wheel-result')
  s=transact(s,{type:'spin-results',mode:'permanent'});expect(renderToStaticMarkup(<WheelView state={s} wheel={s.wheels[0]} main showResult={false} />)).toContain('permanent-result')
  s=transact(s,{type:'spin-results',mode:'never'});expect(renderToStaticMarkup(<WheelView state={s} wheel={s.wheels[0]} main showResult />)).not.toContain('class="wheel-result')
  expect(s.pies).toBe(reward);expect(decodeSave(encodeSave(s)).spinResultsMode).toBe('never')
  s=transact(s,{type:'wheel-results',enabled:true});expect(resultMode(s)).toBe('brief')
 })
 it('shows every current upgrade contribution and a non-economic empty support preview',()=>{
  const s=freshState();for(const id of UPGRADE_IDS)expect(upgradeCurrentEffect(s,id)).not.toBe('')
  s.upgrades[UPGRADE.economicBoom]=2;expect(upgradeCurrentEffect(s,UPGRADE.economicBoom)).toBe('+40% Resource Production')
  expect(renderToStaticMarkup(<EmptyWheel />)).toContain('No Equipped Wheel')
 })
 it('shows the frozen resource currency in wheel result popups',()=>{
  const s=settleSpin(acceptSpin(freshState(),0,()=>.3),3000)
  const html=renderToStaticMarkup(<WheelView state={s} wheel={s.wheels[0]} main showResult />)
  expect(html).toContain('<strong>+3 pies</strong>')
 })
})
