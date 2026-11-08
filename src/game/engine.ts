import {calculateResourceRewards} from './resourceRewards'
import {GUI_SCALE,validGuiScale} from '../content/guiScale'
import { grantSlotchaGift, slotchaReserved } from './slotchaGift'
import { itemNameProblem } from './itemNames'
import { comboInputs,comboOutcome,freshCombo } from './combos'
import { SPIN_RESULT_MODES } from './spinResults'
import { GUIDE_DESTINATIONS, guideDestinationUnlocked, isGuideDestination } from './guideHints'
import { freshGuide, advanceGuide, upgradeVisible } from './guide'
import { freshPlaytime } from './playtime'
import { spinEditProblem } from './actionRules'
import { scrapItem } from './scrapping'
import { CURRENCIES } from './types'
import { freshSlotcha } from './slotchaTypes'
import { UPGRADE } from '../content/upgradeIds'
import { snapshotUpgrades, validateSpinSnapshot } from './snapshots'
import { RULES_POLICY } from '../content/revisions'
import { freshSpending, recordUpgradeSpending } from './spending'
import { isNumberFormat } from '../content/numberFormats'
import { freshNotifications, notifyOwned, NOTIFICATION_GROUPS, notificationGroupsFor } from './notifications'
import { STARTER, SUPPORT_GRANTS } from '../content/catalog'
import { TUNING } from '../content/tuning'
import { freshUpgrades, UPGRADES } from '../content/upgrades'
import { activeWheels, createSlot, createWheel, getSlot, getWheel, replacementProblem, slotDefinition, slotEffect, wheelDefinition, wheelSwapProblem } from './entities'
import { globalCost, quotePurchase, wheelCost, canAfford, canPrestigeSlot, slotLevelQuote, slotPrestigeQuote } from './costs'
import { buildUnlocked, supportCapacity } from './progression'
import { assertNever, CalculationError, ConfigurationError, NumericRangeError, RuleRejection } from './errors'
import { assertRewardEffect, effectCurrency } from './effects'
import { validatePrice } from './prices'
import { landedIndex, travelToAngle } from './geometry'
import { amount, decimal, minus, plus } from './numbers'
import { criticalCalculation, leaf, slotCalculation, spinDuration } from './trace'
import type { Action, Costs, GameState, Landing, PurchaseQuote } from './types'

