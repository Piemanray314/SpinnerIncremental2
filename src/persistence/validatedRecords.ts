// A prior validation can be reused only for the same complete structured value.
// JSON text alone is insufficient: it loses undefined properties and sparse holes.
function sameValue(a:unknown,b:unknown):boolean{
 if(Object.is(a,b))return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 if(!Array.isArray(a)){const proto=Object.getPrototypeOf(a);if(proto!==Object.prototype&&proto!==null)return false}
 if(Array.isArray(a)&&a.length!==(b as unknown[]).length)return false
 const left=Object.keys(a),right=Object.keys(b);if(left.length!==right.length)return false
 const x=a as Record<string,unknown>,y=b as Record<string,unknown>
 return left.every(key=>Object.hasOwn(y,key)&&sameValue(x[key],y[key]))
}
export function validatedRecords<T>(decode:(raw:unknown)=>T,project:(value:T)=>number){
 const records:{raw:unknown;revision:number}[]=[]
 const remember=(raw:unknown,value:T)=>{const revision=project(value);records.push({raw:structuredClone(raw),revision});if(records.length>3)records.shift();return revision}
 return {remember,clear:()=>{records.length=0},revision:(raw:unknown)=>{
  const index=records.findIndex(record=>sameValue(raw,record.raw))
  if(index>=0){const [record]=records.splice(index,1);records.push(record);return record.revision}
  return remember(raw,decode(raw))
 }}
}
