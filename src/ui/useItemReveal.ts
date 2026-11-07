import { useEffect, useRef } from 'react'

// Reveal the selected row after navigation; filter/session state is owned separately.
export function useItemReveal(id?: string) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (id) list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [id])
  return list
}
