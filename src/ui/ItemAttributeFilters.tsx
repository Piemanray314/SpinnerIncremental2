import { currencyName } from '../presentation/currencies'
import type { ItemType } from '../game/types'
import { CONDITIONS, subtypeOptions } from './itemFilters'
import type { RatingCondition, SlotSubtype } from './itemFilters'
const subtypeName=(subtype: SlotSubtype)=>subtype==='pies'||subtype==='rotations'||subtype==='scraps'?currencyName(subtype,undefined,'title'):subtype==='addition'?'Addition':'Multiplier'
export function SubtypeFilter({type,value,change}:{type:'All Types'|ItemType;value:SlotSubtype|null;change:(v:SlotSubtype|null)=>void}){
  const options=subtypeOptions(type),index=value===null?-1:options.indexOf(value)
  return <button aria-label="Filter Subtype" onClick={()=>change(index+1<options.length?options[index+1]:null)}>{value===null?'All Subtypes':subtypeName(value)}</button>
}
export function ItemAttributeFilters({quality,purity,qualities,purities,condition,setQuality,setPurity,setCondition}:{quality:number|null;purity:number|null;qualities:readonly number[];purities:readonly number[];condition:RatingCondition;setQuality(v:number|null):void;setPurity(v:number|null):void;setCondition(v:RatingCondition):void}){
  return <>{([['Quality',quality,qualities,setQuality],['Purity',purity,purities,setPurity]] as const).map(([name,value,options,change])=><label className="item-rating-filter" key={name}>{name}<select aria-label={'Filter '+name} value={value??''} onChange={event=>change(event.target.value===''?null:Number(event.target.value))}><option value="">Any</option>{options.map(rating=><option key={rating} value={rating}>{rating}</option>)}</select></label>)}<button aria-label="Rating Condition" onClick={()=>setCondition(CONDITIONS[(CONDITIONS.indexOf(condition)+1)%CONDITIONS.length])}>{condition}</button></>
}
