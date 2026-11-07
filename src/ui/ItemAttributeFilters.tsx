import { ITEM_RATINGS } from '../game/itemMath'
export function ItemAttributeFilters({ quality, purity, setQuality, setPurity }: { quality: number | null; purity: number | null; setQuality(v: number | null): void; setPurity(v: number | null): void }) {
  return <div className="item-attribute-filters">{([['Quality', quality, setQuality], ['Purity', purity, setPurity]] as const).map(([name, value, change]) => <label key={name}>{name}<select aria-label={'Filter ' + name} value={value ?? ''} onChange={event => change(event.target.value === '' ? null : Number(event.target.value))}><option value="">Any</option>{ITEM_RATINGS.map(rating => <option key={rating} value={rating}>{rating}</option>)}</select></label>)}</div>
}
