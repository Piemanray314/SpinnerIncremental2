// Compatible read requests share transport; each caller retains its own cancellation.
export function coalescedRequest<T>(run:(signal:AbortSignal)=>Promise<T>){
 type Entry={controller:AbortController;promise:Promise<T>;users:Set<symbol>;finished:boolean}
 let active:Entry|undefined
 const cancel=()=>{const previous=active;active=undefined;previous?.controller.abort()}
 const read=(signal:AbortSignal):Promise<T>=>{
  signal.throwIfAborted()
  if(!active){
   const controller=new AbortController(),entry:Entry={controller,promise:Promise.resolve().then(()=>run(controller.signal)),users:new Set<symbol>(),finished:false}
   active=entry
   entry.promise=entry.promise.finally(()=>{entry.finished=true;if(active===entry)active=undefined})
  }
  const entry=active,user=Symbol();entry.users.add(user)
  return new Promise<T>((resolve,reject)=>{
   const cleanup=()=>{signal.removeEventListener('abort',abort);entry.users.delete(user);if(!entry.finished&&!entry.users.size){if(active===entry)active=undefined;entry.controller.abort()}}
   const abort=()=>{cleanup();reject(signal.reason)}
   signal.addEventListener('abort',abort,{once:true})
   entry.promise.then(value=>{cleanup();if(!signal.aborted)resolve(value)},error=>{cleanup();if(!signal.aborted)reject(error)})
  })
 }
 return {read,cancel}
}
