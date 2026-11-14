import {RowPurchases} from './RowPurchases'
import {useOwnershipIndex} from './ownershipContext'
import {SlotValueContext,useSlotDisplay} from './slotValueDisplay'
import {useUiState} from './uiSession'
import {slotTypeMark} from '../presentation/slotMarks'
import { useState,useMemo } from 'react'
import {readInventoryQuotes} from './inventoryQuotes'
import { ScrapFilteredDialog } from './ScrapFilteredDialog'
import { slotFilter,wheelFilter,normalizedRatingFilters } from './itemFilters'
import type { CollectionFilters } from './itemFilters'
import { ScrapDialog } from './ScrapDialog'
import { RenameDialog } from './RenameDialog'
import type { ScrapKind, ScrapWarning } from '../game/scrapping'
import type { InventoryMemory } from './uiSession'
import {wheelCategoryUnlocked} from '../game/guide'
import { scrapValue, scrapUnlocked, scrapProblem, scrapConfirmation } from '../game/scrapping'
import { formatCurrency } from '../presentation/currencies'
import { buildUnlocked } from '../game/progression'
import type { ItemSelection } from './itemSelection'
export type { ItemSelection } from './itemSelection'
import { UPGRADE } from '../content/upgradeIds'
import { ClearNotifications } from './ClearNotifications'
import { useFormatting } from './useFormatting'
import { slotType, slotCapacity, slotColor, maxSlotLevel, slotDefinition, slotPlacement, wheelCapacity, wheelDefinition } from '../game/entities'
import { canPrestigeSlot, slotPrestige } from '../game/costs'
import { WheelProduction } from './WheelProduction'
import type { Action, GameState, SlotInstance } from '../game/types'
import { ItemIcon } from './ItemIcon'
import { SlotList } from './SlotList'
import { WheelList } from './WheelList'
import { PurchaseButton } from './Purchase'
import { ItemTabs } from './ItemTabs'


