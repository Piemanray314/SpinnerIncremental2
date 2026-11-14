import {expect,it,vi} from 'vitest'
import * as guide from '../src/game/guide'
import {freshState} from '../src/game/engine'
import {slotPurchaseBatch} from '../src/game/slotPurchases'
import {RuleRejection} from '../src/game/errors'
it('rolls back a rejected finalization and keeps a finished automatic batch immutable',()=>{
 const state=freshState();state.pies=state.lifetimePies='1000000'
 const before=structuredClone(state),batch=slotPurchaseBatch(state)
 const reject=vi.spyOn(guide,'advanceGuide').mockImplementationOnce(()=>{throw new RuleRejection('Goal restriction fixture')})
 try{expect(()=>batch.purchase({type:'upgrade-slot',slotId:'s1'})).toThrow('Goal restriction');expect(state).toEqual(before)}
 finally{reject.mockRestore()}
 batch.purchase({type:'upgrade-slot',slotId:'s1'})
 const done=batch.finish(),checkpoint=structuredClone(done)
 expect(done.slots[0].level).toBe(2);expect(state).toEqual(before)
 expect(()=>batch.purchase({type:'upgrade-slot',slotId:'s1'})).toThrow('already complete')
 expect(done).toEqual(checkpoint)
})
