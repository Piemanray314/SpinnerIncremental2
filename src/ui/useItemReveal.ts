import { useEffect, useRef } from 'react'

// Navigation mounts a fresh browser with unfiltered content, then reveals its source.
export function useItemReveal(id?: string) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (id) list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [id])
  return list
}
