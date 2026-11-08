import { wheelMultiplier } from '../game/trace'
import type { ItemType } from '../game/types'
import { useFormatting } from './useFormatting'
export function WheelProduction({level,to=level,type}:{level:number;to?:number;type:ItemType}){
  const {formatMultiplier}=useFormatting()
  const effect=(currency:'pies'|'rotations')=>{const from=wheelMultiplier(level,type,currency),next=wheelMultiplier(to,type,currency);return <span title={formatMultiplier(from,{display:'exact'})+(to!==level?' → '+formatMultiplier(next,{display:'exact'}):'')}>{formatMultiplier(from)}{to!==level&&<> → {formatMultiplier(next)}</>}</span>}
  return type==='Resource'?<>{effect('pies')} to Pies / {effect('rotations')} to Non-Pie Resources</>:<>{effect('pies')} to All Eligible Slots</>
}
