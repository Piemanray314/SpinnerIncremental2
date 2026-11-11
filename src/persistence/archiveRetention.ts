import {decodeSave} from './codec'
const prefixes=['cloud-operation-original:','pre-local-recovery:','pre-support-frame-repair:']
// A digest is only an index. Deletion always requires exact bytes and readable saves.
function digest(text:string){let a=2166136261,b=5381;for(let i=0;i<text.length;i++){const n=text.charCodeAt(i);a=Math.imul(a^n,16777619);b=Math.imul(b,33)^n}return text.length+':'+a+':'+b}
function readable(raw:unknown){const value=raw as {snapshot?:unknown;current?:unknown;backup?:unknown};const saves=value.snapshot!==undefined?[value.snapshot]:[value.current,value.backup].filter(v=>v!==undefined);if(!saves.length)return false;for(const save of saves)decodeSave(save);return true}
export function pruneRedundantArchives(store:IDBObjectStore):void{
 const seen=new Map<string,IDBValidKey[]>();let prefixIndex=0
 const nextPrefix=()=>{
  const prefix=prefixes[prefixIndex++];if(!prefix)return
  // Without a key-range implementation, skip optional pruning instead of scanning unrelated records.
  if(typeof IDBKeyRange==='undefined')return
  const request=store.openCursor(IDBKeyRange.bound(prefix,prefix+'\uffff'))
  request.onsuccess=()=>{
   const cursor=request.result;if(!cursor){nextPrefix();return}
   if(typeof cursor.key!=='string'||cursor.key.endsWith(':checkpoints')){cursor.continue();return}
   let bytes:string,key:string
   try{bytes=JSON.stringify(cursor.value);key=digest(bytes)}catch{cursor.continue();return}
   const candidates=seen.get(key)??[];let candidateIndex=0
   const keep=()=>{if((seen.size<4096||seen.has(key))&&candidates.length<8){candidates.push(cursor.key);seen.set(key,candidates)}cursor.continue()}
   const compare=()=>{
    if(candidateIndex===candidates.length){keep();return}
    const previous=store.get(candidates[candidateIndex++])
    previous.onsuccess=()=>{
     try{if(JSON.stringify(previous.result)===bytes&&readable(cursor.value)){cursor.delete();cursor.continue();return}}catch{/* Preserve every unique, unreadable or newer original. */}
     compare()
    }
   }
   compare()
  }
 }
 nextPrefix()
}
