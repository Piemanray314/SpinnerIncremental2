import {describe,it,expect} from 'vitest'
import {logarithmicMultiplier} from '../src/game/logarithmicMultiplier'
import {amount,decimal} from '../src/game/numbers'
describe('logarithmic resource multiplier primitive',()=>{
 it.each([['1','1'],['10','2'],['100','3'],['1000','4'],['1e+1000','1001']])('maps%s to%s',(input,expected)=>expect(logarithmicMultiplier(input)).toBe(expected))
 it('compresses the combined product once, using Decimal throughout',()=>{expect(logarithmicMultiplier(amount(decimal(10).times(10)))).toBe('3');expect(amount(decimal(logarithmicMultiplier('10')).times(logarithmicMultiplier('10')))).toBe('4')})
 it.each(['0','0.5','-1','Infinity','NaN'])('rejects an unsupported multiplier%s',input=>expect(()=>logarithmicMultiplier(input)).toThrow())
})
