export function cancelWheelAnimation(animation:Animation|null|undefined){try{animation?.cancel()}catch{/* A failed presentation cleanup must not break gameplay. */}}
const samples=new Set<()=>void>()
let sampleTimer:number|undefined
function watchAnimation(sample:()=>void){samples.add(sample);sampleTimer??=window.setInterval(()=>{for(const callback of samples)callback()},200);return()=>{samples.delete(sample);if(!samples.size&&sampleTimer!==undefined){window.clearInterval(sampleTimer);sampleTimer=undefined}}}
// Animation is presentation only: a blocked API falls back to the accepted landing.
export function seekWheelAnimation(element: SVGGElement, from: number, travel: number, duration: number, elapsed: number): Animation | null {
  let animation: Animation | undefined
  try {
    animation = element.animate([{ transform: 'rotate(' + from + 'deg)' }, { transform: 'rotate(' + (from + travel) + 'deg)' }], { duration, easing: 'cubic-bezier(0.15, 0.65, 0.25, 1)', fill: 'forwards' })
    animation.currentTime = Math.max(0, Math.min(elapsed, duration))
    return animation
  } catch {
    cancelWheelAnimation(animation)
    element.style?.setProperty('transform', 'rotate(' + (from + travel) + 'deg)')
    return null
  }
}

// Observe the rendered transform as well as API failures; browser names are not evidence of failure.
export function startWheelAnimation(element: SVGGElement, from: number, travel: number, duration: number, elapsed: number, report: (failed: boolean) => void): () => void {
  const animation = seekWheelAnimation(element, from, travel, duration, elapsed)
  if (!animation) { report(true); return () => {} }
  let previous = getComputedStyle(element).transform, stillFor = 0, lastCheck = performance.now()
  let wasVisible = document.visibilityState === 'visible',reported:boolean|undefined
  const changed=(failed:boolean)=>{if(reported!==failed){reported=failed;report(failed)}}
  const stop = watchAnimation(() => {
    if(animation.playState==='finished'){stop();return}
    const now = performance.now(), transform = getComputedStyle(element).transform
    const visible = document.visibilityState === 'visible'
    if (!visible || !wasVisible) {
      stillFor = 0
    } else if (transform !== previous) {
      stillFor = 0
      changed(false)
    } else {
      stillFor += now - lastCheck
      if (stillFor >= 500) changed(true)
    }
    previous = transform
    lastCheck = now
    wasVisible = visible
  })
  return () => { stop(); cancelWheelAnimation(animation) }
}
