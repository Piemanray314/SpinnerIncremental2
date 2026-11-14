import {nonPieTerms,compressedScale} from './calculationV8'
import {resourceRewards} from './resourceRewardCore'
import {CalculationError} from './errors'
import {leaf} from './calculationV1'
import type {Landing,ComboInputs,SpinUpgrades} from './types'
export function calculateResourceRewards(landings:Landing[],inputs:ComboInputs,upgrades:SpinUpgrades,comboRotations=false){
 const rotations=resourceRewards(landings,inputs,upgrades,comboRotations,nonPieTerms,compressedScale,'rotations',undefined,true)
 if(!landings.some(landing=>landing.currency==='scraps'))return {...rotations,scraps:leaf('0','Starting Resource Total','all','scraps','scraps','reward','reward.scraps')}
 const scraps=resourceRewards(landings,inputs,upgrades,comboRotations,nonPieTerms,compressedScale,'scraps',rotations,true)
 if(!('scraps' in scraps))throw new CalculationError('RESOURCE_SCRAPS','Missing Scrap calculation.')
 return {...rotations,scraps:scraps.scraps}
}
