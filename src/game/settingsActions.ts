import {decimal,isAmount} from './numbers'
import { nextRevision } from './revision'
import { validGuiScale } from '../content/guiScale'
import { UPGRADE } from '../content/upgradeIds'
import { UPGRADES } from '../content/upgrades'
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
  'feed-animation','finish-feed-animation','automation',
  'spin-results',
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
export function settingsAction(state: GameState, action: SettingsAction): GameState {
  if(action.type==='feed-animation'){
    if(state.prestige.feeds<1)throw new RuleRejection('Complete your first feed first.')
    return {...state,revision:nextRevision(state.revision),prestige:{...state.prestige,hideAnimation:!action.enabled}}
  }
  if(action.type==='finish-feed-animation')return !state.prestige.animation||state.prestige.animation.id!==action.id?state:{...state,revision:nextRevision(state.revision),prestige:{...state.prestige,animation:null}}
  if(action.type==='automation'){
    if(state.prestige.feeds<10)throw new RuleRejection('Unlock automation first.')
    const next=structuredClone(state),a=next.prestige.automation
    if(action.key==='feedAt'){
      if(typeof action.value!=='string'||!isAmount(action.value)||decimal(action.value).lt(1))throw new RuleRejection('Enter at least 1 muffin.')
      a.feedAt=action.value
    }else{
      if(typeof action.value!=='boolean')throw new RuleRejection('Choose enabled or disabled.')
      if(action.key==='levels'||action.key==='prestige'){
        if(!Number.isInteger(action.index)||action.index!<0||action.index!>6)throw new RuleRejection('Choose an active wheel position.')
        a[action.key][action.index!]=action.value
      }else a[action.key]=action.value
    }
    next.revision=nextRevision(state.revision);return next
  }
  if (action.type === 'spin-results') {
    if (!SPIN_RESULT_MODES.includes(action.mode))
      throw new RuleRejection('Choose a supported spin results mode.')
    return {
      ...state,
      revision: nextRevision(state.revision),
      spinResultsMode: action.mode,
      showWheelResults: action.mode !== 'never',
    }
  }
  if (action.type === 'hide-quest-highlights')
    return {
      ...state,
      revision: nextRevision(state.revision),
      guide: { ...state.guide, hideHighlights: action.enabled },
    }
  if (action.type === 'seen-quest') {
    if (!Number.isInteger(action.step) || action.step < 0 || action.step > state.guide.step)
      throw new RuleRejection('Unknown quest notice.')
    return {
      ...state,
      revision: nextRevision(state.revision),
      guide: {
        ...state.guide,
        seenQuestStep: Math.max(state.guide.seenQuestStep ?? -1, action.step),
      },
    }
  }
  if (action.type === 'seen-upgrade') {
    const definition = UPGRADES.find((u) => u.id === action.upgradeId)
    if (
      !definition ||
      !upgradeVisible(state, definition) ||
      (definition.requires && !state.upgrades[definition.requires])
    )
      throw new RuleRejection('This upgrade is not visible yet.')
    return {
      ...state,
      revision: nextRevision(state.revision),
      guide: {
        ...state.guide,
        seenUpgrades: { ...state.guide.seenUpgrades, [action.upgradeId]: state.guide.step },
      },
    }
  }
  if (action.type === 'seen-guide') {
    if (
      !Array.isArray(action.targets) ||
      action.targets.length > GUIDE_DESTINATIONS.length ||
      !action.targets.every((t) => isGuideDestination(t) && guideDestinationUnlocked(state, t))
    )
      throw new RuleRejection('Unknown or locked guide destination.')
    return {
      ...state,
      revision: nextRevision(state.revision),
      guide: {
        ...state.guide,
        seenTargets: [
          ...new Set([
            ...(state.guide.seenTargets ?? []),
            ...action.targets,
            ...GUIDE_DESTINATIONS.filter(
              (t) =>
                action.targets.some(
                  (parent) => parent.startsWith('glossary:') && t.startsWith(parent + ':'),
                ) && guideDestinationUnlocked(state, t),
            ),
          ]),
        ],
      },
    }
  }
  if (action.type === 'dismiss-welcome')
    return {
      ...state,
      revision: nextRevision(state.revision),
      guide: { ...state.guide, welcomeDismissed: true },
    }
  if (action.type === 'clear-notifications') {
    if (action.context !== 'Inventory' && action.context !== 'Build')
      throw new RuleRejection('Unknown notification context.')
    return {
      ...state,
      revision: nextRevision(state.revision),
      guide: {
        ...state.guide,
        seenTargets: [
          ...new Set([
            ...(state.guide.seenTargets ?? []),
            ...GUIDE_DESTINATIONS.filter(
              (t) =>
                (t === `screen:${action.context}` || t.startsWith(action.context + ':')) &&
                guideDestinationUnlocked(state, t),
            ),
          ]),
        ],
      },
      notifications: {
        ...state.notifications,
        ...Object.fromEntries(notificationGroupsFor(action.context).map((group) => [group, []])),
      },
    }
  }
  if (action.type === 'hide-maxed')
    return { ...state, revision: nextRevision(state.revision), hideMaxed: action.enabled }
  if (action.type === 'number-format') {
    if (!isNumberFormat(action.mode)) throw new RuleRejection('Choose a supported number display.')
    return { ...state, revision: nextRevision(state.revision), numberFormat: action.mode }
  }
  if (action.type === 'notifications')
    return { ...state, revision: nextRevision(state.revision), showNotifications: action.enabled }
  if (action.type === 'automatic') {
    if (!state.upgrades[UPGRADE.infiniteEnergyGlitch])
      throw new RuleRejection('Unlock Infinite Energy Glitch first.')
    return { ...state, revision: nextRevision(state.revision), automatic: action.enabled }
  }
  if (action.type === 'seen-slotcha')
    return {
      ...state,
      revision: nextRevision(state.revision),
      guide: {
        ...state.guide,
        seenTargets: [...new Set([...(state.guide.seenTargets ?? []), 'screen:Slotcha' as const])],
      },
      notifications: { ...state.notifications, slotcha: false },
    }
  if (action.type === 'seen-item') {
    if (!NOTIFICATION_GROUPS.includes(action.group))
      throw new RuleRejection('Unknown notification group.')
    return {
      ...state,
      revision: nextRevision(state.revision),
      notifications: {
        ...state.notifications,
        [action.group]: state.notifications[action.group].filter((id) => id !== action.id),
      },
    }
  }
  if (action.type === 'gui-scale') {
    if (!validGuiScale(action.percent))
      throw new RuleRejection('Choose a GUI scale from 50% to 125% in 5% steps.')
    return { ...state, guiScale: action.percent, revision: nextRevision(state.revision) }
  }
  if (action.type === 'reduced-motion')
    return { ...state, revision: nextRevision(state.revision), reducedMotion: action.enabled }
  if (action.type === 'wheel-results')
    return {
      ...state,
      revision: nextRevision(state.revision),
      showWheelResults: action.enabled,
      spinResultsMode: action.enabled ? 'brief' : 'never',
    }
  return assertNever(action, 'Settings action')
}
