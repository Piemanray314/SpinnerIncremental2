import type {Trace} from './types'
// Current semantic slot AST: (base * true production) * (1 + log(other)).
// Historical wrappers and ad-hoc callers keep their formula fallback.
export function acceptedResourceTerms(trace:Trace,source:string,currency:string){
 if(trace.op!=='multiply'||trace.term!=='slot.scaleStep')return null
 const [scaled,compression]=trace.children
 if(scaled.op!=='multiply'||scaled.term!=='slot.scaleStep'||compression.op!=='add'||compression.term!=='resource.compression')return null
 const [base,trueScale]=scaled.children,log=compression.children[1]
 if(base.term!=='slot.intrinsic'||trueScale.term!=='slot.trueScale'||log.op!=='log')return null
 const other=log.children[0]
 if(other.term!=='slot.otherScales'||[base,trueScale,other].some(term=>term.source!==source||term.currency!==currency||term.target!=='slot'))return null
 return {base,trueScale,other}
}
