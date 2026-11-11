import {describe,it,expect} from 'vitest'
import fixtures from './fixtures/play11-18.json'
import {decodeSave,encodeSave} from '../src/persistence/codec'
import {settleSpin} from '../src/game/engine'
// Recorded once from untouched e2fdd13 using its frozen interpretations. These
// are regression goldens, not claimed artifacts from historical deployments.
describe('recorded Play 11–18 acceptance contracts',()=>{
 it.each(fixtures)('retains Play $version rewards through reload and exactly-once settlement',({version,wire,expected})=>{
  const state=decodeSave(wire),spin=state.pending!;expect(spin.calculationVersion).toBe(version)
  expect({pies:spin.pies.value,rotations:spin.rotations.value,scraps:spin.scraps?.value??'0',duration:spin.durationMs}).toEqual(expected)
  const done=settleSpin(state,spin.durationMs);expect(done.pies).toBe(expected.pies);expect(done.rotations).toBe(expected.rotations);expect(done.scraps).toBe(expected.scraps);expect(settleSpin(done,1000000)).toBe(done)
  expect(decodeSave(encodeSave(state)).pending).toEqual(spin)
 })
})
