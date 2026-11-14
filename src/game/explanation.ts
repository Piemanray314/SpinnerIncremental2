import { TERMS } from './terms'
import type { TraceCategory, TraceTerm } from './terms'
import type { Spin, Trace } from './types'

export function findTrace(trace: Trace, predicate: (term: Trace) => boolean): Trace | undefined {
  if (predicate(trace)) return trace
  for (const child of trace.children) { const found = findTrace(child, predicate); if (found) return found }
}
export const categoryOf = (trace: Trace): TraceCategory => TERMS[trace.term].category
export type TraceSelection = { scope: 'wheel'; wheelId: string; term: TraceTerm } | { scope: 'reward'; term: TraceTerm; source?:string; root?:'pies'|'rotations'|'scraps'; path?:number[]; spinId?:number }
function tracePath(root:Trace,node:Trace):number[]|undefined {
 if(root===node)return []
 for(let i=0;i<root.children.length;i++){const path=tracePath(root.children[i],node);if(path)return [i,...path]}
}
export function selectionFor(spin: Spin, trace: Trace): TraceSelection {
 for(const root of ['pies','rotations','scraps'] as const){const tree=spin[root],path=tree&&tracePath(tree,trace);if(path)return {scope:'reward',term:trace.term,source:trace.source,root,path,spinId:spin.id}}
  const landing = spin.landings.find(l => l.slotId === trace.source || l.wheelId === trace.source)
  return landing && trace.target === 'slot' ? { scope: 'wheel', wheelId: landing.wheelId, term: trace.term } : { scope: 'reward', term: trace.term,source:trace.source }
}
export function selectedTrace(spin: Spin, selection: TraceSelection): Trace | undefined {
  const match = (trace: Trace) => trace.term === selection.term
  if (selection.scope === 'wheel') {
    const landing = spin.landings.find(l => l.wheelId === selection.wheelId)
    return landing && findTrace(landing.calculation, match)
  }
  if(selection.root&&selection.path){
    if(selection.spinId!==spin.id)return
    let node:Trace|undefined=spin[selection.root]
    for(const index of selection.path)node=node?.children[index]
    return node&&match(node)&&node.source===selection.source?node:undefined
  }
  const rewardMatch=(trace:Trace)=>match(trace)&&(!selection.source||trace.source===selection.source)
  return findTrace(spin.pies, rewardMatch) ?? findTrace(spin.rotations, rewardMatch) ?? (spin.scraps?findTrace(spin.scraps,rewardMatch):undefined)
}
export function isNeutral(trace: Trace): boolean {
  return trace.unit === 'factor' ? trace.value === '1' : trace.value === '0'
}
// Remove identities only. Never collect/reassociate flats or factor families.
export function visibleTrace(trace: Trace, preserve?: (trace: Trace) => boolean): Trace {
  if (preserve?.(trace)) return trace
  if (trace.op === 'value') return trace
  const [left, right] = trace.children
  if (trace.op === 'add') { if (right.value === '0') return visibleTrace(left, preserve); if (left.value === '0') return visibleTrace(right, preserve) }
  if (trace.op === 'multiply') { if (right.value === '1' && right.unit === 'factor') return visibleTrace(left, preserve); if (left.value === '1' && left.unit === 'factor') return visibleTrace(right, preserve) }
  if ((trace.op === 'divide' || trace.op === 'power') && right.value === '1') return visibleTrace(left, preserve)
  if (trace.op === 'power' && right.value === '0') return { ...trace, op: 'value', children: [], value: '1' }
  return trace
}

// Per accepted-spin projection. Shared nodes keep the first root/path, matching
// selectionFor's traversal without searching the entire graph for every button.
export function traceIndex(spin:Spin){
 const selections=new Map<Trace,TraceSelection>(),sources=new Map<string,Spin['landings'][number]>()
 for(const landing of spin.landings)for(const id of [landing.slotId,landing.wheelId])if(id!==null&&!sources.has(id))sources.set(id,landing)
 const visit=(root:'pies'|'rotations'|'scraps',trace:Trace,path:number[])=>{
  if(selections.has(trace))return
  selections.set(trace,{scope:'reward',term:trace.term,source:trace.source,root,path,spinId:spin.id})
  trace.children.forEach((child,index)=>visit(root,child,[...path,index]))
 }
 for(const root of ['pies','rotations','scraps'] as const){const tree=spin[root];if(tree)visit(root,tree,[])}
 return {source:(id:string)=>sources.get(id),selection:(trace:Trace)=>selections.get(trace)??selectionFor(spin,trace)}
}
