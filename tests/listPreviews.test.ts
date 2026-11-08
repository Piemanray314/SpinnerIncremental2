import {afterEach,describe,it,expect,vi} from 'vitest'
import {fitListPreviews} from '../src/ui/fitListPreviews'
afterEach(()=>vi.unstubAllGlobals())
function fixture(){
  const props=new Map<string,string>(),write=vi.fn((k:string,v:string)=>props.set(k,v))
  const row={querySelector:():unknown=>null,height:'112px',width:'500px',paddingTop:'6px',paddingBottom:'6px',paddingLeft:'6px',paddingRight:'6px',borderTopWidth:'4px',borderBottomWidth:'4px',borderLeftWidth:'4px',borderRightWidth:'4px',style:{getPropertyValue:(k:string)=>props.get(k),setProperty:write,removeProperty:(k:string)=>props.delete(k)}}
  let present=true,grid=false,resize=()=>{},mutate=()=>{}
  const list={classList:{contains:()=>grid},querySelectorAll:()=>present?[row]:[]}
  const disconnectResize=vi.fn(),disconnectMutation=vi.fn()
  vi.stubGlobal('getComputedStyle',(n:unknown)=>n)
  vi.stubGlobal('ResizeObserver',class{constructor(cb:()=>void){resize=cb}observe=vi.fn();disconnect=disconnectResize})
  vi.stubGlobal('MutationObserver',class{constructor(cb:()=>void){mutate=cb}observe=vi.fn();disconnect=disconnectMutation})
  const stop=fitListPreviews(list as unknown as HTMLElement)
  return {row,props,write,stop,resize:()=>resize(),grid:(value:boolean)=>{grid=value;mutate()},remove:()=>{present=false;mutate()},disconnectResize,disconnectMutation}
}
describe('list preview fitting',()=>{
  it('uses unscaled content height and follows wrapped row heights without redundant writes',()=>{
    const f=fixture();expect(f.props.get('--row-preview-size')).toBe('92px');f.resize();expect(f.write).toHaveBeenCalledTimes(1)
    f.row.height='148px';f.resize();expect(f.props.get('--row-preview-size')).toBe('128px');f.stop()
  })
  it('reserves text space for unusually tall or narrow rows and ignores hidden geometry',()=>{
    const f=fixture();f.row.height='300px';f.row.width='320px';f.resize();expect(f.props.get('--row-preview-size')).toBe('102px')
    f.row.height='0px';f.resize();expect(f.props.get('--row-preview-size')).toBe('102px');f.stop()
  })
  it('removes dynamic sizing in Grid and recalculates when List returns',()=>{
    const f=fixture();f.grid(true);expect(f.props.has('--row-preview-size')).toBe(false);f.grid(false);expect(f.props.get('--row-preview-size')).toBe('92px');f.remove();expect(f.props.has('--row-preview-size')).toBe(false);f.stop()
  })
  it('shrinks text to fit a fixed row and restores size after space becomes available',()=>{
    const f=fixture();let font=25
    const container={clientHeight:80,clientWidth:200,get scrollHeight(){return font>18?100:70},scrollWidth:180}
    const text={fontSize:'25px',parentElement:container,style:{removeProperty:()=>{font=25},set fontSize(value:string){font=parseFloat(value)}}}
    f.row.querySelector=()=>text;f.resize();expect(font).toBe(18)
    container.clientHeight=120;f.resize();expect(font).toBe(25);f.stop()
  })
  it('cleans up observers/styles and rejects queued callbacks after unmount',()=>{
    const f=fixture();f.stop();expect(f.props.size).toBe(0);expect(f.disconnectResize).toHaveBeenCalled();expect(f.disconnectMutation).toHaveBeenCalledOnce();f.resize();f.grid(false);expect(f.props.size).toBe(0)
  })
})
