import type {KeyboardEvent} from 'react'
export function tabNavigation(event:KeyboardEvent<HTMLElement>){
 if(event.altKey||event.ctrlKey||event.metaKey||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
 const tabs=[...event.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="tab"]:not(:disabled)')]
 const current=tabs.indexOf(event.target as HTMLButtonElement)
 if(current<0||!tabs.length)return
 const index=event.key==='Home'?0:event.key==='End'?tabs.length-1:(current+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length
 event.preventDefault();tabs[index].focus();tabs[index].click()
}
