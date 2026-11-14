import {freshSlotchaFilter,validSlotchaFilter,freshUpgradeAutobuyers} from '../game/automationSettings'
import type {SlotchaFilter} from '../game/automationSettings'
import {SLOT_COLORS} from '../content/slotColors'
import {MAIN_RUN_LIMITS} from '../game/limits'
import {LIFETIME_KEYS} from '../game/currencies'
import {freshFeedEarnings} from '../game/feedEarnings'
import {CURRENCIES} from '../game/types'
import type {FeedEarnings} from '../game/feedEarnings'
import type {PrestigeState} from '../game/muffins'
import {isAmount,decimal} from '../game/numbers'
import {decodeAmount,encodeAmount} from './amountCodec'
import {object,number,boolean,tuple,choice} from './fields'
import {requireCheck} from './errors'
function encodeFilter(f:SlotchaFilter){const base=[f.color.enabled,f.color.value,f.capacity.enabled,f.capacity.minimum,f.purity.enabled,f.purity.minimum,f.quality.enabled,f.quality.minimum,f.baseValue.enabled,encodeAmount(f.baseValue.minimum),f.attempts,f.failure];return f.capacity.maximum===null&&f.purity.maximum===20&&f.quality.maximum===20&&f.baseValue.maximum===null?base:[...base,f.capacity.maximum,f.purity.maximum,f.quality.maximum,f.baseValue.maximum===null?null:encodeAmount(f.baseValue.maximum)]}
function readFilter(raw:unknown,ranges=false):SlotchaFilter{const f=tuple(raw,Array.isArray(raw)&&raw.length===16?16:12);requireCheck(ranges||f.length===12,'SAVE_NEWER','These Slotcha ranges require a newer save schema.');return {color:{enabled:boolean(f[0]),value:choice(f[1],Object.keys(SLOT_COLORS) as (keyof typeof SLOT_COLORS)[])},capacity:{enabled:boolean(f[2]),minimum:number(f[3]),maximum:f.length===12||f[12]===null?null:number(f[12])},purity:{enabled:boolean(f[4]),minimum:number(f[5]),maximum:f.length===12?20:f[13]===null?null:number(f[13])},quality:{enabled:boolean(f[6]),minimum:number(f[7]),maximum:f.length===12?20:f[14]===null?null:number(f[14])},baseValue:{enabled:boolean(f[8]),minimum:decodeAmount(f[9]),maximum:f.length===12||f[15]===null?null:decodeAmount(f[15])},attempts:number(f[10]),failure:choice(f[11],['claim','scrap'])}}
export function encodePrestige(p:PrestigeState){const {upgrades,enabled,...automation}=p.automation;return {...p,earned:Object.fromEntries(CURRENCIES.map(c=>[c,encodeAmount(p.earned[c])])),baseline:{pies:encodeAmount(p.baseline.pies),rotations:encodeAmount(p.baseline.rotations),scraps:encodeAmount(p.baseline.scraps)},animation:p.animation?{...p.animation}:null,automation:{...automation,...(!enabled?{enabled:false}:{}),...(CURRENCIES.some(c=>upgrades[c])?{upgrades:CURRENCIES.map(c=>upgrades[c])}:{}),levels:[...p.automation.levels],prestige:[...p.automation.prestige],slotchaFilter:encodeFilter(p.automation.slotchaFilter),feedAt:encodeAmount(p.automation.feedAt)}}}
export function readPrestige(raw:unknown,legacy=false,extended=false,upgradeBuyers=false,ranges=false):PrestigeState{
 const p=object(raw),b=object(p.baseline),a=object(p.automation),animation=p.animation===null?null:object(p.animation),earned=legacy?null:object(p.earned)
 const allEnabled=a.enabled===undefined?true:boolean(a.enabled);requireCheck(ranges||allEnabled,'SAVE_NEWER','This automation pause requires a newer save schema.')
 const enabled=a.upgrades===undefined?CURRENCIES.map(()=>false):tuple(a.upgrades,CURRENCIES.length).map(boolean)
 requireCheck(upgradeBuyers||enabled.every(v=>!v),'SAVE_NEWER','These upgrade autobuyers require a newer save schema.')
 if(!extended&&a.slotchaFilter!==undefined){const old=readFilter(a.slotchaFilter);requireCheck(validSlotchaFilter(old)&&old.attempts===1&&old.failure==='claim'&&!old.color.enabled&&old.color.value==='brown'&&(['capacity','purity','quality'] as const).every(k=>!old[k].enabled&&old[k].minimum===1)&&!old.baseValue.enabled&&old.baseValue.minimum==='1','SAVE_NEWER','These Slotcha filters require a newer save schema.')}
 return {earned:legacy?freshFeedEarnings():Object.fromEntries(CURRENCIES.map(c=>[c,decodeAmount(earned![c])])) as FeedEarnings,feeds:number(p.feeds),baseline:{pies:decodeAmount(b.pies),rotations:decodeAmount(b.rotations),scraps:decodeAmount(b.scraps)},passiveMs:number(p.passiveMs),hideAnimation:boolean(p.hideAnimation),animation:animation?{id:number(animation.id),startedAt:number(animation.startedAt)}:null,automation:{enabled:allEnabled,levels:tuple(a.levels,MAIN_RUN_LIMITS.automationPositions).map(boolean),prestige:tuple(a.prestige,MAIN_RUN_LIMITS.automationPositions).map(boolean),slotcha:boolean(a.slotcha),feed:boolean(a.feed),feedAt:decodeAmount(a.feedAt),slotchaFilter:extended?readFilter(a.slotchaFilter,ranges):freshSlotchaFilter(),upgrades:upgradeBuyers?Object.fromEntries(CURRENCIES.map((c,i)=>[c,enabled[i]])) as PrestigeState['automation']['upgrades']:freshUpgradeAutobuyers()}}
}
export function validatePrestige(raw:unknown,state:Record<string,unknown>){
 const p=object(raw),b=object(p.baseline),a=object(p.automation)
 requireCheck(typeof a.enabled==='boolean','AUTOMATION_STATE','Invalid automation pause preference.')
 const upgrades=object(a.upgrades);requireCheck(Object.keys(upgrades).length===CURRENCIES.length&&CURRENCIES.every(c=>typeof upgrades[c]==='boolean'),'AUTOMATION_UPGRADES','Invalid upgrade autobuyer preferences.')
 requireCheck(validSlotchaFilter(a.slotchaFilter),'AUTOMATION_FILTER','Invalid Slotcha automation filters.')
 const earned=object(p.earned);requireCheck(Object.keys(earned).length===4&&CURRENCIES.every(c=>isAmount(earned[c])),'FEED_EARNINGS','Invalid feed earnings counters.')
 requireCheck(Number.isSafeInteger(p.feeds)&&Number(p.feeds)>=0&&Number(p.feeds)<Number.MAX_SAFE_INTEGER,'FEED_COUNT','Invalid feed count.')
 for(const c of ['pies','rotations','scraps'] as const)requireCheck(isAmount(b[c])&&decimal(b[c] as string).lte(state[LIFETIME_KEYS[c]] as string),'FEED_BASELINE','Invalid feed earnings baseline.')
 requireCheck(Number.isSafeInteger(p.passiveMs)&&Number(p.passiveMs)>=0&&Number(p.passiveMs)<60000&&typeof p.hideAnimation==='boolean','FEED_SETTINGS','Invalid feeding settings.')
 requireCheck(['levels','prestige'].every(k=>Array.isArray(a[k])&&(a[k] as unknown[]).length===MAIN_RUN_LIMITS.automationPositions&&(a[k] as unknown[]).every(v=>typeof v==='boolean'))&&typeof a.slotcha==='boolean'&&typeof a.feed==='boolean'&&isAmount(a.feedAt)&&decimal(a.feedAt as string).gte(1),'AUTOMATION_STATE','Invalid automation settings.')
 if(p.animation!==null){const n=object(p.animation);requireCheck(n.id===p.feeds&&Number(p.feeds)>0&&Number.isFinite(n.startedAt)&&Number(n.startedAt)>=0,'FEED_ANIMATION','Invalid feed presentation.')}
}
