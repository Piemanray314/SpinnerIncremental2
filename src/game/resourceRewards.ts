import {nonPieTerms,compressedScale} from './calculationV8'
import {resourceRewards} from './resourceRewardCore'
import {CalculationError} from './errors'
import type {Landing,ComboInputs,SpinUpgrades} from './types'
export function calculateResourceRewards(landings:Landing[],inputs:ComboInputs,upgrades:SpinUpgrades,comboRotations=false){
 const rotations=resourceRewards(landings,inputs,upgrades,comboRotations,nonPieTerms,compressedScale,'rotations')
 const scraps=resourceRewards(landings,inputs,upgrades,comboRotations,nonPieTerms,compressedScale,'scraps')
 if(!('scraps' in scraps))throw new CalculationError('RESOURCE_SCRAPS','Missing Scrap calculation.')
 return {...rotations,scraps:scraps.scraps}
}
