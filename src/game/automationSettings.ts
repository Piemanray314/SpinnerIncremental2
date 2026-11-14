import type {Currency} from './types'
import {SLOT_COLORS} from '../content/slotColors'
import type {SlotColor} from '../content/slotColors'
import {decimal,isAmount} from './numbers'
import type {Amount} from './numbers'
export interface NumberCriterion {enabled:boolean;minimum:number;maximum:number|null}
export interface SlotchaFilter {color:{enabled:boolean;value:SlotColor};capacity:NumberCriterion;quality:NumberCriterion;purity:NumberCriterion;baseValue:{enabled:boolean;minimum:Amount;maximum:Amount|null};attempts:number;failure:'claim'|'scrap'}
export type NumericSlotchaCriterion='capacity'|'quality'|'purity'|'baseValue'
export const freshSlotchaFilter=():SlotchaFilter=>({color:{enabled:false,value:'brown'},capacity:{enabled:false,minimum:1,maximum:null},quality:{enabled:false,minimum:1,maximum:20},purity:{enabled:false,minimum:1,maximum:20},baseValue:{enabled:false,minimum:'1',maximum:null},attempts:1,failure:'claim'})
export function validSlotchaFilter(value:unknown):value is SlotchaFilter{
 if(!value||typeof value!=='object')return false;const f=value as SlotchaFilter
 return !!f.color&&typeof f.color.enabled==='boolean'&&Object.hasOwn(SLOT_COLORS,f.color.value)&&(['capacity','quality','purity'] as const).every(k=>!!f[k]&&typeof f[k].enabled==='boolean'&&Number.isSafeInteger(f[k].minimum)&&f[k].minimum>=1&&f[k].minimum<=(k==='capacity'?Number.MAX_SAFE_INTEGER:20)&&(f[k].maximum===null||Number.isSafeInteger(f[k].maximum)&&f[k].maximum!>=f[k].minimum&&f[k].maximum!<=(k==='capacity'?Number.MAX_SAFE_INTEGER:20)))&&!!f.baseValue&&typeof f.baseValue.enabled==='boolean'&&isAmount(f.baseValue.minimum)&&decimal(f.baseValue.minimum).gt(0)&&(f.baseValue.maximum===null||isAmount(f.baseValue.maximum)&&decimal(f.baseValue.maximum).gte(f.baseValue.minimum))&&Number.isSafeInteger(f.attempts)&&f.attempts>=1&&(f.failure==='claim'||f.failure==='scrap')
}
export const freshUpgradeAutobuyers=():Record<Currency,boolean>=>({pies:false,rotations:false,scraps:false,muffins:false})
