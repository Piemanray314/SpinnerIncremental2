import {useContext} from 'react'
import {GuideNoticeContext} from './guideNoticeContext'
import { NewBadge } from './NewBadge'
import { guideHint,guideNewNotice } from '../game/guideHints'
import type { GuideTarget } from '../game/guideHints'
import type { GameState } from '../game/types'
export function GuideBadge({state,target,hasItemNotice=false}:{state:GameState;target:GuideTarget;hasItemNotice?:boolean}){
 const notices=useContext(GuideNoticeContext)
 return <>{!hasItemNotice&&<NewBadge visible={notices?.state===state?notices.notice(target):guideNewNotice(state,target)} />}{guideHint(state,target)?<i className="guide-badge" data-guide-target={target} title="Current Quest" aria-hidden="true" />:null}</>
}
