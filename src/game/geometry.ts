export const normalize = (degrees: number) => ((degrees % 360) + 360) % 360
export const landedIndex = (angle: number, count: number) => Math.floor(normalize(-angle) / (360 / count)) % count
export function travelToSlot(from: number, index: number, count: number, turns: number) {
  const to = normalize(-(index + 0.5) * 360 / count)
  return { from, to, travel: turns * 360 + normalize(to - from) }
}
export const initialAngle = (count: number) => normalize(-180 / count)
export function travelToAngle(from: number, pointerAngle: number, turns: number) {
  const target = normalize(-pointerAngle)
  const travel = turns * 360 + normalize(target - from)
  return { from, travel, to: normalize(from + travel) }
}
export function point(degrees: number, radius: number) {
  const radians = (degrees - 90) * Math.PI / 180
  return { x: 150 + radius * Math.cos(radians), y: 150 + radius * Math.sin(radians) }
}
export function wedge(index: number, count: number) {
  const start = point(index * 360 / count, 140)
  const end = point((index + 1) * 360 / count, 140)
  return `M150 150 L${start.x} ${start.y} A140 140 0 ${360 / count > 180 ? 1 : 0} 1 ${end.x} ${end.y} Z`
}
