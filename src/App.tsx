import type {WheelchaClaim} from './game/wheelcha'
import {GuideNoticeContext} from './ui/guideNoticeContext'
import {guideNoticeProjection} from './game/guideHints'
import {OwnershipContext} from './ui/ownershipContext'
import {ownershipIndex} from './game/ownership'
import type {View} from './runtime/controller'
import {MuffinMonster} from './ui/MuffinMonster'
import {Automation} from './ui/Automation'
import {FeedAnimation} from './ui/FeedAnimation'
import {GUI_SCALE} from './content/guiScale'
import type {CSSProperties} from 'react'
import { UiSessionContext, useUiState, createUiSession } from './ui/uiSession'
import { wheelLabelOptions } from './presentation/numbers'
import { EmptyWheel } from './ui/EmptyWheel'
import { supportCapacity } from './game/progression'
import { resultMode,resultModeName,SPIN_RESULT_MODES } from './game/spinResults'
import { GuideBadge } from './ui/GuideBadge'
import { guideDestinationUnlocked } from './game/guideHints'
import type { GuideDestination } from './game/guideHints'
import { Leaderboards } from './ui/Leaderboards'
import { useLeaderboards } from './ui/useLeaderboards'
import { Stats } from './ui/Stats'
import { Quests } from './ui/Quests'
import { Welcome } from './ui/Welcome'
import {screenUnlocked} from './game/guide'
import type {Screen} from './game/guide'
import { Slotcha } from './ui/Slotcha'
import { UPGRADE } from './content/upgradeIds'
import { CloudPanel } from './ui/CloudPanel'
import { CloudAccountProvider } from './ui/CloudAccountProvider'
import { Settings } from './ui/Settings'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { buildUnlocked } from './game/progression'
import { orderedCurrencies } from './presentation/currencies'
import { useFormatting } from './ui/useFormatting'
import { FormatContext } from './ui/formatContext'
import { NOTATIONS } from './presentation/notations'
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

