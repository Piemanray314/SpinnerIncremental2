import {amount,decimal,plus,times} from './numbers'
import {assertNever} from './errors'
import type {Amount} from './numbers'
import type {TraceTerm} from './terms'
import type {Currency,Trace} from './types'

export function leaf(value: Amount, label: string, source: string, currency: Currency = 'pies', unit: Trace['unit'] = currency, target: Trace['target'] = 'slot', term: TraceTerm = 'literal'): Trace {
  return { term, op: 'value', label, source, currency, unit, target, value, children: [] }
}
export function operation(op: Exclude<Trace['op'], 'value'>, children: [Trace, Trace], label: string, source: string, currency: Currency = 'pies', unit: Trace['unit'] = currency, target: Trace['target'] = 'slot', term: TraceTerm = 'literal'): Trace {
  const [left, right] = children
  let value: Amount
  switch (op) {
    case 'add': value = plus(left.value, right.value); break
    case 'multiply': value = times(left.value, right.value); break
    case 'power': value = amount(decimal(left.value).pow(right.value)); break
    case 'log': value = amount(decimal(left.value).log(decimal(right.value))); break
    case 'divide': value = amount(decimal(left.value).div(right.value)); break
    default: return assertNever(op, 'Trace operation')
  }
  return { term, op, label, source, currency, unit, target, value, children }
}
