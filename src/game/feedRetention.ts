import {MUFFIN_IDS} from '../content/muffins'
import {UPGRADE} from '../content/upgradeIds'
// Permanent purchase receipts survive ordinary feeds; run recipes reset the rest.
// Account identity remains outside GameState. Challenges/dimensions need their
// own explicit retention policy rather than inheriting this main-feed whitelist.
export const FEED_RETAINED_UPGRADES=Object.freeze([...MUFFIN_IDS,UPGRADE.stackingTheWheel,UPGRADE.winningFormula])
