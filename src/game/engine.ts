import {SAVE_LIMITS} from './limits'
import {emptyInactiveWheels} from './wheelContents'
import {slotMoveProblem} from './slotMoves'
import {rescueSlots} from './slotRescue'
import {scrapEquippedSlot} from './scrapping'
import type {CurrentLanding,CurrentSpin} from './types'
import {spinCurrency} from './effects'
import {freshRun} from './runState'
import {economicDraft} from './draft'
import {purchaseSlot} from './slotPurchases'
import {addFeedEarnings} from './feedEarnings'
import {freshPrestige,muffinSpinInputs} from './muffins'
import {calculateQuadraticMuffinRewards} from './quadraticMuffinRewards'
import {ratingUpgradeLimit} from './slotchaRules'
import { nextRevision } from './revision'
import { settingsAction, isSettingsAction } from './settingsActions'
import { assertPendingOwnership } from './consistency'
import { GUI_SCALE } from '../content/guiScale'
import { grantSlotchaGift, slotchaReserved } from './slotchaGift'
import { itemNameProblem } from './itemNames'
import { comboInputs, comboOutcome, freshCombo } from './combos'
import { freshGuide, advanceGuide, upgradeVisible } from './guide'
import { freshPlaytime } from './playtime'
import { spinEditProblem } from './actionRules'
import { scrapItem, scrapSlots,scrapWheels } from './scrapping'
import { CURRENCIES } from './types'
import {quoteWheelLevels} from './individualQuotes'
import { UPGRADE } from '../content/upgradeIds'
import { snapshotUpgrades, validateSpinSnapshot } from './snapshots'
import { RULES_POLICY } from '../content/revisions'
import { recordUpgradeSpending } from './spending'
import { notifyOwned } from './notifications'
import { SUPPORT_GRANTS } from '../content/catalog'
import { TUNING } from '../content/tuning'
import { UPGRADE_BY_ID } from '../content/upgrades'
import {
  activeWheels,
  createSlot,
  createWheel,
  getSlot,
  getWheel,
  replacementProblem,
  slotDefinition,
  slotEffect,
  wheelDefinition,
  wheelSwapProblem,
} from './entities'
import {
  globalCost,
  quotePurchase,
  wheelCost,
  canAfford,
} from './costs'
import { buildUnlocked, supportCapacity } from './progression'
import {
  assertNever,
  CalculationError,
  ConfigurationError,
  NumericRangeError,
  RuleRejection,
} from './errors'
import { assertRewardEffect, effectCurrency } from './effects'
import { validatePrice } from './prices'
import { landedIndex, travelToAngle } from './geometry'
import { amount, decimal, minus, plus } from './numbers'
import { criticalCalculation, leaf, slotCalculation, spinDuration } from './trace'
import type { Action, Costs, GameState, PurchaseQuote } from './types'
export function freshState(startedAt = 0): GameState {
  return {
    version: 32, dragAndDrop:true, confirmWheelReplacement:true,
    confirmScrapping:true,slotRescueReadyAt:0,
    guiScale: GUI_SCALE.default,
    wheelScrapUnlocked: false,
    guide: freshGuide(),
    playtime: freshPlaytime(startedAt),
    tuning: TUNING.revision,
    rulesRevision: RULES_POLICY.current,
    creditedRefunds: {},
    revision: 0,
    hideMaxed: true,
    showNotifications: true,
    numberFormat: 'standard',
    muffins:'0',lifetimeMuffins:'0',prestige:freshPrestige(),
    lifetimePies: '0',
    lifetimeRotations: '0',
    lifetimeScraps: '0',
    ...freshRun(),
    accepted: 0,
    settled: 0,
    reducedMotion: false,
    showWheelResults: true,
    diagnostics: [],
  }
}
export function acceptSpin(state: GameState, now: number, random: () => number): GameState {
  if(state.prestige.animation)throw new RuleRejection('Feeding is in progress.')
  if (state.pending) throw new RuleRejection('A spin is already running.')
  if (!Number.isFinite(now) || now < 0 || state.accepted >= Number.MAX_SAFE_INTEGER - 1)
    throw new CalculationError('SPIN_INPUT', 'Cannot start this spin safely.')
  const combos = comboInputs(state.upgrades), muffins = muffinSpinInputs(state.upgrades)
  const main = getWheel(state, state.loadout.mainWheelId)
  let mainCurrency = spinCurrency(wheelDefinition(main).defaultCurrency)
  const landings: CurrentLanding[] = activeWheels(state).map((wheel, order) => {
    const sample = random()
    if (!Number.isFinite(sample) || sample < 0 || sample >= 1)
      throw new CalculationError('RANDOM_SAMPLE', 'Random sample out of range.')
    const travel = travelToAngle(wheel.angle, sample * 360, TUNING.fullTurns)
    const index = landedIndex(travel.to, wheel.slots.length),
      slotId = wheel.slots[index]
    const slot = slotId === null ? null : getSlot(state, slotId)
    const frame = wheelDefinition(wheel),
      definition = slot && slotDefinition(slot)
    const effect = slot ? slotEffect(slot) : null
    if (order === 0 && effect?.type === 'resource') mainCurrency = spinCurrency(effect.currency)
    if (effect) assertRewardEffect(effect.type)
    const currency = effect ? spinCurrency(effectCurrency(effect, mainCurrency)) : mainCurrency
    const calculation = slot
      ? slotCalculation(slot, wheel.level, state.upgrades, currency, frame.type)
      : leaf('0', 'Empty Position', wheel.id, currency, currency, 'slot', 'slot.empty')
    return {
      slotColor: slot?.color ?? null,
      combo: comboOutcome(wheel.id, wheel.combo, slot?.color ?? null, combos),
      positionCount: wheel.slots.length,
      effect,
      levelRule: definition?.levelRule ?? 'none',
      wheelId: wheel.id,
      wheelDefinitionId: wheel.definitionId,
      wheelName: wheel.name,
      wheelColor: frame.color,
      wheelLevel: wheel.level,
      wheelBaseCriticalChance:wheel.wheelcha?.baseCriticalChance??0,
      slotId,
      slotDefinitionId: slot?.definitionId ?? null,
      slotName: slot?.name ?? 'Empty',
      slotLevel: slot?.level ?? 0,
      slotTier: slot?.tier ?? 0,
      slotQuality: slot?.quality ?? 0,
      slotPurity: slot?.purity ?? 0,
      wheelQuality: wheel.quality,
      wheelPurity: wheel.purity,
      wheelType: frame.type,
      index,
      ...travel,
      currency,
      operation: effect?.type ?? 'none',
      value: calculation.value,
      base: effect?.value ?? '0',
      calculation,
      critical: criticalCalculation(wheel.id, wheel.level+(wheel.wheelcha?.baseCriticalChance??0), state.upgrades, random(), slot !== null),
    }
  })
  return {
    ...state,
    accepted: state.accepted + 1,
    revision: nextRevision(state.revision),
    pending: {
      id: state.accepted + 1,
      startedAt: now,
      durationMs: spinDuration(state.upgrades),
      calculationVersion: 20,feeds:state.prestige.feeds,
      muffins,
      comboRotations: state.upgrades[UPGRADE.comboRotations] > 0,
      comboUpgrades: combos,
      mainCurrency,
      upgrades: snapshotUpgrades(state.upgrades),
      landings,
      ...calculateQuadraticMuffinRewards(
        landings,
        combos,
        state.upgrades,
        state.upgrades[UPGRADE.comboRotations] > 0,
        muffins,state.prestige.feeds,
      ),
    } satisfies CurrentSpin,
  }
}
export function settleSpin(state: GameState, elapsedMs: number): GameState {
  const spin = state.pending
  if (!spin || !Number.isFinite(elapsedMs) || elapsedMs < spin.durationMs) return state
  if (spin.id !== state.settled + 1 || spin.id !== state.accepted)
    throw new CalculationError('SPIN_SEQUENCE', 'SPIN_SEQUENCE: inconsistent pending reward.')
  assertPendingOwnership(state)
  validateSpinSnapshot(spin)
  const landings = new Map(spin.landings.map(landing => [landing.wheelId, landing]))
  return advanceGuide({
    ...state,
    revision: nextRevision(state.revision),
    settled: spin.id,
    pending: null,
    prestige:{...state.prestige,earned:addFeedEarnings(state.prestige.earned,{pies:spin.pies.value,rotations:spin.rotations.value,scraps:spin.scraps?.value??'0'})},
    last: spin,
    pies: plus(state.pies, spin.pies.value),
    lifetimePies: plus(state.lifetimePies, spin.pies.value),
    rotations: plus(state.rotations, spin.rotations.value),
    lifetimeRotations: plus(state.lifetimeRotations, spin.rotations.value),
    scraps:plus(state.scraps,spin.scraps?.value??'0'),lifetimeScraps:plus(state.lifetimeScraps,spin.scraps?.value??'0'),
    wheels: state.wheels.map((w) => {
      const l = landings.get(w.id)
      if (!l) return w
      return {
        ...w,
        angle: l?.to ?? w.angle,
        combo: l?.combo ? { color: l.combo.color, count: l.combo.count } : w.combo,
      }
    }),
  })
}
export function transact(state: GameState, action: Action, random?: () => number): GameState {
  if (isSettingsAction(action)) return settingsAction(state, action)
  if(state.prestige.animation)throw new RuleRejection('Feeding is in progress.')
  const editProblem = spinEditProblem(state, action)
  if (editProblem) throw new RuleRejection(editProblem)
  if (
    ['swap', 'move-slot', 'remove-slot', 'remove-all-slots', 'reorder', 'swap-wheel', 'remove-wheel', 'add-wheel'].includes(
      action.type,
    ) &&
    !buildUnlocked(state)
  )
    throw new RuleRejection('Unlock Build with Another one? first.')
  if(action.type==='upgrade-slot'||action.type==='prestige-slot')return purchaseSlot(state,action)
  if(action.type==='move-slot'){
    const problem=slotMoveProblem(state,action);if(problem)throw new RuleRejection(problem)
    if(action.wheelId===action.targetWheelId&&action.position===action.targetPosition)return state
  }
  if(action.type==='rename-item'){
    const problem=itemNameProblem(action.name);if(problem)throw new RuleRejection(problem)
    const item=action.kind==='slot'?getSlot(state,action.id):action.kind==='wheel'?getWheel(state,action.id):assertNever(action.kind,'Rename item kind'),name=action.name.trim()
    if(item.name===name)return state
    const renamed={...item,name},changes=action.kind==='slot'?{slots:state.slots.map(slot=>slot.id===item.id?renamed as typeof slot:slot)}:{wheels:state.wheels.map(wheel=>wheel.id===item.id?renamed as typeof wheel:wheel)}
    return advanceGuide({...state,...changes,revision:nextRevision(state.revision)})
  }
  let next = economicDraft(state,{slots:false,wheels:!['buy-global','claim-slotcha-gift','rescue-slots','scrap','scrap-filtered'].includes(action.type)})
  const pay = (costs: Costs, free = false) => {
    validatePrice(free ? { free: true } : costs)
    if (!canAfford(next, costs)) throw new RuleRejection('You cannot afford this purchase.')
    for (const currency of Object.keys(costs) as (typeof CURRENCIES)[number][])
      next[currency] = minus(next[currency], costs[currency]!)
  }
  const buy = (quote: PurchaseQuote) => {
    if (quote.unavailable === 'configuration')
      throw new ConfigurationError(quote.problem!.checkId, quote.problem!.detail)
    if (quote.unavailable === 'numeric') throw new NumericRangeError()
    if (!quote.count)
      throw new RuleRejection(
        quote.capped ? 'Maximum level reached.' : 'You cannot afford this purchase.',
      )
    pay(quote.costs, quote.free)
    return quote.to
  }
  const giftRandom = () => {
    if (!random)
      throw new ConfigurationError(
        'SLOTCHA_RANDOM',
        'Gift generation requires injected randomness.',
      )
    return random()
  }
  switch (action.type) {
    case 'rescue-slots':rescueSlots(next,action.now,giftRandom);break
    case 'scrap-equipped':scrapEquippedSlot(next,action.wheelId,action.position,action.slotId,action.confirmedCount);break
    case 'claim-slotcha-gift':
      grantSlotchaGift(next, giftRandom)
      break
    case 'scrap-filtered':
      if(action.kind==='wheel')scrapWheels(next,action.ids,action.confirmedCount)
      else if(!scrapSlots(next, action.ids))return state
      break
    case 'scrap':
      scrapItem(next, action.kind, action.id, action.confirmedCount)
      break
    case 'upgrade-wheel': {
      const wheel = getWheel(next, action.wheelId)
      wheel.level = buy(
        quoteWheelLevels(next,wheel,action.mode??1),
      )
      wheel.lastUpgradeCost = wheelCost(wheel.level - 1, wheel).rotations!
      wheel.priceRevision = 'wheel-6'
      break
    }
    case 'buy-global': {
      const definition = UPGRADE_BY_ID.get(action.upgradeId)
      if (!definition) throw new ConfigurationError('UPGRADE_MISSING', 'Unknown upgrade.')
      if (!upgradeVisible(next, definition))
        throw new RuleRejection('This upgrade is not unlocked yet.')
      if (definition.requires && next.upgrades[definition.requires] === 0)
        throw new RuleRejection('Unlock the previous support upgrade first.')
      if(next.upgrades[action.upgradeId]>=ratingUpgradeLimit(next.upgrades,action.upgradeId,definition.maxLevel)&&next.upgrades[action.upgradeId]<definition.maxLevel)throw new RuleRejection('Increase the corresponding rating cap first.')
      const quote = quotePurchase(
        next,
        next.upgrades[action.upgradeId],
        ratingUpgradeLimit(next.upgrades,action.upgradeId,definition.maxLevel),
        action.mode,
        (level) => globalCost(action.upgradeId, level),
        { monotone: definition.cost.kind === 'formula' },
      )
      const beforePayment = { pies: next.pies, rotations: next.rotations, scraps: next.scraps, muffins:next.muffins }
      next.upgrades[action.upgradeId] = buy(quote)
      next.guide.seenUpgrades = { ...next.guide.seenUpgrades, [action.upgradeId]: next.guide.step }
      recordUpgradeSpending(next, action.upgradeId, quote, beforePayment)
      if (action.upgradeId === UPGRADE.spinningForSlots) {
        next.notifications.slotcha = true
        grantSlotchaGift(next, giftRandom)
      }
      if (definition.grant) {
        if (
          next.slots.length + slotchaReserved(next) >= SAVE_LIMITS.slots ||
          next.nextSlot + slotchaReserved(next) >= SAVE_LIMITS.nextSlot ||
          next.wheels.length >= SAVE_LIMITS.wheels
        )
          throw new RuleRejection('The prototype owned-item limit has been reached.')
        const recipe = SUPPORT_GRANTS[definition.grant]
        if (next.wheels.some((w) => w.id === recipe.wheelId+(next.prestige.feeds?'-feed'+next.prestige.feeds:'')))
          throw new RuleRejection('This support wheel is already owned.')
        const slot = {
          ...createSlot('s' + next.nextSlot++, recipe.slotDefinitionId),
          scrapProtected: true,
        }
        const wheel = {
          ...createWheel(recipe.wheelId+(next.prestige.feeds?'-feed'+next.prestige.feeds:''), recipe.wheelDefinitionId),
          scrapProtected: true,
        }
        next.inventory.push(slot.id)
        next.slots.push(slot)
        next.wheels.push(wheel)
        notifyOwned(next, [slot.id], [wheel.id])
      }
      break
    }
    case 'swap': {
      const wheel = getWheel(next, action.wheelId)
      const problem = replacementProblem(next, wheel, action.position, action.inventorySlotId)
      if (problem) throw new RuleRejection(problem)
      const inventoryIndex = next.inventory.indexOf(action.inventorySlotId),
        previous = wheel.slots[action.position]
      wheel.slots[action.position] = action.inventorySlotId
      if (previous === null) next.inventory.splice(inventoryIndex, 1)
      else next.inventory[inventoryIndex] = previous
      break
    }
    case 'move-slot': {
      const source=getWheel(next,action.wheelId),target=getWheel(next,action.targetWheelId)
      source.slots[action.position]=target.slots[action.targetPosition]
      target.slots[action.targetPosition]=action.slotId
      break
    }
    case 'remove-slot': {
      const wheel = getWheel(next, action.wheelId)
      if (
        !Number.isInteger(action.position) ||
        action.position < 0 ||
        action.position >= wheel.slots.length ||
        wheel.slots[action.position] === null ||
        action.slotId!==undefined&&wheel.slots[action.position]!==action.slotId
      )
        throw new RuleRejection('Select an occupied wheel position.')
      next.inventory.push(wheel.slots[action.position]!)
      wheel.slots[action.position] = null
      break
    }
    case 'reorder': {
      const order = next.loadout.supportWheelIds,
        index = order.indexOf(action.wheelId),
        destination = index + action.direction
      if (
        ![-1, 1].includes(action.direction) ||
        index < 0 ||
        destination < 0 ||
        destination >= supportCapacity(next.upgrades)
      )
        throw new RuleRejection('Move supports within their row.')
      while(order.length<=destination)order.push(null)
      ;[order[index], order[destination]] = [order[destination], order[index]]
      break
    }
    case 'swap-wheel': {
      const problem = wheelSwapProblem(next, action.activeWheelId, action.selectedWheelId)
      if (problem) throw new RuleRejection(problem)
      const outgoing=getWheel(next,action.activeWheelId)
      if(next.confirmWheelReplacement&&!activeWheels(next).some(w=>w.id===action.selectedWheelId)&&outgoing.slots.some(Boolean)&&(!action.confirmedSlots||action.confirmedSlots.length!==outgoing.slots.length||action.confirmedSlots.some((id,i)=>id!==outgoing.slots[i])))throw new RuleRejection('This will unequip all current slots. Confirm before replacing the wheel.')
      const ids = [next.loadout.mainWheelId, ...next.loadout.supportWheelIds]
      const index = ids.indexOf(action.activeWheelId),
        other = ids.indexOf(action.selectedWheelId)
      ids[index] = action.selectedWheelId
      if (other >= 0) ids[other] = action.activeWheelId
      next.loadout = { mainWheelId: ids[0]!, supportWheelIds: ids.slice(1) }
      break
    }
    case 'remove-all-slots': {
      const wheel=getWheel(next,action.wheelId)
      if(!activeWheels(next).some(w=>w.id===wheel.id))throw new RuleRejection('Select an equipped wheel.')
      const ids=wheel.slots.filter((id):id is string=>id!==null)
      if(!ids.length)return state
      next.inventory.push(...ids);wheel.slots=wheel.slots.map(()=>null)
      break
    }
    case 'remove-wheel': {
      if (action.wheelId === next.loadout.mainWheelId)
        throw new RuleRejection('The main wheel cannot be removed.')
      const index = next.loadout.supportWheelIds.indexOf(action.wheelId)
      if (index < 0) throw new RuleRejection('Select an active support wheel.')
      next.loadout.supportWheelIds[index]=null
      while(next.loadout.supportWheelIds.at(-1)===null)next.loadout.supportWheelIds.pop()
      break
    }
    case 'add-wheel': {
      const wheel = getWheel(next, action.wheelId)
      if (
        !wheelDefinition(wheel).roles.includes('support') ||
        activeWheels(next).some((w) => w.id === wheel.id)
      )
        throw new RuleRejection('Select an inactive support wheel.')
      const empty=next.loadout.supportWheelIds.indexOf(null),position=action.position??(empty>=0?empty:next.loadout.supportWheelIds.length)
      if (!Number.isInteger(position)||position<0||position>=supportCapacity(next.upgrades)||next.loadout.supportWheelIds[position]!=null)
        throw new RuleRejection(
          'No available support positions. Buy Additional Wheel Slot or remove an active support.',
        )
      while(next.loadout.supportWheelIds.length<=position)next.loadout.supportWheelIds.push(null)
      next.loadout.supportWheelIds[position]=wheel.id
      break
    }
    default:
      return assertNever(action, 'Action')
  }
  // Only placement/loadout commands can leave a formerly equipped frame inactive.
  if(['swap-wheel','remove-wheel','add-wheel'].includes(action.type)){
  const stillActive = new Set(activeWheels(next).map((w) => w.id))
  for (const wheel of activeWheels(state))
    if (!stillActive.has(wheel.id)) getWheel(next, wheel.id).combo = freshCombo()
  next=emptyInactiveWheels(next)
  }
  if(next.wheels.length+Number(!!(next.wheelcha.pending||next.wheelcha.offer))>SAVE_LIMITS.wheels)throw new RuleRejection('The wheel inventory limit has been reached.')
  if (next.wheels.length >= 4) next.wheelScrapUnlocked = true
  next.revision = nextRevision(next.revision)
  for (const currency of CURRENCIES) if(next[currency]!==state[currency])amount(next[currency])
  if (next.wheels.some((w) => decimal(w.lastUpgradeCost).gt(next.lifetimeRotations)))
    throw new CalculationError(
      'WHEEL_LEVEL_COST',
      'WHEEL_LEVEL_COST: purchased level exceeds lifetime rotations.',
    )
  return advanceGuide(next)
}
