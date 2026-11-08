import {collectionObserver} from './collectionObserver'
import { fitListPreviews } from './fitListPreviews'
import { reserveMobileRows } from './reserveMobileRows'
import { useEffect, useRef } from 'react'

// Reveal the selected row after navigation; filter/session state is owned separately.
export function useItemReveal(id?: string) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!list.current) return
    const observer=collectionObserver(list.current)
    const stopPreviews=fitListPreviews(list.current,observer.watch),stopMobile=reserveMobileRows(list.current,observer.watch)
    return ()=>{observer.stop();stopPreviews();stopMobile()}
  }, [])
  useEffect(() => {
    if (id) list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [id])
  return list
}
