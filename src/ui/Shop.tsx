import {useUiState} from './uiSession'
import {createGlobalQuotes} from './globalQuotes'
import {tabNavigation} from './tabNavigation'
import {ratingUpgradeLimit} from '../game/slotchaRules'
import {UPGRADE} from '../content/upgradeIds'
import {priceCosts} from '../game/prices'
import { upgradeCurrentEffect } from '../presentation/upgradeEffects'
import { GuideBadge } from './GuideBadge'
import {upgradeVisible,wheelCategoryUnlocked,screenUnlocked} from '../game/guide'
import { useFormatting } from './useFormatting'
import { useState } from 'react'
import { UPGRADES } from '../content/upgrades'
import { globalCost } from '../game/costs'
import type { Action, BuyMode, GameState } from '../game/types'
import { PurchaseButton } from './Purchase'
import { levelText } from './purchaseText'

const modes: BuyMode[] = [1, 10, 100, 'max']
export function Shop({ state, disabled, action, openInventory }: { state: GameState; disabled: boolean; action: (a: Action) => void; openInventory: () => void }) {
  const { options } = useFormatting()
  const [readQuote]=useState(createGlobalQuotes)
  const [chosenCategory, setCategory] = useUiState('shopCategory',previous=>previous??'Slots'), [mode, setMode] = useUiState('shopBuyMode',previous=>previous??1)
  const category=chosenCategory==='Slotcha'&&!screenUnlocked(state,'Slotcha')?'Slots':chosenCategory==='Wheels'&&!wheelCategoryUnlocked(state)?'Slots':chosenCategory
  const hideMaxed = state.hideMaxed
  const upgrades = UPGRADES.filter(u => u.category === category && upgradeVisible(state,u) && (!u.requires || state.upgrades[u.requires] > 0) && (!hideMaxed || state.upgrades[u.id] < u.maxLevel))
  return <section className="screen shop-screen">
    <div className="screen-heading"><h1>Upgrades</h1><div className="shop-controls"><button className="buy-mode" onClick={() => setMode(modes[(modes.indexOf(mode) + 1) % modes.length])}>Buy {mode === 'max' ? 'Max' : mode}</button><button aria-pressed={hideMaxed} onClick={() => action({ type: 'hide-maxed', enabled: !hideMaxed })}>Hide Maxed: {hideMaxed ? 'On' : 'Off'}</button></div></div>
    <div className="shop-tabs-row"><div className="category-tabs" role="tablist" onKeyDown={tabNavigation} aria-label="Upgrade Category">{(['Slots', 'Wheels','Slotcha'] as const).filter(c=>c==='Slots'||c==='Wheels'&&wheelCategoryUnlocked(state)||c==='Slotcha'&&screenUnlocked(state,'Slotcha')).map(c => <button role="tab" key={c} id={'upgrade-category-tab-'+c} aria-controls="upgrade-category-panel" tabIndex={category===c?0:-1} aria-selected={category === c} onClick={() => {setCategory(c);action({type:'seen-guide',targets:[`shop:${c}`]})}}>{c}<GuideBadge state={state} target={`shop:${c}`} /></button>)}</div></div>
    <div className="upgrade-panel" role="tabpanel" id="upgrade-category-panel" aria-labelledby={'upgrade-category-tab-'+category} aria-label={category + ' Upgrades'}>
      <div className="individual-banner"><span>Individual slot and wheel upgrades are in inventory.</span><button disabled={!screenUnlocked(state,'Inventory')} onClick={openInventory}>Open Inventory<GuideBadge state={state} target="screen:Inventory" /></button></div>
      <div className="shop-grid">{upgrades.map(u => {
        const limit=ratingUpgradeLimit(state.upgrades,u.id,u.maxLevel),needsCap=state.upgrades[u.id]>=limit&&limit<u.maxLevel
        const quote = needsCap?{count:0,costs:priceCosts(globalCost(u.id,state.upgrades[u.id])),from:state.upgrades[u.id],to:state.upgrades[u.id],capped:false}:readQuote(state,u.id,limit,mode,u.cost.kind==='formula')
        return <article key={u.id} className={'shop-card'+(u.id===UPGRADE.spinningForSlots?' slotcha-unlock-card':'')} data-testid={'upgrade-' + u.id} onClick={() => {if(!disabled)action({type:'seen-upgrade',upgradeId:u.id})}}><h2><button className="upgrade-title" aria-label={'Dismiss Highlight: '+u.name} disabled={disabled}>{u.name}</button></h2><small className="upgrade-level">{levelText(quote, disabled, options)}</small><p>{u.description}{needsCap&&<><br />Increase {u.id===UPGRADE.qualityCheck?'High Quality':'Pristine'} First.</>}<br /><span className="upgrade-current"><b>Currently:</b> {upgradeCurrentEffect(state,u.id,options)}</span></p><PurchaseButton guide={{state,target:`upgrade:${u.id}`}} quote={quote} disabled={disabled||needsCap} shop onBuy={() => action({ type: 'buy-global', upgradeId: u.id, mode })} /></article>
      })}{!upgrades.length && <p className="empty-list">No upgrades to show.</p>}</div>
    </div>
  </section>
}
