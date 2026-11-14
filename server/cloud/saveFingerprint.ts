import {hash} from './http'
// Fingerprint the original request, before source migration/current re-encoding.
// Sorting object keys makes retries independent of transport property order.
function stable(raw:unknown):string{
 if(raw===null||typeof raw!=='object')return JSON.stringify(raw)
 if(Array.isArray(raw))return '['+raw.map(stable).join(',')+']'
 const value=raw as Record<string,unknown>
 return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stable(value[key])).join(',')+'}'
}
export async function saveFingerprint(raw:unknown){return 'request-v1:'+await hash(stable(raw))}
