import {afterEach,describe,it,expect,vi} from 'vitest'
import {collectionObserver} from '../src/ui/collectionObserver'

afterEach(()=>vi.unstubAllGlobals())
function fixture(){
  let frame=()=>{},resize=()=>{},mutate:(records:unknown[])=>void=()=>{}
  const observe=vi.fn(),cancel=vi.fn(),unobserve=vi.fn(),list={} as HTMLElement
  vi.stubGlobal('requestAnimationFrame',vi.fn(callback=>{frame=callback;return 1}))
  vi.stubGlobal('cancelAnimationFrame',cancel)
  vi.stubGlobal('ResizeObserver',class{constructor(callback:()=>void){resize=callback}observe=observe;disconnect=unobserve})
  vi.stubGlobal('MutationObserver',class{constructor(callback:(records:unknown[])=>void){mutate=callback}observe=vi.fn();disconnect=unobserve})
  const observer=collectionObserver(list),measure=vi.fn()
  observer.watch(measure)
  return {list,measure,observe,cancel,observer,frame:()=>frame(),resize:()=>resize(),mutate}
}
describe('collection invalidation',()=>{
  it('coalesces initial fitting and resize into one frame and observes only the list',()=>{
    const f=fixture();f.resize();f.resize()
    expect(f.observe).toHaveBeenCalledExactlyOnceWith(f.list)
    expect(f.measure).not.toHaveBeenCalled();expect(requestAnimationFrame).toHaveBeenCalledOnce()
    f.frame();expect(f.measure).toHaveBeenCalledOnce();f.observer.stop()
  })
  it('ignores selection, badges, metadata and value text changes',()=>{
    const f=fixture();f.frame()
    const row={closest:()=>null},text={parentElement:row}
    f.mutate([{type:'attributes',target:row},{type:'childList',target:row},{type:'characterData',target:text}])
    expect(requestAnimationFrame).toHaveBeenCalledOnce();expect(f.measure).toHaveBeenCalledOnce();f.observer.stop()
  })
  it('coalesces insertion, sorting, Grid changes and renamed titles without reconnecting observers',()=>{
    const f=fixture();f.frame()
    const title={closest:()=>({})}
    f.mutate([{type:'childList',target:f.list}]);f.mutate([{type:'attributes',target:f.list}]);f.mutate([{type:'characterData',target:{parentElement:title}}])
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);expect(f.observe).toHaveBeenCalledOnce()
    f.frame();expect(f.measure).toHaveBeenCalledTimes(2)
    f.resize();f.observer.stop();f.frame();expect(f.measure).toHaveBeenCalledTimes(2);expect(f.cancel).toHaveBeenCalledWith(1)
  })
})
