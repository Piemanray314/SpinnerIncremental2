import { useEffect, useRef, useMemo } from 'react'
import { seekWheelAnimation, cancelWheelAnimation } from './wheelAnimation'
import { point } from '../game/geometry'
import { weightedDistribution } from '../game/weightedWheel'
import type { WeightedRoll,WeightedEntry } from '../game/slotchaTypes'
import { useFormatting } from './useFormatting'
export function SlotchaWheel({ roll, labels, stageStart, elapsed, reduced, colors }: { roll: Omit<WeightedRoll<string | number>,'entries'> & {entries:readonly WeightedEntry<string|number>[]}; labels: string[]; stageStart: number; elapsed: () => number; reduced: boolean; colors?: readonly string[] }) {
  const rotating = useRef<SVGGElement>(null), { formatPercentage } = useFormatting()
  const {sectors,total} = useMemo(()=>weightedDistribution(roll.entries),[roll.entries])
  const {from,travel,to}=roll
  useEffect(() => {
    if (!rotating.current || reduced || stageStart < 0) return
    const animation = seekWheelAnimation(rotating.current, from, travel, 3000, elapsed() - stageStart)
    return () => cancelWheelAnimation(animation)
  }, [from, travel, to, stageStart, elapsed, reduced])
  const model=useMemo(()=>sectors.map((sector,i)=>{
        const center=(sector.start+sector.end)/2,label=point(center,85)
        // Radial text fits the wheel radius even when a sector is a narrow sliver.
        const labelWidth=90,labelHeight=Math.min(17,Math.max(4,2*35*Math.tan(Math.min(90,(sector.end-sector.start)/2)*Math.PI/180)*.8))
        const fontSize=Math.min(labelHeight,labels[i].length?labelWidth/(labels[i].length*.65):17)
        const start=sectors.length===1?null:point(sector.start,140),end=sectors.length===1?null:point(sector.end,140)
        const path=start&&end?'M150 150 L'+start.x+' '+start.y+' A140 140 0 '+(sector.end-sector.start>180?1:0)+' 1 '+end.x+' '+end.y+' Z':''
        return {sector,i,center,label,fontSize,path}
      }),[sectors,labels])
  return <svg className="slotcha-wheel" viewBox="0 0 300 310" role="img" aria-label={labels.join(', ')}>
    <circle cx="150" cy="150" r="143" className="slotcha-rim" />
    <g ref={rotating} style={{ transformOrigin: '150px 150px', transform: 'rotate(' + (reduced || stageStart < 0 ? roll.to : roll.from) + 'deg)' }}>
      {model.map(({sector,i,center,label,fontSize,path}) => {
        return <g key={String(sector.value)}><title>{labels[i]+': '+formatPercentage(sector.weight/total*100)}</title>{sectors.length===1 ? <circle cx="150" cy="150" r="140" className="slotcha-sector" style={{fill:colors?.[i]??(i%2?'#e3b8b1':'#d2a09a')}} /> : <path d={path} className="slotcha-sector" style={{ fill: colors?.[i] ?? (i%2 ? '#e3b8b1' : '#d2a09a') }} />}<text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle" style={{fontSize}} transform={'rotate('+(center-90)+','+label.x+','+label.y+')'}>{labels[i]}</text></g>
      })}
    </g>
    <circle cx="150" cy="150" r="29" className="slotcha-rim" /><path d="M138 3 L162 3 L150 28 Z" className="slotcha-pointer" />
  </svg>
}
