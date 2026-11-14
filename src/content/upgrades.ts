import {immutable} from './immutable'
import {MAIN_RUN_LIMITS} from '../game/limits'
import {MUFFIN_FLAVORS} from './muffins'
import { COMBO_RULES_V1 } from './comboRules'
import { UPGRADE, UPGRADE_IDS } from './upgradeIds'
import type { GlobalUpgrades, Price, UpgradeId } from '../game/types'

export type UpgradeDefinition = Readonly<{
  id: UpgradeId; name: string; category: 'Slots' | 'Wheels' | 'Slotcha' | 'Muffins'; description: string; maxLevel: number
  cost: Readonly<{ kind: 'list'; prices: readonly Price[] }> | Readonly<{ kind: 'formula'; formula: 'faster' | 'lucky' | 'power' | 'strongo' | 'congo' | 'scaling' | 'rating-cap' | 'rating-min' | 'rng' | 'bargain' | 'autospin' | 'muffin' | 'wheelcha-weight' }>
  refundReset: 'level-only' | 'owner-policy-required'
  visibility?: Readonly<{minFeeds?:number;minGuideStep?:number;lifetimePiesAbove?:string}>
  requires?: UpgradeId
  grant?: 'addition' | 'multiplication'
}>
export const UPGRADES: readonly UpgradeDefinition[] = [
  ...MUFFIN_FLAVORS.map(f=>({...f,category:'Muffins' as const,cost:{kind:'formula' as const,formula:'muffin' as const},refundReset:'owner-policy-required' as const,visibility:{minFeeds:1}})),
  {id:UPGRADE.autospinInterval,name:'Autospin Interval',category:'Wheels',description:'Reduce the delay between automatic spins by 0.5 seconds per level, down to 1 second.',maxLevel:18,cost:{kind:'formula',formula:'autospin'},requires:UPGRADE.infiniteEnergyGlitch,refundReset:'level-only'},
  {id:UPGRADE.stackingTheWheel,name:'Stacking the Wheel',category:'Slotcha',description:'Increase the weight of getting a hit in Wheelcha by 1 per level.',maxLevel:80,cost:{kind:'formula',formula:'wheelcha-weight'},visibility:{minFeeds:8},refundReset:'owner-policy-required'},
  {id:UPGRADE.winningFormula,name:'Winning Formula',category:'Slotcha',description:'Decrease the weight of failure in Wheelcha by 1 per level.',maxLevel:50,cost:{kind:'formula',formula:'wheelcha-weight'},visibility:{minFeeds:8},refundReset:'owner-policy-required'},
  {id:UPGRADE.highQuality,name:"High Quality",category:'Slotcha',description:"Increase the maximum Slotcha quality by 1.",maxLevel:15,cost:{kind:'formula',formula:'rating-cap'},requires:UPGRADE.spinningForSlots,refundReset:'owner-policy-required'},
  {id:UPGRADE.qualityCheck,name:"Quality Check",category:'Slotcha',description:"Increase the minimum Slotcha quality by 1.",maxLevel:15,cost:{kind:'formula',formula:'rating-min'},requires:UPGRADE.spinningForSlots,refundReset:'owner-policy-required'},
  {id:UPGRADE.pristine,name:"Pristine",category:'Slotcha',description:"Increase the maximum Slotcha purity by 1.",maxLevel:15,cost:{kind:'formula',formula:'rating-cap'},requires:UPGRADE.spinningForSlots,refundReset:'owner-policy-required'},
  {id:UPGRADE.cleansing,name:"Cleansing",category:'Slotcha',description:"Increase the minimum Slotcha purity by 1.",maxLevel:15,cost:{kind:'formula',formula:'rating-min'},requires:UPGRADE.spinningForSlots,refundReset:'owner-policy-required'},
  {id:UPGRADE.rngManipulation,name:"RNG Manipulation",category:'Slotcha',description:"Improve the relative weights of higher quality and purity.",maxLevel:100,cost:{kind:'formula',formula:'rng'},requires:UPGRADE.spinningForSlots,refundReset:'owner-policy-required'},
  {id:UPGRADE.bargain,name:"Bargain!",category:'Slotcha',description:"Divide the normal Slotcha purchase price by your level plus 1.",maxLevel:Number.MAX_SAFE_INTEGER,cost:{kind:'formula',formula:'bargain'},requires:UPGRADE.spinningForSlots,refundReset:'owner-policy-required'},
  {id:UPGRADE.slottingForScraps,name:'Slotting for Scraps',category:'Slots',description:'Unlock Scrap slots in Slotcha and adjust slot-type weights.',maxLevel:1,cost:{kind:'list',prices:[{pies:'1000000000000000000'}]},requires:UPGRADE.spinningForSlots,refundReset:'owner-policy-required'},
  { id: UPGRADE.anotherOne, visibility:{minGuideStep:6}, refundReset: 'owner-policy-required', name: 'Another one?', category: 'Wheels', description: 'Unlock Build, one support position, and a green addition support wheel. Equip it in Build.', maxLevel: 1, cost: { kind: 'list', prices: [{ pies: '100' }] }, grant: 'addition' },
  { id: UPGRADE.multipliers, visibility:{minGuideStep:6}, refundReset: 'owner-policy-required', name: 'Multipliers!', category: 'Wheels', description: 'Unlock a second support position and a blue multiplication support wheel. Equip it in Build.', maxLevel: 1, cost: { kind: 'list', prices: [{ pies: '150' }] }, requires: UPGRADE.anotherOne, grant: 'multiplication' },
  { id: UPGRADE.additionalWheelSlot, visibility:{minGuideStep:7}, refundReset: 'owner-policy-required', name: 'Additional Wheel Slot', category: 'Wheels', description: 'Add one support position, up to six. This does not grant another wheel.', maxLevel: MAIN_RUN_LIMITS.supports-2, cost: { kind: 'list', prices: ['1000000000', '1e+40', '1e+1000', '1e+150000'].map(pies => ({ pies })) }, requires: UPGRADE.multipliers },
  { id: UPGRADE.tastyPies, visibility:{minGuideStep:2}, refundReset: 'level-only', name: 'Tasty Pies', category: 'Slots', description: 'Each pie slot produces 1 extra pie per level.', maxLevel: 3, cost: { kind: 'list', prices: ['5', '50', '250'].map(pies => ({ pies })) } },
  { id: UPGRADE.scrumptiousPies, visibility:{minGuideStep:3}, refundReset: 'level-only', name: 'Scrumptious Pies', category: 'Slots', description: 'Each pie slot produces twice as many pies.', maxLevel: 1, cost: { kind: 'list', prices: [{ pies: '1000' }] } },
  { id: UPGRADE.economicBoom, visibility:{minGuideStep:3}, refundReset: 'level-only', name: 'Economic Boom', category: 'Slots', description: 'All resource slots produce +20% per level, up to +100%.', maxLevel: 5, cost: { kind: 'list', prices: ['500', '1500', '4500', '10000', '25000'].map(rotations => ({ rotations })) } },
  { id: UPGRADE.fasterWheels, visibility:{minGuideStep:7}, refundReset: 'level-only', name: 'Faster Wheels', category: 'Wheels', description: 'Spin duration ×0.95 per level. Minimum 1 second at Level 22.', maxLevel: 22, cost: { kind: 'formula', formula: 'faster' } },
  { id: UPGRADE.luckyWheels, visibility:{minGuideStep:7}, refundReset: 'level-only', name: 'Lucky Wheels', category: 'Wheels', description: 'All wheels gain +1 percentage point of Critical Chance per level.', maxLevel: 50, cost: { kind: 'formula', formula: 'lucky' } },
  { id: UPGRADE.powerWheels, visibility:{minGuideStep:7}, refundReset: 'level-only', name: 'Power Wheels', category: 'Wheels', description: 'Critical Multiplier ×1.1 per level. Starts at ×2.', maxLevel: 50, cost: { kind: 'formula', formula: 'power' } },
  { id: UPGRADE.spinningForSlots, visibility:{minGuideStep:3}, refundReset: 'owner-policy-required', name: 'Spinning for Slots', category: 'Slots', description: 'Unlock Slotcha and receive four starter slots.', maxLevel: 1, cost: { kind: 'list', prices: [{ pies: '10000' }] } },
  { id: UPGRADE.infiniteEnergyGlitch, visibility:{minGuideStep:7}, refundReset: 'owner-policy-required', name: 'Infinite Energy Glitch', category: 'Wheels', description: 'Unlock automatic spins with a 10 second delay after each spin.', maxLevel: 1, cost: { kind: 'list', prices: [{ rotations: '10000' }] } },
  {id:UPGRADE.comboRotations,name:'Combo Rotations',category:'Slots',description:'Each wheel awards flat rotations equal to its capped combo count.',maxLevel:1,cost:{kind:'list',prices:[{rotations:'1000'}]},requires:UPGRADE.comboGamer,refundReset:'level-only'},
  {id:UPGRADE.comboGamer,name:'Combo Gamer!',category:'Wheels',description:'Unlock color combos on each active wheel.',maxLevel:1,cost:{kind:'list',prices:[{pies:'100000'}]},visibility:{lifetimePiesAbove:'20000'},refundReset:'owner-policy-required'},
  {id:UPGRADE.strongoCombo,name:'Strongo Combo',category:'Wheels',description:'Increase combo growth after the first match by +0.1 per level.',maxLevel:Number.MAX_SAFE_INTEGER,cost:{kind:'formula',formula:'strongo'},requires:UPGRADE.comboGamer,refundReset:'level-only'},
  {id:UPGRADE.comboCongo,name:'Combo Congo',category:'Wheels',description:'Increase the effective combo cap by 1 per level, up to 100.',maxLevel:COMBO_RULES_V1.maxCongoLevel,cost:{kind:'formula',formula:'congo'},requires:UPGRADE.comboGamer,refundReset:'level-only'},
  {id:UPGRADE.scalingCombo,name:'Scaling Combo',category:'Wheels',description:'Increase the exponent on matches after the first by +0.01 per level.',maxLevel:Number.MAX_SAFE_INTEGER,cost:{kind:'formula',formula:'scaling'},requires:UPGRADE.comboGamer,refundReset:'level-only'},
]
const upgradeById = new Map(UPGRADES.map(definition => [definition.id, definition]))
export const UPGRADE_BY_ID = Object.freeze({get:(id:UpgradeId)=>upgradeById.get(id)})
export const freshUpgrades = (): GlobalUpgrades => Object.fromEntries(UPGRADE_IDS.map(id=>[id,0])) as GlobalUpgrades

immutable(UPGRADES)
