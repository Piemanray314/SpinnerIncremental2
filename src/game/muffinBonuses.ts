import {amount,decimal} from './numbers'
export const regularMuffinFactor=(level:number)=>amount(decimal(level).times(decimal(level).plus(2)).times(2).plus(1))
