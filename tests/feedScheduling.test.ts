import {expect,it} from 'vitest'
import {feedFrameDelay} from '../src/presentation/feedAnimation'
it('sleeps across still feed phases, retains animated fades and stops at completion',()=>{
 expect(feedFrameDelay(3000,false)).toBe(1000)
 expect(feedFrameDelay(4500,false)).toBe(0)
 expect(feedFrameDelay(4500,true)).toBe(2500)
 expect(feedFrameDelay(8700,false)).toBe(300)
 expect(feedFrameDelay(10001,true)).toBe(1999)
 expect(feedFrameDelay(13000,true)).toBe(0)
 expect(feedFrameDelay(14000,false)).toBeNull()
})
