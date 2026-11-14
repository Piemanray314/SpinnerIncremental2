import {CloudRequestError} from './cloudErrors'
export async function boundedResponse(response:Response,maximum:number,message:string):Promise<string>{
 const tooLarge=()=>new CloudRequestError('protocol',message)
 if(Number(response.headers.get('Content-Length'))>maximum){await response.body?.cancel();throw tooLarge()}
 const reader=response.body?.getReader();if(!reader)return ''
 const decoder=new TextDecoder(),parts:string[]=[];let length=0
 try{
  while(true){const next=await reader.read();if(next.done)break;length+=next.value.byteLength
   if(length>maximum){await reader.cancel();throw tooLarge()}
   parts.push(decoder.decode(next.value,{stream:true}))
  }
  parts.push(decoder.decode());return parts.join('')
 }finally{reader.releaseLock()}
}
