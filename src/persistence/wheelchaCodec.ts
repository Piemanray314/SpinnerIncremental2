import {freshWheelcha} from '../game/wheelchaTypes'
import type {WheelchaRoll,WheelchaStage,WheelchaState,WheelchaStats,WheelchaResult} from '../game/wheelchaTypes'
import {validateWheelcha} from '../game/wheelcha'
import {SLOT_COLORS} from '../content/slotColors'
import {object,number,text,tuple,list,choice} from './fields'
import {SaveProblem,requireCheck} from './errors'
const colors=Object.keys(SLOT_COLORS) as (keyof typeof SLOT_COLORS)[]
export function readWheelchaStats(raw:unknown):WheelchaStats{
 const values=tuple(raw,3)
 return {color:choice(values[0],colors),baseCapacity:number(values[1]),baseCriticalChance:number(values[2])}
}
function readResult(raw:unknown):WheelchaResult{
 const result=object(raw)
 return {
  color:choice(result.color,colors),
  positions:number(result.positions),
  quality:number(result.quality),
  purity:number(result.purity),
  baseCapacity:number(result.baseCapacity),
  baseCriticalChance:number(result.baseCriticalChance),
 }
}
function readStage(raw:unknown):WheelchaStage{
 const stage=object(raw),kind=choice(stage.kind,['hit','bonus']),roll=object(stage.roll)
 const entries=list(roll.entries,6,raw=>{
  const entry=object(raw)
  return {value:kind==='hit'?choice(entry.value,['red','green']):choice(entry.value,['fewer','capacity','purity','quality','critical','more']),weight:number(entry.weight)}
 })
 return {kind,roll:{entries,index:number(roll.index),from:number(roll.from),travel:number(roll.travel),to:number(roll.to)}} as WheelchaStage
}
function readRoll(raw:unknown,maximum:number):WheelchaRoll|null{
 if(raw===null)return null
 const roll=object(raw)
 if(typeof roll.version==='number'&&roll.version>maximum)throw new SaveProblem('SAVE_NEWER','This wheel roll needs a newer version. Original progress was preserved.')
 requireCheck(roll.version===1||roll.version===2,'WHEELCHA_SNAPSHOT','Unknown wheel acquisition interpretation.')
 const version=roll.version===2?{version:2 as const,upgrades:tuple(roll.upgrades,2).map(number) as [number,number]}:{version:1 as const}
 return {
  ...version,
  id:number(roll.id),
  startedAt:number(roll.startedAt),
  stageMs:number(roll.stageMs) as 3000,
  pauseMs:number(roll.pauseMs) as 1000,
  paidScraps:text(roll.paidScraps),
  result:readResult(roll.result),
  stages:list(roll.stages,roll.version===1?21:181,readStage),
 }
}
export function readWheelcha(raw:unknown,maximum=2,check=validateWheelcha):WheelchaState{
 const saved=object(raw),state={
  ...freshWheelcha(),
  accepted:number(saved.accepted),
  claimed:number(saved.claimed),
  pending:readRoll(saved.pending,maximum),
  offer:readRoll(saved.offer,maximum),
  lastWheelId:saved.lastWheelId===null?null:text(saved.lastWheelId),
 }
 check(state)
 return state
}
export function encodeWheelcha(state:WheelchaState,check=validateWheelcha):WheelchaState{
 check(state)
 return structuredClone(state)
}
