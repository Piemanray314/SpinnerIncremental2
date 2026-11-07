import { guideHint } from '../game/guideHints'
import type { GuideTarget } from '../game/guideHints'
import type { GameState } from '../game/types'
export function GuideBadge({state,target}:{state:GameState;target:GuideTarget}){
 return guideHint(state,target)?<i className="guide-badge" data-guide-target={target} title="Guide / Newly Unlocked" aria-hidden="true" />:null
}
