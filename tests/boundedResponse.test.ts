import {expect,it,vi} from 'vitest'
import {boundedResponse} from '../src/services/boundedResponse'
it('bounds response bytes before buffering and cancels oversized streams',async()=>{
 const cancel=vi.fn(),body=new ReadableStream({start(c){c.enqueue(new Uint8Array(5));c.enqueue(new Uint8Array(5))},cancel})
 await expect(boundedResponse(new Response(body),9,'Too large')).rejects.toThrow('Too large')
 expect(cancel).toHaveBeenCalledOnce()
 const text='{"value":"π"}'
 expect(await boundedResponse(new Response(text),new TextEncoder().encode(text).length,'Too large')).toBe(text)
})
