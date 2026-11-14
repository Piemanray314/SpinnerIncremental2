import {acceptWheelcha,settleWheelcha,claimWheelcha,wheelchaDuration} from '../game/wheelcha'
import type {WheelchaClaim} from '../game/wheelcha'
import {FEED_ANIMATION_MS} from '../content/muffins'
import {feedProgress,autoBuy} from '../game/feed'
import {addPassiveMuffins} from '../game/muffins'
import {autoSpinIntervalMs} from '../game/automation'
import {nextRevision} from '../game/revision'
import {consistencyChecks} from '../game/consistency'
import { claimSlotcha, claimAndScrapSlotcha, rerollSlotcha } from '../game/slotchaChoice'
import type {SlotchaChoice,SlotchaScrapRequest} from '../game/slotchaChoice'
import { slotchaGiftFits } from '../game/slotchaGift'
import { projectPlaytime, withPlaytime } from '../game/playtime'
import { slotchaDuration } from '../game/slotchaTiming'
import { acceptSlotcha,acceptInstantSlotcha, settleSlotcha } from '../game/slotcha'
import { UPGRADE } from '../content/upgradeIds'
import { acceptSpin, freshState, settleSpin, transact } from '../game/engine'
import type { Action, GameState } from '../game/types'
import { SaveRepository } from '../persistence/repository'
import { validateRuntimeCatalog } from '../content/validation'
import { classifyFailure } from './failures'
import type { FailureContext, Feedback } from './failures'
import type { Diagnostic } from '../game/types'

