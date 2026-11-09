import {calculateFeedRewards} from './feedRewards'
import {regularMuffinFactor} from './muffinBonuses'
import {amount,decimal} from './numbers'
import {leaf,operation} from './trace'
import type {ComboInputs,Landing,SpinUpgrades} from './types'
// Play18 retains all existing factors/order and replaces only Regular's bonus.
export function calculateQuadraticMuffinRewards(landings:Landing[],combo:ComboInputs,upgrades:SpinUpgrades,rotations=false,levels:readonly number[]=[0,0,0],feeds=0){
 if(!levels[0])return calculateFeedRewards(landings,combo,upgrades,rotations,levels,feeds)
 const result=calculateFeedRewards(landings,combo,upgrades,rotations,[0,levels[1],0],feeds)
 const feedStep=feeds?result.pies:null
 let pies=operation('multiply',[feedStep?feedStep.children[0]:result.pies,leaf(regularMuffinFactor(levels[0]),'Regular Muffin','muffins','pies','factor','global')],'Regular Muffin','muffins','pies','pies','reward')
 if(feedStep)pies=operation('multiply',[pies,feedStep.children[1]],feedStep.label,feedStep.source,feedStep.currency,feedStep.unit,feedStep.target,feedStep.term)
 if(levels[2])pies=operation('power',[pies,leaf(amount(decimal(1).plus(decimal(levels[2]).times('.001'))),'Raisin Muffin','muffins','pies','factor','global')],'Raisin Muffin','muffins','pies','pies','reward')
 return {...result,pies}
}
