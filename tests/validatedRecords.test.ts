import {describe,it,expect,vi} from 'vitest'
import {validatedRecords} from '../src/persistence/validatedRecords'
import {decodeSave,encodeSave} from '../src/persistence/codec'
import {freshState} from '../src/game/engine'
describe('complete structured checkpoint validation reuse',()=>{
 it('reuses exact values but validates JSON-equivalent extra properties and sparse arrays',()=>{
  const decode=vi.fn(decodeSave),cache=validatedRecords(decode,s=>s.revision),wire=encodeSave(freshState())
  expect(cache.revision(wire)).toBe(0);expect(cache.revision(structuredClone(wire))).toBe(0);expect(decode).toHaveBeenCalledTimes(1)
  cache.revision({...wire,extra:undefined});expect(decode).toHaveBeenCalledTimes(2)
  const sparse=structuredClone(wire);delete sparse.wheels[0].s[0];expect(()=>cache.revision(sparse)).toThrow();expect(decode).toHaveBeenCalledTimes(3)
 })
 it('keeps a detached representation and rejects changes at the same revision',()=>{
  const cache=validatedRecords(decodeSave,s=>s.revision),wire=encodeSave(freshState());cache.revision(wire)
  wire.pies=['invalid',0];expect(()=>cache.revision(wire)).toThrow()
  expect(()=>cache.revision({...encodeSave(freshState()),version:999})).toThrow(/newer/)
 })
 it('bounds retained records and clears them on close',()=>{
  const decode=vi.fn(decodeSave),cache=validatedRecords(decode,s=>s.revision),wires=Array.from({length:5},(_,revision)=>encodeSave({...freshState(),revision}))
  for(const wire of wires)cache.revision(wire);expect(decode).toHaveBeenCalledTimes(5)
  cache.revision(wires[4]);expect(decode).toHaveBeenCalledTimes(5);cache.revision(wires[0]);expect(decode).toHaveBeenCalledTimes(6)
  cache.clear();cache.revision(wires[0]);expect(decode).toHaveBeenCalledTimes(7)
 })
})
