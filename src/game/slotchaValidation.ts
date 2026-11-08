import { slotchaRerollPrice, acceptedSlotchaPayment,currentSlotchaPayment } from './slotchaPricing'
import { SLOT_COLORS } from '../content/slotColors'
import { SLOT_COLOR_WORDS } from '../content/slotNames'
import { CalculationError } from './errors'
import { isAmount, decimal } from './numbers'
import { validItemRating } from './itemMath'
import { normalize } from './geometry'
import { weightedIndex, rolledValue } from './weightedWheel'
import { SLOTCHA_KINDS } from './slotchaTypes'
import type { SlotchaState, WeightedRoll } from './slotchaTypes'
const check = (condition: unknown, message: string) => { if (!condition) throw new CalculationError('SLOTCHA_SNAPSHOT', message) }
const integer = (n: number) => Number.isSafeInteger(n) && n >= 0
export function validateSlotcha(state: SlotchaState): void {
  check(state && integer(state.accepted) && integer(state.settled) && state.accepted === state.settled + Number(state.pending !== null || state.offer !== null) && Number.isFinite(state.readyAt) && state.readyAt >= 0 && (state.lastSlotId === null || typeof state.lastSlotId === 'string' && /^s[1-9]\d{0,5}$/.test(state.lastSlotId)), 'Invalid slot-roll sequence.')
  check((state.settled === 0) === (state.lastSlotId === null), 'Missing or unexpected latest acquired slot identity.')
  check(typeof state.giftGranted === 'boolean' && !(state.pending && state.offer), 'Invalid Slotcha choice state.')
  check(state.offer === null || (state.offer.version===4||state.offer.version===5), 'Unsupported unclaimed result.')
  const r = state.pending ?? state.offer
  if (!r) return
  check((r.version === 1 || (r.version === 2 || r.version === 3 || (r.version === 4||r.version === 5)) && r.pauseMs === 1000) && r.id === state.accepted && Number.isFinite(r.startedAt) && r.startedAt >= state.readyAt && r.stageMs === 3000 && (r.cooldownMs === 0 || r.cooldownMs === 60000), 'Unsupported slot-roll timing or version.')
  if (r.version!==1) check(Object.hasOwn(SLOT_COLORS,r.color) && Number.isInteger(r.wordIndex) && r.wordIndex>=0 && r.wordIndex<SLOT_COLOR_WORDS[r.color].length,'Invalid frozen appearance.')
  if(r.version===3 || (r.version===4||r.version===5))check(isAmount(r.paidRotations)&&r.paidRotations===(r.version===5?currentSlotchaPayment(r.id):acceptedSlotchaPayment(r.id)),'Invalid accepted Slotcha payment.')
  if((r.version===4||r.version===5)) check(integer(r.attempt) && r.attempt < Number.MAX_SAFE_INTEGER && isAmount(r.paidScraps) && r.paidScraps === (r.attempt === 0 ? '0' : slotchaRerollPrice(r.attempt-1).scraps), 'Invalid accepted reroll payment.')
  const validate = <T>(roll: WeightedRoll<T>, valid: (value: T) => boolean) => {
    check(roll && Array.isArray(roll.entries) && roll.entries.length >= 1 && roll.entries.length <= 20 && roll.entries.every(e => e && valid(e.value)) && new Set(roll.entries.map(e => e.value)).size === roll.entries.length, 'Invalid weighted roll entries.')
    check(integer(roll.index) && roll.index < roll.entries.length && roll.from === 0 && Number.isFinite(roll.to) && roll.to >= 0 && roll.to < 360 && Number.isFinite(roll.travel) && roll.travel >= 1080 && roll.travel < 1440 && Math.abs(normalize(roll.from + roll.travel) - roll.to) < 1e-7 && weightedIndex(roll.entries, -roll.to) === roll.index, 'Weighted landing and selected result disagree.')
  }
  validate(r.type, value => SLOTCHA_KINDS.includes(value))
  validate(r.quality, validItemRating); validate(r.purity, validItemRating)
  check([r.quality,r.purity].every(roll => roll.entries.every((e,i) => e.value === i+1)), 'Rating entries must cover 1 through the unlocked maximum.')
  validate(r.base, value => isAmount(value) && decimal(value).gt(0))
  const kind = rolledValue(r.type)
  check(r.type.entries.length === 4 && SLOTCHA_KINDS.every(k => r.type.entries.some(e => e.value === k)), 'Missing slot types.')
  const ranges = { pies: ['1','10'], rotations: ['0.1','1'], addition: ['0.5','5'], multiplier: ['1.6','2.5'] } as const
  const [minimum, maximum] = ranges[kind]
  check(r.base.entries.length === 10 && r.base.entries.every((e,i) => e.value === decimal(minimum).plus(decimal(maximum).minus(minimum).div(9).times(i)).toString()), 'Unsupported frozen base-value table.')
}
