import {amount,decimal} from './numbers'
import type {Amount} from './numbers'
import {CalculationError} from './errors'
function parsedFactor(multiplier:Amount){
 const m=decimal(multiplier)
 if(!m.isFinite()||m.lt(1))throw new CalculationError('RESOURCE_MULTIPLIER','Logarithmic resource multipliers must be finite and at least one.')
 return m
}
export function assertLogarithmicFactor(multiplier:Amount):void{parsedFactor(multiplier)}
export function logarithmicMultiplier(multiplier:Amount):Amount{
 return amount(parsedFactor(multiplier).log(10).plus(1))
}
