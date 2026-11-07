import { CloudRequestError } from './cloudApi'
import { decodeLeaderboard, encodeLeaderboard } from './leaderboardCodec'
import { LEADERBOARD_AUTOMATIC_MS, LEADERBOARD_REFRESH_MS } from './leaderboardTypes'
import type { LeaderboardSnapshot, LeaderboardTotals } from './leaderboardTypes'
import type { LeaderboardApi, LeaderboardReply } from './leaderboardApi'
export const LEADERBOARD_CACHE_KEY='spinner-leaderboards-v1'
interface Storage {getItem(key:string):string|null;setItem(key:string,value:string):void}
interface Dependencies {api:LeaderboardApi;now:()=>number;totals:()=>LeaderboardTotals|null;repeat:(callback:()=>void,ms:number)=>()=>void;storage?:Storage}
export interface LeaderboardView {data:LeaderboardSnapshot|null;busy:boolean;message:string;nextAllowedAt:number}
export class LeaderboardClient {
  private view:LeaderboardView={data:null,busy:false,message:'',nextAllowedAt:0}
  private listeners=new Set<()=>void>()
  private deps:Dependencies
  private epoch=0
  private progressEpoch=0
  private account:string|null=null
  private active=false
  private unlocked=false
  private running=false
  private request:AbortController|null=null
  private cancelTimer:(()=>void)|null=null
  constructor(deps:Dependencies){
    this.deps=deps
    try {
      const text=deps.storage?.getItem(LEADERBOARD_CACHE_KEY)
      if(text&&text.length<=256*1024){const saved=JSON.parse(text);if(saved.version===1&&Number.isSafeInteger(saved.nextAllowedAt)&&saved.nextAllowedAt>=0){this.view={...this.view,data:decodeLeaderboard(saved.snapshot),nextAllowedAt:Math.min(saved.nextAllowedAt,deps.now()+LEADERBOARD_REFRESH_MS)}}}
    }catch{/* Optional public cache failure never affects the gameplay save. */}
  }
  getSnapshot=()=>this.view
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener)}}
  private publish(update:Partial<LeaderboardView>){this.view={...this.view,...update};for(const listener of this.listeners)listener()}
  private remember(){if(!this.view.data)return;try{this.deps.storage?.setItem(LEADERBOARD_CACHE_KEY,JSON.stringify({version:1,snapshot:encodeLeaderboard(this.view.data),nextAllowedAt:this.view.nextAllowedAt}))}catch{/* Live data still works if optional browser caching is unavailable. */}}
  setUnlocked(unlocked:boolean){this.unlocked=unlocked}
  start(account:string|null,active:boolean,progressEpoch=0){
    this.stop();this.running=true;this.progressEpoch=progressEpoch;this.account=account;this.active=active
    if(account&&active)void this.refresh('initial')
    this.cancelTimer=this.deps.repeat(()=>{if(this.active&&(this.account||this.unlocked))void this.refresh('automatic')},LEADERBOARD_AUTOMATIC_MS)
  }
  stop(){this.running=false;this.epoch++;this.request?.abort();this.request=null;this.cancelTimer?.();this.cancelTimer=null;if(this.view.busy)this.publish({busy:false})}
  open=()=>{if(!this.view.data||this.deps.now()>=this.view.nextAllowedAt)void this.refresh('read')}
  refresh=async(mode:'manual'|'automatic'|'initial'|'read'='manual'):Promise<void>=>{
    if(!this.running||this.view.busy||mode!=='initial'&&this.deps.now()<this.view.nextAllowedAt)return
    const epoch=this.epoch,account=this.account,totals=mode!=='read'&&this.active&&account?this.deps.totals():null,request=new AbortController()
    this.request=request;this.publish({busy:true,message:''})
    const current=()=>this.running&&epoch===this.epoch&&!request.signal.aborted
    try {
      let reply:LeaderboardReply,remainingWait:number|undefined
      try {reply=account&&totals?await this.deps.api.submit(account,totals,request.signal,this.progressEpoch):await this.deps.api.read(request.signal)}
      catch(error){
        if(!current())return
        if(error instanceof CloudRequestError&&error.code==='leaderboard_cooldown'){
          remainingWait=Math.min(LEADERBOARD_REFRESH_MS,Math.max(0,(error.retryAt??this.deps.now()+LEADERBOARD_REFRESH_MS)-this.deps.now()))
          this.publish({nextAllowedAt:this.deps.now()+remainingWait})
          reply=await this.deps.api.read(request.signal)
        }else throw error
      }
      if(!current())return
      const wait=remainingWait??(reply.nextAllowedAt===undefined?LEADERBOARD_REFRESH_MS:Math.min(LEADERBOARD_REFRESH_MS,Math.max(0,reply.nextAllowedAt-reply.snapshot.generatedAt)))
      this.publish({data:reply.snapshot,nextAllowedAt:Math.max(this.view.nextAllowedAt,this.deps.now()+wait),message:''})
      this.remember()
    }catch(error){if(current())this.publish({message:error instanceof CloudRequestError?error.message:'Leaderboards could not refresh. Your local progress is unchanged.'})}
    finally{if(current()){this.request=null;this.publish({busy:false})}}
  }
}
