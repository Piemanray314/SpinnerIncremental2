import {calculateMuffinRewards} from './muffinRewards'
import {feedMultipliers} from './muffins'
import {leaf,operation} from './trace'
import type {ComboInputs,Landing,SpinUpgrades} from './types'
// Play17: feed factors are global; Raisin remains the final pie operation.
export function calculateFeedRewards(landings:Landing[],combo:ComboInputs,upgrades:SpinUpgrades,rotations=false,levels:readonly number[]=[0,0,0],feeds=0){
 const result=calculateMuffinRewards(landings,combo,upgrades,rotations,levels)
 if(!feeds)return result
 const factors=feedMultipliers(feeds),raisin=levels[2]>0?result.pies:null
 const beforeRaisin=raisin?raisin.children[0]:result.pies
 let pies=operation('multiply',[beforeRaisin,leaf(factors.pies,'Muffin Monster Pie Multiplier','feeding','pies','factor','global')],'Muffin Monster Pie Multiplier','feeding','pies','pies','reward')
 if(raisin)pies=operation('power',[pies,raisin.children[1]],raisin.label,raisin.source,raisin.currency,raisin.unit,raisin.target,raisin.term)
 return {...result,pies,rotations:operation('multiply',[result.rotations,leaf(factors.rotations,'Muffin Monster Rotation Multiplier','feeding','rotations','factor','global')],'Muffin Monster Rotation Multiplier','feeding','rotations','rotations','reward')}
}
