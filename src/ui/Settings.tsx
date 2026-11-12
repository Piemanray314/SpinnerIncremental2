import {scrapUnlocked} from '../game/scrapping'
import {useRef} from 'react'
import {resultMode} from '../game/spinResults'
import type {SpinResultMode} from '../game/spinResults'
import {GuiScaleSettings} from './GuiScaleSettings'
import type { Action, GameState } from '../game/types'
import { NUMBER_FORMATS } from '../content/numberFormats'
import { ResetProgress } from './ResetProgress'
import { AccountSettings } from './AccountSettings'

export function Settings({ state, disabled, action }: { state: GameState; disabled: boolean; action(a: Action): void }) {
  const mode=resultMode(state)
  const enabledMode=useRef<Exclude<SpinResultMode,'never'>>(mode==='never'?'brief':mode)
  return <section className="screen settings-screen">
    <div className="screen-heading"><h1>Settings</h1></div>
    <AccountSettings />
    <article className="item-detail settings-card" aria-label="General Settings">
      <h2>General Settings</h2>
      <GuiScaleSettings key={state.guiScale} value={state.guiScale} disabled={disabled} confirm={percent=>action({type:'gui-scale',percent})} />
      <div className="number-display"><span>Number Display</span><button aria-label={'Number Display: ' + state.numberFormat[0].toUpperCase() + state.numberFormat.slice(1)} disabled={disabled} onClick={() => action({ type: 'number-format', mode: NUMBER_FORMATS[(NUMBER_FORMATS.indexOf(state.numberFormat) + 1) % NUMBER_FORMATS.length] })}>{state.numberFormat[0].toUpperCase() + state.numberFormat.slice(1)}</button></div>
      <label className="checkbox"><input type="checkbox" checked={state.confirmWheelReplacement} disabled={disabled} onChange={e=>action({type:'confirm-wheel-replacement',enabled:e.target.checked})}/> Confirm Before Replacing a Wheel</label>
      <label className="checkbox"><input type="checkbox" checked={state.dragAndDrop} disabled={disabled} onChange={e=>action({type:'drag-and-drop',enabled:e.target.checked})} /> Enable Drag and Drop in Build</label>
      <label className="checkbox"><input type="checkbox" checked={state.reducedMotion} disabled={disabled} onChange={e => action({ type: 'reduced-motion', enabled: e.target.checked })} /> Reduce Wheel Motion</label>
      <p>Your system’s reduced-motion preference is also respected. Timing and rewards stay the same.</p>
      <label className="checkbox"><input type="checkbox" checked={state.showWheelResults} disabled={disabled} onChange={e => {if(!e.target.checked&&mode!=='never')enabledMode.current=mode;action({ type: 'spin-results', mode:e.target.checked?enabledMode.current:'never' })}} /> Show Results on Wheels</label>
      <label className="checkbox"><input type="checkbox" checked={state.showNotifications} disabled={disabled} onChange={e => action({ type: 'notifications', enabled: e.target.checked })} /> Show New Item Notifications</label>
      <label className="checkbox"><input type="checkbox" checked={state.guide.hideHighlights??false} disabled={disabled} onChange={e=>action({type:"hide-quest-highlights",enabled:e.target.checked})} /> Hide Quest Highlights</label>
      {state.prestige.feeds>=1&&<label className="checkbox"><input type="checkbox" checked={!state.prestige.hideAnimation} disabled={disabled} onChange={e=>action({type:'feed-animation',enabled:e.target.checked})} /> Show Feeding Animation</label>}
      {(scrapUnlocked(state,'slot')||scrapUnlocked(state,'wheel'))&&<label className="checkbox"><input type="checkbox" checked={state.confirmScrapping} disabled={disabled} onChange={e=>action({type:'confirm-scrapping',enabled:e.target.checked})}/> Confirm Before Scrapping</label>}
      <h2>Local Progress</h2>
      <p>Progress saves automatically in this browser. Use the same address and port to return to this save.</p>
      <ResetProgress disabled={disabled} />
    </article>
  </section>
}
