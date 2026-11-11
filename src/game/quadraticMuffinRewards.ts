import {calculateResourceRewards} from './resourceRewards'
import {applyMuffinRewards} from './muffinRewards'
import {regularMuffinFactor} from './muffinBonuses'
import type {ComboInputs,Landing,SpinUpgrades} from './types'
export function calculateQuadraticMuffinRewards(landings:Landing[],combo:ComboInputs,upgrades:SpinUpgrades,rotations=false,levels:readonly number[]=[0,0,0],feeds=0){
 return applyMuffinRewards(calculateResourceRewards(landings,combo,upgrades,rotations),levels,regularMuffinFactor,feeds)
}
