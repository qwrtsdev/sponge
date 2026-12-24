type Spot = { x: number; y: number }

/** Two fingers zoom and move the view. What the first finger had begun is cancelled, and nothing else hears of the fingers until all are up. */
export function onPinch(host: HTMLElement, cancel: () => void, by: (factor: number, at: Spot, dx: number, dy: number) => void): () => void {
  const fingers = new Map<number, Spot>(), names = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const
  let pinching = false
  const middle = () => {
    const [a, b] = [...fingers.values()] as [Spot, Spot]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
  }
  const heard = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return
    const r = host.getBoundingClientRect(), spot = { x: e.clientX - r.left, y: e.clientY - r.top }
    if (e.type === 'pointerdown') {
      fingers.set(e.pointerId, spot)
      if (fingers.size === 2) {
        pinching = true
        cancel()
      }
    } else if (e.type === 'pointermove') {
      if (pinching && fingers.size === 2 && fingers.has(e.pointerId)) {
        const old = middle()
        fingers.set(e.pointerId, spot)
        const now = middle()
        by(now.far / old.far, now, now.x - old.x, now.y - old.y)
      } else if (fingers.has(e.pointerId)) fingers.set(e.pointerId, spot)
    } else fingers.delete(e.pointerId)
    if (pinching) e.stopImmediatePropagation()
    if (!fingers.size) pinching = false
  }
  for (const n of names) host.addEventListener(n, heard, true)
  return () => names.forEach((n) => host.removeEventListener(n, heard, true))
}
