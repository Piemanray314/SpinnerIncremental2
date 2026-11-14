import {boundedResponse} from './boundedResponse'
import {CloudRequestError} from './cloudErrors'
export async function requestCloudJson(path:string,signal:AbortSignal,body:unknown,options:{maximum:number;unavailable:string;invalid:string;tooLarge:string;failure:string}):Promise<unknown>{
 const response=await fetch('/api/cloud/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),headers:body===undefined?{}:{'Content-Type':'application/json','X-Spinner-Request':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})})
 if(!response.headers.get('Content-Type')?.includes('application/json'))throw new CloudRequestError('unavailable',options.unavailable)
 const text=await boundedResponse(response,options.maximum,options.tooLarge)
 let raw:unknown
 try{raw=JSON.parse(text)}catch{throw new CloudRequestError('protocol',options.invalid)}
 if(!response.ok){
  const error=(raw as {error?:{code?:unknown;message?:unknown;retryAt?:unknown}}|null)?.error
  throw new CloudRequestError(typeof error?.code==='string'&&error.code.length<=128?error.code:'unavailable',typeof error?.message==='string'&&error.message.length<=1024?error.message:options.failure,Number.isSafeInteger(error?.retryAt)&&Number(error?.retryAt)>=0?Number(error?.retryAt):undefined)
 }
 return raw
}
