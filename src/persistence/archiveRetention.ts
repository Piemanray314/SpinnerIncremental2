import {sameStructuredValue} from './structuredValue'
import {readCheckpoint} from './checkpoints'
import {decodeSave} from './codec'
const prefixes=['cloud-operation-original:','pre-local-recovery:','pre-support-frame-repair:']
// Digests only select candidates. Prune complete, exactly equal, readable groups.
function digest(text:string){
 let a=2166136261,b=5381
 for(let i=0;i<text.length;i++){const n=text.charCodeAt(i);a=Math.imul(a^n,16777619);b=Math.imul(b,33)^n}
 return text.length+':'+a+':'+b
}
function readable(raw:unknown){
 const value=raw as {snapshot?:unknown;current?:unknown;backup?:unknown}
 const saves=value.snapshot!==undefined?[value.snapshot]:[value.current,value.backup].filter(v=>v!==undefined)
 if(!saves.length)return false
 for(const save of saves)decodeSave(save)
 return true
}
function readableHistory(raw:unknown){
 if(raw===undefined)return true
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(key=>key!=='recent'&&key!=='older'))return false
 const history=raw as {recent?:unknown;older?:unknown}
 readCheckpoint(history.recent,decodeSave);readCheckpoint(history.older,decodeSave)
 return true
}
export function pruneRedundantArchives(store:IDBObjectStore):void{
 const readableKeys=new Set<IDBValidKey>(),readableHistories=new Set<IDBValidKey>(),seen=new Map<string,IDBValidKey[]>()
 let prefixIndex=0
 const nextPrefix=()=>{
  const prefix=prefixes[prefixIndex++]
  if(!prefix||typeof IDBKeyRange==='undefined')return
  const request=store.openCursor(IDBKeyRange.bound(prefix,prefix+'\uffff'))
  request.onsuccess=()=>{
   const cursor=request.result
   if(!cursor){nextPrefix();return}
   if(typeof cursor.key!=='string'||cursor.key.endsWith(':checkpoints')){cursor.continue();return}
   const archiveKey=cursor.key
   let key:string
   try{key=digest(JSON.stringify(cursor.value))}catch{cursor.continue();return}
   const candidates=seen.get(key)??[]
   let candidateIndex=0
   const keep=()=>{
    if((seen.size<4096||seen.has(key))&&candidates.length<8){candidates.push(archiveKey);seen.set(key,candidates)}
    cursor.continue()
   }
   const compare=()=>{
    if(candidateIndex===candidates.length){keep();return}
    const candidate=candidates[candidateIndex++],previous=store.get(candidate)
    previous.onsuccess=()=>{
     try{
      if(!sameStructuredValue(previous.result,cursor.value)){compare();return}
      if(!readableKeys.has(candidate)){if(!readable(previous.result)){compare();return}readableKeys.add(candidate)}
     }catch{compare();return}
     const history=store.get(archiveKey+':checkpoints'),priorHistory=store.get(String(candidate)+':checkpoints')
     priorHistory.onsuccess=()=>{
      try{
       if(!sameStructuredValue(history.result,priorHistory.result)){compare();return}
       if(!readableHistories.has(candidate)){if(!readableHistory(priorHistory.result)){compare();return}readableHistories.add(candidate)}
      }catch{compare();return}
      // Any failed mutation aborts the transaction, including both group records.
      try{cursor.delete();if(history.result!==undefined)store.delete(archiveKey+':checkpoints');cursor.continue()}
      catch{store.transaction.abort()}
     }
    }
   }
   compare()
  }
 }
 nextPrefix()
}
