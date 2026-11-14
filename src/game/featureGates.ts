import {decimal} from './numbers'
import type {GameState} from './types'
export const FEED_UNLOCK = Object.freeze({flavors:1,keepAutospin:2,seedCurrencies:3,instantRoll:3,supports:4,starterUpgrades:6,wheelcha:8,automation:10,autoEquip:20,tierBreakers:50,modifiers:100,dimensions:250,passive:1000})
export const monsterUnlocked=(state:Pick<GameState,'lifetimePies'|'prestige'>)=>state.prestige.feeds>0||decimal(state.lifetimePies).gte('1e9')
