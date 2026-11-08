import { nonPieTerms, compressedScale } from './calculationV5'
import { resourceRewards } from './resourceRewardCore'
import type { Landing, ComboInputs, SpinUpgrades } from './types'
// The policy stays frozen with its accepted calculation format.
export function calculateResourceRewards(
  landings: Landing[],
  inputs: ComboInputs,
  upgrades: SpinUpgrades,
  comboRotations = false,
) {
  return resourceRewards(landings, inputs, upgrades, comboRotations, nonPieTerms, compressedScale)
}
