import {useState} from 'react'
import {GUI_SCALE} from '../content/guiScale'
export function GuiScaleSettings({value,disabled,confirm}:{value:number;disabled:boolean;confirm:(percent:number)=>void}){
 const [draft,setDraft]=useState(value)
 return <div className="gui-scale-setting"><label htmlFor="gui-scale">GUI Scale: <output htmlFor="gui-scale">{draft}%</output></label><div><input id="gui-scale" type="range" min={GUI_SCALE.min} max={GUI_SCALE.max} step={GUI_SCALE.step} value={draft} disabled={disabled} onChange={e=>setDraft(Number(e.target.value))} /><button disabled={disabled||draft===value} onClick={()=>confirm(draft)}>Confirm</button></div><small>Scales with window width on landscape screens at least 1280px wide. Adjusts the 1920px baseline; browser zoom applies separately.</small></div>
}
