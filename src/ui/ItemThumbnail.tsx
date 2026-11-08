import {slotTypeMark} from '../presentation/slotMarks'
import type {SlotEffect} from '../game/types'
import { ItemIcon } from './ItemIcon'
import { useFormatting } from './useFormatting'
export function ItemThumbnail({ color, wheel = false, tier, quality, purity, effect }: { color: string; wheel?: boolean; tier?: number; quality: number; purity: number; effect?:SlotEffect }) {
  const { formatNumber } = useFormatting()
  return <span className="item-thumbnail">
    <ItemIcon color={color} wheel={wheel} mark={slotTypeMark(effect)} />
    {tier !== undefined && <span className="thumbnail-tier" title={'Tier: ' + tier}>T{formatNumber(tier)}</span>}
    <span className="thumbnail-quality" title={'Quality: ' + quality}>Q{formatNumber(quality)}</span>
    <span className="thumbnail-purity" title={'Purity: ' + purity}>P{formatNumber(purity)}</span>
  </span>
}
