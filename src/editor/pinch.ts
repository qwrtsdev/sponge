type Spot = { x: number; y: number }

/**
 * Two fingers on a touchpad. Chrome tells of them as a wheel with Ctrl, and everything that zooms listens to that. The others are
 * made to say the same: Safari has events of its own, and in the program for Linux the page hears nothing, so its window tells it,
 * see desktop/src/pinch.rs.
 */
export function hearTouchpad(): void {
  /** Whether something below the fingers has zoomed. A big step is told in small ones, because a big one is taken for the wheel of a mouse. */
  const turn = (by: number, x: number, y: number): boolean => {
    const all = -100 * Math.log(by), times = Math.ceil(Math.abs(all) / 15) || 1, el = document.elementFromPoint(x, y)
    let taken = false
    for (let i = 0; i < times; i++) taken = el?.dispatchEvent(new WheelEvent('wheel', { deltaY: all / times, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true })) === false
    return taken
  }
  document.addEventListener('sponge:pinch', (e) => turn(...(e as CustomEvent<[number, number, number]>).detail))
  // an iPad has them for fingers on the glass too, see onPinch
  if (navigator.maxTouchPoints) return
  let last = 1
  const heard = (e: Event): void => {
    const { scale, clientX, clientY } = e as Event & { scale: number; clientX: number; clientY: number }
    if (e.type === 'gesturestart') last = scale
    if (turn(scale / last, clientX, clientY)) e.preventDefault()
    last = scale
  }
  for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, heard, { passive: false })
}

/**
 * A short tap with two fingers takes the last step back, with three it does it again, as in the drawing apps of tablets.
 */
const TAP = 280, STILL = 12

/** Two fingers zoom and move the view. What the first finger had begun is cancelled, and nothing else hears of the fingers until all are up. */
export function onPinch(host: HTMLElement, cancel: () => void, by: (factor: number, at: Spot, dx: number, dy: number) => void): () => void {
  const fingers = new Map<number, Spot>(), names = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const
  let pinching = false, most = 0, since = 0, moved = 0
  const middle = () => {
    const [a, b] = [...fingers.values()] as [Spot, Spot]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
  }
  const heard = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return
    const r = host.getBoundingClientRect(), spot = { x: e.clientX - r.left, y: e.clientY - r.top }
    if (e.type === 'pointerdown') {
      if (!fingers.size) [most, since, moved] = [0, e.timeStamp, 0]
      fingers.set(e.pointerId, spot)
      most = Math.max(most, fingers.size)
      if (fingers.size === 2) {
        pinching = true
        cancel()
      }
    } else if (e.type === 'pointermove') {
      const was = fingers.get(e.pointerId)
      if (was) moved += Math.hypot(spot.x - was.x, spot.y - was.y)
      if (pinching && fingers.size === 2 && fingers.has(e.pointerId)) {
        const old = middle()
        fingers.set(e.pointerId, spot)
        const now = middle()
        by(now.far / old.far, now, now.x - old.x, now.y - old.y)
      } else if (fingers.has(e.pointerId)) fingers.set(e.pointerId, spot)
    } else fingers.delete(e.pointerId)
    if (pinching) e.stopImmediatePropagation()
    if (!fingers.size) {
      if (pinching && e.type === 'pointerup' && e.timeStamp - since < TAP && moved < STILL * most) document.dispatchEvent(new CustomEvent(most === 2 ? 'sponge:back' : 'sponge:again'))
      pinching = false
    }
  }
  for (const n of names) host.addEventListener(n, heard, true)
  return () => names.forEach((n) => host.removeEventListener(n, heard, true))
}
