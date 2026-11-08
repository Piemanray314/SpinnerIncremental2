import {amount,decimal} from './numbers'
import type {Amount} from './numbers'
import {CalculationError} from './errors'
export function assertLogarithmicFactor(multiplier:Amount):void{
 const m=decimal(multiplier)
 if(!m.isFinite()||m.lt(1))throw new CalculationError('RESOURCE_MULTIPLIER','Logarithmic resource multipliers must be finite and at least one.')
}
export function logarithmicMultiplier(multiplier:Amount):Amount{
 assertLogarithmicFactor(multiplier)
 return amount(decimal(multiplier).log(10).plus(1))
}
