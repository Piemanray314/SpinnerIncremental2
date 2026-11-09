import {CURRENCIES} from './types'
import type {Currency,GameState} from './types'
import type {Amount} from './numbers'
import {amount,decimal,plus} from './numbers'
export type FeedEarnings=Record<Currency,Amount>
export const freshFeedEarnings=():FeedEarnings=>({pies:'0',rotations:'0',scraps:'0',muffins:'0'})
export function legacyFeedEarnings(state:Pick<GameState,'prestige'|'lifetimePies'|'lifetimeRotations'|'lifetimeScraps'>):FeedEarnings{return {...freshFeedEarnings(),...Object.fromEntries((['pies','rotations','scraps'] as const).map(c=>[c,amount(decimal(state[c==='pies'?'lifetimePies':c==='rotations'?'lifetimeRotations':'lifetimeScraps']).minus(state.prestige.baseline[c]).clamp(0,Infinity))]))}}
export const earnedThisFeed=(state:Pick<GameState,'prestige'>):FeedEarnings=>state.prestige.earned
export const addFeedEarnings=(earned:FeedEarnings,gains:Partial<FeedEarnings>):FeedEarnings=>Object.fromEntries(CURRENCIES.map(c=>[c,plus(earned[c],gains[c]??'0')])) as FeedEarnings
