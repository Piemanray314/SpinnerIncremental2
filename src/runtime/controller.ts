import {FEED_ANIMATION_MS} from '../content/muffins'
import {feedProgress,autoBuy} from '../game/feed'
import {addPassiveMuffins} from '../game/muffins'
import {autoSpinIntervalMs} from '../game/automation'
import {nextRevision} from '../game/revision'
import {consistencyChecks} from '../game/consistency'
import { claimSlotcha, rerollSlotcha } from '../game/slotchaChoice'
import { slotchaGiftFits } from '../game/slotchaGift'
import { projectPlaytime, withPlaytime } from '../game/playtime'
import { slotchaDuration } from '../game/slotchaTiming'
import { acceptSlotcha, settleSlotcha } from '../game/slotcha'
import { UPGRADE } from '../content/upgradeIds'
import { acceptSpin, freshState, settleSpin, transact } from '../game/engine'
import type { Action, GameState } from '../game/types'
import { SaveRepository } from '../persistence/repository'
import { validateCatalog } from '../content/validation'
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
  private slotchaAnchor = 0
  private slotchaResumed = 0
  private running = false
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
  constructor(repository: SaveRepository, clock: RuntimeClock, random: () => number, checkCatalog = validateCatalog, beforeLoad: () => Promise<void> = async () => {},options:{devLocal?:boolean}={}) {
    this.options=options;this.repository = repository; this.clock = clock; this.random = random; this.checkCatalog = checkCatalog; this.beforeLoad = beforeLoad
  }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  getSnapshot = () => this.view
  getSpinElapsed = () => this.view.state?.pending ? Math.min(this.view.state.pending.durationMs, this.resumedElapsed + Math.max(0, this.clock.mono() - this.anchor)) : 0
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
  standby(message = 'Another tab is active. This tab will not change your save.') { this.hasControl = false; this.autoDue = null; this.publish({ mode: 'standby', message, saved: false }) }
  dismissFeedback = () => this.publish({ feedback: null })
  async activate() {
    if (this.running) return
    this.hasControl = true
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
      this.resumedElapsed = state.pending ? Math.min(state.pending.durationMs, Math.max(0, this.clock.wall() - state.pending.startedAt)) : 0
      this.automationDue=this.clock.mono()+1000
      this.timeAnchor=this.clock.mono()
      this.anchor = this.clock.mono()
      this.slotchaAnchor = this.clock.mono()
      this.slotchaResumed = state.slotcha.pending ? Math.min(slotchaDuration(state.slotcha.pending), Math.max(0, this.clock.wall() - state.slotcha.pending.startedAt)) : 0
      this.autoDue = state.automatic && !state.pending ? this.clock.mono() + autoSpinIntervalMs(state) : null
      this.publish({ mode: 'active', state, diagnostics:this.observations(state), busy: false, message: 'Saved locally', saved: true, canRecover: false, canRepair: false, showResult: false, feedback: null })
    } catch (error) { this.handleFailure(error, phase) }
    finally { this.running = false }
  }
  private handleFailure(error: unknown, context: FailureContext) {
    this.autoDue = null
    const failure = classifyFailure(error, context)
    const diagnostics = [...this.view.diagnostics.slice(-19), { checkId: failure.checkId, context: failure.detail, at: this.clock.wall() }]
    const feedback = { kind: failure.kind, message: failure.message }
    if (failure.kind === 'rule') this.publish({ message: failure.message, feedback, diagnostics, busy: false })
    else this.publish({ mode: 'error', busy: false, saved: false, message: failure.message, feedback, diagnostics })
  }
  private async commit(next: GameState, startClock = false, startSlotcha = false) {
    const sampled=this.timeAnchor+Math.max(0,Math.floor(this.clock.mono()-this.timeAnchor))
    next=addPassiveMuffins(next,Math.max(0,sampled-this.timeAnchor))
    next=withPlaytime(next,Math.max(0,sampled-this.timeAnchor),this.clock.wall())
    await this.repository.save(next, this.view.state!.revision)
    this.timeAnchor=sampled
    if (startSlotcha) { this.slotchaAnchor = this.clock.mono(); this.slotchaResumed = 0 }
    if (startClock) { this.anchor = this.clock.mono(); this.resumedElapsed = 0 }
    this.publish({ state: next, diagnostics:this.observations(next), busy: false, message: 'Saved locally', saved: true, feedback: null })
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
      await this.commit(next, true)
      this.publish({ showResult: false })
    } catch (error) { this.handleFailure(error, phase) }
    finally { this.running = false }
  }
  async rollSlot() {
    if (this.view.mode !== 'active' || this.view.busy || !this.view.state || this.view.state.slotcha.pending) return
    this.running = true
    this.publish({ busy: true, saved: false, message: 'Saving slot roll…' })
    let phase: FailureContext = 'action'
    try {
      const next = acceptSlotcha(this.view.state, this.clock.wall(), this.random,this.options)
      phase = 'storage'
      await this.commit(next, false, true)
    } catch (error) { this.handleFailure(error, phase) }
    finally { this.running = false }
  }
  async chooseSlot(choice:'claim'|'reroll') {
    if(this.view.mode!=='active'||this.view.busy||!this.view.state)return
    this.running=true;this.publish({busy:true,saved:false,message:choice==='claim'?'Saving claimed slot…':'Saving reroll…'})
    let phase:FailureContext='action'
    try {
      const next=choice==='claim'?claimSlotcha(this.view.state,this.clock.wall()):rerollSlotcha(this.view.state,this.clock.wall(),this.random)
      phase='storage';await this.commit(next,false,choice==='reroll')
    }catch(error){this.handleFailure(error,phase)}finally{this.running=false}
  }
  async feed(){
    if(this.view.mode!=='active'||this.view.busy||!this.view.state)return
    this.running=true;this.publish({busy:true,saved:false,message:'Saving feed…'})
    let phase:FailureContext='action'
    try{const next=feedProgress(this.view.state,this.clock.wall(),this.random);phase='storage';await this.commit(next);this.autoDue=null;this.publish({showResult:false})}
    catch(e){this.handleFailure(e,phase)}finally{this.running=false}
  }
  async tick() {
    if (this.view.showResult && this.clock.mono() >= this.resultDeadline) this.publish({ showResult: false })
    if (this.view.mode !== 'active' || this.view.busy || !this.view.state) return
    const animation=this.view.state.prestige.animation
    if(animation){
      if(this.clock.wall()-animation.startedAt>=FEED_ANIMATION_MS)await this.action({type:'finish-feed-animation',id:animation.id})
      return
    }
    if(this.clock.mono()>=this.automationDue){
      this.automationDue=this.clock.mono()+1000
      let phase:FailureContext='action'
      try{
        const before=this.view.state,next=autoBuy(before,this.clock.wall(),this.random,!!this.options.devLocal)
        if(next!==before){
          this.running=true;this.publish({busy:true,saved:false});phase='storage'
          await this.commit(next,false,!!next.slotcha.pending&&!before.slotcha.pending)
          if(next.prestige.feeds!==before.prestige.feeds){this.autoDue=null;this.publish({showResult:false})}
        }
      }catch(e){this.handleFailure(e,phase)}finally{this.running=false}
      if(this.view.mode!=='active'||!this.hasControl)return
    }
    if(this.clock.mono()-this.timeAnchor>=15000){
      this.running=true;this.publish({busy:true,saved:false})
      try{await this.commit({...this.view.state,revision:nextRevision(this.view.state.revision)})}catch(error){this.handleFailure(error,'storage')}finally{this.running=false}
      if(this.view.mode!=='active'||!this.hasControl)return
    }
    if (this.view.state.slotcha.pending && this.getSlotchaElapsed() >= slotchaDuration(this.view.state.slotcha.pending)) {
      this.running = true
      let phase: FailureContext = 'calculation'
      try {
        const next = settleSlotcha(this.view.state, this.getSlotchaElapsed())
        this.publish({ busy: true, saved: false, message: 'Saving new slot…' })
        phase = 'storage'
        await this.commit(next)
      } catch (error) { this.handleFailure(error, phase) }
      finally { this.running = false }
      if (this.view.mode !== 'active' || !this.hasControl) return
    }
    if (!this.view.state.pending) {
      if (!this.view.state.automatic || !this.view.state.upgrades[UPGRADE.infiniteEnergyGlitch]) { this.autoDue = null; return }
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
      await this.commit(next)
      this.autoDue = this.view.mode === 'active' && next.automatic ? this.clock.mono() + autoSpinIntervalMs(next) : null
      this.resultDeadline = this.clock.mono() + 4000
      this.publish({ showResult: true })
    } catch (error) { this.handleFailure(error, phase) }
    finally { this.running = false }
  }
  async action(action: Action) {
    if (this.view.mode !== 'active' || this.view.busy || !this.view.state) return
    const previousInterval = autoSpinIntervalMs(this.view.state)
    let next: GameState
    try { next = transact(this.view.state, action, this.random) }
    catch (error) { this.handleFailure(error, 'action'); return }
    this.running = true
    this.publish({ busy: true, saved: false, message: 'Saving change…' })
    try {
      await this.commit(next)
      if(action.type==='buy-global' && action.upgradeId===UPGRADE.autospinInterval && this.autoDue!==null) this.autoDue += autoSpinIntervalMs(next)-previousInterval
      if (action.type === 'automatic') this.autoDue = next.automatic && !next.pending ? this.clock.mono() + autoSpinIntervalMs(next) : null
    } catch (error) { this.handleFailure(error, 'storage') }
    finally { this.running = false }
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
    while(this.running)await new Promise(resolve=>setTimeout(resolve,20))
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
