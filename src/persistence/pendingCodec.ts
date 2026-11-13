import {interpretation,supportedInterpretation} from '../game/interpretations'
import { validateComboInputs } from '../game/combos'
import { SLOT_COLORS } from '../content/slotColors'
import { validItemRating,validWheelRating } from '../game/itemMath'
import { leaf } from '../game/calculationV1'
import { snapshotUpgrades, validateSpinSnapshot, validateSpinUpgrades } from '../game/snapshots'
import type { Landing, SlotDefinition, SlotEffect, Spin } from '../game/types'
import { SPIN_CURRENCIES as CURRENCIES } from '../game/types'
import { assertNever } from '../game/errors'
import { requireCheck, SaveProblem } from './errors'
import { boolean, choice, list, number, object, text, tuple } from './fields'
import { decodeAmount, encodeAmount } from './amountCodec'
import type { StoredAmount } from './amountCodec'

const COLOR_KEYS = Object.freeze(Object.keys(SLOT_COLORS)) as readonly (keyof typeof SLOT_COLORS)[]
const EFFECT_TARGETS = Object.freeze(['main', ...CURRENCIES] as const)

// Encoding 1 records frozen inputs, never current catalog references.
type StoredEffect = ['r', Landing['currency'], StoredAmount] | ['a' | 'm', Landing['currency'] | 'main', StoredAmount]
export interface StoredLanding {
  x?:number
  h?:[Landing['slotColor'],number,Landing['slotColor'],Landing['slotColor'],number]
  n: number
  y?: 'Resource' | 'Support' | 'Modifier'; q?: [number, number, number, number] // Format 7 slot Q/P and wheel Q/P.
  w: [string, string, string, string, number] // Wheel ID, definition, name, color, level.
  s: [string | null, string | null, string, number, number] // Slot ID, definition, name, level, tier.
  a: [number, number, number, number] // From, travel, to, selected index.
  e: StoredEffect | null; l: SlotDefinition['levelRule']; o: Landing['operation']; c: Landing['currency']
  b: StoredAmount; v: StoredAmount; k: [number, number, number] // Critical chance, roll, hits.
}
export interface StoredSpin {
  i: number; t: number; d: number; v: Spin['calculationVersion']; c: Spin['mainCurrency']; u: Spin['upgrades']
  g?:number
  f?:[number,number,number]
  z?:boolean
  j?:[boolean,number,number,number]
  l: StoredLanding[]; r: [StoredAmount, StoredAmount, StoredAmount,StoredAmount?] // Pies, rotations, global factor.
}
function encodeEffect(effect: SlotEffect | null): StoredEffect | null {
  if (effect === null) return null
  switch (effect.type) {
    case 'resource': return ['r', choice(effect.currency,CURRENCIES), encodeAmount(effect.value)]
    case 'add': return ['a', choice(effect.target,EFFECT_TARGETS), encodeAmount(effect.value)]
    case 'multiply': return ['m', choice(effect.target,EFFECT_TARGETS), encodeAmount(effect.value)]
    case 'modifier': throw new SaveProblem('LANDING_EFFECT', 'Unsupported saved modifier effect.')
    default: return assertNever(effect, 'Saved effect')
  }
}
function readEffect(raw: unknown): SlotEffect | null {
  if (raw === null) return null
  const [kind, target, value] = tuple(raw, 3), type = choice(kind, ['r', 'a', 'm'])
  return type === 'r' ? { type: 'resource', currency: choice(target, CURRENCIES), value: decodeAmount(value) } : { type: type === 'a' ? 'add' : 'multiply', target: choice(target, EFFECT_TARGETS), value: decodeAmount(value) }
}
export function encodeSpin(spin: Spin): StoredSpin {
  return { ...(spin.calculationVersion>=17?{g:spin.feeds}:{}),...(spin.calculationVersion>=16?{f:spin.muffins?[...spin.muffins] as [number,number,number]:undefined}:{}),i: spin.id, t: spin.startedAt, d: spin.durationMs, v: spin.calculationVersion, c: spin.mainCurrency, u: snapshotUpgrades(spin.upgrades),...(spin.calculationVersion>=9?{z:spin.comboRotations!}:{}),...(spin.calculationVersion>=8?{j:[spin.comboUpgrades!.unlocked,spin.comboUpgrades!.strongo,spin.comboUpgrades!.congo,spin.comboUpgrades!.scaling] as [boolean,number,number,number]}:{}),
    l: spin.landings.map(l => ({ ...(spin.calculationVersion>=19?{x:l.wheelBaseCriticalChance}:{}),n: l.positionCount, ...(spin.calculationVersion>=8?{h:[l.combo!.previous.color,l.combo!.previous.count,l.slotColor!,l.combo!.color,l.combo!.count] as [Landing['slotColor'],number,Landing['slotColor'],Landing['slotColor'],number]}:{}),...(spin.calculationVersion >= 7 ? { y: l.wheelType!, q: [l.slotQuality!, l.slotPurity!, l.wheelQuality!, l.wheelPurity!] as [number, number, number, number] } : {}), w: [l.wheelId, l.wheelDefinitionId, l.wheelName, l.wheelColor, l.wheelLevel], s: [l.slotId, l.slotDefinitionId, l.slotName, l.slotLevel, l.slotTier], a: [l.from, l.travel, l.to, l.index], e: encodeEffect(l.effect), l: l.levelRule, o: l.operation, c: l.currency, b: encodeAmount(l.base), v: encodeAmount(l.value), k: [l.critical.chance, l.critical.roll, l.critical.hits] })),
    r: [encodeAmount(spin.pies.value), encodeAmount(spin.rotations.value), encodeAmount(spin.globalMultiplier.value),...(spin.calculationVersion>=15?[encodeAmount(spin.scraps!.value)]:[])] as [StoredAmount,StoredAmount,StoredAmount,StoredAmount?] }
}
export function readSpin(raw: unknown, check: (spin: Spin) => void = validateSpinSnapshot): Spin | null {
  if (raw === null) return null
  const r = object(raw)
  if (typeof r.v === 'number' && r.v > 20) throw new SaveProblem('SAVE_NEWER', 'This calculation needs a newer version of the game. It has been left untouched.')
  requireCheck(supportedInterpretation(r.v), 'SPIN_SCHEMA', 'Unsupported saved calculation version.')
  const version = r.v
  const policy=interpretation(version)
  validateSpinUpgrades(r.u)
  const upgrades = snapshotUpgrades(r.u)
  const j=version>=8?tuple(r.j,4):null
  const comboUpgrades=j?{unlocked:boolean(j[0]),strongo:number(j[1]),congo:number(j[2]),scaling:number(j[3])}:undefined
  if(comboUpgrades)validateComboInputs(comboUpgrades)
  const comboRotations=version>=9?boolean(r.z):undefined
  requireCheck(!comboRotations||!!comboUpgrades?.unlocked,'COMBO_ROTATIONS','Combo Rotations requires color combos.')
  const landings: Landing[] = list(r.l, 64, rawLanding => {
    const l = object(rawLanding), w = tuple(l.w, 5), s = tuple(l.s, 5), a = tuple(l.a, 4), k = tuple(l.k, 3)
    const wheelId = text(w[0]), wheelLevel = number(w[4]), slotId = s[0] === null ? null : text(s[0]), slotLevel = number(s[3])
    const effect = readEffect(l.e), levelRule = choice(l.l, ['quality-level', 'resource-flat', 'support-percent', 'none']), currency = choice(l.c, CURRENCIES)
    requireCheck(Number.isSafeInteger(wheelLevel) && wheelLevel >= (version === 5 ? 1 : 0) && Number.isSafeInteger(slotLevel) && slotLevel >= 0, 'LANDING_SCHEMA', 'Invalid frozen landing levels.')
    requireCheck(slotId === null ? effect === null : effect !== null, 'LANDING_EFFECT', 'Missing or unexpected frozen effect.')
    const ratings = version >= 7 ? tuple(l.q, 4).map(number) : null
    const wheelType = version >= 7 ? choice(l.y, ['Resource', 'Support', 'Modifier']) : undefined
    if (ratings) requireCheck((version>=20?validWheelRating:validItemRating)(ratings[2]) && (version>=20?validWheelRating:validItemRating)(ratings[3]) && (slotId === null ? ratings[0] === 0 && ratings[1] === 0 : validItemRating(ratings[0]) && validItemRating(ratings[1])), 'ITEM_QUALITY_PURITY', 'Invalid frozen quality/purity.')
    const frozen = ratings ? { slotQuality: ratings[0], slotPurity: ratings[1], wheelQuality: ratings[2], wheelPurity: ratings[3], wheelType } : {}
    const calculation = slotId === null ? leaf('0', 'Empty Position', wheelId, currency, currency, 'slot', 'slot.empty') : policy.slot({id:slotId,level:slotLevel,quality:ratings?.[0]??0,purity:ratings?.[1]??0},{effect:effect!,levelRule},wheelLevel,wheelType!,upgrades,currency)
    requireCheck(version>=19||l.x===undefined,'WHEEL_CRITICAL_BASE','Older spins cannot contain base critical chance.')
    const baseCriticalChance=version>=19?number(l.x):undefined
    const critical = policy.critical(wheelId,wheelLevel,upgrades,number(k[1]),slotId!==null,baseCriticalChance)
    requireCheck(critical.chance === number(k[0]) && critical.hits === number(k[2]), 'CRITICAL_RESULT', 'Accepted critical outcome disagrees with its frozen inputs.')
    const h=version>=8?tuple(l.h,5):null
    const color=(value:unknown)=>value===null?null:choice(value,COLOR_KEYS)
    const slotColor=h?color(h[2]):undefined,combo=h?policy.combo(wheelId,{color:color(h[0]),count:number(h[1])},slotColor!,comboUpgrades!):undefined
    if(h)requireCheck(combo!.color===color(h[3])&&combo!.count===number(h[4]),'COMBO_RESULT','Accepted combo count disagrees with its frozen inputs.')
    return { ...(baseCriticalChance===undefined?{}:{wheelBaseCriticalChance:baseCriticalChance}),...(h?{slotColor,combo}:{}), ...frozen, wheelId, wheelLevel, wheelDefinitionId: text(w[1]), wheelName: text(w[2]), wheelColor: text(w[3]), slotId,
      slotDefinitionId: s[1] === null ? null : text(s[1]), slotName: text(s[2]), slotLevel, slotTier: number(s[4]),
      positionCount: number(l.n), from: number(a[0]), travel: number(a[1]), to: number(a[2]), index: number(a[3]), effect, levelRule,
      operation: choice(l.o, ['none', 'resource', 'add', 'multiply']), currency, base: decodeAmount(l.b), value: decodeAmount(l.v), calculation, critical }
  })
  const muffins=version>=16?tuple(r.f,3).map(number) as [number,number,number]:undefined
  const feeds=version>=17?number(r.g):undefined
  const result = policy.rewards(landings,comboUpgrades,upgrades,comboRotations,muffins,feeds), totals = tuple(r.r, version>=15?4:3)
  requireCheck(result.pies.value === decodeAmount(totals[0]) && result.rotations.value === decodeAmount(totals[1]) && result.globalMultiplier.value === decodeAmount(totals[2]), 'SPIN_REWARD', 'Accepted rewards disagree with frozen calculation inputs.')
  if(version>=15)requireCheck(!!result.scraps&&result.scraps.value===decodeAmount(totals[3]),'SPIN_REWARD','Accepted Scrap rewards disagree with frozen inputs.')
  const spin: Spin = { ...(feeds===undefined?{}:{feeds}),...(muffins?{muffins}:{}),id: number(r.i), startedAt: number(r.t), durationMs: number(r.d), calculationVersion: r.v,...(version>=9?{comboRotations}:{}),...(comboUpgrades?{comboUpgrades}:{}), mainCurrency: choice(r.c, CURRENCIES), upgrades, landings, ...result }
  check(spin)
  return spin
}
