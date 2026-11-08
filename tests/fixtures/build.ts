import { UPGRADE } from '../../src/content/upgradeIds'
import { freshState } from '../../src/game/engine'
import { createSlot, createWheel } from '../../src/game/entities'

// Isolated pre-unlocked build for regression cases; never used by normal startup.
export function fullBuild() {
  const state = freshState()
  state.guide={step:10,welcomeDismissed:true}
  const add = createSlot('s6', 'add2'), multiply = createSlot('s7', 'times2')
  // Fixed base-2 worked fixture; normal new grants use base 1.5 and have separate tests.
  multiply.baseValue='2'
  const addWheel = createWheel('add', 'add-frame'), multiplyWheel = createWheel('multiply', 'multiply-frame')
  addWheel.slots[0] = add.id; multiplyWheel.slots[0] = multiply.id
  state.slots.push(add, multiply); state.wheels.push(addWheel, multiplyWheel)
  state.loadout.supportWheelIds = [addWheel.id, multiplyWheel.id]
  state.upgrades[UPGRADE.anotherOne] = 1; state.upgrades[UPGRADE.multipliers] = 1
  // Explicit paid-Level-1 fixture keeps the independent 40/28-pie examples.
  // Three 300-rotation levels were purchased from 900 earned rotations.
  state.lifetimeRotations = '900'
  for (const wheel of state.wheels) { wheel.priceRevision='wheel-5'; wheel.level = 1; wheel.lastUpgradeCost = '300' }
  state.nextSlot = 8
  return state
}

// Select an occupied support sector explicitly now that grants include empty positions.
export function payingRandom(sample=.3,critical=sample){let draw=0;return()=>{const i=draw++%6;return i%2?critical:i===0?sample:.05}}
