import {calculateQuadraticMuffinRewards} from './quadraticMuffinRewards'
import {calculateFeedRewards} from './feedRewards'
import {calculateMuffinRewards} from './muffinRewards'
import {slotCalculationV8} from './calculationV8'
import {calculateResourceRewards as resourcesV3} from './resourceRewardsV3'
import {slotCalculationV7} from './calculationV7'
import {calculateResourceRewards as resourcesV2} from './resourceRewardsV2'
import { calculate, criticalCalculation, slotCalculationV1 } from './calculationV1'
import { slotCalculationV2 } from './calculationV2'
import { slotCalculationV3 } from './calculationV3'
import { slotCalculationV4 } from './calculationV4'
import { slotCalculationV5 } from './calculationV5'
import { slotCalculationV6 } from './calculationV6'
import { criticalCalculation as currentCritical } from './trace'
import { comboOutcome as comboV1, calculateWithCombos as rewardsV1 } from './combosV1'
import { comboOutcome, calculateWithCombos } from './combos'
import { calculateResourceRewards as resourcesV1 } from './resourceRewardsV1'
import { calculateResourceRewards } from './resourceRewards'
import { COMBO_RULES_V1 } from '../content/comboRules'
import { CalculationError } from './errors'
import type { Spin, Landing, ComboInputs, SpinUpgrades } from './types'
type Interpretation = {
  slot: typeof slotCalculationV6
  critical: (
    id: string,
    level: number,
    upgrades: SpinUpgrades,
    roll: number,
    eligible: boolean,
    baseCriticalChance?:number,
  ) => Landing['critical']
  combo: typeof comboOutcome
  rewards: (
    landings: Landing[],
    combo: ComboInputs | undefined,
    upgrades: SpinUpgrades,
    rotations?: boolean,
    muffins?:[number,number,number],feeds?:number,
  ) => Pick<Spin, 'pies' | 'rotations' | 'globalMultiplier'> & Pick<Spin,'scraps'>
}
const legacy: Interpretation = {
  slot: (s, d, l, _t, u, c) => slotCalculationV1(s, d, l, u, c),
  critical: (id, l, u, r) => criticalCalculation(id, l, u, r),
  combo: comboV1,
  rewards: (l) => calculate(l),
}
const quality: Interpretation = { ...legacy, slot: slotCalculationV2 }
const combos: Interpretation = {
  ...quality,
  critical: (id, l, u, r) =>
    criticalCalculation(id, l, u, r, COMBO_RULES_V1.baseCriticalMultiplier),
  rewards: (l, c) => rewardsV1(l, c!),
}
const play9: Interpretation = {
  ...quality,
  critical: currentCritical,
  combo: comboOutcome,
  rewards: (l, c, _u, r) => calculateWithCombos(l, c!, r),
}
// One closed dispatch table. Retained policies never read current catalogs or prices.
const interpretations: Readonly<Record<Spin['calculationVersion'], Interpretation>> = Object.freeze(
  {
    5: legacy,
    6: legacy,
    7: quality,
    8: combos,
    9: play9,
    10: { ...play9, slot: slotCalculationV3 },
    11: { ...play9, slot: slotCalculationV4 },
    12: { ...play9, slot: slotCalculationV5, rewards: (l, c, u, r) => resourcesV1(l, c!, u, r) },
    14: { ...play9, slot: slotCalculationV7, rewards: (l,c,u,r)=>resourcesV3(l,c!,u,r) },
    20:{...play9,critical:(id,l,u,roll,eligible,base=0)=>currentCritical(id,l+base,u,roll,eligible),slot:slotCalculationV8,rewards:(l,c,u,roll,m,f)=>calculateQuadraticMuffinRewards(l,c!,u,roll,m,f)},
    19:{...play9,critical:(id,l,u,roll,eligible,base=0)=>currentCritical(id,l+base,u,roll,eligible),slot:slotCalculationV8,rewards:(l,c,u,roll,m,f)=>calculateQuadraticMuffinRewards(l,c!,u,roll,m,f)},
    18:{...play9,slot:slotCalculationV8,rewards:(l,c,u,r,m,f)=>calculateQuadraticMuffinRewards(l,c!,u,r,m,f)},
    17:{...play9,slot:slotCalculationV8,rewards:(l,c,u,r,m,f)=>calculateFeedRewards(l,c!,u,r,m,f)},
    16:{...play9,slot:slotCalculationV8,rewards:(l,c,u,r,m)=>calculateMuffinRewards(l,c!,u,r,m)},
    15: { ...play9, slot: slotCalculationV8, rewards: (l,c,u,r)=>calculateResourceRewards(l,c!,u,r) },
    13: {
      ...play9,
      slot: slotCalculationV6,
      rewards: (l, c, u, r) => resourcesV2(l, c!, u, r),
    },
  },
)
Object.values(interpretations).forEach(Object.freeze)
export function supportedInterpretation(version: unknown): version is Spin['calculationVersion'] {
  return typeof version === 'number' && Object.hasOwn(interpretations, version)
}
export function interpretation(version: number): Readonly<Interpretation> {
  if (!supportedInterpretation(version))
    throw new CalculationError('SPIN_SCHEMA', 'Unsupported saved calculation version.')
  return interpretations[version]
}
