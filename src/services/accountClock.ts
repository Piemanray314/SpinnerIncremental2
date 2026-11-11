import type {CloudInfo} from './cloudTypes'
interface Anchor{server:number;mono:number}
const anchors=new WeakMap<CloudInfo,Anchor>()
export function observeAccountClock(account:CloudInfo){if(Number.isSafeInteger(account.serverNow)&&account.serverNow!>=0)anchors.set(account,{server:account.serverNow!,mono:performance.now()})}
export function inheritAccountClock(target:CloudInfo,incoming:CloudInfo,current:CloudInfo){const next=anchors.get(incoming),previous=anchors.get(current);if(next||previous)anchors.set(target,next&&previous?(next.server>=previous.server?next:previous):next??previous!)}
export function accountNow(account:CloudInfo|null|undefined):number{const anchor=account&&anchors.get(account);return anchor?anchor.server+Math.max(0,performance.now()-anchor.mono):Date.now()}
