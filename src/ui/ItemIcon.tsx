export function ItemIcon({ color, wheel = false }: { color: string; wheel?: boolean }) {
  return <svg className="item-icon" viewBox="0 0 100 100" aria-hidden="true" style={{ color }}>
    {wheel ? <><circle cx="50" cy="50" r="40" /><path d="M50 10V90M10 50H90" /><circle cx="50" cy="50" r="9" /></> : <path d="M10 40 Q50 2 90 40 L50 84 Z" />}
  </svg>
}
