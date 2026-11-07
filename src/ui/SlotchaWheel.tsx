import { useEffect, useRef } from 'react'
import { point } from '../game/geometry'
import { weightedSectors } from '../game/weightedWheel'
import type { WeightedRoll } from '../game/slotchaTypes'
import { useFormatting } from './useFormatting'
export function SlotchaWheel({ roll, labels, stageStart, elapsed, reduced, colors }: { roll: WeightedRoll<string | number>; labels: string[]; stageStart: number; elapsed: () => number; reduced: boolean; colors?: readonly string[] }) {
  const rotating = useRef<SVGGElement>(null), { formatPercentage } = useFormatting()
  const sectors = weightedSectors(roll.entries), total = roll.entries.reduce((sum,e) => sum+e.weight,0)
  useEffect(() => {
    if (!rotating.current || reduced || stageStart < 0) return
    const animation = rotating.current.animate([{ transform: 'rotate(' + roll.from + 'deg)' }, { transform: 'rotate(' + (roll.from + roll.travel) + 'deg)' }], { duration: 3000, easing: 'cubic-bezier(0.15,0.65,0.25,1)', fill: 'forwards' })
    animation.currentTime = Math.max(0, Math.min(3000, elapsed() - stageStart))
    return () => animation.cancel()
  }, [roll, stageStart, elapsed, reduced])
  return <svg className="slotcha-wheel" viewBox="0 0 300 310" role="img" aria-label={labels.join(', ')}>
    <circle cx="150" cy="150" r="143" className="slotcha-rim" />
    <g ref={rotating} style={{ transformOrigin: '150px 150px', transform: 'rotate(' + (reduced && stageStart >= 0 ? roll.to : roll.from) + 'deg)' }}>
      {sectors.map((sector,i) => {
        const start=point(sector.start,140), end=point(sector.end,140), center=(sector.start+sector.end)/2, label=point(center,103)
        const path='M150 150 L'+start.x+' '+start.y+' A140 140 0 '+(sector.end-sector.start>180?1:0)+' 1 '+end.x+' '+end.y+' Z'
        return <g key={String(sector.value)}><title>{labels[i]+': '+formatPercentage(sector.weight/total*100)}</title>{sectors.length===1 ? <circle cx="150" cy="150" r="140" className="slotcha-sector" /> : <path d={path} className="slotcha-sector" style={{ fill: colors?.[i] ?? (i%2 ? '#e3b8b1' : '#d2a09a') }} />}<text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle" transform={'rotate('+center+','+label.x+','+label.y+')'}>{labels[i]}</text></g>
      })}
    </g>
    <circle cx="150" cy="150" r="29" className="slotcha-rim" /><path d="M138 3 L162 3 L150 28 Z" className="slotcha-pointer" />
  </svg>
}
