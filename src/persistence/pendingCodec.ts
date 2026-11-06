import { calculate, criticalCalculation, leaf, slotCalculationV1 } from '../game/calculationV1'
import { snapshotUpgrades, validateSpinSnapshot, validateSpinUpgrades } from '../game/snapshots'
import type { Landing, SlotDefinition, SlotEffect, Spin } from '../game/types'
import { CURRENCIES } from '../game/types'
import { assertNever } from '../game/errors'
import { requireCheck, SaveProblem } from './errors'
import { choice, list, number, object, text, tuple } from './fields'
import { decodeAmount, encodeAmount } from './amountCodec'
import type { StoredAmount } from './amountCodec'

// Encoding 1 records frozen inputs, never current catalog references.
type StoredEffect = ['r', Landing['currency'], StoredAmount] | ['a' | 'm', Landing['currency'] | 'main', StoredAmount]
export interface StoredLanding {
  n: number
  w: [string, string, string, string, number] // Wheel ID, definition, name, color, level.
  s: [string | null, string | null, string, number, number] // Slot ID, definition, name, level, tier.
  a: [number, number, number, number] // From, travel, to, selected index.
  e: StoredEffect | null; l: SlotDefinition['levelRule']; o: Landing['operation']; c: Landing['currency']
  b: StoredAmount; v: StoredAmount; k: [number, number, number] // Critical chance, roll, hits.
}
export interface StoredSpin {
  i: number; t: number; d: number; v: Spin['calculationVersion']; c: Spin['mainCurrency']; u: Spin['upgrades']
  l: StoredLanding[]; r: [StoredAmount, StoredAmount, StoredAmount] // Pies, rotations, global factor.
}
function encodeEffect(effect: SlotEffect | null): StoredEffect | null {
  if (effect === null) return null
  switch (effect.type) {
    case 'resource': return ['r', effect.currency, encodeAmount(effect.value)]
    case 'add': return ['a', effect.target, encodeAmount(effect.value)]
    case 'multiply': return ['m', effect.target, encodeAmount(effect.value)]
    case 'modifier': throw new SaveProblem('LANDING_EFFECT', 'Unsupported saved modifier effect.')
    default: return assertNever(effect, 'Saved effect')
  }
}
function readEffect(raw: unknown): SlotEffect | null {
  if (raw === null) return null
  const [kind, target, value] = tuple(raw, 3), type = choice(kind, ['r', 'a', 'm'])
  return type === 'r' ? { type: 'resource', currency: choice(target, CURRENCIES), value: decodeAmount(value) } : { type: type === 'a' ? 'add' : 'multiply', target: choice(target, ['main', ...CURRENCIES]), value: decodeAmount(value) }
}
export function encodeSpin(spin: Spin): StoredSpin {
  return { i: spin.id, t: spin.startedAt, d: spin.durationMs, v: spin.calculationVersion, c: spin.mainCurrency, u: snapshotUpgrades(spin.upgrades),
    l: spin.landings.map(l => ({ n: l.positionCount, w: [l.wheelId, l.wheelDefinitionId, l.wheelName, l.wheelColor, l.wheelLevel], s: [l.slotId, l.slotDefinitionId, l.slotName, l.slotLevel, l.slotTier], a: [l.from, l.travel, l.to, l.index], e: encodeEffect(l.effect), l: l.levelRule, o: l.operation, c: l.currency, b: encodeAmount(l.base), v: encodeAmount(l.value), k: [l.critical.chance, l.critical.roll, l.critical.hits] })),
    r: [encodeAmount(spin.pies.value), encodeAmount(spin.rotations.value), encodeAmount(spin.globalMultiplier.value)] }
}
export function readSpin(raw: unknown): Spin | null {
  if (raw === null) return null
  const r = object(raw)
  if (typeof r.v === 'number' && r.v > 6) throw new SaveProblem('SAVE_NEWER', 'This calculation needs a newer version of the game. It has been left untouched.')
  requireCheck(r.v === 5 || r.v === 6, 'SPIN_SCHEMA', 'Unsupported saved calculation version.')
  validateSpinUpgrades(r.u)
  const upgrades = snapshotUpgrades(r.u)
  const landings: Landing[] = list(r.l, 64, rawLanding => {
    const l = object(rawLanding), w = tuple(l.w, 5), s = tuple(l.s, 5), a = tuple(l.a, 4), k = tuple(l.k, 3)
    const wheelId = text(w[0]), wheelLevel = number(w[4]), slotId = s[0] === null ? null : text(s[0]), slotLevel = number(s[3])
    const effect = readEffect(l.e), levelRule = choice(l.l, ['resource-flat', 'support-percent', 'none']), currency = choice(l.c, CURRENCIES)
    requireCheck(Number.isSafeInteger(wheelLevel) && wheelLevel >= (r.v === 5 ? 1 : 0) && Number.isSafeInteger(slotLevel) && slotLevel >= 0, 'LANDING_SCHEMA', 'Invalid frozen landing levels.')
    requireCheck(slotId === null ? effect === null : effect !== null, 'LANDING_EFFECT', 'Missing or unexpected frozen effect.')
    const calculation = slotId === null ? leaf('0', 'Empty Position', wheelId, currency, currency, 'slot', 'slot.empty') : slotCalculationV1({ id: slotId, level: slotLevel }, { effect: effect!, levelRule }, wheelLevel, upgrades, currency)
    const critical = criticalCalculation(wheelId, wheelLevel, upgrades, number(k[1]))
    requireCheck(critical.chance === number(k[0]) && critical.hits === number(k[2]), 'CRITICAL_RESULT', 'Accepted critical outcome disagrees with its frozen inputs.')
    return { wheelId, wheelLevel, wheelDefinitionId: text(w[1]), wheelName: text(w[2]), wheelColor: text(w[3]), slotId,
      slotDefinitionId: s[1] === null ? null : text(s[1]), slotName: text(s[2]), slotLevel, slotTier: number(s[4]),
      positionCount: number(l.n), from: number(a[0]), travel: number(a[1]), to: number(a[2]), index: number(a[3]), effect, levelRule,
      operation: choice(l.o, ['none', 'resource', 'add', 'multiply']), currency, base: decodeAmount(l.b), value: decodeAmount(l.v), calculation, critical }
  })
  const result = calculate(landings), totals = tuple(r.r, 3)
  requireCheck(result.pies.value === decodeAmount(totals[0]) && result.rotations.value === decodeAmount(totals[1]) && result.globalMultiplier.value === decodeAmount(totals[2]), 'SPIN_REWARD', 'Accepted rewards disagree with frozen calculation inputs.')
  const spin: Spin = { id: number(r.i), startedAt: number(r.t), durationMs: number(r.d), calculationVersion: r.v, mainCurrency: choice(r.c, CURRENCIES), upgrades, landings, ...result }
  validateSpinSnapshot(spin)
  return spin
}
