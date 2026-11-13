import type {SlotColor} from '../content/slotColors'
import type {WeightedRoll} from './slotchaTypes'
export type WheelchaBonus='fewer'|'capacity'|'purity'|'quality'|'critical'|'more'
export interface WheelchaStats {color:SlotColor;baseCapacity:number;baseCriticalChance:number}
export interface WheelchaResult extends WheelchaStats {positions:number;quality:number;purity:number}
export type WheelchaStage={kind:'hit';roll:WeightedRoll<'red'|'green'>}|{kind:'bonus';roll:WeightedRoll<WheelchaBonus>}
interface WheelchaRollBase {id:number;startedAt:number;stageMs:3000;pauseMs:1000;paidScraps:string;stages:WheelchaStage[];result:WheelchaResult}
export type WheelchaRoll=WheelchaRollBase & ({version:1;upgrades?:never}|{version:2;upgrades:[number,number]})
export interface WheelchaState {accepted:number;claimed:number;pending:WheelchaRoll|null;offer:WheelchaRoll|null;lastWheelId:string|null}
export const freshWheelcha=():WheelchaState=>({accepted:0,claimed:0,pending:null,offer:null,lastWheelId:null})
