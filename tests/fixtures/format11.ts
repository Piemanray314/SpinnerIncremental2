import {acceptSpin} from '../../src/game/engine'
import {slotCalculationV4} from '../../src/game/calculationV4'
import {calculateWithCombos} from '../../src/game/combos'
import type {GameState} from '../../src/game/types'
// Explicit historical acceptance fixture. It never runs in the game.
export function acceptFormat11(state:GameState,now:number,random:()=>number){
 const accepted=acceptSpin(state,now,random),spin=accepted.pending!;spin.calculationVersion=11;for(const landing of spin.landings)delete landing.wheelBaseCriticalChance;delete spin.feeds;delete spin.muffins;delete spin.scraps
 for(const l of spin.landings){if(l.slotId&&l.effect){l.calculation=slotCalculationV4({id:l.slotId,level:l.slotLevel,quality:l.slotQuality!,purity:l.slotPurity!},{effect:l.effect,levelRule:l.levelRule},l.wheelLevel,l.wheelType!,spin.upgrades,l.currency);l.value=l.calculation.value}}
 Object.assign(spin,calculateWithCombos(spin.landings,spin.comboUpgrades!,spin.comboRotations));return accepted
}
