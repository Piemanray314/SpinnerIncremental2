import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,acceptSpin,settleSpin,transact} from '../src/game/engine'
import {feedProgress} from '../src/game/feed'
import {feedGain,feedMultipliers} from '../src/game/muffins'
import {legacyFeedEarnings} from '../src/game/feedEarnings'
import {amount,decimal} from '../src/game/numbers'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {calculateMuffinRewards} from '../src/game/muffinRewards'
import {UPGRADE} from '../src/content/upgradeIds'
import {upgradeCurrentEffect} from '../src/presentation/upgradeEffects'
import {MuffinMonster} from '../src/ui/MuffinMonster'
import {Stats} from '../src/ui/Stats'
import {Slotcha} from '../src/ui/Slotcha'
import {quotePurchase,globalCost} from '../src/game/costs'
const random=()=>.3
function ready(){const s=freshState();s.guide={step:14,welcomeDismissed:true};s.pies=s.lifetimePies='1e+30';s.rotations=s.lifetimeRotations='1e+30';s.scraps=s.lifetimeScraps='1e+30';s.muffins=s.lifetimeMuffins='1000000';s.prestige.earned={pies:s.pies,rotations:s.rotations,scraps:s.scraps,muffins:'0'};return s}
describe('feeding follow-up',()=>{
 it('allows one sufficiently large currency with other run currencies zero, requiring strictly positive k',()=>{
  const s=ready();s.prestige.earned={pies:'1000000000000000',rotations:'0',scraps:'0',muffins:'0'};expect(feedGain(s)).toBe('0');s.prestige.earned.pies='10000000000000000';expect(feedGain(s)).toBe('1');s.prestige.feeds=1;expect(feedGain(s)).toBe('1.01');s.prestige.feeds=3;expect(feedGain(s)).toBe('1.03')
 })
 it('keeps real run earnings when a small spin is below lifetime decimal precision, and settles once',()=>{
  const s=ready();s.pies=s.lifetimePies='1e+100';s.prestige.baseline.pies='1e+100';s.prestige.earned.pies='0';const accepted=acceptSpin(s,0,random),n=settleSpin(accepted,accepted.pending!.durationMs)
  expect(n.lifetimePies).toBe(s.lifetimePies);expect(n.prestige.earned.pies).toBe(accepted.pending!.pies.value);expect(settleSpin(n,100000)).toBe(n);expect(decodeSave(encodeSave(n)).prestige.earned).toEqual(n.prestige.earned)
 })
 it('applies global feed factors before final Raisin and freezes them in current accepted spins',()=>{
  const s=ready();s.upgrades[UPGRADE.raisinMuffin]=31;const base=acceptSpin(s,0,random);s.prestige.feeds=1;const n=acceptSpin(s,0,random)
  const beforeRaisin=base.pending!.pies.children[0]!.value;expect(n.pending!.pies.value).toBe(amount(decimal(beforeRaisin).times(4).pow('1.031')));expect(n.pending!.rotations.value).toBe(amount(decimal(base.pending!.rotations.value).times(2)));expect(n.pending!.feeds).toBe(1)
  n.prestige.feeds=5;expect(decodeSave(encodeSave(n)).pending).toEqual(n.pending);expect(feedMultipliers(5)).toEqual({pies:'36',rotations:'6',muffins:'1.05'})
 })
 it('migrates schema23 once, derives known earnings, and preserves accepted Play16 without feed multipliers',()=>{
  const s=ready();s.prestige.feeds=2;s.upgrades[UPGRADE.spinningForSlots]=1;const accepted=acceptSpin(s,1000,random),spin=accepted.pending!;spin.calculationVersion=16;for(const landing of spin.landings)delete landing.wheelBaseCriticalChance;delete spin.feeds;Object.assign(spin,calculateMuffinRewards(spin.landings,spin.comboUpgrades!,spin.upgrades,spin.comboRotations,spin.muffins))
  const raw=encodeSave(accepted) as unknown as Record<string,unknown>;raw.version=23;delete raw.wheelcha;delete (raw.prestige as Record<string,unknown>).earned
  const n=decodeSave(raw);expect(n.version).toBe(freshState().version);expect(n.revision).toBe(accepted.revision+9);expect(n.pending).toEqual(spin);expect(n.prestige.earned).toEqual(legacyFeedEarnings(s));expect(decodeSave(encodeSave(n))).toEqual(n)
 })
 it('preserves the Slotcha unlock and its actual payment through feeds; records starter and muffin earnings',()=>{
  const s=ready();s.upgrades[UPGRADE.spinningForSlots]=1;s.upgradeSpending[UPGRADE.spinningForSlots]={pies:'10000'};const gain=feedGain(s),n=feedProgress(s,1000,random,true)
  expect(n.upgrades[UPGRADE.spinningForSlots]).toBe(1);expect(n.upgradeSpending[UPGRADE.spinningForSlots]).toEqual({pies:'10000'});expect(n.slotcha.giftGranted).toBe(true);expect(n.prestige.earned).toEqual({pies:'0',rotations:'0',scraps:'0',muffins:gain});expect(()=>encodeSave(n)).not.toThrow()
 })
 it('shows exact flavor effects through every thousandth and tenth',()=>{
  const s=ready();s.upgrades[UPGRADE.raisinMuffin]=31;s.upgrades[UPGRADE.lemonMuffin]=999
  expect(upgradeCurrentEffect(s,UPGRADE.raisinMuffin)).toContain('1.031');expect(upgradeCurrentEffect(s,UPGRADE.lemonMuffin)).toContain('99.9 Pies');expect(upgradeCurrentEffect(s,UPGRADE.lemonMuffin)).toContain('0.999 Scrap')
 })
 it('supports exact bulk quotes, payment and caps for flavors',()=>{
  const s=ready();s.prestige.feeds=1;const quote=quotePurchase(s,0,20,10,x=>globalCost(UPGRADE.bananaMuffin,x),{monotone:true}),n=transact(s,{type:'buy-global',upgradeId:UPGRADE.bananaMuffin,mode:10})
  expect(n.upgrades[UPGRADE.bananaMuffin]).toBe(quote.count);expect(n.upgradeSpending[UPGRADE.bananaMuffin].muffins).toBe(quote.costs.muffins);const rich=ready();rich.prestige.feeds=1;rich.muffins=rich.lifetimeMuffins='1e+30';expect(transact(rich,{type:'buy-global',upgradeId:UPGRADE.bananaMuffin,mode:'max'}).upgrades[UPGRADE.bananaMuffin]).toBe(20)
 })
 it('hides Milestones until first feed and shows multipliers and bulk controls thereafter',()=>{
  const s=ready();s.muffins=s.lifetimeMuffins='0';const render=()=>renderToStaticMarkup(<MuffinMonster state={s} disabled={false} action={()=>{}} feed={()=>{}} />);expect(render().match(/>\?\?\?<\/button>/g)).toHaveLength(3);expect(render()).toContain('Buy 1');s.prestige.feeds=1;const html=render();expect(html).toContain('Milestones');expect(html).toContain('Muffin Monster Multipliers');expect(html).toContain('1.01')
 })
 it('shows all four run earnings only when feeding is unlocked',()=>{
  const s=ready();s.prestige.earned={pies:'12',rotations:'34',scraps:'56',muffins:'7.89'};const html=renderToStaticMarkup(<Stats state={s} getPlaytime={()=>null} />);for(const c of ['Pies','Rotations','Scraps','Muffins'])expect(html).toContain(c+' Earned This Feed');const fresh=renderToStaticMarkup(<Stats state={freshState()} getPlaytime={()=>null} />);expect(fresh).not.toContain('Earned This Feed')
 })
 it('guards nonqueued purchases during a save without changing result or gift markup',()=>{
  const s=ready();s.upgrades[UPGRADE.spinningForSlots]=1;const view={state:s,mode:'active' as const,busy:false,message:'',saved:true,canRecover:false,showResult:false,feedback:null,diagnostics:[]},render=(busy:boolean)=>renderToStaticMarkup(<Slotcha view={{...view,busy}} elapsed={()=>0} reduced={false} rollSlot={()=>{}} />)
  expect(render(true)).toBe(render(false).replace('class="slotcha-purchase"','class="slotcha-purchase" disabled=""'))
 })
})
