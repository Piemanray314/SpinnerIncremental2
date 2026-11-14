import {UPGRADE} from './upgradeIds'
export const MUFFIN_FLAVORS = [
 {id:UPGRADE.regularMuffin,name:'Regular Muffin',description:"Can't go wrong with a plain muffin. Boost pie production by a bonus of 2n(n + 2), where n is this flavor's level.",maxLevel:1000},
 {id:UPGRADE.chocolateMuffin,name:'Chocolate Chip Muffin',description:'Yes! The go-to muffin! Rotations earned from wheel spins is multiplied by an additive 2x per level.',maxLevel:1000},
 {id:UPGRADE.appleMuffin,name:'Apple Cinnamon Muffin',description:'Picked from apple trees! Start with an extra scrap per feed.',maxLevel:1000},
 {id:UPGRADE.blueberryMuffin,name:'Blueberry Muffin',description:'My muffin has polka dots. Earn an extra scrap when scrapping per level.',maxLevel:1000},
 {id:UPGRADE.bananaMuffin,name:'Banana Muffin',description:"Wait, isn't this just banana bread? Increase the number of free Slotchas per feed by 1.",maxLevel:20},
 {id:UPGRADE.raisinMuffin,name:'Raisin Muffin',description:'Exponential Growth! Increase the final exponent on earned pies by 0.001.',maxLevel:1000},
 {id:UPGRADE.lemonMuffin,name:'Lemon Muffin',description:'UNACEPPTABLE!! Boost the base values earned in Slotcha!',maxLevel:1000},
 {id:UPGRADE.fairnessMuffin,name:'Fairness Muffin',description:"What? That's not a flavor, right? All slot type weights are now equal in Slotcha.",maxLevel:1},
 {id:UPGRADE.jumboMuffin,name:'Jumbo Muffin',description:"Woah, that's gotta be like 3 stories tall. Increase capacity on all wheels per level.",maxLevel:50},
] as const
export const MUFFIN_IDS = Object.freeze(MUFFIN_FLAVORS.map(flavor => flavor.id))
export const FEED_MILESTONES = [
 [1,'Unlocks the muffin upgrades',true],[2,'Wheel automation unlock is kept through feeds. This does not include the automation interval.',true],
 [3,'Start feeds with a million pies and 10000 rotations. Removes the Slotcha cooldown.',true],[4,'Start with basic supports unlocked and auto-equipped',true],
 [6,'Start with all upgrades costing a billion or fewer pies, and 10000 or fewer rotations bought',true],[8,'Unlock the wheelcha',true],
 [10,'Unlock automation and keep the Autospin Interval upgrade between feeds',true],[20,'Unlock auto-equip',false],[50,'Unlock tier-breakers',false],[100,'Unlock modifiers',false],[250,'Unlock challenges',false],
 [1000,'Unlock passive muffin generation: one hundredth of the muffins available from feeding every minute',true],
] as const
export const FEED_ANIMATION_MS=14000
