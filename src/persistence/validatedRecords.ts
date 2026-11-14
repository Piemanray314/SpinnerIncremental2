import {sameStructuredValue} from './structuredValue'
export function validatedRecords<T>(decode:(raw:unknown)=>T,project:(value:T)=>number){
 const records:{raw:unknown;revision:number}[]=[]
 const remember=(raw:unknown,value:T)=>{const revision=project(value);records.push({raw:structuredClone(raw),revision});if(records.length>3)records.shift();return revision}
 return {remember,clear:()=>{records.length=0},revision:(raw:unknown)=>{
  const index=records.findIndex(record=>sameStructuredValue(raw,record.raw))
  if(index>=0){const [record]=records.splice(index,1);records.push(record);return record.revision}
  return remember(raw,decode(raw))
 }}
}
