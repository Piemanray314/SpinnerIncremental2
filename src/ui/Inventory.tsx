import { UPGRADE } from '../content/upgradeIds'
import { useFormatting } from './useFormatting'
import { activeWheels, slotColor, maxSlotLevel, slotDefinition, slotPlacement, usedCapacity, wheelDefinition } from '../game/entities'
import { quotePurchase, wheelCost, slotLevelQuote, canPrestigeSlot, slotPrestigeQuote, slotPrestige } from '../game/costs'
import { wheelMultiplier } from '../game/trace'
import type { Action, GameState, SlotInstance } from '../game/types'
import { ItemIcon } from './ItemIcon'
import { SlotList } from './SlotList'
import { WheelList } from './WheelList'
import { PurchaseButton } from './Purchase'
import { ItemTabs } from './ItemTabs'

export type ItemSelection = { kind: 'slot' | 'wheel'; id: string } | null
function LevelBar({ slot }: { slot: SlotInstance }) {
  const { formatNumber } = useFormatting()
  const max = maxSlotLevel(slot)
  return <div className="level-progress" role="progressbar" aria-label="Slot Level Progress" aria-valuemin={0} aria-valuemax={max} aria-valuenow={slot.level}><span style={{ width: (slot.level / max * 100) + '%' }} /><b>Lv {formatNumber(slot.level)} / {formatNumber(max)}</b></div>
}
export function Inventory({ state, disabled, action, selection, select }: { state: GameState; disabled: boolean; action: (a: Action) => void; selection: ItemSelection; select: (selection: ItemSelection) => void }) {
  const { formatMultiplier, formatNumber, formatPercentage, slotText } = useFormatting()
  const kind = selection?.kind ?? 'slot', slot = state.slots.find(s => s.id === selection?.id) ?? state.slots[0]
  const wheel = state.wheels.find(w => w.id === selection?.id) ?? state.wheels[0]
  const d = slot && slotDefinition(slot), frame = wheelDefinition(wheel), equipped = activeWheels(state).some(w => w.id === wheel.id)
  const prestige = !!slot && canPrestigeSlot(slot)
  const slotQuote = slot && (prestige ? slotPrestigeQuote(state, slot) : slotLevelQuote(state, slot, 1))
  const slotMax = slot && slotLevelQuote(state, slot, 'max')
  const wheelQuote = quotePurchase(state, wheel.level, Number.MAX_SAFE_INTEGER, 1, wheelCost, { monotone: true })
  const wheelMax = quotePurchase(state, wheel.level, Number.MAX_SAFE_INTEGER, 'max', wheelCost, { monotone: true })
  return <section className="screen inventory-screen">
    <div className="screen-heading"><h1>Inventory</h1></div>
    <ItemTabs state={state} context="Inventory" kind={kind} select={kind => select({ kind, id: kind === 'slot' ? state.slots[0]?.id ?? '' : state.wheels[0].id })} />
    <div className="collection-panel"><div className="split-screen">

      <div className="collection-column">{kind === 'slot' ? <SlotList state={state} selectedId={slot?.id ?? null} onSelect={id => { select({ kind: 'slot', id }); if (state.notifications.inventorySlots.includes(id)) action({ type: 'seen-item', group: 'inventorySlots', id }) }} /> : <WheelList state={state} selectedId={wheel.id} onSelect={id => { select({ kind: 'wheel', id }); if (state.notifications.inventoryWheels.includes(id)) action({ type: 'seen-item', group: 'inventoryWheels', id }) }} />}
      </div>
      <article className="item-detail">
        {kind === 'slot' && slot && d ? <>
          <header className="detail-heading"><h2>{slot.name}</h2><div className="detail-stats"><span>Level: {formatNumber(slot.level)}/{formatNumber(maxSlotLevel(slot))}<br />Tier: {formatNumber(slot.tier)} / Prestige: {formatNumber(slotPrestige(slot))}</span><span>{slotText(state, slot.id)}<br />Capacity: {formatNumber(d.capacityCost)}</span></div></header>
          <p className="placement">{slotPlacement(state, slot.id)}.</p><p>{d.description}</p>
          <div className="upgrade-display"><ItemIcon color={slotColor(slot)} /><div className="upgrade-controls"><PurchaseButton quote={slotQuote!} disabled={disabled || d.levelRule === 'none'} label={prestige ? 'Prestige' : undefined} onBuy={() => action(prestige ? { type: 'prestige-slot', slotId: slot.id } : { type: 'upgrade-slot', slotId: slot.id })} /><button disabled={disabled || d.levelRule === 'none' || !slotMax!.count} onClick={() => action({ type: 'upgrade-slot', slotId: slot.id, mode: 'max' })}>Buy Max{slotMax!.count ? ' (' + formatNumber(slotMax!.count) + ')' : ''}</button><LevelBar slot={slot} /></div></div>
          <div className="mods-area" aria-label="Slot Mods and Attributes" />
        </> : kind === 'wheel' ? <>
          <header className="detail-heading"><h2>{wheel.name}</h2><div className="detail-stats"><span>Level: {formatNumber(wheel.level)}<br />Type: {frame.type}</span><span>Capacity: {formatNumber(usedCapacity(state, wheel))}/{formatNumber(frame.maxCapacity)}<br />{formatNumber(wheel.slots.filter(Boolean).length)}/{formatNumber(frame.maxSlots)} Slots</span></div></header>
          <p className="placement">{equipped ? 'Currently Active.' : 'Not Active. Mounted slots stay with this wheel.'}</p><p>{frame.description}</p>
          <div className="upgrade-display"><ItemIcon color={frame.color} wheel /><div className="upgrade-controls"><PurchaseButton quote={wheelQuote} disabled={disabled} onBuy={() => action({ type: 'upgrade-wheel', wheelId: wheel.id })} /><button disabled={disabled || !wheelMax.count} onClick={() => action({ type: 'upgrade-wheel', wheelId: wheel.id, mode: 'max' })}>Buy Max{wheelMax.count ? ' (' + formatNumber(wheelMax.count) + ')' : ''}</button></div></div>
          <p title={formatMultiplier(wheelMultiplier(wheel.level), { display: 'exact' })}>{formatMultiplier(wheelMultiplier(wheel.level))} Bonus to All Eligible Slots</p><p>Critical Chance: {formatPercentage(wheel.level + state.upgrades[UPGRADE.luckyWheels])}</p>
          <div className="mods-area" aria-label="Wheel Mods and Attributes" />
        </> : <p>You do not own any slots.</p>}
      </article>
    </div></div>
  </section>
}
