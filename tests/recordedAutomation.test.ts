import {beforeAutomation} from './fixtures/beforeAutomation'
import {createHash} from 'node:crypto'
import {it,expect} from 'vitest'
import records from './fixtures/autobuyRecorded.json'
import {autoBuy} from '../src/game/feed'
import {decodeSave,encodeSave} from '../src/persistence/codec'
const canonical=(value:unknown):unknown=>value&&typeof value==='object'?Array.isArray(value)?value.map(canonical):Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,item])=>[key,canonical(item)])):value
it.each(records)('preserves all recorded automation checkpoints and RNG for seed $seed',record=>{
 let state=decodeSave(record.initial),seed=record.seed,draws=0
 const original=structuredClone(state),random=()=>{draws++;seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<record.steps.length;i++){
  const before=structuredClone(state),source=state
  state=autoBuy(state,(i+1)*1000,random)
  expect(source).toEqual(before)
  expect(draws).toBe(record.steps[i].draws)
  expect(createHash('sha256').update(JSON.stringify(canonical(beforeAutomation(encodeSave(state))))).digest('hex')).toBe(record.steps[i].sha256)
 }
 expect(decodeSave(record.initial)).toEqual(original)
})
