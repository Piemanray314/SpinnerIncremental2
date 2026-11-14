import {expect,it} from 'vitest'
import {sameStructuredValue} from '../src/persistence/structuredValue'
it('distinguishes complete structured originals even when JSON is identical',()=>{
 expect(sameStructuredValue({a:undefined},{})).toBe(false)
 expect(sameStructuredValue([undefined],Array(1))).toBe(false)
 expect(sameStructuredValue({a:[null,{b:2}]},{a:[null,{b:2}]})).toBe(true)
 expect(sameStructuredValue({},new Date())).toBe(false)
 const a:unknown[]=[];a.push(a);const b:unknown[]=[];b.push(b)
 expect(sameStructuredValue(a,b)).toBe(false)
})
