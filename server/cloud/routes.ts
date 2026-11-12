export const CLOUD_ACTIONS=Object.freeze(['preview','session','login','callback','logout','save','load','profile','leaderboards','reset-challenge','reset-verify','reset-ack','reset'] as const)
export const RESET_ACTIONS:readonly string[]=Object.freeze(['reset-challenge','reset-verify','reset-ack','reset'])
export const cloudRoute=(request:Request)=>requestAddress(request).pathname.replace(/\/$/,'').slice('/api/cloud/'.length)

const urls=new WeakMap<Request,{readonly pathname:string;readonly origin:string}>()
export function requestAddress(request:Request){
 const cached=urls.get(request);if(cached)return cached
 const url=new URL(request.url),address=Object.freeze({pathname:url.pathname,origin:url.origin});urls.set(request,address);return address
}
