import {GUIDE_DESTINATIONS,guideNewNotice} from '../game/guideHints'
import type { Action,GameState } from '../game/types'
import { notificationGroupsFor } from '../game/notifications'
export function ClearNotifications({state,context,action,disabled=false}:{state:GameState;context:'Inventory'|'Build';action:(action:Action)=>void;disabled?:boolean}){
  const pending=notificationGroupsFor(context).some(group=>state.notifications[group].length>0)||GUIDE_DESTINATIONS.some(target=>(target==='screen:'+context||target.startsWith(context+':'))&&guideNewNotice(state,target))
  return <button className="clear-notifications" disabled={disabled||!pending} onClick={()=>action({type:'clear-notifications',context})}>Clear Notifications</button>
}
