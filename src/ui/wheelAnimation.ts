// Animation is presentation only: a blocked API falls back to the accepted landing.
export function seekWheelAnimation(element: SVGGElement, from: number, travel: number, duration: number, elapsed: number): Animation | null {
  let animation: Animation | undefined
  try {
    animation = element.animate([{ transform: 'rotate(' + from + 'deg)' }, { transform: 'rotate(' + (from + travel) + 'deg)' }], { duration, easing: 'cubic-bezier(0.15, 0.65, 0.25, 1)', fill: 'forwards' })
    animation.currentTime = Math.max(0, Math.min(elapsed, duration))
    return animation
  } catch {
    animation?.cancel()
    element.style?.setProperty('transform', 'rotate(' + (from + travel) + 'deg)')
    return null
  }
}

// Observe the rendered transform as well as API failures; browser names are not evidence of failure.
export function startWheelAnimation(element: SVGGElement, from: number, travel: number, duration: number, elapsed: number, report: (failed: boolean) => void): () => void {
  const animation = seekWheelAnimation(element, from, travel, duration, elapsed)
  if (!animation) { report(true); return () => {} }
  let previous = getComputedStyle(element).transform, stillFor = 0, lastCheck = performance.now()
  let wasVisible = document.visibilityState === 'visible'
  const timer = window.setInterval(() => {
    const now = performance.now(), transform = getComputedStyle(element).transform
    const visible = document.visibilityState === 'visible'
    if (!visible || !wasVisible) {
      stillFor = 0
    } else if (transform !== previous) {
      stillFor = 0
      report(false)
    } else if (animation.playState !== 'finished') {
      stillFor += now - lastCheck
      if (stillFor >= 500) report(true)
    }
    previous = transform
    lastCheck = now
    wasVisible = visible
  }, 200)
  return () => { window.clearInterval(timer); animation.cancel() }
}
