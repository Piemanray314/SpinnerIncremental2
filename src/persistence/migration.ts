// Explicit owner-approved development reset before schema 13. This does not
// authorize future resets. Unknown newer schema/encoding/interpretations stay protected.
export { decodeSave } from './codec'
export function isDevelopmentSave(raw:unknown):boolean {
 if(typeof raw!=='object'||raw===null)return false
 const r=raw as Record<string,unknown>,v=r.version
 const record=(value:unknown):value is Record<string,unknown>=>typeof value==='object'&&value!==null&&!Array.isArray(value)
 if(typeof r.encoding==='number'&&r.encoding>1)return false
 if(record(r.pending)){const format=r.pending.v??r.pending.calculationVersion;if(typeof format==='number'&&format>(Number(v)<=8?6:7))return false}
 if(record(r.slotcha)&&record(r.slotcha.pending)&&typeof r.slotcha.pending.v==='number'&&r.slotcha.pending.v>(v===10?1:2))return false
 return Number.isInteger(v)&&Number(v)>=4&&Number(v)<=12&&r.tuning==='development-4'||v===1&&r.tuning==='provisional-1'||v===2&&r.tuning==='provisional-2'||v===3&&r.tuning==='development-3'
}
