import {LAST_GUIDE_STEP} from './guide'
import { SLOT_COLOR_WEIGHTS, SLOT_COLOR_WORDS, SLOT_RATING_WORDS } from './slotNames'
import { SLOTCHA, SLOTCHA_TYPES, SLOTCHA_QUALITY, SLOTCHA_PURITY, SLOTCHA_BASES, SLOTCHA_DEFINITIONS } from './slotcha'
import { weightedSectors } from '../game/weightedWheel'
import { validatePrice } from '../game/prices'
import { capacityFor } from '../game/itemMath'
import { SLOT_DEFINITIONS, STARTER, SUPPORT_GRANTS, WHEEL_DEFINITIONS } from './catalog'
import type { StarterRecipe } from './catalog'
import { freshUpgrades, UPGRADES } from './upgrades'
import type { UpgradeDefinition } from './upgrades'
import { assertUpgradeHandler, upgradeCost } from '../game/costs'
import { assertRewardEffect, effectType } from '../game/effects'
import { assertNever, requireConfiguration as check } from '../game/errors'
import { decimal, isAmount } from '../game/numbers'
import { SLOT_COLORS } from './slotColors'
import { SPIN_CURRENCIES as CURRENCIES, UPGRADE_IDS } from '../game/types'
import type { SlotDefinition, WheelDefinition } from '../game/types'

export interface Catalog {
  readonly slots: Readonly<Record<string, SlotDefinition>>
  readonly wheels: Readonly<Record<string, WheelDefinition>>
  readonly upgrades: readonly UpgradeDefinition[]
  readonly starter: StarterRecipe
  readonly grants: Readonly<Record<string, Readonly<{ wheelId: string; wheelDefinitionId: string; slotDefinitionId: string }>>>
}
export const CATALOG: Catalog = Object.freeze({ slots: SLOT_DEFINITIONS, wheels: WHEEL_DEFINITIONS, upgrades: UPGRADES, starter: STARTER, grants: SUPPORT_GRANTS })
const unique = (ids: readonly string[], context: string) => check(new Set(ids).size === ids.length, 'CATALOG_DUPLICATE', context + ': duplicate IDs.')
const reference = (condition: unknown, context: string) => check(condition, 'CATALOG_REFERENCE', context + ': missing or incompatible reference.')
const validCurrency=(value:string)=>CURRENCIES.some(c=>c===value)
const nonnegative = (value: number) => Number.isFinite(value) && value >= 0

