import {useUiState} from './uiSession'
import { GuideBadge } from './GuideBadge'
import type { Action } from '../game/types'
import { UPGRADE } from '../content/upgradeIds'
import { buildUnlocked, multiplicationUnlocked } from '../game/progression'
import { slotType } from '../game/entities'
import type { GameState } from '../game/types'
import { currencyName } from '../presentation/currencies'

type Unlock = 'muffins' | 'support' | 'multiply' | 'modifier' | 'build' | 'slotcha' | 'combo' | 'scraps' | 'autospin'
interface Section { title: string; text: string; requires?: Unlock }
const section = (title: string, text: string, requires?: Unlock): Section => ({ title, text, requires })
const entries: { id: 'slots'|'wheels'|'types'|'modifiers'|'currencies'|'calculations'|'slotcha'|'build'|'muffins'; name: string; icon: string; requires?: Unlock; sections: Section[] }[] = [
  { id: 'slots', name: 'Slots', icon: '#c3a46e', sections: [
    section('Slots', 'Slots are the fundamental building blocks of wheels. Each slot has a type, base value, quality, purity, level, and tier. They are what determine the resource and support effects of a wheel.'),
    section('Level & Tier', 'Slots begin at level 1. Each level increases the production of the slot. The tier determines the level cap, which is 100 × the tier.'),
    section('Slot Prestige', 'Higher-tier slots require a manual Prestige purchase to advance from Level 100 to 101, 200 to 201, and so on. Prestige advances the slot beyond its current 100-level stop.'),
    section('Capacity Cost', 'A slot occupies one position and consumes N capacity based on its base value, type, quality, and purity, with a minimum of 1. Think of it as a building budget for your wheels.'),
    section('Quality & Purity', 'Quality and purity are integers from 1 to 20. Higher quality increases production at the cost of more capacity and cost. Higher purity decreases cost at the cost of more capacity.'),
  ] },
  { id: 'wheels', name: 'Wheels', icon: '#a28b65', sections: [
    section('Autospin Interval','TBA','autospin'),
    section('Wheels', 'Wheels are where you place your slots. Wheels have their own names, types, levels, mounted slots, capacities, and position. They determine the value of each spin, and the order of the wheels matter !!'),
    section('Slots & Capacity', 'Each wheel has a capacity limit based on its base capacity and level. The sum of the mounted slots’ capacities cannot exceed the wheel’s capacity, even if it means some slots are empty.'),
    section('Levels', 'Wheels begin at Level 0 with ×1 to eligible slot effects. Every higher level buffs the wheel in various ways, and the buffs depend on the wheel. Their level is uncapped.'),
  ] },
  { id: 'types', name: 'Types of Slots', icon: '#699b7c', sections: [
    section('Scrap Resource Slots','TBA','scraps'),
    section('Resource', 'Produces a specified currency. Pies, rotations, and scraps are the current resource currencies.'),
    section('Support: Addition', 'Adds X items to the main wheel’s running resource total.', 'support'),
    section('Support: Multiplication', 'Multiplies the target total by X. Order matters! addition before multiplication differs from multiplication before addition.', 'multiply'),
    section('Modifier', 'Applies one or more modifiers. Not yet implemented.', 'modifier'),
  ] },
  { id: 'modifiers', name: 'Types of Modifiers', icon: '#9e8cb3', requires: 'modifier', sections: [
    section('Modifier', 'Modifiers are a type of slot that can change the behavior of other slots. They can be used to increase production, reduce costs, or apply other effects. Not yet implemented.'),
  ] },
  { id: 'currencies', name: 'Currencies', icon: '#859ba5', sections: [
    section(currencyName('pies', undefined, 'title'), 'The main currency of the game. They need no introduction, hopefully. So it wont get any :)'),
    section(currencyName('rotations', undefined, 'title'), 'The secondary currency of the game. Slightly more premium than pies. Initially earned by spinning wheels.'),
    section(currencyName('scraps', undefined, 'title'), 'Scraps come from scrapping items and Scrap Resource slots. Spend them on rerolls and Slotcha upgrades, bud (or pal or friend or guy or gal or person or human or individual or entity or being or creature or life form or organism or whatever you want to call yourself).'),
  ] },
  { id: 'calculations', name: 'Nerdy nerd nerd', icon: '#739db4', sections: [
    section('Non-Pie Resource Multipliers', 'TBA', 'slotcha'),
    section('Spin Breakdown', 'The Spin Breakdown is found at the bottom left after each spin. The main visible terms are aggregated, but clicking any text field reveals the full calculation breakdown. Terms that do not affect the current spin value are omitted.'),
    section('Criticals', 'Critical hits are a luck-based roll that happens on each wheel indepedently. When a critical lands, the critical multiplier (default ×2) is applied to the wheel’s total. Empty slots cannot proc crits. The critical multiplier procs for every multiple of 100% the critical chance is (if it is above 100%), with an additional chance for the remainder.'),
    section('Color Combos', 'Combos activate when a wheel lands on the same color consecutively. Empty landings or unequipping reset it, though reordering active wheels preserves it. I dont wanna explain it, so the formula is 1.1 + (0.1 + 0.1 × Strongo Combo level) × (min(combo, 10 + Combo Congo level) - 1)^(1 + 0.01 × Scaling Combo level), with ×1 at zero.', 'combo'),
  ] },
  { id: 'slotcha', name: 'Slotcha', icon: '#d49c94', requires: 'slotcha', sections: [
    section('Slotcha Upgrades','TBA','slotcha'),
    section('Leaderboards', 'TBA', 'slotcha'),
    section('Unlock Gift', 'Congrats on unlocking Slotcha! As a bonus, you received 4 slots, 1 of each currently unlocked type.', 'slotcha'),
    section('Acquisition', 'Slotcha is the main mechanism to earn new slots! Each attempt generates a slot with random parameters. Choose Claim to add it to your inventory, or spend scraps to reroll.'),
    section('Weights', 'Each wheel has various weights it uses. The wheel reflects these weights, and quality and purity weights can be changed through upgrades. The weights are used to determine the type, base value, quality, and purity of the slot.'),
    section('Reroll & Claim', 'If you are unhappy with the slot you rolled, use scraps to reroll. These get more expensive every reroll however.', 'slotcha'),
  ] },
  { id: 'build', name: 'Build', icon: '#b59970', requires: 'build', sections: [
    section('Slots', 'Build a wheel by selecting a slot in your inventory, selecting a spot on the wheel, then clicking "Replace." Make sure you place the slot in the right wheel!'),
    section('Wheels', 'Wheels can be removed, replaced, or added using the wheels subtab. The main wheel cannot be removed though.'),
  ] },
  { id:'muffins',name:'Muffin Monster',icon:'#8f363b',requires:'muffins',sections: [
    section('Feeding','nom nom nom Muffin Monster eats you muahahahahaahuhahauhfaifhasiu. Muffins earned on feeds are dependent on pies, rotations, and scraps.'),
    section('Muffins','The main prestige currency! Yeah that is all.')
  ] },
]
export function Glossary({ state, action }: { state: GameState; action?:(a:Action)=>void }) {
  const [selectedId, setSelected] = useUiState('glossaryTab',previous=>previous??'slots')
  const slotchaUnlocked = state.upgrades[UPGRADE.spinningForSlots] > 0
  const available = (unlock?: Unlock) => {
    if(unlock==='muffins')return state.prestige.feeds>=1
    switch (unlock) {
      case undefined: return true
      case 'autospin':return state.upgrades[UPGRADE.infiniteEnergyGlitch]>0
      case 'scraps':return state.upgrades[UPGRADE.slottingForScraps]>0
      case 'combo':return state.upgrades[UPGRADE.comboGamer]>0
      case 'slotcha': return slotchaUnlocked
      case 'build': return buildUnlocked(state)
      case 'support': return buildUnlocked(state) || slotchaUnlocked
      case 'multiply': return multiplicationUnlocked(state) || slotchaUnlocked
      case 'modifier': return state.slots.some(s => slotType(s) === 'Modifier')
    }
  }
  const visible = entries.filter(e => available(e.requires)), entry = visible.find(e => e.id === selectedId) ?? visible[0]
  return <section className="screen glossary-screen"><div className="screen-heading"><h1>Glossary</h1></div><div className="split-screen"><div className="inventory-browser"><div className="item-list" role="tablist" aria-label="Glossary Categories">{visible.map(e => <button role="tab" aria-selected={e.id === entry.id} key={e.id} className={'glossary-category ' + (e.id === entry.id ? 'selected' : '')} onClick={() => {setSelected(e.id);action?.({type:'seen-guide',targets:[`glossary:${e.id}`]})}}><strong>{e.name}</strong><GuideBadge state={state} target={`glossary:${e.id}`} /></button>)}</div></div><article className="item-detail encyclopedia-entry" role="tabpanel"><header className="detail-heading"><h2>{entry.name}</h2></header>{entry.sections.filter(s => available(s.requires)).map(s => <section key={s.title}><h3>{s.title}</h3><p>{s.text}</p></section>)}</article></div></section>
}
