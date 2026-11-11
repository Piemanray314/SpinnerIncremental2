import {createContext} from 'react'
import type {GameState} from '../game/types'
import type {GuideTarget} from '../game/guideHints'
export const GuideNoticeContext=createContext<{state:GameState;notice:(target:GuideTarget)=>boolean}|null>(null)
