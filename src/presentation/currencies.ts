import { decimal } from '../game/numbers'
import type { Currency } from '../game/types'
import { presentDecimal } from './numbers'
import type { FormatOptions, Numeric } from './numbers'

interface CurrencyDisplay { readonly id: Currency; readonly singular: string; readonly plural: string; readonly order: number }
export const CURRENCY_DISPLAY: Readonly<Record<Currency, CurrencyDisplay>> = Object.freeze({
  muffins:Object.freeze({id:'muffins',singular:'muffin',plural:'muffins',order:3}),
  pies: Object.freeze({ id: 'pies', singular: 'pie', plural: 'pies', order: 0 }),
  scraps: Object.freeze({ id: 'scraps', singular: 'scrap', plural: 'scraps', order: 2 }),
  rotations: Object.freeze({ id: 'rotations', singular: 'rotation', plural: 'rotations', order: 1 }),
})
const orders=new WeakMap<object,readonly Currency[]>()
export function currencyOrder(metadata:Readonly<Record<Currency,CurrencyDisplay>>):readonly Currency[]{
 const cached=orders.get(metadata);if(cached)return cached
 const values=Object.values(metadata),order=Object.freeze(values.sort((a,b)=>a.order-b.order).map(currency=>currency.id))
 if(Object.isFrozen(metadata)&&values.every(Object.isFrozen))orders.set(metadata,order)
 return order
}
const CURRENCY_ORDER=currencyOrder(CURRENCY_DISPLAY)
export const orderedCurrencies = () => [...CURRENCY_ORDER]
export interface CurrencyFormatOptions extends FormatOptions { readonly nameCase?: 'lower' | 'title' }
export function currencyName(currency: Currency, value?: Numeric, nameCase: CurrencyFormatOptions['nameCase'] = 'lower'): string {
  const metadata = CURRENCY_DISPLAY[currency]
  const name = value !== undefined && decimal(value).eq(1) ? metadata.singular : metadata.plural
  return nameCase === 'title' ? name[0].toUpperCase() + name.slice(1) : name
}
export function presentCurrency(value: Numeric, currency: Currency, options: CurrencyFormatOptions = {}) {
  const n=decimal(value)
  if(n.isNegative())throw new RangeError('Currency presentation requires a nonnegative amount.')
  const number=presentDecimal(n,options),metadata=CURRENCY_DISPLAY[currency]
  const name=(singular:boolean)=>{const text=singular?metadata.singular:metadata.plural;return options.nameCase==='title'?text[0].toUpperCase()+text.slice(1):text}
  const exactLabel=name(n.eq(1)),label=options.allowRoundedOne&&options.display!=='exact'?name(n.toDecimalPlaces(options.decimalPlaces??0).eq(1)):exactLabel
  return {number:number.text,label,text:number.text+' '+label,rounded:number.rounded,get exact(){return number.exact+' '+exactLabel}}
}
export const formatCurrency = (value: Numeric, currency: Currency, options: CurrencyFormatOptions = {}) => presentCurrency(value, currency, options).text
