import { GuideBadge } from './GuideBadge'
import type { Action } from '../game/types'
import { useState } from 'react'
import { UPGRADE } from '../content/upgradeIds'
import { buildUnlocked, multiplicationUnlocked } from '../game/progression'
import { slotType } from '../game/entities'
import type { GameState } from '../game/types'
import { ItemIcon } from './ItemIcon'
import { currencyName } from '../presentation/currencies'
import { formatDuration } from '../presentation/numbers'
import { TUNING } from '../content/tuning'

type Unlock = 'support' | 'multiply' | 'modifier' | 'build' | 'slotcha' | 'combo'
interface Section { title: string; text: string; requires?: Unlock }
const section = (title: string, text: string, requires?: Unlock): Section => ({ title, text, requires })
const entries: { id: 'slots'|'wheels'|'types'|'modifiers'|'currencies'|'calculations'|'slotcha'|'build'; name: string; icon: string; requires?: Unlock; sections: Section[] }[] = [
  { id: 'slots', name: 'Slots', icon: '#c3a46e', sections: [
    section('Owned Slots', 'Each slot has its own name, level, tier, quality, purity, and future attributes. These stay with it when moved. Duplicate names are allowed.'),
    section('Level & Tier', 'Slots begin at Level 1 and Tier 1. Maximum level is tier × 100. Intrinsic production depends on base value, level, and quality. Global upgrades apply separately.'),
    section('Slot Prestige', 'Higher-tier slots require a manual Prestige purchase to advance from Level 100 to 101, 200 to 201, and so on. Buy Max stops at these boundaries. Cumulative level effects are retained. Tier 1 ends at Level 100.'),
    section('Capacity Cost', 'A slot occupies one position and consumes N capacity based on its base value, type, quality, and purity, with a minimum of 1. This is a build budget, not an equip price.'),
    section('Quality & Purity', 'Quality and purity are integers from 1 to 20. Quality affects intrinsic production; both ratings affect level prices and capacity cost. Starting/support-unlock items have 1 quality and 1 purity. Slotcha independently rolls both from 1 to 5.'),
    section('Support Levels', 'Addition and multiplication each use their own base, quality, and level growth formula. The containing wheel scales the resulting effect.', 'support'),
  ] },
  { id: 'wheels', name: 'Wheels', icon: '#a28b65', sections: [
    section('Owned Wheels', 'Wheels have their own names, types, levels, mounted slots, capacities, and position counts. Wheel levels remain uncapped and do not use slot prestige.'),
    section('Slots & Capacity', 'Max Slots is the number of positions; Max Capacity is the total capacity budget. A wheel with X positions and Y capacity may exhaust capacity before filling every position.'),
    section('Levels', 'Wheels begin at Level 0 with ×1 to eligible slot effects. At Level N resource-wheel scaling is 2^N; support-wheel scaling is 1.4^N. The wheel adds N percentage points of Critical Chance. Quality and purity are integers from 1 to 20 and affect level prices.'),
    section('Active Supports', 'Unlocked support positions limit how many support wheels can be active. Buying a position does not grant another wheel. An inactive wheel retains its mounted slots.', 'support'),
  ] },
  { id: 'types', name: 'Types of Slots', icon: '#699b7c', sections: [
    section('Resource', 'Produces a specified currency. Pies and rotations are resource currencies. Flat terms and upgrade scaling remain separate from base values.'),
    section('Support: Addition', 'Adds X items to the main wheel’s running resource total.', 'support'),
    section('Support: Multiplication', 'Multiplies the target total by X. Supports resolve in displayed order: addition before multiplication differs from multiplication before addition.', 'multiply'),
    section('Modifier', 'Changes a specific rule when its behavior is defined.', 'modifier'),
  ] },
  { id: 'modifiers', name: 'Types of Modifiers', icon: '#9e8cb3', requires: 'modifier', sections: [
    section('Modifier Rules', 'Each modifier needs an explicit effect and level behavior. Unspecified modifier level scaling defaults to no change.'),
  ] },
  { id: 'currencies', name: 'Currencies', icon: '#859ba5', sections: [
    section(currencyName('pies', undefined, 'title'), 'Earned from resource slots. Pays for individual slot levels, selected upgrades, and support unlocks.'),
    section(currencyName('rotations', undefined, 'title'), 'Earned from active wheels’ actual angular travel divided by 360, plus any rotation Resource slot results. Pays for wheel levels, slot prestige, and selected upgrades. Criticals do not scale travel-based rotations.'),
    section(currencyName('scraps', undefined, 'title'), 'Scrap an unequipped slot for its capacity, or an inactive wheel for half its maximum capacity. Mounted slots return to inventory when their wheel is scrapped. Fractional scraps are retained.'),
    section('Display & Storage', 'Balances below one million show rounded whole numbers; larger values show three significant figures. Small nonzero fractions and values close to one retain enough precision to avoid a misleading zero or one. Balance titles and Exact Cost show unrounded values. Calculations keep 40 significant digits and saves use decimal mantissa/exponent pairs.'),
  ] },
  { id: 'calculations', name: 'Spin Calculations', icon: '#739db4', sections: [
    section('Slot Effects', '(Base + Flat) × Upgrades × Modifiers. Each category expands into its actual terms. Neutral +0 and ×1 terms are omitted from the display.'),
    section('Ordered Supports', 'Resolve the main resource, then supports in order. Addition remains inside the correct parentheses. Empty landings have no slot effect.', 'support'),
    section('Criticals', 'Every active wheel rolls independently, including empty wheels. Each 100% chance guarantees one hit; the remainder rolls once. Their combined scaling applies after the resource chain. The starting critical is ×2; Power Wheels scales it by 1.1 per level.'),
    section('Color Combos', 'Matching a wheel’s previous landed color adds one combo; the first color establishes the streak. Empty landings or unequipping reset it. Active reordering preserves it. Each wheel contributes (1.1 + 0.1 × Strongo Combo level) × min(combo, 10 + Combo Congo level)^(1 + 0.01 × Scaling Combo level), with ×1 at zero. All combo factors scale resource totals after criticals, while travel rotations remain separate.', 'combo'),
    section('Landing & Timing', 'Each wheel travels at least three full turns and lands at a continuous random angle. Spins start at ' + formatDuration(TUNING.spinMs) + '. Faster Wheels scales duration by 0.95 per level, reaching the ' + formatDuration(TUNING.minimumSpinMs, { style: 'short' }) + ' floor at Level 22.'),
    section('Explanation', 'The breakdown uses the accepted calculation tree. Expanded categories stay open and update with each spin. Rounding is presentation only.'),
  ] },
  { id: 'slotcha', name: 'Slotcha', icon: '#d49c94', requires: 'slotcha', sections: [
    section('Acquisition', 'Purchase a slot to roll type, quality, purity, then base value. Each stage takes 3 seconds. The completed Tier 1 slot enters inventory unequipped. The first roll is Free; later rolls cost increasing rotations. Each landing holds for 1 second. Testing cooldown is disabled.'),
    section('Weights', 'Pies / Rotations / Addition / Multiplier use weights 5 / 1 / 3 / 2. Quality and purity independently use weights 16 / 8 / 4 / 2 / 1 for ratings 1 through 5. Wedge size matches probability.'),
    section('Base & Capacity', 'Base value is a rolled property, separate from level and upgrades. Derived capacity may exceed an opening frame’s budget. Acquire first, then choose a legal build; rolling does not equip automatically.'),
  ] },
  { id: 'build', name: 'Build', icon: '#b59970', requires: 'build', sections: [
    section('Slots', 'Select an available slot and a wheel position. Replace exchanges slots; Remove returns the mounted slot to inventory; Open selects it in Inventory. Empty positions spin normally.'),
    section('Wheels', 'Select Wheels, then an inactive support, and choose Add Support to equip it within your unlocked support positions. Replace exchanges compatible active wheels. Main wheels cannot be removed.'),
    section('Safe Changes', 'Active placement changes wait for the accepted spin to finish; upgrades remain available. Its outcomes are saved before animation and resume once after refresh.'),
  ] },
]
export function Glossary({ state, action }: { state: GameState; action?:(a:Action)=>void }) {
  const [selectedId, setSelected] = useState('slots')
  const slotchaUnlocked = state.upgrades[UPGRADE.spinningForSlots] > 0
  const available = (unlock?: Unlock) => {
    switch (unlock) {
      case undefined: return true
      case 'combo':return state.upgrades[UPGRADE.comboGamer]>0
      case 'slotcha': return slotchaUnlocked
      case 'build': return buildUnlocked(state)
      case 'support': return buildUnlocked(state) || slotchaUnlocked
      case 'multiply': return multiplicationUnlocked(state) || slotchaUnlocked
      case 'modifier': return state.slots.some(s => slotType(s) === 'Modifier')
    }
  }
  const visible = entries.filter(e => available(e.requires)), entry = visible.find(e => e.id === selectedId) ?? visible[0]
  return <section className="screen glossary-screen"><div className="screen-heading"><h1>Glossary</h1></div><div className="split-screen"><div className="inventory-browser"><div className="item-list" role="tablist" aria-label="Glossary Categories">{visible.map(e => <button role="tab" aria-selected={e.id === entry.id} key={e.id} className={'item-row ' + (e.id === entry.id ? 'selected' : '')} onClick={() => {setSelected(e.id);action?.({type:'seen-guide',targets:[`glossary:${e.id}`]})}}><ItemIcon color={e.icon} /><strong>{e.name}</strong><GuideBadge state={state} target={`glossary:${e.id}`} /></button>)}</div></div><article className="item-detail encyclopedia-entry" role="tabpanel"><header className="detail-heading"><h2>{entry.name}</h2></header>{entry.sections.filter(s => available(s.requires)).map(s => <section key={s.title}><h3>{s.title}</h3><p>{s.text}</p></section>)}</article></div></section>
}
