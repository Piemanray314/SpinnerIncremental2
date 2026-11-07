import type {GameState} from './types'
export const SPIN_RESULT_MODES=['permanent','brief','never'] as const
export type SpinResultMode=typeof SPIN_RESULT_MODES[number]
export const resultMode=(state:Pick<GameState,'showWheelResults'|'spinResultsMode'>):SpinResultMode=>state.spinResultsMode??(state.showWheelResults?'brief':'never')
export const resultModeName=(mode:SpinResultMode)=>mode[0].toUpperCase()+mode.slice(1)
