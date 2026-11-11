import {MAIN_RUN_LIMITS} from '../game/limits'
import {LIFETIME_KEYS} from '../game/currencies'
import {freshFeedEarnings} from '../game/feedEarnings'
import {CURRENCIES} from '../game/types'
import type {FeedEarnings} from '../game/feedEarnings'
import type {PrestigeState} from '../game/muffins'
import {isAmount,decimal} from '../game/numbers'
import {decodeAmount,encodeAmount} from './amountCodec'
import {object,number,boolean,tuple} from './fields'
import {requireCheck} from './errors'
export function encodePrestige(p:PrestigeState){return {...p,earned:Object.fromEntries(CURRENCIES.map(c=>[c,encodeAmount(p.earned[c])])),baseline:{pies:encodeAmount(p.baseline.pies),rotations:encodeAmount(p.baseline.rotations),scraps:encodeAmount(p.baseline.scraps)},animation:p.animation?{...p.animation}:null,automation:{...p.automation,levels:[...p.automation.levels],prestige:[...p.automation.prestige],feedAt:encodeAmount(p.automation.feedAt)}}}
export function readPrestige(raw:unknown,legacy=false):PrestigeState{
 const p=object(raw),b=object(p.baseline),a=object(p.automation),animation=p.animation===null?null:object(p.animation),earned=legacy?null:object(p.earned)
 return {earned:legacy?freshFeedEarnings():Object.fromEntries(CURRENCIES.map(c=>[c,decodeAmount(earned![c])])) as FeedEarnings,feeds:number(p.feeds),baseline:{pies:decodeAmount(b.pies),rotations:decodeAmount(b.rotations),scraps:decodeAmount(b.scraps)},passiveMs:number(p.passiveMs),hideAnimation:boolean(p.hideAnimation),animation:animation?{id:number(animation.id),startedAt:number(animation.startedAt)}:null,automation:{levels:tuple(a.levels,MAIN_RUN_LIMITS.automationPositions).map(boolean),prestige:tuple(a.prestige,MAIN_RUN_LIMITS.automationPositions).map(boolean),slotcha:boolean(a.slotcha),feed:boolean(a.feed),feedAt:decodeAmount(a.feedAt)}}
}
export function validatePrestige(raw:unknown,state:Record<string,unknown>){
 const p=object(raw),b=object(p.baseline),a=object(p.automation)
 const earned=object(p.earned);requireCheck(Object.keys(earned).length===4&&CURRENCIES.every(c=>isAmount(earned[c])),'FEED_EARNINGS','Invalid feed earnings counters.')
 requireCheck(Number.isSafeInteger(p.feeds)&&Number(p.feeds)>=0&&Number(p.feeds)<Number.MAX_SAFE_INTEGER,'FEED_COUNT','Invalid feed count.')
 for(const c of ['pies','rotations','scraps'] as const)requireCheck(isAmount(b[c])&&decimal(b[c] as string).lte(state[LIFETIME_KEYS[c]] as string),'FEED_BASELINE','Invalid feed earnings baseline.')
 requireCheck(Number.isSafeInteger(p.passiveMs)&&Number(p.passiveMs)>=0&&Number(p.passiveMs)<60000&&typeof p.hideAnimation==='boolean','FEED_SETTINGS','Invalid feeding settings.')
 requireCheck(['levels','prestige'].every(k=>Array.isArray(a[k])&&(a[k] as unknown[]).length===MAIN_RUN_LIMITS.automationPositions&&(a[k] as unknown[]).every(v=>typeof v==='boolean'))&&typeof a.slotcha==='boolean'&&typeof a.feed==='boolean'&&isAmount(a.feedAt)&&decimal(a.feedAt as string).gte(1),'AUTOMATION_STATE','Invalid automation settings.')
 if(p.animation!==null){const n=object(p.animation);requireCheck(n.id===p.feeds&&Number(p.feeds)>0&&Number.isFinite(n.startedAt)&&Number(n.startedAt)>=0,'FEED_ANIMATION','Invalid feed presentation.')}
}