export function freshState(startedAt=0): GameState {
  return {
    version: 19, guiScale:GUI_SCALE.default, wheelScrapUnlocked:false, guide:freshGuide(), playtime:freshPlaytime(startedAt), slotcha: freshSlotcha(), tuning: TUNING.revision, rulesRevision: RULES_POLICY.current, upgradeSpending: freshSpending(), creditedRefunds: {}, revision: 0,
    hideMaxed: true, notifications: freshNotifications(), showNotifications: true, automatic: false, numberFormat: 'standard',
    pies: '0', rotations: '0', scraps: '0', lifetimePies: '0', lifetimeRotations: '0', lifetimeScraps: '0',
    slots: STARTER.slots.map(([id, definitionId]) => ({...createSlot(id, definitionId),scrapProtected:true})),
    wheels: STARTER.wheels.map(recipe => ({ ...createWheel(recipe.id, recipe.definitionId), scrapProtected:true, slots: [...recipe.slots] })),
    inventory: [...STARTER.inventory], loadout: { mainWheelId: STARTER.mainWheelId, supportWheelIds: [...STARTER.supportWheelIds] }, upgrades: freshUpgrades(),
    nextSlot: STARTER.nextSlot, accepted: 0, settled: 0, pending: null, last: null, reducedMotion: false, showWheelResults: true, diagnostics: [],
  }
}
export function acceptSpin(state: GameState, now: number, random: () => number): GameState {
  if (state.pending) throw new RuleRejection('A spin is already running.')
  if (!Number.isFinite(now) || now < 0 || state.accepted >= Number.MAX_SAFE_INTEGER - 1) throw new CalculationError('SPIN_INPUT', 'Cannot start this spin safely.')
  const combos=comboInputs(state.upgrades)
  const main = getWheel(state, state.loadout.mainWheelId)
  let mainCurrency = wheelDefinition(main).defaultCurrency
  const landings: Landing[] = activeWheels(state).map((wheel, order) => {
    const sample = random()
    if (!Number.isFinite(sample) || sample < 0 || sample >= 1) throw new CalculationError('RANDOM_SAMPLE', 'Random sample out of range.')
    const travel = travelToAngle(wheel.angle, sample * 360, TUNING.fullTurns)
    const index = landedIndex(travel.to, wheel.slots.length), slotId = wheel.slots[index]
    const slot = slotId === null ? null : getSlot(state, slotId)
    const frame = wheelDefinition(wheel), definition = slot && slotDefinition(slot)
    const effect = slot ? slotEffect(slot) : null
    if (order === 0 && effect?.type === 'resource') mainCurrency = effect.currency
    if (effect) assertRewardEffect(effect.type)
    const currency = effect ? effectCurrency(effect, mainCurrency) : mainCurrency
    const calculation = slot ? slotCalculation(slot, wheel.level, state.upgrades, currency, frame.type) : leaf('0', 'Empty Position', wheel.id, currency, currency, 'slot', 'slot.empty')
    return { slotColor:slot?.color??null,combo:comboOutcome(wheel.id,wheel.combo,slot?.color??null,combos),positionCount: wheel.slots.length, effect: effect ? { ...effect } : null, levelRule: definition?.levelRule ?? 'none', wheelId: wheel.id, wheelDefinitionId: wheel.definitionId, wheelName: wheel.name, wheelColor: frame.color, wheelLevel: wheel.level,
      slotId, slotDefinitionId: slot?.definitionId ?? null, slotName: slot?.name ?? 'Empty', slotLevel: slot?.level ?? 0, slotTier: slot?.tier ?? 0, slotQuality: slot?.quality ?? 0, slotPurity: slot?.purity ?? 0, wheelQuality: wheel.quality, wheelPurity: wheel.purity, wheelType: frame.type,
      index, ...travel, currency, operation: effect?.type ?? 'none', value: calculation.value, base: effect?.value ?? '0', calculation,
      critical: criticalCalculation(wheel.id, wheel.level, state.upgrades, random(), slot !== null) }
  })
  return { ...state, accepted: state.accepted + 1, revision: state.revision + 1,
    pending: { id: state.accepted + 1, startedAt: now, durationMs: spinDuration(state.upgrades), calculationVersion: 12, comboRotations:state.upgrades[UPGRADE.comboRotations]>0, comboUpgrades:combos, mainCurrency, upgrades: snapshotUpgrades(state.upgrades), landings, ...calculateResourceRewards(landings,combos,state.upgrades,state.upgrades[UPGRADE.comboRotations]>0) } }
}
export function settleSpin(state: GameState, elapsedMs: number): GameState {
  const spin = state.pending
  if (!spin || !Number.isFinite(elapsedMs) || elapsedMs < spin.durationMs) return state
  if (spin.id !== state.settled + 1 || spin.id !== state.accepted) throw new CalculationError('SPIN_SEQUENCE', 'SPIN_SEQUENCE: inconsistent pending reward.')
  validateSpinSnapshot(spin)
  return advanceGuide({ ...state, revision: state.revision + 1, settled: spin.id, pending: null, last: spin,
    pies: plus(state.pies, spin.pies.value), lifetimePies: plus(state.lifetimePies, spin.pies.value),
    rotations: plus(state.rotations, spin.rotations.value), lifetimeRotations: plus(state.lifetimeRotations, spin.rotations.value),
    wheels: state.wheels.map(w => {const l=spin.landings.find(l=>l.wheelId===w.id);return {...w,angle:l?.to??w.angle,combo:l?.combo?{color:l.combo.color,count:l.combo.count}:w.combo}}) })
}
export function transact(state: GameState, action: Action, random?: () => number): GameState {
  if(action.type==='spin-results'){
    if(!SPIN_RESULT_MODES.includes(action.mode))throw new RuleRejection('Choose a supported spin results mode.')
    return {...state,revision:state.revision+1,spinResultsMode:action.mode,showWheelResults:action.mode!=='never'}
  }
  if(action.type==='hide-quest-highlights')return {...state,revision:state.revision+1,guide:{...state.guide,hideHighlights:action.enabled}}
  if(action.type==='seen-quest'){
    if(!Number.isInteger(action.step)||action.step<0||action.step>state.guide.step)throw new RuleRejection('Unknown quest notice.')
    return {...state,revision:state.revision+1,guide:{...state.guide,seenQuestStep:Math.max(state.guide.seenQuestStep??-1,action.step)}}
  }
  if(action.type==='seen-upgrade'){
    const definition=UPGRADES.find(u=>u.id===action.upgradeId)
    if(!definition||!upgradeVisible(state,definition)||definition.requires&&!state.upgrades[definition.requires])throw new RuleRejection('This upgrade is not visible yet.')
    return {...state,revision:state.revision+1,guide:{...state.guide,seenUpgrades:{...state.guide.seenUpgrades,[action.upgradeId]:state.guide.step}}}
  }
  if(action.type==='seen-guide'){
    if(!Array.isArray(action.targets)||action.targets.length>GUIDE_DESTINATIONS.length||!action.targets.every(t=>isGuideDestination(t)&&guideDestinationUnlocked(state,t)))throw new RuleRejection('Unknown or locked guide destination.')
    return {...state,revision:state.revision+1,guide:{...state.guide,seenTargets:[...new Set([...(state.guide.seenTargets??[]),...action.targets,...GUIDE_DESTINATIONS.filter(t=>action.targets.some(parent=>parent.startsWith('glossary:')&&t.startsWith(parent+':'))&&guideDestinationUnlocked(state,t))])]}}
  }
  if(action.type==='dismiss-welcome')return {...state,revision:state.revision+1,guide:{...state.guide,welcomeDismissed:true}}
  if(action.type==='clear-notifications'){
    if(action.context!=='Inventory'&&action.context!=='Build')throw new RuleRejection('Unknown notification context.')
    return {...state,revision:state.revision+1,guide:{...state.guide,seenTargets:[...new Set([...(state.guide.seenTargets??[]),...GUIDE_DESTINATIONS.filter(t=>(t===`screen:${action.context}`||t.startsWith(action.context+':'))&&guideDestinationUnlocked(state,t))])]},notifications:{...state.notifications,...Object.fromEntries(notificationGroupsFor(action.context).map(group=>[group,[]]))}}
  }
  if (action.type === 'hide-maxed') return { ...state, revision: state.revision + 1, hideMaxed: action.enabled }
  if (action.type === 'number-format') {
    if (!isNumberFormat(action.mode)) throw new RuleRejection('Choose a supported number display.')
    return { ...state, revision: state.revision + 1, numberFormat: action.mode }
  }
  if (action.type === 'notifications') return { ...state, revision: state.revision + 1, showNotifications: action.enabled }
  if (action.type === 'automatic') {
    if (!state.upgrades[UPGRADE.infiniteEnergyGlitch]) throw new RuleRejection('Unlock Infinite Energy Glitch first.')
    return { ...state, revision: state.revision + 1, automatic: action.enabled }
  }
  if (action.type === 'seen-slotcha') return { ...state, revision: state.revision + 1, guide:{...state.guide,seenTargets:[...new Set([...(state.guide.seenTargets??[]),'screen:Slotcha' as const])]}, notifications: { ...state.notifications, slotcha: false } }
  if (action.type === 'seen-item') {
    if (!NOTIFICATION_GROUPS.includes(action.group)) throw new RuleRejection('Unknown notification group.')
    return { ...state, revision: state.revision + 1, notifications: { ...state.notifications, [action.group]: state.notifications[action.group].filter(id => id !== action.id) } }
  }
  if(action.type==='gui-scale'){if(!validGuiScale(action.percent))throw new RuleRejection('Choose a GUI scale from 50% to 125% in 5% steps.');return {...state,guiScale:action.percent,revision:state.revision+1}}
  if (action.type === 'reduced-motion') return { ...state, revision: state.revision + 1, reducedMotion: action.enabled }
  if (action.type === 'wheel-results') return { ...state, revision: state.revision + 1, showWheelResults: action.enabled, spinResultsMode:action.enabled?'brief':'never' }
  const editProblem=spinEditProblem(state,action)
  if(editProblem)throw new RuleRejection(editProblem)
  if (['swap', 'remove-slot', 'reorder', 'swap-wheel', 'remove-wheel', 'add-wheel'].includes(action.type) && !buildUnlocked(state)) throw new RuleRejection('Unlock Build with Another one? first.')
  const next = structuredClone(state)
  const pay = (costs: Costs, free = false) => {
    validatePrice(free ? { free: true } : costs)
    if (!canAfford(next, costs)) throw new RuleRejection('You cannot afford this purchase.')
    for (const currency of CURRENCIES) next[currency] = minus(next[currency], costs[currency] ?? '0')
  }
  const buy = (quote: PurchaseQuote) => {
    if (quote.unavailable === 'configuration') throw new ConfigurationError(quote.problem!.checkId, quote.problem!.detail)
    if (quote.unavailable === 'numeric') throw new NumericRangeError()
    if (!quote.count) throw new RuleRejection(quote.capped ? 'Maximum level reached.' : 'You cannot afford this purchase.')
    pay(quote.costs, quote.free)
    return quote.to
  }
  const giftRandom = () => { if (!random) throw new ConfigurationError('SLOTCHA_RANDOM', 'Gift generation requires injected randomness.'); return random() }
  switch (action.type) {
    case 'claim-slotcha-gift': grantSlotchaGift(next, giftRandom); break
    case 'rename-item': {
      const problem=itemNameProblem(action.name)
      if(problem)throw new RuleRejection(problem)
      const item=action.kind==='slot'?getSlot(next,action.id):action.kind==='wheel'?getWheel(next,action.id):assertNever(action.kind,'Rename item kind')
      item.name=action.name.trim()
      break
    }
    case 'scrap': scrapItem(next,action.kind,action.id,action.confirmedCount); break
    case 'upgrade-slot': {
      const slot = getSlot(next, action.slotId)
      if (slotDefinition(slot).levelRule === 'none') throw new RuleRejection('This slot has no defined level effect.')
      if (canPrestigeSlot(slot)) throw new RuleRejection('Prestige this slot before buying more levels.')
      slot.level = buy(slotLevelQuote(next, slot, action.mode ?? 1))
      break
    }
    case 'prestige-slot': {
      const slot = getSlot(next, action.slotId)
      if (slotDefinition(slot).levelRule === 'none') throw new RuleRejection('This slot has no defined level effect.')
      slot.level = buy(slotPrestigeQuote(next, slot))
      break
    }
    case 'upgrade-wheel': {
      const wheel = getWheel(next, action.wheelId)
      wheel.level = buy(quotePurchase(next, wheel.level, Number.MAX_SAFE_INTEGER, action.mode ?? 1, level => wheelCost(level, wheel), { monotone: true }))
      wheel.lastUpgradeCost = wheelCost(wheel.level - 1, wheel).rotations!
      wheel.priceRevision = 'wheel-5'
      break
    }
    case 'buy-global': {
      const definition = UPGRADES.find(u => u.id === action.upgradeId)
      if (!definition) throw new ConfigurationError('UPGRADE_MISSING', 'Unknown upgrade.')
      if(!upgradeVisible(next,definition))throw new RuleRejection('This upgrade is not unlocked yet.')
      if (definition.requires && next.upgrades[definition.requires] === 0) throw new RuleRejection('Unlock the previous support upgrade first.')
      const quote = quotePurchase(next, next.upgrades[action.upgradeId], definition.maxLevel, action.mode, level => globalCost(action.upgradeId, level),{monotone:definition.cost.kind==='formula'})
      const beforePayment = { pies: next.pies, rotations: next.rotations, scraps: next.scraps }
      next.upgrades[action.upgradeId] = buy(quote)
      next.guide.seenUpgrades={...next.guide.seenUpgrades,[action.upgradeId]:next.guide.step}
      recordUpgradeSpending(next, action.upgradeId, quote, beforePayment)
      if (action.upgradeId === UPGRADE.spinningForSlots) { next.notifications.slotcha = true; grantSlotchaGift(next, giftRandom) }
      if (definition.grant) {
        if (next.slots.length + slotchaReserved(next) >= 256 || next.nextSlot + slotchaReserved(next) >= 999999 || next.wheels.length >= 64) throw new RuleRejection('The prototype owned-item limit has been reached.')
        const recipe = SUPPORT_GRANTS[definition.grant]
        if (next.wheels.some(w => w.id === recipe.wheelId)) throw new RuleRejection('This support wheel is already owned.')
        const slot = { ...createSlot('s' + next.nextSlot++, recipe.slotDefinitionId), scrapProtected:true }
        const wheel = { ...createWheel(recipe.wheelId, recipe.wheelDefinitionId), scrapProtected:true }
        wheel.slots[0] = slot.id
        next.slots.push(slot); next.wheels.push(wheel)
        notifyOwned(next, [slot.id], [wheel.id])
      }
      break
    }
    case 'swap': {
      const wheel = getWheel(next, action.wheelId)
      const problem = replacementProblem(next, wheel, action.position, action.inventorySlotId)
      if (problem) throw new RuleRejection(problem)
      const inventoryIndex = next.inventory.indexOf(action.inventorySlotId), previous = wheel.slots[action.position]
      wheel.slots[action.position] = action.inventorySlotId
      if (previous === null) next.inventory.splice(inventoryIndex, 1)
      else next.inventory[inventoryIndex] = previous
      break
    }
    case 'remove-slot': {
      const wheel = getWheel(next, action.wheelId)
      if (!Number.isInteger(action.position) || action.position < 0 || action.position >= wheel.slots.length || wheel.slots[action.position] === null) throw new RuleRejection('Select an occupied wheel position.')
      next.inventory.push(wheel.slots[action.position]!)
      wheel.slots[action.position] = null
      break
    }
    case 'reorder': {
      const order = next.loadout.supportWheelIds, index = order.indexOf(action.wheelId), destination = index + action.direction
      if (![-1, 1].includes(action.direction) || index < 0 || destination < 0 || destination >= order.length) throw new RuleRejection('Move supports within their row.')
      ;[order[index], order[destination]] = [order[destination], order[index]]
      break
    }
    case 'swap-wheel': {
      const problem = wheelSwapProblem(next, action.activeWheelId, action.selectedWheelId)
      if (problem) throw new RuleRejection(problem)
      const ids = [next.loadout.mainWheelId, ...next.loadout.supportWheelIds]
      const index = ids.indexOf(action.activeWheelId), other = ids.indexOf(action.selectedWheelId)
      ids[index] = action.selectedWheelId
      if (other >= 0) ids[other] = action.activeWheelId
      next.loadout = { mainWheelId: ids[0], supportWheelIds: ids.slice(1) }
      break
    }
    case 'remove-wheel': {
      if (action.wheelId === next.loadout.mainWheelId) throw new RuleRejection('The main wheel cannot be removed.')
      const index = next.loadout.supportWheelIds.indexOf(action.wheelId)
      if (index < 0) throw new RuleRejection('Select an active support wheel.')
      next.loadout.supportWheelIds.splice(index, 1)
      break
    }
    case 'add-wheel': {
      const wheel = getWheel(next, action.wheelId)
      if (!wheelDefinition(wheel).roles.includes('support') || activeWheels(next).some(w => w.id === wheel.id)) throw new RuleRejection('Select an inactive support wheel.')
      if (next.loadout.supportWheelIds.length >= supportCapacity(next.upgrades)) throw new RuleRejection('No available support positions. Buy Additional Wheel Slot or remove an active support.')
      next.loadout.supportWheelIds.push(wheel.id)
      break
    }
    default: return assertNever(action, 'Action')
  }
  const stillActive=new Set(activeWheels(next).map(w=>w.id))
  for(const wheel of activeWheels(state))if(!stillActive.has(wheel.id))getWheel(next,wheel.id).combo=freshCombo()
  if(next.wheels.length>=4)next.wheelScrapUnlocked=true
  next.revision++
  for(const currency of CURRENCIES)amount(next[currency])
  if (next.wheels.some(w => decimal(w.lastUpgradeCost).gt(next.lifetimeRotations))) throw new CalculationError('WHEEL_LEVEL_COST', 'WHEEL_LEVEL_COST: purchased level exceeds lifetime rotations.')
  return advanceGuide(next)
}
