import {CURRENCIES} from './types'
import {validSlotchaFilter} from './automationSettings'
import {decimal,isAmount} from './numbers'
import { nextRevision } from './revision'
import { validGuiScale } from '../content/guiScale'
import { UPGRADE } from '../content/upgradeIds'
import { UPGRADE_BY_ID } from '../content/upgrades'
import { SPIN_RESULT_MODES } from './spinResults'
import { GUIDE_DESTINATIONS, guideDestinationUnlocked, isGuideDestination } from './guideHints'
import { upgradeVisible } from './guide'
import { isNumberFormat } from '../content/numberFormats'
import { NOTIFICATION_GROUPS, notificationGroupsFor } from './notifications'
import { RuleRejection, assertNever } from './errors'
import type { Action, GameState } from './types'
// These actions have no economic side effects. The controller still owns one
// durable revision/commit boundary for every action.
const SETTINGS_ACTIONS = [
  'feed-animation','finish-feed-animation','automation','slotcha-filter','auto-upgrades','automation-enabled',
  'spin-results','confirm-scrapping','drag-and-drop','confirm-wheel-replacement',
  'hide-quest-highlights',
  'seen-quest',
  'seen-upgrade',
  'seen-guide',
  'dismiss-welcome',
  'clear-notifications',
  'hide-maxed',
  'number-format',
  'notifications',
  'automatic',
  'seen-slotcha',
  'seen-item',
  'gui-scale',
  'reduced-motion',
  'wheel-results',
] as const
type SettingsAction = Extract<
  Action,
  {
    type: (typeof SETTINGS_ACTIONS)[number]
  }
>
export const isSettingsAction = (action: Action): action is SettingsAction =>
  (SETTINGS_ACTIONS as readonly string[]).includes(action.type)
const change = (state: GameState, patch: Partial<GameState>): GameState =>
  Object.entries(patch).every(([key, value]) => Object.is(state[key as keyof GameState], value))
    ? state : { ...state, ...patch, revision: nextRevision(state.revision) }
