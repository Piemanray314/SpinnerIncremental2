import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {acceptSpin,transact} from '../src/game/engine'
import {fullBuild,payingRandom} from './fixtures/build'
import {WheelView} from '../src/ui/WheelView'
import {UPGRADE} from '../src/content/upgradeIds'
it('uses the accepted landing in the SVG tooltip after an allowed live upgrade',()=>{
 const before=fullBuild();before.pies=before.lifetimePies='1000'
 const pending=acceptSpin(before,1000,payingRandom()),after=transact(pending,{type:'buy-global',upgradeId:UPGRADE.tastyPies,mode:1})
 const html=renderToStaticMarkup(<WheelView wheel={after.wheels[0]} state={after}/>)
 expect(after.pending!.landings[0].value).toBe('6')
 expect(html).toContain('<title>Basic Wheel: +4 pies, +6 pies, +4 pies, +8 pies</title>')
})
