import {calculateResourceRewards} from './resourceRewards'
import {applyMuffinRewards,linearRegularFactor} from './muffinRewards'
import type {ComboInputs,Landing,SpinUpgrades} from './types'
// Frozen Play17: linear Regular, then feed factors, then final Raisin.
export function calculateFeedRewards(landings:Landing[],combo:ComboInputs,upgrades:SpinUpgrades,rotations=false,levels:readonly number[]=[0,0,0],feeds=0){
 return applyMuffinRewards(calculateResourceRewards(landings,combo,upgrades,rotations),levels,linearRegularFactor,feeds)
}
