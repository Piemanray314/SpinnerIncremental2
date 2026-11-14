import {beforeAutomation} from './fixtures/beforeAutomation'
import {createHash} from 'node:crypto'
import {expect,it} from 'vitest'
import play from './fixtures/play19-20.json'
import wheels from './fixtures/wheelchaRecorded.json'
import {decodeSave,encodeSave} from '../src/persistence/codec'
import {settleSpin} from '../src/game/engine'
import {generateWheelcha,createRolledWheel} from '../src/game/wheelcha'
it.each(play)('preserves recorded funded Play $version payouts, timing and complete settled wire',golden=>{
 const state=decodeSave(golden.wire),spin=state.pending!
 expect({pies:spin.pies.value,rotations:spin.rotations.value,scraps:spin.scraps?.value??'0',duration:spin.durationMs}).toEqual(golden.expected)
 const done=settleSpin(state,spin.durationMs)
 expect(createHash('sha256').update(JSON.stringify(beforeAutomation(encodeSave(done)))).digest('hex')).toBe(golden.settledSha256)
 expect(settleSpin(done,spin.durationMs)).toBe(done)
})
it.each(wheels)('preserves recorded Wheelcha seed $seed result and draw consumption',golden=>{
 let state=golden.seed,draws=0
 const random=()=>{draws++;state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 const roll=generateWheelcha(1,1000,random,[80,50])
 expect(draws).toBe(golden.draws);expect(roll).toEqual(golden.roll)
 expect(createRolledWheel('baseline-wheel',roll)).toEqual(golden.wheel)
})
