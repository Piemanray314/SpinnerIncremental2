import {freshWheelcha} from '../game/wheelchaTypes'
import type {WheelchaRoll,WheelchaStage,WheelchaState,WheelchaStats} from '../game/wheelchaTypes'
import {validateWheelcha} from '../game/wheelcha'
import {SLOT_COLORS} from '../content/slotColors'
import {object,number,text,tuple,list,choice} from './fields'
import {SaveProblem,requireCheck} from './errors'
const colors=Object.keys(SLOT_COLORS) as (keyof typeof SLOT_COLORS)[]
export function readWheelchaStats(raw:unknown):WheelchaStats{const a=tuple(raw,3);return {color:choice(a[0],colors),baseCapacity:number(a[1]),baseCriticalChance:number(a[2])}}
function readRoll(raw:unknown,maximum:number):WheelchaRoll|null{
 if(raw===null)return null;const a=object(raw);if(typeof a.version==='number'&&a.version>maximum)throw new SaveProblem('SAVE_NEWER','This wheel roll needs a newer version. Original progress was preserved.')
 requireCheck(a.version===1||a.version===2,'WHEELCHA_SNAPSHOT','Unknown wheel acquisition interpretation.')
 const result=object(a.result)
 const upgrades=a.version===2?tuple(a.upgrades,2).map(number) as [number,number]:undefined
 return {...(a.version===2?{version:2 as const,upgrades:upgrades!}:{version:1 as const}),id:number(a.id),startedAt:number(a.startedAt),stageMs:number(a.stageMs) as 3000,pauseMs:number(a.pauseMs) as 1000,paidScraps:text(a.paidScraps),result:{color:choice(result.color,colors),positions:number(result.positions),quality:number(result.quality),purity:number(result.purity),baseCapacity:number(result.baseCapacity),baseCriticalChance:number(result.baseCriticalChance)},stages:list(a.stages,a.version===1?21:181,raw=>{const s=object(raw),kind=choice(s.kind,['hit','bonus']),roll=object(s.roll);return {kind,roll:{entries:list(roll.entries,6,raw=>{const e=object(raw);return {value:kind==='hit'?choice(e.value,['red','green']):choice(e.value,['fewer','capacity','purity','quality','critical','more']),weight:number(e.weight)}}),index:number(roll.index),from:number(roll.from),travel:number(roll.travel),to:number(roll.to)}} as WheelchaStage})}
}
export function readWheelcha(raw:unknown,maximum=2):WheelchaState{const s=object(raw),state={...freshWheelcha(),accepted:number(s.accepted),claimed:number(s.claimed),pending:readRoll(s.pending,maximum),offer:readRoll(s.offer,maximum),lastWheelId:s.lastWheelId===null?null:text(s.lastWheelId)};validateWheelcha(state);return state}
export function encodeWheelcha(state:WheelchaState):WheelchaState{validateWheelcha(state);return structuredClone(state)}
