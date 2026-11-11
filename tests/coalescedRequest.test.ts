import {describe,it,expect,vi} from 'vitest'
import {coalescedRequest} from '../src/services/coalescedRequest'
const deferred=<T>()=>{let resolve!:(value:T)=>void,reject!:(error:unknown)=>void;const promise=new Promise<T>((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject}}
describe('shared session transport',()=>{
 it('shares compatible reads while one caller can cancel independently',async()=>{
  const pending=deferred<string>(),run=vi.fn(()=>pending.promise),shared=coalescedRequest(run),a=new AbortController(),b=new AbortController()
  const first=shared.read(a.signal),second=shared.read(b.signal);await Promise.resolve();expect(run).toHaveBeenCalledTimes(1)
  const rejected=expect(first).rejects.toBe('cancel caller');a.abort('cancel caller');await rejected
  expect(run.mock.calls[0]).toBeDefined();pending.resolve('profile');await expect(second).resolves.toBe('profile')
 })
 it('cancels transport when its last caller leaves and lets a new caller retry',async()=>{
  const pending=[deferred<number>(),deferred<number>()],signals:AbortSignal[]=[]
  const shared=coalescedRequest(signal=>{signals.push(signal);return pending[signals.length-1].promise}),a=new AbortController()
  const old=shared.read(a.signal);await Promise.resolve();const rejected=expect(old).rejects.toBe('cancel all');a.abort('cancel all');await rejected;expect(signals[0].aborted).toBe(true)
  const next=shared.read(new AbortController().signal);await Promise.resolve();expect(signals).toHaveLength(2);pending[0].resolve(1);pending[1].resolve(2);await expect(next).resolves.toBe(2)
 })
 it('does not cache transport failures',async()=>{
  const run=vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('online'),shared=coalescedRequest(run)
  await expect(shared.read(new AbortController().signal)).rejects.toThrow('offline');await expect(shared.read(new AbortController().signal)).resolves.toBe('online');expect(run).toHaveBeenCalledTimes(2)
 })
})