const screens: Screen[] = ['Play', 'Upgrades', 'Inventory', 'Build', 'Slotcha','Muffin Monster','Automation','Challenges', 'Glossary', 'Stats', 'Leaderboards', 'Settings']
const defaultGuideCategory:Partial<Record<Screen,GuideDestination>>={Upgrades:'shop:Slots',Build:'Build:slot',Glossary:'glossary:slots'}
const icons:Record<Screen,string>={Play:'◉',Upgrades:'↑',Inventory:'▤',Build:'◈',Slotcha:'◇','Muffin Monster':'♨',Automation:'⚒',Wheelcha:'◇',Dimensions:'◉',Challenges:'⚑',Glossary:'≡',Stats:'▥',Leaderboards:'♛',Settings:'⚙'}
const interactive = (target: EventTarget | null) => target instanceof Element && !!target.closest('button,a,input,select,textarea,summary,[role="button"],[role="tab"],[contenteditable="true"]')
const GameViewContext=createContext<View|null>(null)
function GameScreen() {
  const { formatCurrency } = useFormatting()
  const view = useContext(GameViewContext)!
  const [requestedScreen, setScreen] = useState<Screen>(() => ['signed-in', 'signin-failed'].includes(new URLSearchParams(location.search).get('cloud') ?? '') ? 'Settings' : 'Play')
  const [wheelchaMode,setWheelchaMode]=useState(false)
  const [buildSelection, focusBuild] = useState<ItemSelection>(null)
  const [inventoryMemory,setInventoryMemory]=useUiState('inventory',remembered=>remembered??{kind:'slot',slotId:null,wheelId:null,slotRequest:0,wheelRequest:0})
  const memory=useContext(UiSessionContext)
  const [buildRequest,requestBuild]=useState(0)
  const selection:ItemSelection={kind:inventoryMemory.kind,id:(inventoryMemory.kind==='slot'?inventoryMemory.slotId:inventoryMemory.wheelId)??''}
  const select=(item:ItemSelection)=>setInventoryMemory(previous=>item?({...previous,kind:item.kind,...(item.kind==='slot'?{slotId:item.id}:{wheelId:item.id})}):({...previous,...(previous.kind==='slot'?{slotId:null}:{wheelId:null})}))
  const [systemReduced, setSystemReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [animationProblems, setAnimationProblems] = useState<Record<string, boolean>>({})
  const onAnimationProblem = useCallback((id: string, failed: boolean) => {
    const owned=new Set(game.getSnapshot().state?.wheels.map(wheel=>wheel.id)??[])
    setAnimationProblems(previous=>{
      const next=Object.fromEntries(Object.entries(previous).filter(([key,value])=>value&&owned.has(key)))
      if(failed&&owned.has(id))next[id]=true;else delete next[id]
      return Object.keys(next).length===Object.keys(previous).length&&Object.keys(next).every(key=>previous[key]===next[key])?previous:next
    })
  }, [])
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setSystemReduced(preference.matches)
    update()
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])
  const pointer = useRef({ x: 0, y: 0, moved: false })
  const mainRef = useRef<HTMLElement>(null)
  const state = view.state, ready = !!state
  const slotchaName=wheelchaMode&&state&&screenUnlocked(state,'Wheelcha')?'Wheelcha':'Slotcha'
  const screen:Screen=state&&screenUnlocked(state,requestedScreen)?requestedScreen:'Play'
  const leaderboards=useLeaderboards(view.mode==='active',!!state&&screenUnlocked(state,'Leaderboards'),screen==='Leaderboards')
  const welcomeOpen=!!state&&view.mode==='active'&&!state.guide.welcomeDismissed
  const disabled = editsDisabled(view.mode)||!!state?.prestige.animation
  const sharedOwnership=useContext(OwnershipContext)
  const wheels = sharedOwnership ? sharedOwnership.activeIds.map(id=>sharedOwnership.wheels.get(id)!) : []
  const supportPositions=state?supportCapacity(state.upgrades):0
  const reduced = systemReduced || !!state?.reducedMotion
  const motionProblem = reduced || wheels.some(wheel => animationProblems[wheel.id])
  const elapsed = game.getSpinElapsed()
  const action = useCallback((a:Parameters<typeof game.action>[0])=>game.action(a),[])
  const feed = useCallback(()=>void game.feed(),[])
  useEffect(() => { if (screen === 'Play' && ready && !welcomeOpen) mainRef.current?.focus({ preventScroll: true }) }, [screen, ready, welcomeOpen])
  useEffect(() => {
    const url = new URL(location.href)
    if (['signed-in', 'signin-failed'].includes(url.searchParams.get('cloud') ?? '')) { url.searchParams.delete('cloud'); history.replaceState(null, '', url.pathname + url.search + url.hash) }
  }, [])
  const navigate = (item:Screen, category?:GuideDestination) => {
    setScreen(item)
    if(!state||view.mode!=='active')return
    const child=category??(item==='Inventory'?(selection?.kind==='wheel'&&guideDestinationUnlocked(state,'Inventory:wheel')?'Inventory:wheel':'Inventory:slot'):item==='Build'?('Build:'+(memory?.read('build')?.kind??'slot')) as GuideDestination:item==='Upgrades'?('shop:'+(memory?.read('shopCategory')??'Slots')) as GuideDestination:item==='Glossary'?('glossary:'+(memory?.read('glossaryTab')??'slots')) as GuideDestination:defaultGuideCategory[item])
    const targets:GuideDestination[]=[item==='Slotcha'&&slotchaName==='Wheelcha'?'screen:Wheelcha':`screen:${item}`,...(child?[child]:[])]
    const unseen=targets.filter(t=>guideDestinationUnlocked(state,t)&&!(state.guide.seenTargets??[]).includes(t))
    if(item==='Slotcha'&&slotchaName==='Slotcha'&&(state.notifications.slotcha||unseen.length))void action({type:'seen-slotcha'})
    else if(unseen.length)void action({type:'seen-guide',targets:unseen})
  }
  const claimAndOpen=async(destination:'Inventory'|'Build')=>{
    const id=await game.chooseSlot('claim')
    if(!id||game.getSnapshot().mode!=='active')return
    if(destination==='Inventory')openItem('slot',id)
    else{focusBuild({kind:'slot',id});requestBuild(previous=>previous+1);navigate('Build','Build:slot')}
  }
  const claimWheelAndOpen=async(destination:'Inventory'|'Build',request:WheelchaClaim)=>{const id=await game.chooseWheel(request);if(!id||game.getSnapshot().mode!=='active')return;if(destination==='Inventory')openItem('wheel',id);else{focusBuild({kind:'wheel',id});requestBuild(previous=>previous+1);navigate('Build','Build:wheel')}}
  const openItem = (kind: 'slot' | 'wheel', id: string) => { setInventoryMemory(previous=>({...previous,kind,...(kind==='slot'?{slotId:id,slotRequest:previous.slotRequest+1}:{wheelId:id,wheelRequest:previous.wheelRequest+1})})); navigate('Inventory',`Inventory:${kind}`) }
  return <div inert={!!state?.prestige.animation} style={{'--preferred-gui-scale':(state?.guiScale??GUI_SCALE.default)/100} as CSSProperties} className={'game-layout theme-' + screen.toLowerCase().replaceAll(' ','-')} aria-busy={view.busy}
    onPointerDownCapture={e => { pointer.current = { x: e.clientX, y: e.clientY, moved: false } }}
    onPointerMoveCapture={e => { if ((e.clientX - pointer.current.x) ** 2 + (e.clientY - pointer.current.y) ** 2 > 64) pointer.current.moved = true }}
    onPointerCancelCapture={() => { pointer.current.moved = true }}
    onClick={e => { if (screen === 'Play' && !welcomeOpen && e.button === 0 && e.detail > 0 && !disabled && !interactive(e.target) && !pointer.current.moved && !window.getSelection()?.toString()) void game.spin() }}
    onKeyDown={e => { if (screen === 'Play' && !welcomeOpen && !disabled && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !interactive(e.target) && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); void game.spin() } }}>
    <aside className="left-sidebar"><nav aria-label="Game screens">{screens.map((item) => {if(!state?item!=='Play':!screenUnlocked(state,item))return null;const itemNotice=!!state&&screenUnread(state,item);return <button key={item} className={'nav-' + item.toLowerCase().replaceAll(' ','-')} aria-current={screen === item ? 'page' : undefined} aria-description={itemNotice ? 'New Items' : undefined} onClick={() => { navigate(item) }}><span aria-hidden="true">{icons[item]}</span>{item==='Slotcha'?slotchaName:item}<NewBadge visible={!!itemNotice} />{state&&<GuideBadge state={state} target={item==='Slotcha'&&slotchaName==='Wheelcha'?'screen:Wheelcha':`screen:${item}`} hasItemNotice={itemNotice} />}</button>})}</nav><Breakdown spin={state?.last ?? null} />{state&&screenUnlocked(state,'Slotcha')&&<p className="breakdown-note">Multipliers for non-pies are logged at the end of the spin breakdown.</p>}</aside>
    <main ref={mainRef} id="main-content" tabIndex={screen === 'Play' ? 0 : -1} aria-label={screen === 'Play' ? 'Play area' : (screen==='Slotcha'?slotchaName:screen) + ' screen'}>
      {view.mode !== 'active' && view.mode !== 'loading' && <div className="attention" role="status">{view.message}{view.mode === 'standby' && <button onClick={takeControl}>Make This Tab Active</button>}{view.mode === 'error' && <button onClick={() => location.reload()}>{view.feedback?.kind === 'storage' ? 'Retry Local Save' : view.feedback?.kind === 'conflict' ? 'Reload Progress' : 'Reload Game'}</button>}{view.diagnostics.at(-1)?.checkId === 'RESET_PENDING' && <a href="/api/cloud/login">Sign In to Finish Reset</a>}</div>}
      {view.mode === 'loading' && <p className="loading-message" role="status">{view.message}</p>}
      {view.mode === 'recovery' && <article className="item-detail recovery-card"><h2>Local save needs attention</h2><p>Your existing save has been preserved. {view.canRecover ? 'Restore a valid recovery point to continue. Some recent progress may be lost.' : 'No valid recovery point was found. Progress has not been reset.'}</p>{view.canRepair && <><p>An older support layout can be repaired by adding empty positions. Items, balances and accepted outcomes stay unchanged; originals are archived first.</p><button disabled={view.busy} onClick={() => void game.repairFrames()}>Repair Support Wheel Layout</button></>}{view.canRecover && <button disabled={view.busy} onClick={() => void game.recover()}>Restore Last Good Save</button>}</article>}
      {state && <>
        {screen === 'Play' && <section className={'play-screen' + (supportPositions===0 ? ' solo-play' : supportPositions>3 ? ' two-support-columns' : '')}>
          <div className="overall-result" aria-live="polite" aria-busy={!!state.pending}><strong title={formatCurrency(state.last?.pies.value ?? '0', 'pies', { display: 'exact', nameCase: 'title' })}>+{formatCurrency(state.last?.pies.value ?? '0', 'pies', { ...wheelLabelOptions(state.last?.pies.value??'0'), nameCase: 'title' })}</strong><span title={formatCurrency(state.last?.rotations.value ?? '0', 'rotations', { display: 'exact', nameCase: 'title' })}>+{formatCurrency(state.last?.rotations.value ?? '0', 'rotations', { ...wheelLabelOptions(state.last?.rotations.value??'0'), nameCase: 'title' })}{state.last?.scraps&&state.last.scraps.value!=='0'&&<> / +{formatCurrency(state.last.scraps.value,'scraps',wheelLabelOptions(state.last.scraps.value))}</>}</span></div>
          <div className="play-wheels"><WheelView wheel={wheels[0]} state={state} elapsed={elapsed} reduced={reduced} showResult={view.showResult} onAnimationProblem={onAnimationProblem} main />
          <div className="support-row">{wheels.slice(1).map(wheel => <WheelView key={wheel.id} wheel={wheel} state={state} elapsed={elapsed} reduced={reduced} showResult={view.showResult} onAnimationProblem={onAnimationProblem} />)}{Array.from({length:Math.max(0,supportPositions-(wheels.length-1))},(_,i)=><EmptyWheel key={"empty-support-"+i} />)}</div></div>
          <div className="play-footer"><button className="spin-results-toggle" disabled={disabled} onClick={()=>void action({type:"spin-results",mode:SPIN_RESULT_MODES[(SPIN_RESULT_MODES.indexOf(resultMode(state))+1)%SPIN_RESULT_MODES.length]})}>Spin Results: {resultModeName(resultMode(state))}</button>{motionProblem && <p className="play-motion-note">Wheel animations may not show due to the game’s Reduced Motion setting, system reduced-motion settings, or browser protections.</p>}</div>
        </section>}
        {screen === 'Inventory' && <Inventory saving={false} notificationsDisabled={view.mode!=='active'} state={state} disabled={disabled} action={a => void action(a)} selection={selection} rememberedSelection={inventoryMemory} revealRequest={inventoryMemory.kind==='slot'?inventoryMemory.slotRequest:inventoryMemory.wheelRequest} select={select} openBuild={item => { focusBuild(item); requestBuild(previous=>previous+1); navigate('Build',item?`Build:${item.kind}`:undefined) }} />}
        {screen === 'Build' && buildUnlocked(state) && <BuildEditor notificationsDisabled={view.mode!=='active'} state={state} disabled={disabled} action={a => void action(a)} openItem={openItem} selection={buildSelection} focusRequest={buildRequest} />}
        {screen === 'Upgrades' && <Shop state={state} disabled={disabled} action={a => void action(a)} openInventory={() => navigate('Inventory')} />}
        {screen === 'Slotcha' && <Slotcha instantRollSlot={()=>void game.rollSlot(true)} wheelElapsed={game.getWheelchaElapsed} rollWheel={()=>void game.rollWheel()} chooseWheel={request=>void game.chooseWheel(request)} claimWheelAndOpen={claimWheelAndOpen} wheelcha={slotchaName==='Wheelcha'} toggleMode={()=>{const target=slotchaName==='Slotcha'?'screen:Wheelcha':'screen:Slotcha';setWheelchaMode(previous=>!previous);if(state&&view.mode==='active'&&guideDestinationUnlocked(state,target))void action({type:'seen-guide',targets:[target]})}} view={view} elapsed={game.getSlotchaElapsed} rollSlot={() => void game.rollSlot()} chooseSlot={(choice,scrap)=>void game.chooseSlot(choice,scrap)} claimAndOpen={destination=>void claimAndOpen(destination)} action={action} reduced={reduced} />}
        {screen==='Muffin Monster'&&<MuffinMonster state={state} disabled={disabled} action={action} feed={feed} />}
        {screen==='Automation'&&<Automation state={state} disabled={disabled} action={action} />}
        {screen==='Challenges'&&<section className="screen"><div className="screen-heading"><h1>{screen}</h1></div><article className="item-detail"><p>Not yet implemented</p></article></section>}
        {screen === 'Glossary' && <Glossary state={state} action={a=>void action(a)} />}
        {screen === 'Leaderboards' && <Leaderboards data={leaderboards.data} loading={leaderboards.busy} message={leaderboards.message} refreshInSeconds={leaderboards.refreshInSeconds} refresh={leaderboards.refresh} signedIn={leaderboards.signedIn} />}
        {screen === 'Stats' && <Stats state={state} getPlaytime={game.getPlaytime} />}
        {screen === 'Settings' && <Settings state={state} disabled={view.mode !== 'active'} action={a => void action(a)} />}
        {state.pending && (screen === 'Inventory' || screen === 'Upgrades') && <p className="busy-notice">Active build changes pause until this spin finishes; upgrades remain available.</p>}
      </>}
    </main>
    <aside className="right-sidebar" aria-label="Player statistics">{state ? <>
      {orderedCurrencies().filter(c=>c==='muffins'?screenUnlocked(state,'Muffin Monster'):c!=='scraps'||screenUnlocked(state,'Slotcha')||state.scraps!=='0').map(currency => <CurrencyStat key={currency} value={state[currency]} currency={currency} />)}
      <Quests state={state} action={a=>void action(a)} disabled={view.mode!=='active'} />
    </> : <p>Local progress is not loaded.</p>}<p className="save-caption" role="status">{view.saved ? '✓ Saved locally' : view.busy ? 'Saving…' : 'Local save paused'}</p>{view.mode === 'active' && <ActionFeedback feedback={view.feedback} dismiss={game.dismissFeedback} />}{state && state.upgrades[UPGRADE.infiniteEnergyGlitch] > 0 && <button className="automatic-toggle" aria-pressed={state.automatic} disabled={view.mode !== 'active'} onClick={() => void action({ type: 'automatic', enabled: !state.automatic })}>{state.automatic ? 'Auto Spin' : 'Manual Spin'}</button>}{state&&screenUnlocked(state,'Settings')&&<CloudPanel view={view} openSettings={() => navigate('Settings')} />}<LocalDevPanel view={view} /></aside>
    {state?.prestige.animation&&<FeedAnimation key={state.prestige.animation.id} startedAt={state.prestige.animation.startedAt} elapsed={game.getFeedElapsed} reduced={reduced} />}
    {welcomeOpen&&<Welcome disabled={view.mode!=='active'||view.busy} close={()=>void action({type:'dismiss-welcome'})} />}
  </div>
}
function App() {
  const [uiMemory]=useState(createUiSession)
  const view = useSyncExternalStore(game.subscribe, game.getSnapshot),state=view.state
  const slots=state?.slots,wheels=state?.wheels,loadout=state?.loadout
  const ownership=useMemo(()=>slots&&wheels&&loadout?ownershipIndex({slots,wheels,loadout}):null,[slots,wheels,loadout])
  const guideNotices=useMemo(()=>state?{state,notice:guideNoticeProjection(state)}:null,[state])
  const notation=NOTATIONS[state?.numberFormat??'standard']
  const formatting=useMemo(()=>({notation}),[notation])
  return <UiSessionContext.Provider value={uiMemory}><CloudAccountProvider><FormatContext.Provider value={formatting}><OwnershipContext.Provider value={ownership}><GuideNoticeContext.Provider value={guideNotices}><GameViewContext.Provider value={view}><GameScreen /></GameViewContext.Provider></GuideNoticeContext.Provider></OwnershipContext.Provider></FormatContext.Provider></CloudAccountProvider></UiSessionContext.Provider>
}
export default App
