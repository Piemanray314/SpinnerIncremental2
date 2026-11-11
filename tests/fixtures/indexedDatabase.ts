export async function readStore(factory: IDBFactory, name: string) {
 const request=factory.open(name,1)
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
 try{return await new Promise<Record<string,unknown>>((resolve,reject)=>{
  const tx=db.transaction('saves','readonly'),store=tx.objectStore('saves'),values=store.getAll(),keys=store.getAllKeys()
  tx.oncomplete=()=>resolve(Object.fromEntries(keys.result.map((key,i)=>[String(key),values.result[i]])))
  tx.onabort=()=>reject(tx.error)
 })}finally{db.close()}
}
export async function writeStore(factory: IDBFactory,name:string,key:string,value:unknown){
 const request=factory.open(name,1)
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
 try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('saves','readwrite');tx.objectStore('saves').put(value,key);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)})}finally{db.close()}
}
