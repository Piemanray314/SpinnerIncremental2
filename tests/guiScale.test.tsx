import {sourceRecords} from './fixtures/sourceRecords'
import {acceptFormat11} from './fixtures/format11'
import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,transact,acceptSpin} from '../src/game/engine'
import {GUI_SCALE,validGuiScale} from '../src/content/guiScale'
import {GuiScaleSettings} from '../src/ui/GuiScaleSettings'
import {encodeSave,decodeSave} from '../src/persistence/codec'
describe('confirmed GUI scale preference',()=>{
 it('defaults to85%, persists a confirmed value and never changes economics or pending rewards',()=>{
  const s=acceptSpin(freshState(),1000,()=>.3),before=structuredClone(s),changed=transact(s,{type:'gui-scale',percent:100})
  expect(s.guiScale).toBe(85);expect(GUI_SCALE.default).toBe(85);expect(changed.guiScale).toBe(100);expect(changed.pending).toEqual(s.pending);expect(s).toEqual(before)
  expect({...changed,guiScale:s.guiScale,revision:s.revision}).toEqual(s);expect(decodeSave(encodeSave(changed))).toEqual(changed)
 })
 it.each([undefined,null,'85',0,49,51,84,126,NaN,Infinity])('rejects invalid stored/action scale %s',value=>{
  expect(validGuiScale(value)).toBe(false);const s=freshState();expect(()=>transact(s,{type:'gui-scale',percent:value as number})).toThrow('GUI scale');const wire=encodeSave(s);Object.assign(wire,{guiScale:value});expect(()=>decodeSave(wire)).toThrow()
 })
 it('preserves a schema17 accepted spin and defaults only its new preference',()=>{
  const s=acceptFormat11(freshState(),1000,()=>.3),wire={...sourceRecords(encodeSave(s)),version:17};delete(wire as {guiScale?:number}).guiScale
  const loaded=decodeSave(wire);expect(loaded.guiScale).toBe(85);expect(loaded.revision).toBe(s.revision+15);expect(loaded.pending).toEqual(s.pending);expect({...loaded,revision:s.revision}).toEqual({...s,wheels:s.wheels.map(w=>({...w,priceRevision:'wheel-5'}))})
  expect(()=>decodeSave({...wire,version:freshState().version+1})).toThrow('newer')
 })
 it('shows a bounded slider and a separate disabled-until-changed Confirm button',()=>{
  const html=renderToStaticMarkup(<GuiScaleSettings value={85} disabled={false} confirm={()=>{}} />)
  expect(html).toContain('type="range"');expect(html).toContain('min="50"');expect(html).toContain('max="125"');expect(html).toContain('step="5"');expect(html).toContain('value="85"');expect(html).toContain('disabled="">Confirm');expect(html).toContain('window width');expect(html).toContain('phone layout');expect(html).toContain('1600px baseline')
 })
})
