import {game,startBrowserRuntime,stopBrowserRuntime} from './browser'
import {RevisionConflict} from '../persistence/errors'
export function exclusiveProgress(messages:{held:string;unsupported:string}){
 return {snapshot:game.getSnapshot,stop:stopBrowserRuntime,start:startBrowserRuntime,exclusive:<T,>(work:()=>Promise<T>)=>navigator.locks?navigator.locks.request('spinner-incremental-save',{ifAvailable:true},lock=>{if(!lock)throw new RevisionConflict(messages.held);return work()}):Promise.reject(new RevisionConflict(messages.unsupported))}
}
