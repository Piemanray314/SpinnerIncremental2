import type {CSSProperties} from 'react'
import type {SlotMark} from '../presentation/slotMarks'
import {SLOT_COLORS} from '../content/slotColors'
export function ItemIcon({ color, wheel = false, mark }: { color: string; wheel?: boolean; mark?:SlotMark|null }) {
  return <svg className="item-icon" viewBox="0 0 100 100" aria-hidden="true" style={{ color,'--slot-ink':color===SLOT_COLORS.black?'#f4eee2':'#344035' } as CSSProperties}>
    {wheel ? <><circle cx="50" cy="50" r="40" /><path d="M50 10V90M10 50H90" /><circle cx="50" cy="50" r="9" /></> : <path d="M10 40 Q50 2 90 40 L50 84 Z" />}
    {!wheel&&mark&&<text className="slot-type-mark" data-slot-mark={mark} x="50" y="48" textAnchor="middle" dominantBaseline="middle">{mark}</text>}
  </svg>
}
