// Integer percent preference; CSS applies a continuous desktop baseline and keeps phones native.
export const GUI_SCALE={default:85,min:50,max:125,step:5} as const
export function validGuiScale(value:unknown):value is number{return typeof value==='number'&&Number.isInteger(value)&&value>=GUI_SCALE.min&&value<=GUI_SCALE.max&&(value-GUI_SCALE.min)%GUI_SCALE.step===0}
