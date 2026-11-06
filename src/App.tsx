import { UPGRADE } from './content/upgradeIds'
import { CloudPanel } from './ui/CloudPanel'
import { CloudAccountProvider } from './ui/CloudAccountProvider'
import { AccountSettings } from './ui/AccountSettings'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { activeWheels } from './game/entities'
import { buildUnlocked } from './game/progression'
import { orderedCurrencies } from './presentation/currencies'
import { useFormatting } from './ui/useFormatting'
import { FormatContext } from './ui/formatContext'
import { NOTATIONS } from './presentation/notations'
import { NUMBER_FORMATS } from './content/numberFormats'
import { CurrencyStat } from './ui/CurrencyStats'
import LocalDevPanel from 'virtual:spinner-local-dev'
import { game, takeControl } from './runtime/browser'
import { WheelView } from './ui/WheelView'
import { Breakdown } from './ui/Breakdown'
import { BuildEditor } from './ui/BuildEditor'
import { Inventory } from './ui/Inventory'
import type { ItemSelection } from './ui/Inventory'
import { Shop } from './ui/Shop'
import { Glossary } from './ui/Glossary'
import { ActionFeedback } from './ui/ActionFeedback'
import { NewBadge } from './ui/NewBadge'
import { screenUnread } from './game/notifications'
import { editsDisabled } from './ui/controlState'
import './App.css'

