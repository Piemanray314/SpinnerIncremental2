import {memo} from 'react'
import {NewBadge} from './NewBadge'
import {ItemThumbnail} from './ItemThumbnail'
import type {SlotEffect,SlotInstance,WheelInstance} from '../game/types'
import {RowPurchaseButtons} from './RowPurchases'

// A row has a thumbnail, a reserved title/meta area, an optional fixed-size
// value and a footer. Only the title participates in automatic font fitting.
export const CollectionRow=memo(function CollectionRow({id,kind,name,label,title,selected,recent,isNew,grid,onSelect,color,effect,tier,quality,purity,meta,secondaryMeta,value,capacity,placement,traits,quest=false,purchaseItem}: {
  id:string;kind:'slot'|'wheel';name:string;label:string;title:string;selected:boolean;recent:boolean;isNew:boolean;grid:boolean
  onSelect:(id:string)=>void;color:string;effect?:SlotEffect;tier?:number;quality:number;purity:number
  meta:string;secondaryMeta?:string;value?:string;capacity?:string;placement:string;traits:string|readonly string[];quest?:boolean
  purchaseItem?:SlotInstance|WheelInstance
}){
  const className='item-row '+kind+'-row '+(selected?'selected'+(recent?' last-selected':''):'')
  const content=<>
    <NewBadge visible={isNew}/>{quest&&<i className="guide-badge" data-guide-target="build:choose-support" title="Current Quest" aria-hidden="true"/>}
    <ItemThumbnail color={color} wheel={kind==='wheel'} effect={effect} tier={tier} quality={quality} purity={purity}/>
    {!grid&&<>
      <span className="item-summary"><strong title={name}>{name}</strong>{secondaryMeta===undefined?<span className="item-meta">{meta}</span>:<span className="wheel-row-stats item-meta"><span>{meta}</span><span>{secondaryMeta}</span></span>}</span>
      {value!==undefined&&<span className="item-value"><b>{value}</b><small>{capacity} Capacity</small></span>}
      <span className="item-bottom"><small>{placement}</small><span className="item-traits">{(typeof traits==='string'?[traits]:traits).map(trait=><span key={trait} className="attribute">{trait}</span>)}</span></span>
    </>}
  </>
  return purchaseItem?<div data-item-kind={kind} data-item-id={id} data-testid={kind+'-row-'+id} className={className+' with-purchases'}>
    <button className="item-select" aria-description={isNew?'New Item':undefined} aria-pressed={selected} aria-label={label} title={title} onClick={()=>onSelect(id)}/>{content}<RowPurchaseButtons item={purchaseItem} kind={kind}/>
  </div>:<button data-item-kind={kind} data-item-id={id} data-testid={kind+'-row-'+id} className={className} aria-description={isNew?'New Item':undefined} onClick={()=>onSelect(id)} aria-pressed={selected} aria-label={label} title={title}>{content}</button>
})
