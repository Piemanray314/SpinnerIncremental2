// Complete structured-clone comparison. JSON equality loses holes and undefined.
// Unsupported prototypes and cyclic graphs fail closed; no mutable identity cache.
export function sameStructuredValue(a:unknown,b:unknown,ancestors=new Set<object>()):boolean{
 if(Object.is(a,b)&&(a===null||typeof a!=='object'))return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 if(Object.getPrototypeOf(a)!==Object.getPrototypeOf(b))return false
 for(const value of [a,b]){const proto=Object.getPrototypeOf(value);if(!Array.isArray(value)&&proto!==Object.prototype&&proto!==null)return false}
 if(Array.isArray(a)&&a.length!==(b as unknown[]).length)return false
 if(ancestors.has(a)||ancestors.has(b))return false
 const left=Object.keys(a),right=Object.keys(b);if(left.length!==right.length)return false
 const x=a as Record<string,unknown>,y=b as Record<string,unknown>
 ancestors.add(a);ancestors.add(b)
 const equal=left.every(key=>Object.hasOwn(y,key)&&sameStructuredValue(x[key],y[key],ancestors))
 ancestors.delete(a);ancestors.delete(b)
 return equal
}
