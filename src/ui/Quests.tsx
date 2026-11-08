import type {Action,GameState} from '../game/types'
import {GUIDE_MESSAGES,GUIDE_TITLES} from '../content/guide'
export function Quests({state,action,disabled=false}:{state:GameState;action:(a:Action)=>void;disabled?:boolean}){
 const fresh=!state.guide.hideHighlights&&(state.guide.seenQuestStep??-1)<state.guide.step
 return <section className="quests" aria-label="Quests"><h2>Quests{fresh&&<button className="quest-new" aria-label="Dismiss New Quest Notice" disabled={disabled} onClick={()=>action({type:'seen-quest',step:state.guide.step})}>New!</button>}</h2>{GUIDE_TITLES[state.guide.step]&&<h3>{GUIDE_TITLES[state.guide.step]}</h3>}<p>{GUIDE_MESSAGES[state.guide.step]}</p></section>
}
