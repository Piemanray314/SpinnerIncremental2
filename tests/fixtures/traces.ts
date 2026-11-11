import {visibleTrace} from '../../src/game/explanation'
import type {Trace} from '../../src/game/types'
export function compactTrace(trace: Trace): Trace {
  const visible = visibleTrace(trace)
  return visible.op==='value'?visible:{...visible,children:[compactTrace(visible.children[0]),compactTrace(visible.children[1])]}
}

export function traceLeaves(trace:Trace):Trace[]{const leaves:Trace[]=[];const visit=(term:Trace)=>{if(term.op==='value')leaves.push(term);else for(const child of term.children)visit(child)};visit(trace);return leaves}