function InventorySlotValue({state,id}:{state:GameState;id:string}){const display=useSlotDisplay(state);return <span title={display.text(id,undefined,{display:'exact'})}>{display.text(id)}</span>}
function InventorySlotEffect({state,id,to}:{state:GameState;id:string;to:number}){
 const slot=state.slots.find(s=>s.id===id)!,before=useSlotDisplay(state),after=useSlotDisplay(state,{id,level:to})
 const exact=before.text(id,undefined,{display:'exact'}),changed=to!==slot.level
 return <span title={exact+' → '+(changed?after.text(id,undefined,{display:'exact'}):exact)}>{before.text(id)}{changed&&<> → {after.text(id)}</>}</span>
}
function LevelBar({ slot }: { slot: SlotInstance }) {
  const { formatNumber } = useFormatting()
  const max = maxSlotLevel(slot)
  return <div className="level-progress" role="progressbar" aria-label="Slot Level Progress" aria-valuemin={0} aria-valuemax={max} aria-valuenow={slot.level}><span style={{ width: (slot.level / max * 100) + '%' }} /><b>Lv {formatNumber(slot.level)} / {formatNumber(max)}</b></div>
}
export function Inventory({ state, disabled, action, selection, select, openBuild, rememberedSelection, revealRequest=0, saving=false, notificationsDisabled = false }: { state: GameState; disabled: boolean; action: (a: Action) => void; selection: ItemSelection; select: (selection: ItemSelection) => void; openBuild?: (selection: ItemSelection) => void; notificationsDisabled?:boolean; rememberedSelection?:InventoryMemory; revealRequest?:number; saving?:boolean }) {
  const [valueMode,setValueMode]=useUiState('itemValues',previous=>previous??'effective')
  const index=useOwnershipIndex(state),kind=(selection?.kind??rememberedSelection?.kind)==='wheel'&&wheelCategoryUnlocked(state)?'wheel':'slot'
  const [scrapping,setScrapping]=useState<{kind:ScrapKind;id:string;warning:ScrapWarning}|null>(null)
  const [slotFilters,setSlotFilters]=useState<CollectionFilters|null>(null),[wheelFilters,setWheelFilters]=useState<CollectionFilters|null>(null)
  const [bulkScrapping,setBulkScrapping]=useState<{kind:ScrapKind;ids:string[];confirmedCount:number}|null>(null)
  const currentFilters=useMemo(()=>kind==='slot'?slotFilters&&normalizedRatingFilters(state.slots,slotFilters):wheelFilters&&normalizedRatingFilters(state.wheels,wheelFilters),[kind,slotFilters,wheelFilters,state.slots,state.wheels])
  const filteredIds=useMemo(()=>{
  const inputs={slots:state.slots,wheels:state.wheels,inventory:state.inventory,loadout:state.loadout}
  const available=new Set(state.inventory),matches=kind==='slot'&&currentFilters?slotFilter(inputs,currentFilters):null,wheelMatches=kind==='wheel'&&currentFilters?wheelFilter(inputs,currentFilters):null
  let resourcesLeft=state.slots.filter(slot=>slotType(slot)==='Resource').length
  return kind==='wheel'?wheelMatches?state.wheels.filter(wheel=>!index.active.has(wheel.id)&&wheelMatches(wheel)).map(wheel=>wheel.id):[]:matches?state.slots.filter(slot=>{if(!available.has(slot.id)||index.mounted.has(slot.id)||!matches(slot))return false;if(slotType(slot)==='Resource'){if(resourcesLeft<=1)return false;resourcesLeft--}return true}).map(slot=>slot.id):[]
  },[kind,currentFilters,state.slots,state.wheels,state.inventory,index.active,index.mounted,state.loadout])
  const bulkChanged=!!bulkScrapping&&(bulkScrapping.kind!==kind||bulkScrapping.ids.length!==filteredIds.length||bulkScrapping.ids.some((id,i)=>id!==filteredIds[i])||(kind==='wheel'&&bulkScrapping.confirmedCount!==state.wheels.length))
  const [renaming,setRenaming]=useState<{kind:'slot'|'wheel';id:string;name:string}|null>(null)
  const { formatNumber, formatPercentage, options } = useFormatting()
  const selectedItem=selection?(kind==='slot'?index.slots:index.wheels).get(selection.id):undefined,selectedId=selectedItem?.id??null
  const slot=kind==='slot'&&selectedId?index.slots.get(selectedId):undefined,wheel=kind==='wheel'&&selectedId?index.wheels.get(selectedId):undefined
  const d=slot&&slotDefinition(slot),frame=wheel?wheelDefinition(wheel):null,equipped=!!wheel&&index.active.has(wheel.id)
  const mounted=kind==='slot'?!!slot&&index.mounted.has(slot.id):equipped
  const scrapReason=selectedId?scrapProblem(state,kind,selectedId):'Select an item.'
  const confirmationProblem=scrapping?scrapProblem(state,scrapping.kind,scrapping.id):null
  const currentWarning=scrapping&&!confirmationProblem?scrapConfirmation(state,scrapping.kind,scrapping.id):null
  const changedWarning=!!scrapping&&(currentWarning?.category!==scrapping.warning.category||currentWarning?.count!==scrapping.warning.count)
  const requestScrap=()=>{if(!selectedId||scrapReason)return;const warning=scrapConfirmation(state,kind,selectedId);if(state.confirmScrapping)setScrapping({kind,id:selectedId,warning});else action({type:'scrap',kind,id:selectedId})}
  const scrapFiltered=scrapUnlocked(state,kind)?<button className="scrap-filtered" disabled={disabled||saving||!filteredIds.length} onClick={()=>{if(state.confirmScrapping)setBulkScrapping({kind,ids:filteredIds,confirmedCount:kind==='wheel'?state.wheels.length:state.slots.length});else action({type:'scrap-filtered',kind,ids:filteredIds})}}>Scrap Filtered</button>:undefined
  const valueContext=useMemo(()=>({mode:valueMode}),[valueMode])
  const prestige = !!slot && canPrestigeSlot(slot)
  const quotes=!selectedId?null:kind==='slot'?(slot?readInventoryQuotes(state,slot,'slot'):null):wheel?readInventoryQuotes(state,wheel,'wheel'):null
  const slotQuote=kind==='slot'?quotes?.one:null,slotMax=kind==='slot'?quotes?.max:null
  const wheelQuote=quotes?quotes.one:{count:0,costs:{},from:0,to:0,capped:true},wheelMax=quotes?quotes.max:wheelQuote
  const slotEffect = (level:number)=><InventorySlotEffect state={state} id={slot!.id} to={level}/>
  const wheelEffect = (level: number) => {if(!wheel||!frame)return null;return <><span><WheelProduction level={wheel.level} to={level} type={frame.type} /></span><span>Capacity: {formatNumber(wheelCapacity(wheel,state))}{level!==wheel.level&&<> → {formatNumber(wheelCapacity({...wheel,level},state))}</>}</span><span>Critical Chance: {formatPercentage(wheel.level + (wheel.wheelcha?.baseCriticalChance??0) + state.upgrades[UPGRADE.luckyWheels])}{level !== wheel.level && <> → {formatPercentage(level + (wheel.wheelcha?.baseCriticalChance??0) + state.upgrades[UPGRADE.luckyWheels])}</>}</span></>}
  return <SlotValueContext.Provider value={valueContext}><RowPurchases state={state} disabled={disabled||saving} action={action}><section className="screen inventory-screen">
    <div className="screen-heading"><h1>Inventory</h1><div className="inventory-heading-actions"><ClearNotifications state={state} context="Inventory" action={action} disabled={notificationsDisabled} /><button className="inventory-value-toggle" aria-label="Toggle Slot Values" aria-pressed={valueMode==='effective'} title={'Switch to '+(valueMode==='base'?'Boosted':'Base')+' slot values'} onClick={()=>setValueMode(previous=>previous==='base'?'effective':'base')}>Values: {valueMode==='base'?'Base':'Boosted'}</button></div></div>
    <ItemTabs idPrefix="inventory-items" action={action} state={state} context="Inventory" kind={kind} select={kind => select({kind,id:''})} />
    <div className="collection-panel" id="inventory-items-panel" role="tabpanel" aria-labelledby={'inventory-items-tab-'+kind}><div className={'split-screen'+(!selectedId?' no-selection':'')}>

      <div className="collection-column">{kind === 'slot' ? <SlotList purchases={!selectedId} filterUtility={!selectedId?scrapFiltered:undefined} onFiltersChange={setSlotFilters} revealRequest={revealRequest} revealId={selection?.kind === 'slot' ? selection.id : undefined} state={state} selectedId={selectedId} onSelect={id => { select(selectedId===id?null:{ kind: 'slot', id }); if (state.notifications.inventorySlots.includes(id)) action({ type: 'seen-item', group: 'inventorySlots', id }) }} /> : <WheelList purchases={!selectedId} filterUtility={!selectedId?scrapFiltered:undefined} onFiltersChange={setWheelFilters} revealRequest={revealRequest} revealId={selection?.kind === 'wheel' ? selection.id : undefined} state={state} selectedId={selectedId} onSelect={id => { select(selectedId===id?null:{ kind: 'wheel', id }); if (state.notifications.inventoryWheels.includes(id)) action({ type: 'seen-item', group: 'inventoryWheels', id }) }} />}
      </div>
      {selectedId&&<article className="item-detail inventory-detail"><div className="inventory-detail-body">
        {kind === 'slot' && slot && d ? <>
          <header className="detail-heading"><h2>{slot.name}</h2><div className="detail-stats"><span>Level: {formatNumber(slot.level)}/{formatNumber(maxSlotLevel(slot))}<br />Quality: {formatNumber(slot.quality)} / Purity: {formatNumber(slot.purity)}<br />Tier: {formatNumber(slot.tier)} / Prestige: {formatNumber(slotPrestige(slot))}</span><span><InventorySlotValue state={state} id={slot.id}/><br />Capacity: {formatNumber(slotCapacity(slot))}<br />Base Value: {formatNumber(slot.baseValue,{display:'exact'})}</span></div></header>
          <p className="placement">{slotPlacement(state, slot.id)}.</p><p>{d.description}</p>
          <div className="upgrade-display"><ItemIcon color={slotColor(slot)} mark={slotTypeMark(d.effect)} /><div className="upgrade-controls"><div className="inventory-upgrade-column"><PurchaseButton guide={{state,target:"inventory:upgrade-slot"}} quote={slotQuote!} effect={slotEffect(slotQuote!.to)} disabled={disabled || d.levelRule === 'none'} label={prestige ? 'Prestige' : 'Buy 1'} onBuy={() => action(prestige ? { type: 'prestige-slot', slotId: slot.id } : { type: 'upgrade-slot', slotId: slot.id })} /></div><div className="inventory-upgrade-column"><PurchaseButton guide={{state,target:"inventory:upgrade-slot"}} quote={slotMax!} disabled={disabled || d.levelRule === 'none'} label={'Buy Max' + (slotMax!.count ? ' (' + formatNumber(slotMax!.count) + ')' : '')} effect={slotEffect(slotMax!.to)} onBuy={() => action({ type: 'upgrade-slot', slotId: slot.id, mode: 'max' })} /></div><LevelBar slot={slot} /></div></div>
          <div className="mods-area" aria-label="Slot Mods and Attributes" />
        </> : kind === 'wheel' && wheel && frame ? <>
          <header className="detail-heading"><h2>{wheel.name}</h2><div className="detail-stats"><span>Level: {formatNumber(wheel.level)}<br />Type: {frame.type}<br />Quality: {formatNumber(wheel.quality)} / Purity: {formatNumber(wheel.purity)}</span><span>Capacity: {formatNumber(index.used(wheel))}/{formatNumber(wheelCapacity(wheel,state))}<br />{formatNumber(wheel.slots.filter(Boolean).length)}/{formatNumber(frame.maxSlots)} Slots</span></div></header>
          <p className="placement">{equipped ? 'Equipped.' : 'Not Equipped. Equip this wheel to add slots.'}</p><p>{frame.description}</p>
          <div className="upgrade-display"><ItemIcon color={frame.color} wheel /><div className="upgrade-controls"><div className="inventory-upgrade-column"><PurchaseButton quote={wheelQuote} label="Buy 1" effect={wheelEffect(wheelQuote.to)} disabled={disabled} onBuy={() => action({ type: 'upgrade-wheel', wheelId: wheel.id })} /></div><div className="inventory-upgrade-column"><PurchaseButton quote={wheelMax} disabled={disabled} label={'Buy Max' + (wheelMax.count ? ' (' + formatNumber(wheelMax.count) + ')' : '')} effect={wheelEffect(wheelMax.to)} onBuy={() => action({ type: 'upgrade-wheel', wheelId: wheel.id, mode: 'max' })} /></div></div></div>
          <p><WheelProduction level={wheel.level} type={frame.type} /></p><p>Critical Chance: {formatPercentage(wheel.level + (wheel.wheelcha?.baseCriticalChance??0) + state.upgrades[UPGRADE.luckyWheels])}</p>
          <div className="mods-area" aria-label="Wheel Mods and Attributes" />
        </> : <p>You do not own any slots.</p>}
      </div>{selectedItem && <footer className="inventory-equip"><button disabled={!openBuild || !buildUnlocked(state)} title={!buildUnlocked(state) ? 'Unlock Build with Another one? first.' : mounted ? 'Open the equipped item in Build.' : 'Select this item in Build.'} onClick={() => openBuild?.({ kind, id: selectedItem!.id })}>{mounted ? 'Equipped' : 'Equip'}</button><button disabled={disabled||saving} onClick={()=>setRenaming({kind,id:selectedItem!.id,name:selectedItem!.name})}>Rename</button>{scrapUnlocked(state,kind)&&<div className="inventory-scrap-actions"><button className="scrap-button" disabled={disabled || saving || !!scrapReason} title={scrapReason ?? 'Gain '+formatCurrency(scrapValue(state,kind,selectedItem!.id),'scraps',{...options,display:'exact'})+'.'} onClick={requestScrap}>Scrap</button>{scrapFiltered}</div>}</footer>}</article>}
    </div></div>
    {scrapping&&<ScrapDialog names={[(scrapping.kind==='slot'?state.slots:state.wheels).find(item=>item.id===scrapping.id)?.name??scrapping.id]} warning={scrapping.warning} problem={confirmationProblem??(changedWarning?'Your collection changed. Close this dialog and review the item again.':null)} disabled={disabled||saving} cancel={()=>setScrapping(null)} confirm={()=>{action({type:'scrap',kind:scrapping.kind,id:scrapping.id,confirmedCount:scrapping.warning.count});setScrapping(null)}} />}
    {bulkScrapping&&<ScrapFilteredDialog kind={bulkScrapping.kind} names={bulkScrapping.ids.map(id=>(bulkScrapping.kind==='wheel'?state.wheels:state.slots).find(item=>item.id===id)?.name??id)} disabled={disabled||saving} problem={bulkChanged?'Your collection changed. Close this dialog and review the filtered '+(bulkScrapping.kind==='wheel'?'wheels':'slots')+' again.':null} cancel={()=>setBulkScrapping(null)} confirm={()=>{if(bulkChanged)return;action({type:'scrap-filtered',kind:bulkScrapping.kind,ids:bulkScrapping.ids,confirmedCount:bulkScrapping.confirmedCount});setBulkScrapping(null)}} />}
    {renaming&&<RenameDialog name={renaming.name} kind={renaming.kind} disabled={disabled||saving} cancel={()=>setRenaming(null)} confirm={name=>{action({type:'rename-item',kind:renaming.kind,id:renaming.id,name});setRenaming(null)}} />}
  </section></RowPurchases></SlotValueContext.Provider>
}