const addTargets = (state: GameState, targets: readonly (typeof GUIDE_DESTINATIONS)[number][]) => {
  const seen = new Set(state.guide.seenTargets ?? [])
  const added = targets.filter(target => !seen.has(target))
  return added.length ? { ...state.guide, seenTargets: [...seen, ...added] } : state.guide
}
export function settingsAction(state: GameState, action: SettingsAction): GameState {
  switch (action.type) {
    case 'confirm-wheel-replacement':return change(state,{confirmWheelReplacement:action.enabled})
    case 'drag-and-drop':
      if(typeof action.enabled!=='boolean')throw new RuleRejection('Choose enabled or disabled.')
      return change(state,{dragAndDrop:action.enabled})
    case 'confirm-scrapping':if(!state.upgrades[UPGRADE.spinningForSlots]&&!state.wheelScrapUnlocked&&state.wheels.length<4)throw new RuleRejection('Unlock scrapping first.');return change(state,{confirmScrapping:action.enabled})
    case 'feed-animation':
      if (state.prestige.feeds < 1) throw new RuleRejection('Complete your first feed first.')
      return state.prestige.hideAnimation === !action.enabled ? state : change(state, { prestige: { ...state.prestige, hideAnimation: !action.enabled } })
    case 'finish-feed-animation':
      return state.prestige.animation?.id !== action.id ? state : change(state, { prestige: { ...state.prestige, animation: null } })
    case 'automation-enabled':
      if(state.prestige.feeds<10)throw new RuleRejection('Unlock automation first.')
      if(typeof action.enabled!=='boolean')throw new RuleRejection('Choose enabled or disabled.')
      return state.prestige.automation.enabled===action.enabled?state:change(state,{prestige:{...state.prestige,automation:{...state.prestige.automation,enabled:action.enabled}}})
    case 'auto-upgrades': {
      if(state.prestige.feeds<10)throw new RuleRejection('Unlock automation first.')
      if(!CURRENCIES.includes(action.currency)||typeof action.enabled!=='boolean')throw new RuleRejection('Choose a currency and enabled or disabled.')
      const previous=state.prestige.automation
      return previous.upgrades[action.currency]===action.enabled?state:change(state,{prestige:{...state.prestige,automation:{...previous,upgrades:{...previous.upgrades,[action.currency]:action.enabled}}}})
    }
    case 'slotcha-filter': {
      if(state.prestige.feeds<10)throw new RuleRejection('Unlock automation first.')
      if(!validSlotchaFilter(action.value))throw new RuleRejection('Enter valid Slotcha filters and at least one total attempt.')
      const previous=state.prestige.automation.slotchaFilter,next=action.value
      if(previous.attempts===next.attempts&&previous.failure===next.failure&&previous.color.enabled===next.color.enabled&&previous.color.value===next.color.value&&(['capacity','quality','purity','baseValue'] as const).every(k=>previous[k].enabled===next[k].enabled&&previous[k].minimum===next[k].minimum&&previous[k].maximum===next[k].maximum))return state
      return change(state,{prestige:{...state.prestige,automation:{...state.prestige.automation,slotchaFilter:structuredClone(next)}}})
    }
    case 'automation': {
      if (state.prestige.feeds < 10) throw new RuleRejection('Unlock automation first.')
      const previous = state.prestige.automation
      if (action.key === 'feedAt') {
        if (typeof action.value !== 'string' || !isAmount(action.value) || decimal(action.value).lt(1)) throw new RuleRejection('Enter at least 1 muffin.')
      } else if (typeof action.value !== 'boolean') throw new RuleRejection('Choose enabled or disabled.')
      const automation = { ...previous }
      if (action.key === 'levels' || action.key === 'prestige') {
        if (!Number.isInteger(action.index) || action.index! < 0 || action.index! >= previous[action.key].length) throw new RuleRejection('Choose an active wheel position.')
        if (previous[action.key][action.index!] === action.value) return state
        automation[action.key] = [...previous[action.key]]
        automation[action.key][action.index!] = action.value as boolean
      } else if (action.key === 'feedAt') {
        if (previous.feedAt === action.value) return state
        automation.feedAt = action.value as string
      } else {
        if (previous[action.key] === action.value) return state
        automation[action.key] = action.value as boolean
      }
      return change(state, { prestige: { ...state.prestige, automation } })
    }
    case 'spin-results':
      if (!SPIN_RESULT_MODES.includes(action.mode)) throw new RuleRejection('Choose a supported spin results mode.')
      return change(state, { spinResultsMode: action.mode, showWheelResults: action.mode !== 'never' })
    case 'hide-quest-highlights':
      return (state.guide.hideHighlights ?? false) === action.enabled ? state : change(state, { guide: { ...state.guide, hideHighlights: action.enabled } })
    case 'seen-quest':
      if (!Number.isInteger(action.step) || action.step < 0 || action.step > state.guide.step) throw new RuleRejection('Unknown quest notice.')
      return (state.guide.seenQuestStep ?? -1) >= action.step ? state : change(state, { guide: { ...state.guide, seenQuestStep: action.step } })
    case 'seen-upgrade': {
      const definition = UPGRADE_BY_ID.get(action.upgradeId)
      if (!definition || !upgradeVisible(state, definition) || definition.requires && !state.upgrades[definition.requires]) throw new RuleRejection('This upgrade is not visible yet.')
      return state.guide.seenUpgrades?.[action.upgradeId] === state.guide.step ? state : change(state, { guide: { ...state.guide, seenUpgrades: { ...state.guide.seenUpgrades, [action.upgradeId]: state.guide.step } } })
    }
    case 'seen-guide': {
      if (!Array.isArray(action.targets) || action.targets.length > GUIDE_DESTINATIONS.length || !action.targets.every(t => isGuideDestination(t) && guideDestinationUnlocked(state, t))) throw new RuleRejection('Unknown or locked guide destination.')
      const parents = action.targets.filter(t => t.startsWith('glossary:'))
      const targets = new Set([...action.targets, ...GUIDE_DESTINATIONS.filter(t => parents.some(parent => t.startsWith(parent + ':')) && guideDestinationUnlocked(state, t))])
      return change(state, { guide: addTargets(state, [...targets]) })
    }
    case 'dismiss-welcome':
      return state.guide.welcomeDismissed ? state : change(state, { guide: { ...state.guide, welcomeDismissed: true } })
    case 'clear-notifications': {
      if (action.context !== 'Inventory' && action.context !== 'Build') throw new RuleRejection('Unknown notification context.')
      const guide = addTargets(state, GUIDE_DESTINATIONS.filter(t => (t === 'screen:' + action.context || t.startsWith(action.context + ':')) && guideDestinationUnlocked(state, t)))
      const groups = notificationGroupsFor(action.context).filter(group => state.notifications[group].length > 0)
      return change(state, { guide, notifications: groups.length ? { ...state.notifications, ...Object.fromEntries(groups.map(group => [group, []])) } : state.notifications })
    }
    case 'hide-maxed': return change(state, { hideMaxed: action.enabled })
    case 'number-format':
      if (!isNumberFormat(action.mode)) throw new RuleRejection('Choose a supported number display.')
      return change(state, { numberFormat: action.mode })
    case 'notifications': return change(state, { showNotifications: action.enabled })
    case 'automatic':
      if (!state.upgrades[UPGRADE.infiniteEnergyGlitch]) throw new RuleRejection('Unlock Infinite Energy Glitch first.')
      return change(state, { automatic: action.enabled })
    case 'seen-slotcha':
      return change(state, { guide: addTargets(state, ['screen:Slotcha']), notifications: state.notifications.slotcha ? { ...state.notifications, slotcha: false } : state.notifications })
    case 'seen-item':
      if (!NOTIFICATION_GROUPS.includes(action.group)) throw new RuleRejection('Unknown notification group.')
      return !state.notifications[action.group].includes(action.id) ? state : change(state, { notifications: { ...state.notifications, [action.group]: state.notifications[action.group].filter(id => id !== action.id) } })
    case 'gui-scale':
      if (!validGuiScale(action.percent)) throw new RuleRejection('Choose a GUI scale from 50% to 125% in 5% steps.')
      return change(state, { guiScale: action.percent })
    case 'reduced-motion': return change(state, { reducedMotion: action.enabled })
    case 'wheel-results': return change(state, { showWheelResults: action.enabled, spinResultsMode: action.enabled ? 'brief' : 'never' })
    default: return assertNever(action, 'Settings action')
  }
}
