import { ItemIcon } from './ItemIcon'
import { useFormatting } from './useFormatting'
export function ItemThumbnail({ color, wheel = false, tier, quality, purity }: { color: string; wheel?: boolean; tier?: number; quality: number; purity: number }) {
  const { formatNumber } = useFormatting()
  return <span className="item-thumbnail">
    <ItemIcon color={color} wheel={wheel} />
    {tier !== undefined && <span className="thumbnail-tier" title={'Tier: ' + tier}>T{formatNumber(tier)}</span>}
    <span className="thumbnail-quality" title={'Quality: ' + quality}>Q{formatNumber(quality)}</span>
    <span className="thumbnail-purity" title={'Purity: ' + purity}>P{formatNumber(purity)}</span>
  </span>
}