type Screen = 'Play' | 'Upgrades' | 'Inventory' | 'Build' | 'Glossary' | 'Settings' | 'Slotcha'
const screens: Screen[] = ['Play', 'Upgrades', 'Inventory', 'Build', 'Slotcha', 'Glossary', 'Settings']
const icons = ['◉', '↑', '▤', '◈', '◇', '≡', '⚙']
const interactive = (target: EventTarget | null) => target instanceof Element && !!target.closest('button,a,input,select,textarea,summary,[role="button"],[role="tab"],[contenteditable="true"]')
function GameScreen() {
  const { formatCurrency, formatNumber } = useFormatting()
  const view = useSyncExternalStore(game.subscribe, game.getSnapshot)
  const [screen, setScreen] = useState<Screen>(() => ['signed-in', 'signin-failed'].includes(new URLSearchParams(location.search).get('cloud') ?? '') ? 'Settings' : 'Play')
  const [selection, select] = useState<ItemSelection>(null)
  const [systemReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const pointer = useRef({ x: 0, y: 0, moved: false })
  const mainRef = useRef<HTMLElement>(null)
  const state = view.state, ready = !!state
  const disabled = editsDisabled(view.mode, state?.pending)
  const wheels = state ? activeWheels(state) : []
  const reduced = systemReduced || !!state?.reducedMotion
  const elapsed = game.getSpinElapsed()
  const action = game.action.bind(game)
  useEffect(() => { if (screen === 'Play' && ready) mainRef.current?.focus({ preventScroll: true }) }, [screen, ready])
  useEffect(() => {
    const url = new URL(location.href)
    if (['signed-in', 'signin-failed'].includes(url.searchParams.get('cloud') ?? '')) { url.searchParams.delete('cloud'); history.replaceState(null, '', url.pathname + url.search + url.hash) }
  }, [])
  const openItem = (kind: 'slot' | 'wheel', id: string) => { select({ kind, id }); setScreen('Inventory') }
  return <div className={'game-layout theme-' + screen.toLowerCase()} aria-busy={view.busy}
    onPointerDownCapture={e => { pointer.current = { x: e.clientX, y: e.clientY, moved: false } }}
    onPointerMoveCapture={e => { if (Math.hypot(e.clientX - pointer.current.x, e.clientY - pointer.current.y) > 8) pointer.current.moved = true }}
    onPointerCancelCapture={() => { pointer.current.moved = true }}
    onClick={e => { if (screen === 'Play' && e.button === 0 && e.detail > 0 && !disabled && !interactive(e.target) && !pointer.current.moved && !window.getSelection()?.toString()) void game.spin() }}
    onKeyDown={e => { if (screen === 'Play' && !disabled && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !interactive(e.target) && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); void game.spin() } }}>
    <aside className="left-sidebar"><nav aria-label="Game screens">{screens.map((item, i) => (item === 'Build' && (!state || !buildUnlocked(state)) || item === 'Slotcha' && !state?.upgrades[UPGRADE.spinningForSlots]) ? null : <button key={item} className={'nav-' + item.toLowerCase()} aria-current={screen === item ? 'page' : undefined} aria-description={state && screenUnread(state, item) ? 'New Items' : undefined} onClick={() => { setScreen(item); if (item === 'Slotcha' && state?.notifications.slotcha) void action({ type: 'seen-slotcha' }) }}><span aria-hidden="true">{icons[i]}</span>{item}<NewBadge visible={!!state && screenUnread(state, item)} /></button>)}</nav><Breakdown spin={state?.last ?? null} /></aside>
    <main ref={mainRef} id="main-content" tabIndex={screen === 'Play' ? 0 : -1} aria-label={screen === 'Play' ? 'Play area' : screen + ' screen'}>
      {view.mode !== 'active' && view.mode !== 'loading' && <div className="attention" role="status">{view.message}{view.mode === 'standby' && <button onClick={takeControl}>Make This Tab Active</button>}{view.mode === 'error' && <button onClick={() => location.reload()}>{view.feedback?.kind === 'storage' ? 'Retry Local Save' : view.feedback?.kind === 'conflict' ? 'Reload Progress' : 'Reload Game'}</button>}</div>}
      {view.mode === 'loading' && <p className="loading-message" role="status">{view.message}</p>}
      {view.mode === 'recovery' && <article className="item-detail recovery-card"><h2>Local save needs attention</h2><p>Your existing save has been preserved. {view.canRecover ? 'Restore the last good recovery point to continue. It may be one action behind.' : 'No valid recovery point was found. Progress has not been reset.'}</p>{view.canRecover && <button disabled={view.busy} onClick={() => void game.recover()}>Restore Last Good Save</button>}</article>}
      {state && <>
        {screen === 'Play' && <section className={'play-screen' + (wheels.length === 1 ? ' solo-play' : '')}>
          <div className="overall-result" aria-live="polite" aria-busy={!!state.pending}><strong title={formatCurrency(state.last?.pies.value ?? '0', 'pies', { display: 'exact', nameCase: 'title' })}>+{formatCurrency(state.last?.pies.value ?? '0', 'pies', { nameCase: 'title' })}</strong><span title={formatCurrency(state.last?.rotations.value ?? '0', 'rotations', { display: 'exact', nameCase: 'title' })}>+{formatCurrency(state.last?.rotations.value ?? '0', 'rotations', { nameCase: 'title' })}</span></div>
          <WheelView wheel={wheels[0]} state={state} elapsed={elapsed} reduced={reduced} showResult={view.showResult} main />
          <div className="support-row">{wheels.slice(1).map(wheel => <WheelView key={wheel.id} wheel={wheel} state={state} elapsed={elapsed} reduced={reduced} showResult={view.showResult} />)}</div>
        </section>}
        {screen === 'Inventory' && <Inventory state={state} disabled={disabled} action={a => void action(a)} selection={selection} select={select} />}
        {screen === 'Build' && buildUnlocked(state) && <BuildEditor state={state} disabled={disabled} action={a => void action(a)} openItem={openItem} />}
        {screen === 'Upgrades' && <Shop state={state} disabled={disabled} action={a => void action(a)} openInventory={() => setScreen('Inventory')} />}
        {screen === 'Slotcha' && state.upgrades[UPGRADE.spinningForSlots] > 0 && <section className="screen slotcha-screen" aria-label="Slotcha" />}
        {screen === 'Glossary' && <Glossary state={state} />}
        {screen === 'Settings' && <section className="screen"><div className="screen-heading"><h1>Settings</h1></div><AccountSettings /><article className="item-detail settings-card"><h2>Presentation</h2><label className="checkbox"><input type="checkbox" checked={state.reducedMotion} disabled={view.mode !== 'active'} onChange={e => void action({ type: 'reduced-motion', enabled: e.target.checked })} /> Reduce Wheel Motion</label><p>Your system’s reduced-motion preference is also respected. Timing and rewards stay the same.</p><label className="checkbox"><input type="checkbox" checked={state.showWheelResults} disabled={view.mode !== 'active'} onChange={e => void action({ type: 'wheel-results', enabled: e.target.checked })} /> Show Results on Wheels</label><label className="checkbox"><input type="checkbox" checked={state.showNotifications} disabled={view.mode !== 'active'} onChange={e => void action({ type: 'notifications', enabled: e.target.checked })} /> Show New Item Notifications</label><div className="number-display"><span>Number Display</span><button aria-label={'Number Display: ' + state.numberFormat[0].toUpperCase() + state.numberFormat.slice(1)} disabled={view.mode !== 'active'} onClick={() => void action({ type: 'number-format', mode: NUMBER_FORMATS[(NUMBER_FORMATS.indexOf(state.numberFormat) + 1) % NUMBER_FORMATS.length] })}>{state.numberFormat[0].toUpperCase() + state.numberFormat.slice(1)}</button></div><h2>Local Progress</h2><p>Progress saves automatically in this browser. Use the same address and port to return to this save.</p><p>Refreshing during an accepted spin resumes its chosen outcome once. Other tabs need to take control before playing.</p><p className="small-note">Opening content, capacity values, and support level effects remain provisional.</p></article></section>}
        {state.pending && (screen === 'Build' || screen === 'Inventory' || screen === 'Upgrades') && <p className="busy-notice">Edits and upgrades pause until this spin finishes.</p>}
      </>}
    </main>
    <aside className="right-sidebar" aria-label="Player statistics">{state ? <>
      {orderedCurrencies().map(currency => <CurrencyStat key={currency} value={state[currency]} currency={currency} />)}
      {orderedCurrencies().map(currency => <CurrencyStat key={'lifetime-' + currency} value={{ pies: state.lifetimePies, rotations: state.lifetimeRotations }[currency]} currency={currency} lifetime />)}
      <div className="stat-line minor"><strong data-testid="completed-spins">{formatNumber(state.settled)}</strong> <span>Completed Spins</span></div>
    </> : <p>Local progress is not loaded.</p>}<p className="save-caption" role="status">{view.saved ? '✓ Saved locally' : view.busy ? 'Saving…' : 'Local save paused'}</p>{view.mode === 'active' && <ActionFeedback feedback={view.feedback} dismiss={game.dismissFeedback} />}{state && state.upgrades[UPGRADE.infiniteEnergyGlitch] > 0 && <button className="automatic-toggle" aria-pressed={state.automatic} disabled={view.mode !== 'active'} onClick={() => void action({ type: 'automatic', enabled: !state.automatic })}>{state.automatic ? 'Automatic' : 'Manual'}</button>}<CloudPanel view={view} openSettings={() => setScreen('Settings')} /><LocalDevPanel view={view} /></aside>
  </div>
}
function App() {
  const { state } = useSyncExternalStore(game.subscribe, game.getSnapshot)
  return <CloudAccountProvider><FormatContext.Provider value={{ notation: NOTATIONS[state?.numberFormat ?? 'standard'] }}><GameScreen /></FormatContext.Provider></CloudAccountProvider>
}
export default App
