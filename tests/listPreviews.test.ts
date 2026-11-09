import {afterEach,describe,it,expect,vi} from 'vitest'
import {fitListTitles} from '../src/ui/fitListTitles'

afterEach(()=>vi.unstubAllGlobals())
function fixture(count=1){
  let measure=()=>{},grid=false
  const events:string[]=[],titles=Array.from({length:count},(_,id)=>{
    let font=25
    const props=new Map<string,string>()
    return {
      textContent:'Long title '+id,clientWidth:200,clientHeight:60,limit:18,
      get scrollHeight(){events.push('read');return font>this.limit?90:50},
      get scrollWidth(){events.push('read');return 180},
      style:{getPropertyValue:(key:string)=>props.get(key)??'',setProperty:(key:string,value:string)=>{events.push('write');font=parseFloat(value);props.set(key,value)},removeProperty:(key:string)=>{props.delete(key);font=25}},
      props,font:()=>font,
    }
  })
  const list={classList:{contains:()=>grid},querySelectorAll:vi.fn(()=>titles)}
  vi.stubGlobal('getComputedStyle',()=>({getPropertyValue:()=> '25px',fontFamily:'Arial',fontWeight:'700',letterSpacing:'normal'}))
  const unwatch=vi.fn(),stop=fitListTitles(list as unknown as HTMLElement,callback=>{measure=callback;return unwatch})
  return {titles,events,measure:()=>measure(),grid:(value:boolean)=>{grid=value;measure()},stop,unwatch,list}
}
describe('bounded title-only fitting',()=>{
  it('finds the largest title font inside its reserved box, then grows it after resize',()=>{
    const f=fixture();f.measure();expect(f.titles[0].font()).toBe(18)
    f.titles[0].limit=25;f.titles[0].clientWidth=400;f.measure();expect(f.titles[0].font()).toBe(25)
    f.stop()
  })
  it('batches 122 titles in a bounded number of layout rounds instead of per-row write/read loops',()=>{
    const f=fixture(122);f.measure()
    expect(f.titles.every(title=>title.font()===18)).toBe(true)
    const readRounds=f.events.filter((event,index)=>event==='read'&&f.events[index-1]!=='read').length
    expect(readRounds).toBeLessThanOrEqual(6)
    expect(f.list.querySelectorAll).toHaveBeenCalledWith('.item-summary strong')
    f.stop()
  })
  it('does no font writes or overflow reads after reordering, selection or unchanged geometry',()=>{
    const f=fixture(122);f.measure();f.events.length=0;f.titles.reverse();f.measure();f.measure()
    expect(f.events).toEqual([]);f.stop()
  })
  it('refits only a renamed title and leaves the other 121 alone',()=>{
    const f=fixture(122);f.measure();f.events.length=0
    f.titles[0].textContent='Renamed';f.titles[0].limit=25;f.measure()
    expect(f.titles[0].font()).toBe(25)
    expect(f.titles.slice(1).every(title=>title.font()===18)).toBe(true)
    expect(f.events.filter(event=>event==='write')).toHaveLength(1);f.stop()
  })
  it('ignores Grid/hidden titles and fits them when visible without shrinking below 9px',()=>{
    const f=fixture();f.grid(true);expect(f.events).toEqual([])
    f.titles[0].clientWidth=0;f.grid(false);expect(f.events).toEqual([])
    f.titles[0].clientWidth=200;f.titles[0].limit=1;f.measure();expect(f.titles[0].font()).toBe(9);f.stop()
  })
  it('clears only title fitting and ignores queued callbacks after cleanup',()=>{
    const f=fixture();f.measure();f.stop();expect(f.unwatch).toHaveBeenCalledOnce();expect(f.titles[0].props.size).toBe(0)
    f.events.length=0;f.measure();expect(f.events).toEqual([])
  })
})
