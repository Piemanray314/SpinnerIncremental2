export function collectionMetadata<T extends {quality:number;purity:number}>(items:readonly T[],color:(item:T)=>string){
 const qualities=new Set<number>(),purities=new Set<number>(),colors=new Set<string>()
 for(const item of items){qualities.add(item.quality);purities.add(item.purity);colors.add(color(item))}
 return {qualities:[...qualities].sort((a,b)=>a-b),purities:[...purities].sort((a,b)=>a-b),colors:[...colors]}
}
