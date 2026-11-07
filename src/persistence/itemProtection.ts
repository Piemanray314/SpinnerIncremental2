import { STARTER, SUPPORT_GRANTS, SLOT_DEFINITIONS } from '../content/catalog'
import { UPGRADE } from '../content/upgradeIds'
import type { GameState } from '../game/types'

// Approved conservative transition: old saves lack grant provenance. Protect
// all matching default grant candidates rather than guessing a single identity.
export function protectLegacyItems(state: GameState): GameState {
  const starterSlots = new Set(STARTER.slots.map(([id]) => id))
  const starterWheels = new Set([...STARTER.wheels.map(w => w.id), ...Object.values(SUPPORT_GRANTS).map(g => g.wheelId)])
  const grants = [state.upgrades[UPGRADE.anotherOne] ? SUPPORT_GRANTS.addition : null, state.upgrades[UPGRADE.multipliers] ? SUPPORT_GRANTS.multiplication : null].filter(g => g !== null)
  return { ...state,
    slots: state.slots.map(slot => ({ ...slot, scrapProtected: starterSlots.has(slot.id) || grants.some(g => {
      const d = SLOT_DEFINITIONS[g.slotDefinitionId]
      return slot.definitionId === d.id && slot.quality === 1 && slot.purity === 1 && slot.baseValue === d.effect.value && slot.color === d.color
    }) })),
    wheels: state.wheels.map(w => ({ ...w, scrapProtected: starterWheels.has(w.id) })),
  }
}
