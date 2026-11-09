import { UPGRADE } from '../content/upgradeIds'
import type { GameState, GlobalUpgrades } from './types'

export const buildUnlocked = (state: Pick<GameState, 'upgrades'> & Partial<Pick<GameState,'prestige'>>) => (state.prestige?.feeds??0)>0||state.upgrades[UPGRADE.anotherOne] > 0
export const multiplicationUnlocked = (state: Pick<GameState, 'upgrades'>) => state.upgrades[UPGRADE.multipliers] > 0
export const supportCapacity = (upgrades: GlobalUpgrades) => upgrades[UPGRADE.anotherOne] + upgrades[UPGRADE.multipliers] + upgrades[UPGRADE.additionalWheelSlot]
