import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,acceptSpin,settleSpin} from '../src/game/engine'
import {UPGRADE} from '../src/content/upgradeIds'
import {regularMuffinFactor} from '../src/game/muffinBonuses'
import {calculateFeedRewards} from '../src/game/feedRewards'
import {amount,decimal} from '../src/game/numbers'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {NOTATIONS} from '../src/presentation/notations'
import {upgradeCurrentEffect} from '../src/presentation/upgradeEffects'
import {Slotcha} from '../src/ui/Slotcha'
import {acceptSlotcha} from '../src/game/slotcha'
import {muffinSlotchaTypes} from '../src/game/slotchaRules'
const random=()=>.3
function ready(){const s=freshState();s.guide={step:14,welcomeDismissed:true};s.prestige.feeds=1;s.upgrades[UPGRADE.spinningForSlots]=1;return s}
describe('quadratic Regular and idle Fairness',()=>{
 it('uses the bonus 2n(n+2) above base production and shows the same total with the selected number format',()=>{
  const s=ready();for(const [level,factor] of [[0,'1'],[1,'7'],[2,'17'],[10,'241'],[1000,'2004001']] as const){expect(regularMuffinFactor(level)).toBe(factor);s.upgrades[UPGRADE.regularMuffin]=level;expect(decimal(upgradeCurrentEffect(s,UPGRADE.regularMuffin,{display:'exact'}).replaceAll(',','').split(' ')[0].slice(1)).eq(factor)).toBe(true)}
  expect(upgradeCurrentEffect(s,UPGRADE.regularMuffin,{notation:NOTATIONS.silly})).toBe('×2 Million Pie Production')
 })
 it('applies quadratic Regular before feed and final Raisin, leaving rotations unchanged',()=>{
  const s=ready(),base=acceptSpin(s,1000,random).pending!;s.upgrades[UPGRADE.regularMuffin]=2;s.upgrades[UPGRADE.raisinMuffin]=31;const n=acceptSpin(s,1000,random),spin=n.pending!
  expect(spin.calculationVersion).toBe(20);expect(spin.pies.value).toBe(amount(decimal(base.pies.children[0]!.value).times(17).times(4).pow('1.031')));expect(spin.rotations).toEqual(base.rotations);expect(decodeSave(encodeSave(n)).pending).toEqual(spin)
 })
 it('keeps Play17 linear-Regular rewards unchanged after save/reload and settles exactly once',()=>{
  const s=ready();s.upgrades[UPGRADE.regularMuffin]=2;s.upgrades[UPGRADE.raisinMuffin]=31;const old=acceptSpin(s,1000,random),spin=old.pending!;spin.calculationVersion=17;for(const landing of spin.landings)delete landing.wheelBaseCriticalChance;Object.assign(spin,calculateFeedRewards(spin.landings,spin.comboUpgrades!,spin.upgrades,spin.comboRotations,spin.muffins,spin.feeds))
  const restored=decodeSave(encodeSave(old));expect(restored.pending).toEqual(spin);const current=acceptSpin(s,1000,random);expect(decimal(current.pending!.pies.value).gt(spin.pies.value)).toBe(true);const done=settleSpin(restored,spin.durationMs);expect(done.pies).toBe(spin.pies.value);expect(settleSpin(done,100000)).toBe(done)
 })
 it.each([false,true])('renders correct equal idle sectors before spinning, scraps unlocked=%s',scraps=>{
  const s=ready();s.upgrades[UPGRADE.fairnessMuffin]=1;s.upgrades[UPGRADE.slottingForScraps]=Number(scraps);const weights=muffinSlotchaTypes({scrapsUnlocked:s.upgrades[UPGRADE.slottingForScraps]>0,fairness:s.upgrades[UPGRADE.fairnessMuffin]>0});expect(weights.every(e=>e.weight===1)).toBe(true);expect(weights).toHaveLength(scraps?5:4)
  const view={state:s,mode:'active' as const,busy:false,message:'',saved:true,canRecover:false,showResult:false,feedback:null,diagnostics:[]},html=renderToStaticMarkup(<Slotcha view={view} elapsed={()=>0} reduced={false} rollSlot={()=>{}} />)
  for(const title of scraps?['Pies','Rotations','Addition','Multiplier','Scraps']:['Pies','Rotations','Addition','Multiplier'])expect(html).toContain('<title>'+title+': '+(scraps?'20':'25')+'%</title>')
  const roll=acceptSlotcha(s,1000,random).slotcha.pending!;expect(roll.type.entries).toEqual(weights)
 })
 it('keeps the normal unequal idle weights without Fairness',()=>{const s=ready();const weights=muffinSlotchaTypes({scrapsUnlocked:s.upgrades[UPGRADE.slottingForScraps]>0,fairness:s.upgrades[UPGRADE.fairnessMuffin]>0});expect(new Set(weights.map(e=>e.weight)).size).toBeGreaterThan(1)})
})
