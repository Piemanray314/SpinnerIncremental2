import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,transact,acceptSpin} from '../src/game/engine'
import {guideFocus,guideHint,guideNewNotice,guideNoticeProjection,GUIDE_DESTINATIONS} from '../src/game/guideHints'
import {UPGRADE} from '../src/content/upgradeIds'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {GuideBadge} from '../src/ui/GuideBadge'
import {Shop} from '../src/ui/Shop'
import {ItemTabs} from '../src/ui/ItemTabs'
import {BuildEditor} from '../src/ui/BuildEditor'
import {Stats} from '../src/ui/Stats'
const funded=()=>{const s=freshState();s.pies=s.lifetimePies='100000';s.rotations=s.lifetimeRotations='100000';s.guide.step=10;return s}

describe('guide dots and visited destinations',()=>{
 it('follows the current task, stays after opening its tab, and ends when the task advances',()=>{
  let s=freshState();expect(guideHint(s,'screen:Play')).toBe(true);expect(guideHint(s,'screen:Upgrades')).toBe(false)
  s.guide.step=2;s.pies=s.lifetimePies='5';s=transact(s,{type:'seen-guide',targets:['screen:Upgrades','shop:Slots']})
  expect(guideHint(s,'screen:Upgrades')).toBe(true);expect(guideHint(s,'upgrade:000000')).toBe(true)
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.tastyPies,mode:1})
  expect(guideHint(s,'upgrade:000000')).toBe(false);expect(guideHint(s,'screen:Upgrades')).toBe(false);expect(guideHint(s,'screen:Play')).toBe(true)
 })
 it('keeps newly unlocked child hints on their parent until opened, independently of red item notifications',()=>{
  let s=funded();s.notifications.inventoryWheels=['main'];s.showNotifications=true
  s=transact(s,{type:'seen-guide',targets:['screen:Inventory','Inventory:slot']})
  expect(guideHint(s,'screen:Inventory')).toBe(false);expect(guideNewNotice(s,'screen:Inventory')).toBe(true)
  s=transact(s,{type:'seen-guide',targets:['Inventory:wheel']});expect(guideNewNotice(s,'screen:Inventory')).toBe(false)
  expect(s.notifications.inventoryWheels).toEqual(['main']);expect(decodeSave(encodeSave(s)).guide.seenTargets).toEqual(s.guide.seenTargets)
 })
 it('marks only visible unpurchased upgrades and the relevant Slots/Wheels route',()=>{
  const s=funded();s.guide.step=2
  expect(renderToStaticMarkup(<Shop state={s} disabled={false} action={()=>{}} openInventory={()=>{}} />)).toContain('data-guide-target="upgrade:000000"')
  expect(guideHint(s,'upgrade:001000')).toBe(false)
  s.guide.step=6;expect(guideFocus(s,'shop:Wheels')).toBe(true);expect(guideFocus(s,'upgrade:001000')).toBe(true)
  s.guide.step=9;expect(guideFocus(s,'shop:Slots')).toBe(true);expect(guideFocus(s,'upgrade:000003')).toBe(true)
 })
 it('points to slot upgrades, support selection/equip, and the post-Slotcha combo route',()=>{
  let s=funded();s.guide.step=4;expect(guideFocus(s,'inventory:upgrade-slot')).toBe(true)
  s.guide.step=7;s=transact(s,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1});s=transact(s,{type:'buy-global',upgradeId:UPGRADE.multipliers,mode:1})
  const html=renderToStaticMarkup(<BuildEditor state={s} disabled={false} action={()=>{}} openItem={()=>{}} selection={{kind:'wheel',id:'multiply'}} />)
  expect(html).toContain('data-guide-target="build:choose-support"');expect(html).toContain('data-guide-target="build:add-support"')
  s.guide.step=10;expect(guideHint(s,'slotcha:purchase')).toBe(false);expect(guideHint(s,'upgrade:001007')).toBe(true)
 })
 it('preserves accepted outcomes, balances and spending while marking visits during a spin',()=>{
  const s=acceptSpin(funded(),0,()=>.3),next=transact(s,{type:'seen-guide',targets:['screen:Stats']})
  expect(next.pending).toEqual(s.pending);expect(next.pies).toBe(s.pies);expect(next.rotations).toBe(s.rotations);expect(next.upgradeSpending).toEqual(s.upgradeSpending)
  expect(decodeSave(encodeSave(next)).guide.seenTargets).toEqual(['screen:Stats']);expect(s.guide.seenTargets).toBeUndefined()
 })
 it('accepts the preceding schema-13 shape without a reset, rejects malformed metadata and locked visits',()=>{
  const s=freshState(),wire=encodeSave(s);expect(decodeSave(wire)).toEqual(s)
  for(const seenTargets of ['screen:Play',['unknown'],['screen:Stats','screen:Stats'],Array(GUIDE_DESTINATIONS.length+1).fill('screen:Play')])expect(()=>decodeSave({...wire,guide:{...wire.guide,seenTargets}})).toThrow()
  expect(()=>transact(s,{type:'seen-guide',targets:['screen:Stats']})).toThrow('locked')
 })
 it('renders green and red as separate markers and preserves the notification preference',()=>{
  const s=funded();s.notifications.inventoryWheels=['main'];s.showNotifications=true
  const html=renderToStaticMarkup(<ItemTabs state={s} context="Inventory" kind="wheel" select={()=>{}} />)
  expect(html).toContain('class="new-badge"');expect(html).not.toContain('data-guide-target="Inventory:wheel"')
  s.showNotifications=false;expect(renderToStaticMarkup(<GuideBadge state={s} target="Inventory:wheel" />)).toBe('');expect(renderToStaticMarkup(<GuideBadge state={s} target="upgrade:001007" />)).toContain('guide-badge')
 })
 it('renders each stat with a bold semantic label and adjacent colon/value on one row',()=>{
  const s=freshState();const html=renderToStaticMarkup(<Stats state={s} getPlaytime={()=>s.playtime} />)
  expect(html).toContain('<div><dt>Active Playtime:</dt><dd>0s</dd></div>');expect(html).toContain('<dt>Completed Spins:</dt><dd>0</dd>')
 })
})

it('keeps shared snapshot notice queries equivalent across progression and notification preferences',()=>{
 for(const step of [0,2,6,7,10,11,13,17])for(const show of [false,true]){
  const state=funded();state.guide.step=step;state.showNotifications=show;const projected=guideNoticeProjection(state)
  for(const target of [...GUIDE_DESTINATIONS,`upgrade:${UPGRADE.tastyPies}` as const,`upgrade:${UPGRADE.infiniteEnergyGlitch}` as const]){expect(projected(target)).toBe(guideNewNotice(state,target));expect(projected(target)).toBe(guideNewNotice(state,target))}
 }
})
