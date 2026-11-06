export function NewBadge({ visible }: { visible: boolean }) {
  return visible ? <i className="new-badge" aria-hidden="true" /> : null
}