export interface RuntimeClock { mono(): number; wall(): number }
export interface View {
  mode: 'loading' | 'active' | 'standby' | 'recovery' | 'blocked' | 'error'
  state: GameState | null
  busy: boolean
  message: string
  saved: boolean
  canRepair?: boolean
  canRecover: boolean
  showResult: boolean
  feedback: Feedback | null
  diagnostics: Diagnostic[]
}
export class GameController {
  private view: View = { mode: 'loading', state: null, busy: false, message: 'Opening local save…', saved: false, canRecover: false, showResult: false, feedback: null, diagnostics: [] }
  private listeners = new Set<() => void>()
  private timeAnchor=0
  private anchor = 0
  private resumedElapsed = 0
  private wheelchaAnchor=0
  private wheelchaResumed=0
  private slotchaAnchor = 0
  private slotchaResumed = 0
  private working = false
  private idleWaiters = new Set<() => void>()
  private queuedActions: { action: Action; key: string; done(): void }[] = []
  private activeActionKey: string | null = null
  private drainingActions = false
  private get running() { return this.working }
  private set running(value: boolean) {
    this.working = value
    if (!value) {
      for (const done of this.idleWaiters) done()
      this.idleWaiters.clear()
      queueMicrotask(() => { void this.drainActions() })
    }
  }
  private async drainActions() {
    if (this.drainingActions || this.running) return
    this.drainingActions = true
    try {
      while (this.queuedActions.length && !this.running) {
        const queued = this.queuedActions.shift()!
        try { if (this.hasControl && this.view.mode === 'active') await this.action(queued.action) }
        finally { queued.done() }
      }
    } finally { this.drainingActions = false }
  }
  private feedClock: { id: number; anchor: number; resumed: number } | null = null
  private setFeedClock(state: GameState) {
    const animation = state.prestige.animation
    if (!animation) { this.feedClock = null; return }
    if (this.feedClock?.id !== animation.id) this.feedClock = { id: animation.id, anchor: this.clock.mono(), resumed: Math.min(FEED_ANIMATION_MS, Math.max(0, this.clock.wall() - animation.startedAt)) }
  }
  getFeedElapsed = () => this.feedClock ? Math.min(FEED_ANIMATION_MS, this.feedClock.resumed + Math.max(0, this.clock.mono() - this.feedClock.anchor)) : 0
  private hasControl = false
  private resultDeadline = 0
  private automationDue=0
  private options:{devLocal?:boolean}
  private autoDue: number | null = null
  private catalogChecked = false
  private beforeLoad: () => Promise<void>
  private checkCatalog: () => void
  private repository: SaveRepository
  private clock: RuntimeClock
  private random: () => number
  constructor(repository: SaveRepository, clock: RuntimeClock, random: () => number, checkCatalog = validateRuntimeCatalog, beforeLoad: () => Promise<void> = async () => {},options:{devLocal?:boolean}={}) {
    this.options=options;this.repository = repository; this.clock = clock; this.random = random; this.checkCatalog = checkCatalog; this.beforeLoad = beforeLoad
  }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  getSnapshot = () => this.view
  getSpinElapsed = () => this.view.state?.pending ? Math.min(this.view.state.pending.durationMs, this.resumedElapsed + Math.max(0, this.clock.mono() - this.anchor)) : 0
  getWheelchaElapsed=()=>this.view.state?.wheelcha.pending?Math.min(wheelchaDuration(this.view.state.wheelcha.pending),this.wheelchaResumed+Math.max(0,this.clock.mono()-this.wheelchaAnchor)):0
  getSlotchaElapsed = () => this.view.state?.slotcha.pending ? Math.min(slotchaDuration(this.view.state.slotcha.pending), this.slotchaResumed + Math.max(0, this.clock.mono() - this.slotchaAnchor)) : 0
  getPlaytime=()=>this.view.state?projectPlaytime(this.view.state.playtime,this.hasControl&&this.view.mode==='active'?Math.max(0,this.clock.mono()-this.timeAnchor):0,this.clock.wall()):null
  private observations(state:GameState):Diagnostic[] {
    const at=this.clock.wall(),previous=this.view.diagnostics
    const ids=new Set(previous.map(d=>d.checkId))
    return [...previous,...consistencyChecks(state).filter(id=>!ids.has(id)).map(checkId=>({checkId,context:'Local consistency observation; progress preserved.',at}))].slice(-20)
  }
  private publish(update: Partial<View>) {
    this.view = { ...this.view, ...update }
    for (const listener of this.listeners) listener()
  }
  standby(message = 'Another tab is active. This tab will not change your save.') { this.hasControl = false; this.autoDue = null; this.publish({ mode: 'standby', message, busy: this.running, saved: false }) }
  dismissFeedback = () => this.publish({ feedback: null })
  async activate() {
    if (this.running) return
    this.hasControl = true
    this.feedClock = null
    this.running = true
    this.publish({ mode: 'loading', busy: true, message: 'Reading local progress…' })
    let phase: FailureContext = 'calculation'
    try {
      if (!this.catalogChecked) { this.checkCatalog(); this.catalogChecked = true }
      phase = 'storage'
      await this.beforeLoad()
      const loaded = await this.repository.load()
      if (!this.hasControl) return
      if (loaded.kind !== 'ready') {
        this.publish({ diagnostics: [...this.view.diagnostics.slice(-19), { checkId: loaded.checkId, context: loaded.message, at: this.clock.wall() }], mode: loaded.kind, state: null, message: loaded.message, canRecover: loaded.kind === 'recovery' && !!loaded.backup, canRepair: loaded.kind === 'recovery' && !!loaded.canRepair, busy: false, saved: false })
        return
      }
      let state = loaded.state ?? freshState(this.clock.wall())
      if (!loaded.state) await this.repository.save(state, null)
      if (state.upgrades[UPGRADE.spinningForSlots] && !state.slotcha.giftGranted && slotchaGiftFits(state)) {
        const granted=transact(state,{type:'claim-slotcha-gift'},this.random)
        await this.repository.save(granted,state.revision);state=granted
      }
      if (!this.hasControl) return
      this.setFeedClock(state)
      this.resumedElapsed = state.pending ? Math.min(state.pending.durationMs, Math.max(0, this.clock.wall() - state.pending.startedAt)) : 0
      this.automationDue=this.clock.mono()+1000
      this.timeAnchor=this.clock.mono()
      this.anchor = this.clock.mono()
      this.wheelchaAnchor=this.clock.mono()
      this.wheelchaResumed=state.wheelcha.pending?Math.min(wheelchaDuration(state.wheelcha.pending),Math.max(0,this.clock.wall()-state.wheelcha.pending.startedAt)):0
      this.slotchaAnchor = this.clock.mono()
      this.slotchaResumed = state.slotcha.pending ? Math.min(slotchaDuration(state.slotcha.pending), Math.max(0, this.clock.wall() - state.slotcha.pending.startedAt)) : 0
      this.autoDue = state.automatic && state.prestige.automation.enabled && !state.pending ? this.clock.mono() + autoSpinIntervalMs(state) : null
      this.publish({ mode: 'active', state, diagnostics:this.observations(state), busy: false, message: 'Saved locally', saved: true, canRecover: false, canRepair: false, showResult: false, feedback: null })
    } catch (error) { this.handleFailure(error, phase) }
    finally { this.running = false; if (!this.hasControl && this.view.mode === 'standby') this.publish({ busy: false }) }
  }
  private handleFailure(error: unknown, context: FailureContext) {
    const failure = classifyFailure(error, context)
    if (failure.kind !== 'rule') this.autoDue = null
    const diagnostics = [...this.view.diagnostics.slice(-19), { checkId: failure.checkId, context: failure.detail, at: this.clock.wall() }]
    const feedback = { kind: failure.kind, message: failure.message }
    if (failure.kind === 'rule') this.publish({ message: failure.message, feedback, diagnostics, busy: false })
    else this.publish({ mode: 'error', busy: false, saved: false, message: failure.message, feedback, diagnostics })
  }
  private async commit(next: GameState, startClock = false, startSlotcha = false, showResult?:boolean) {
    const sampled=this.timeAnchor+Math.max(0,Math.floor(this.clock.mono()-this.timeAnchor))
    next=addPassiveMuffins(next,Math.max(0,sampled-this.timeAnchor))
    next=withPlaytime(next,Math.max(0,sampled-this.timeAnchor),this.clock.wall())
    await this.repository.save(next, this.view.state!.revision)
    this.setFeedClock(next)
    this.timeAnchor=sampled
    const completedAt=this.clock.mono()
    if(showResult)this.resultDeadline=completedAt+4000
    if(next.wheelcha.pending&&next.wheelcha.pending.id!==this.view.state!.wheelcha.pending?.id){this.wheelchaAnchor=completedAt;this.wheelchaResumed=0}
    if (startSlotcha) { this.slotchaAnchor = completedAt; this.slotchaResumed = 0 }
    if (startClock) { this.anchor = completedAt; this.resumedElapsed = 0 }
    this.publish({ ...(showResult===undefined?{}:{showResult}),state: next, diagnostics:this.observations(next), busy: false, message: 'Saved locally', saved: true, feedback: null })
  }
  async spin() {
    if (this.view.mode !== 'active' || this.view.busy || this.view.state?.pending || !this.view.state) return
    this.autoDue = null
    this.running = true
    this.publish({ busy: true, saved: false, message: 'Saving spin…' })
    let phase: FailureContext = 'calculation'
    try {
      const next = acceptSpin(this.view.state!, this.clock.wall(), this.random)
      phase = 'storage'
      await this.commit(next, true,false,false)
    } catch (error) { this.handleFailure(error, phase) }
    finally { this.running = false }
  }
  async rollSlot(instant=false) {
    if (this.view.mode !== 'active' || this.view.busy || !this.view.state || this.view.state.slotcha.pending) return
    this.running = true
    this.publish({ busy: true, saved: false, message: 'Saving slot roll…' })
    let phase: FailureContext = 'action'
    try {
      const next = (instant?acceptInstantSlotcha:acceptSlotcha)(this.view.state, this.clock.wall(), this.random,this.options)
      phase = 'storage'
      await this.commit(next, false, !instant)
    } catch (error) { this.handleFailure(error, phase) }
    finally { this.running = false }
  }
  async chooseSlot(choice:SlotchaChoice,scrap?:SlotchaScrapRequest) {
    if(this.view.mode!=='active'||this.view.busy||!this.view.state||choice==='scrap'&&!scrap)return
    this.running=true;this.publish({busy:true,saved:false,message:choice==='reroll'?'Saving reroll…':choice==='scrap'?'Saving scrapped result…':'Saving claimed slot…'})
    let phase:FailureContext='action'
    try {
      const next=choice==='reroll'?rerollSlotcha(this.view.state,this.clock.wall(),this.random):choice==='scrap'?claimAndScrapSlotcha(this.view.state,this.clock.wall(),scrap!):claimSlotcha(this.view.state,this.clock.wall())
      phase='storage';await this.commit(next,false,choice==='reroll'&&!!next.slotcha.pending)
      return choice==='claim'?next.slotcha.lastSlotId:undefined
    }catch(error){this.handleFailure(error,phase)}finally{this.running=false}
  }
  async rollWheel(){
    if(this.view.mode!=='active'||this.view.busy||!this.view.state)return
    this.running=true;this.publish({busy:true,saved:false,message:'Saving wheel roll…'});let phase:FailureContext='action'
    try{const next=acceptWheelcha(this.view.state,this.clock.wall(),this.random);phase='storage';await this.commit(next)}catch(error){this.handleFailure(error,phase)}finally{this.running=false}
  }
  async chooseWheel(request:WheelchaClaim){
    if(this.view.mode!=='active'||this.view.busy||!this.view.state)return
    this.running=true;this.publish({busy:true,saved:false,message:'Saving claimed wheel…'});let phase:FailureContext='action'
    try{const next=claimWheelcha(this.view.state,request);phase='storage';await this.commit(next);return request.scrap?undefined:next.wheelcha.lastWheelId}catch(error){this.handleFailure(error,phase)}finally{this.running=false}
  }
  async feed(){
    if(this.view.mode!=='active'||this.view.busy||!this.view.state)return
    this.running=true;this.publish({busy:true,saved:false,message:'Saving feed…'})
    let phase:FailureContext='action'
    try{const next=feedProgress(this.view.state,this.clock.wall(),this.random);phase='storage';await this.commit(next,false,false,false);this.autoDue=null}
    catch(e){this.handleFailure(e,phase)}finally{this.running=false}
  }
  async tick() {
    const phaseNow=this.clock.mono()
    if (this.view.showResult && phaseNow >= this.resultDeadline) this.publish({ showResult: false })
    if (this.view.mode !== 'active' || this.view.busy || !this.view.state) return
    const animation=this.view.state.prestige.animation
    if(animation){
      if(this.getFeedElapsed()>=FEED_ANIMATION_MS)await this.action({type:'finish-feed-animation',id:animation.id})
      return
    }
    if(phaseNow>=this.automationDue){
      this.automationDue=phaseNow+1000
      let phase:FailureContext='action'
      try{
        const before=this.view.state,next=autoBuy(before,this.clock.wall(),this.random,!!this.options.devLocal)
        if(next!==before){
          this.running=true;this.publish({busy:true,saved:false});phase='storage'
          await this.commit(next,false,!!next.slotcha.pending&&!before.slotcha.pending,next.prestige.feeds!==before.prestige.feeds?false:undefined)
          if(next.prestige.feeds!==before.prestige.feeds)this.autoDue=null
        }
      }catch(e){this.handleFailure(e,phase)}finally{this.running=false}
      if(this.view.mode!=='active'||!this.hasControl)return
    }
    if(this.clock.mono()-this.timeAnchor>=15000){
      this.running=true;this.publish({busy:true,saved:false})
      try{await this.commit({...this.view.state,revision:nextRevision(this.view.state.revision)})}catch(error){this.handleFailure(error,'storage')}finally{this.running=false}
      if(this.view.mode!=='active'||!this.hasControl)return
    }
    const wheelchaElapsed=this.getWheelchaElapsed()
    if(this.view.state.wheelcha.pending&&wheelchaElapsed>=wheelchaDuration(this.view.state.wheelcha.pending)){
      this.running=true;let phase:FailureContext='calculation'
      try{const next=settleWheelcha(this.view.state,wheelchaElapsed);this.publish({busy:true,saved:false,message:'Saving new wheel…'});phase='storage';await this.commit(next)}catch(error){this.handleFailure(error,phase)}finally{this.running=false}
      if(this.view.mode!=='active'||!this.hasControl)return
    }
    const slotchaElapsed=this.getSlotchaElapsed()
    if (this.view.state.slotcha.pending && slotchaElapsed >= slotchaDuration(this.view.state.slotcha.pending)) {
      this.running = true
      let phase: FailureContext = 'calculation'
      try {
        const next = settleSlotcha(this.view.state, slotchaElapsed)
        this.publish({ busy: true, saved: false, message: 'Saving new slot…' })
        phase = 'storage'
        await this.commit(next)
      } catch (error) { this.handleFailure(error, phase) }
      finally { this.running = false }
      if (this.view.mode !== 'active' || !this.hasControl) return
    }
    if (!this.view.state.pending) {
      if (!this.view.state.prestige.automation.enabled || !this.view.state.automatic || !this.view.state.upgrades[UPGRADE.infiniteEnergyGlitch]) { this.autoDue = null; return }
      this.autoDue ??= this.clock.mono() + autoSpinIntervalMs(this.view.state)
      if (this.clock.mono() >= this.autoDue) await this.spin()
      return
    }
    const elapsed = this.getSpinElapsed()
    this.running = true
    let phase: FailureContext = 'calculation'
    try {
      const next = settleSpin(this.view.state, elapsed)
      if (next === this.view.state) return
      this.publish({ busy: true, saved: false, message: 'Saving result…' })
      phase = 'storage'
      await this.commit(next,false,false,true)
      this.autoDue = this.view.mode === 'active' && next.automatic && next.prestige.automation.enabled ? this.clock.mono() + autoSpinIntervalMs(next) : null
    } catch (error) { this.handleFailure(error, phase) }
    finally { this.running = false }
  }
  async action(action: Action) {
    if (this.view.mode !== 'active' || !this.hasControl || !this.view.state) return
    if(action.type==='rescue-slots')action={...action,now:this.clock.wall()}
    const key = JSON.stringify(action)
    if (this.view.busy || this.running) {
      if ((this.queuedActions.at(-1)?.key??this.activeActionKey) === key) return
      if (this.queuedActions.length >= 64) {
        this.publish({ feedback: { kind: 'rule', message: 'Please wait for pending changes to finish.' } })
        return
      }
      return new Promise<void>(done => { this.queuedActions.push({ action: structuredClone(action), key, done }) })
    }
    const changesInterval = action.type === 'buy-global' && action.upgradeId === UPGRADE.autospinInterval && this.autoDue !== null
    const previousInterval = changesInterval ? autoSpinIntervalMs(this.view.state) : 0
    let next: GameState
    try { next = transact(this.view.state, action, this.random) }
    catch (error) { this.handleFailure(error, 'action'); return }
    if (next === this.view.state) return
    this.activeActionKey = key
    this.running = true
    this.publish({ busy: true, saved: false, message: 'Saving change…' })
    try {
      await this.commit(next)
      if (changesInterval && this.autoDue !== null) this.autoDue += autoSpinIntervalMs(next) - previousInterval
      if(action.type==='automation-enabled')this.automationDue=this.clock.mono()+1000
      if (action.type === 'automatic'||action.type==='automation-enabled') this.autoDue = next.automatic && next.prestige.automation.enabled && !next.pending ? this.clock.mono() + autoSpinIntervalMs(next) : null
    } catch (error) { this.handleFailure(error, 'storage') }
    finally { this.activeActionKey = null; this.running = false }
  }
  async repairFrames() {
    if (this.view.mode !== 'recovery' || !this.view.canRepair || this.view.busy || !this.hasControl) return
    this.running = true
    this.publish({ busy: true })
    try {
      await this.repository.repairFrames()
      this.running = false
      if (this.hasControl) await this.activate()
    } catch (error) { this.handleFailure(error, 'storage') }
    finally { this.running = false }
  }
  async recover() {
    if (this.view.mode !== 'recovery' || !this.view.canRecover || this.view.busy || !this.hasControl) return
    this.running = true
    this.publish({ busy: true })
    try {
      await this.repository.recover()
      this.running = false
      if (this.hasControl) await this.activate()
    } catch (error) { this.handleFailure(error, 'storage') }
    finally { this.running = false }
  }
  async release() {
    const count=this.hasControl&&this.view.mode==='active',cutoff=this.clock.mono(),wall=this.clock.wall()
    this.standby('Control moved to another tab. Activate this tab to continue here.')
    if (this.running) await new Promise<void>(resolve => { this.idleWaiters.add(resolve) })
    if(count&&this.view.state&&cutoff>this.timeAnchor){
      const next=withPlaytime(addPassiveMuffins({...this.view.state,revision:nextRevision(this.view.state.revision)},Math.max(0,cutoff-this.timeAnchor)),Math.max(0,cutoff-this.timeAnchor),wall)
      this.running=true
      try{await this.repository.save(next,this.view.state.revision);this.timeAnchor=cutoff;this.publish({state:next})}
      catch(error){this.handleFailure(error,'storage')}
      finally{this.running=false}
    }
    this.standby('Control moved to another tab. Activate this tab to continue here.')
  }
}