// Run once before loading gameplay, and directly in tests. Never runs per frame/tick.
export function validateCatalog(catalog: Catalog = CATALOG, exhaustive = true): void {
  const { slots, wheels, upgrades, starter, grants } = catalog
  validatePrice(SLOTCHA.firstPrice)
  check(SLOT_RATING_WORDS.length===20 && Object.keys(SLOT_COLORS).every(color=>SLOT_COLOR_WORDS[color as keyof typeof SLOT_COLORS]?.length===5),'SLOTCHA_NAMES','Incomplete slot naming tables.')
  for (const entries of [SLOT_COLOR_WEIGHTS, SLOTCHA_TYPES, SLOTCHA_QUALITY, SLOTCHA_PURITY, ...Object.values(SLOTCHA_BASES)]) weightedSectors<string | number>(entries)

  unique(Object.values(slots).map(s => s.id), 'Slot definitions')
  unique(Object.values(wheels).map(w => w.id), 'Wheel definitions')
  unique(upgrades.map(u => u.id), 'Upgrades')
  for (const [key, slot] of Object.entries(slots)) {
    check(Object.hasOwn(SLOT_COLORS, slot.color), 'CATALOG_COLOR', key + ': unknown default slot color.')
    check(key === slot.id && key.length > 0, 'CATALOG_ID', 'Slot key must equal its ID.')
    check(isAmount(slot.effect.value) && decimal(slot.effect.value).gt(0), 'CATALOG_AMOUNT', key + ': invalid value (base must be positive).')
    effectType(slot.effect.type)
    assertRewardEffect(slot.effect.type)
    switch (slot.effect.type) {
      case 'resource': reference(validCurrency(slot.effect.currency), key + ' currency'); break
      case 'add': case 'multiply': reference(slot.effect.target === 'main' || validCurrency(slot.effect.target), key + ' target'); break
      case 'modifier': assertRewardEffect(slot.effect.type); break
      default: assertNever(slot.effect, 'Catalog effect')
    }
    check(['quality-level', 'none'].includes(slot.levelRule), 'UNSUPPORTED_HANDLER', key + ': unknown level rule.')
  }
  for (const [kind, id] of Object.entries(SLOTCHA_DEFINITIONS)) {
    const effect = slots[id]?.effect
    reference(effect && (kind === 'pies' || kind === 'rotations' || kind==='scraps' ? effect.type === 'resource' && effect.currency === kind : effect.type === (kind === 'addition' ? 'add' : 'multiply')), 'Slotcha type ' + kind)
  }
  for (const [key, wheel] of Object.entries(wheels)) {
    check(isAmount(wheel.baseValue) && decimal(wheel.baseValue).gt(0), 'CATALOG_AMOUNT', key + ': invalid wheel base.')
    check(key === wheel.id && key.length > 0, 'CATALOG_ID', 'Wheel key must equal its ID.')
    check(Number.isSafeInteger(wheel.maxSlots) && wheel.maxSlots > 0 && nonnegative(wheel.maxCapacity), 'CATALOG_CAPACITY', key + ': invalid positions or capacity.')
    reference(validCurrency(wheel.defaultCurrency), key + ' default currency')
    check(['Resource', 'Support', 'Modifier'].includes(wheel.type) && wheel.compatibleTypes.length > 0 && wheel.compatibleTypes.every(t => ['Resource', 'Support', 'Modifier'].includes(t)) && wheel.roles.length > 0 && wheel.roles.every(r => r === 'main' || r === 'support'), 'CATALOG_COMPATIBILITY', key + ': invalid types or roles.')
  }
  reference(upgrades.length === UPGRADE_IDS.length && UPGRADE_IDS.every(id => upgrades.some(u => u.id === id)), 'Upgrade registration')
  const defaults = freshUpgrades(), definitions = new Map(upgrades.map(u => [u.id, u]))
  reference(Object.keys(defaults).length === upgrades.length && upgrades.every(u => Object.hasOwn(defaults, u.id)), 'Upgrade defaults')
  for (const upgrade of upgrades) {
    check(typeof upgrade.id === 'string' && /^\d{6}$/.test(upgrade.id) && ['Slots', 'Wheels','Slotcha','Muffins'].includes(upgrade.category) && upgrade.id.slice(1, 3) === (upgrade.category === 'Slots' ? '00' : upgrade.category==='Wheels'?'01':upgrade.category==='Slotcha'?'02':'03'), 'CATALOG_UPGRADE_ID', 'Upgrade ID must be a six-digit string with its registered category code.')
    check(['level-only', 'owner-policy-required'].includes(upgrade.refundReset) && (!upgrade.grant || upgrade.refundReset === 'owner-policy-required'), 'CATALOG_REFUND', upgrade.id + ': missing safe refund-reset classification.')
    if(upgrade.visibility){const v=upgrade.visibility;check(Object.keys(v).every(k=>k==='minFeeds'||k==='minGuideStep'||k==='lifetimePiesAbove')&&(v.minFeeds===undefined||Number.isSafeInteger(v.minFeeds)&&v.minFeeds>=0)&&(v.minGuideStep===undefined||Number.isInteger(v.minGuideStep)&&v.minGuideStep>=0&&v.minGuideStep<=LAST_GUIDE_STEP)&&(v.lifetimePiesAbove===undefined||isAmount(v.lifetimePiesAbove)),'CATALOG_VISIBILITY','Unsupported upgrade visibility condition.')}
    assertUpgradeHandler(upgrade.id)
    check(Number.isSafeInteger(upgrade.maxLevel) && upgrade.maxLevel > 0, 'CATALOG_LEVEL', upgrade.id + ': invalid level limit.')
    if (upgrade.requires) reference(definitions.has(upgrade.requires), upgrade.id + ' prerequisite')
    if (upgrade.grant) reference(Object.hasOwn(grants, upgrade.grant) && upgrade.maxLevel === 1, upgrade.id + ' one-time grant')
    // Validate every list entry, including holes, and every currently finite formula level.
    if (exhaustive && upgrade.maxLevel <= 10000) {
      for (let level = 0; level < upgrade.maxLevel; level++) upgradeCost(upgrade, level)
    } else {
      if (upgrade.maxLevel > 10000) check(upgrade.cost.kind === 'formula', 'PRICE_COVERAGE', 'Unbounded upgrades require a supported formula.')
      const levels = upgrade.cost.kind === 'list' ? Array.from({length: upgrade.maxLevel}, (_,i)=>i) : upgrade.maxLevel <= 10000 ? [0, Math.min(1,upgrade.maxLevel-1), upgrade.maxLevel-1] : [0,1,10]
      for (const level of new Set(levels)) upgradeCost(upgrade,level)
    }
    const visited = new Set<string>()
    let current: UpgradeDefinition | undefined = upgrade
    while (current) {
      check(!visited.has(current.id), 'CATALOG_CYCLE', upgrade.id + ': cyclic prerequisite.')
      visited.add(current.id)
      current = current.requires ? definitions.get(current.requires) : undefined
    }
  }
  const placed: string[] = []
  const validateMount = (definitionId: string, ids: readonly (string | null)[], lookup: (id: string) => SlotDefinition | undefined) => {
    reference(Object.hasOwn(wheels, definitionId), definitionId)
    const frame = wheels[definitionId]
    reference(ids.length === frame.maxSlots, definitionId + ' positions')
    let capacity = 0
    for (const id of ids) if (id !== null) {
      const slot = lookup(id)
      reference(slot && frame.compatibleTypes.includes(effectType(slot.effect.type)), definitionId + ' slot ' + id)
      if (slot!.effect.type === 'modifier') assertRewardEffect(slot!.effect.type)
      else capacity += capacityFor(slot!.effect.value, slot!.effect.type, 1, 1)
    }
    reference(capacity <= frame.maxCapacity, definitionId + ' capacity')
  }
  unique(starter.slots.map(([id]) => id), 'Starting slots')
  unique(starter.wheels.map(w => w.id), 'Starting wheels')
  for (const [, definitionId] of starter.slots) reference(Object.hasOwn(slots, definitionId), 'Starting slot ' + definitionId)
  for (const wheel of starter.wheels) {
    validateMount(wheel.definitionId, wheel.slots, id => { const owned = starter.slots.find(([ownedId]) => ownedId === id); return owned && slots[owned[1]] })
    placed.push(...wheel.slots.filter((id): id is string => id !== null))
  }
  placed.push(...starter.inventory)
  unique(placed, 'Starting placement')
  reference(placed.length === starter.slots.length && placed.every(id => starter.slots.some(([ownedId]) => ownedId === id)), 'Starting ownership')
  const active = [starter.mainWheelId, ...starter.supportWheelIds]
  unique(active, 'Starting loadout')
  for (const [index, id] of active.entries()) {
    const wheel = starter.wheels.find(w => w.id === id)
    reference(wheel && wheels[wheel.definitionId].roles.includes(index === 0 ? 'main' : 'support'), 'Starting active wheel ' + id)
  }
  const grantIds = Object.values(grants).map(g => g.wheelId)
  unique([...starter.wheels.map(w => w.id), ...grantIds], 'Granted wheel identities')
  for (const grant of Object.values(grants)) {
    reference(Object.hasOwn(slots, grant.slotDefinitionId) && Object.hasOwn(wheels, grant.wheelDefinitionId), 'Support grant')
    validateMount(grant.wheelDefinitionId, [grant.slotDefinitionId,...Array<string|null>(wheels[grant.wheelDefinitionId].maxSlots-1).fill(null)], id => slots[id])
    reference(wheels[grant.wheelDefinitionId].roles.includes('support'), 'Support grant role')
  }
}

export const validateRuntimeCatalog = () => validateCatalog(CATALOG, false)
