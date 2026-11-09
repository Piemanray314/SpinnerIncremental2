// Presentation only; the feed award is committed before the sequence begins.
export function feedFrame(elapsed:number,width:number,height:number){
 const time=Math.max(0,elapsed),size=Math.min(width,height)/3,cover=Math.max(width,height)/size
 let scale=1
 if(time>=8000&&time<10000)scale=1+(cover-1)*Math.min(1,(time-8000)/600)
 else if(time>=10000&&time<11000)scale=cover+(1-cover)*(time-10000)/1000
 const jump=time>=4000&&time<6000?(time-4000)%1000:0
 const offsetY=time>=4000&&time<6000?-size*.25*(jump<500?jump/500:(1000-jump)/500):0
 const fade=time>=12000?Math.max(0,(14000-time)/2000):1
 return {size,scale,offsetY:offsetY||0,blackOpacity:Math.min(1,time/2000)*fade,visible:time>=2000,image:time>=9000?'pleased' as const:time>=7000?'mouth' as const:'normal' as const,imageOpacity:fade}
}
