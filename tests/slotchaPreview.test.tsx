import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {Slotcha} from '../src/ui/Slotcha'
import {freshState} from '../src/game/engine'
import {acceptSlotcha,settleSlotcha} from '../src/game/slotcha'
import {UPGRADE} from '../src/content/upgradeIds'
import type {View} from '../src/runtime/controller'
const view=(state:ReturnType<typeof freshState>):View=>({state,mode:'active',busy:false,message:'',saved:true,canRecover:false,showResult:false,feedback:null,diagnostics:[]})
it('keeps the identical base wheel geometry, palette and labels when the roll becomes an unclaimed result',()=>{
 const s=freshState();s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.giftGranted=true
 const pending=acceptSlotcha(s,0,()=>.3),offer=settleSlotcha(pending,16000)
 const render=(state:typeof s)=>renderToStaticMarkup(<Slotcha view={view(state)} elapsed={()=>16000} reduced rollSlot={()=>{}} />)
 const rolling=render(pending),landed=render(offer),svg=(html:string)=>html.match(/<svg class="slotcha-wheel"[\s\S]*?<\/svg>/)?.[0]
 expect(svg(landed)).toBe(svg(rolling));expect(landed).toContain('<h2>Base Value</h2>')
 expect(landed).toContain('aria-label="Previous Wheel Result"');expect(landed).toContain('aria-label="Next Wheel Result" disabled=""')
 expect(rolling).not.toContain('Previous Wheel Result')
})
