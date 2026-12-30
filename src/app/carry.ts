type Press = Pick<PointerEvent, 'clientX' | 'clientY' | 'pointerId' | 'pointerType'>
/** A finger that stays this long lifts something. Shorter than the menu of the system for a long press. */
const HOLD = 350

/** Keeps a list from scrolling under a finger that has lifted something. It must listen before the finger comes, so it stands beside the list. */
export function steady(list: HTMLElement): () => void {
  const stay = (e: TouchEvent): void => { if (e.cancelable && document.body.classList.contains('carrying')) e.preventDefault() }
  list.addEventListener('touchmove', stay, { passive: false })
  return () => list.removeEventListener('touchmove', stay)
}

/**
 * Follows a press until it is let go. One that does not move is a click, and nothing of this is called. A finger scrolls, so it has to stay
 * for a moment first; {@link still} is for one that did and then moved nowhere. The end gets null when it was broken off, for example with
 * Escape.
 */
function pull(press: Press, begin: () => void, move: (at: PointerEvent) => void, end: (at: PointerEvent | null) => void, still?: () => void): void {
  const finger = press.pointerType === 'touch', way = (m: PointerEvent): number => Math.hypot(m.clientX - press.clientX, m.clientY - press.clientY)
  let pulled = false, moved = false
  const lift = (): void => {
    pulled = true
    document.body.classList.add('carrying')
    begin()
  }
  const wait = finger ? setTimeout(() => {
    navigator.vibrate?.(12)
    lift()
    move(press as PointerEvent)
  }, HOLD) : 0
  const go = (m: PointerEvent): void => {
    if (m.pointerId !== press.pointerId) return
    if (finger && !pulled) return void (way(m) > 8 && stop(m))
    if (way(m) >= 6) moved = true
    if (!pulled) {
      if (!moved) return
      lift()
    }
    move(m)
  }
  const quiet = (e: Event): void => { if (pulled) e.preventDefault(), e.stopPropagation() }
  const stop = (m: PointerEvent | KeyboardEvent): void => {
    if (m instanceof KeyboardEvent ? m.key !== 'Escape' : m.pointerId !== press.pointerId) return
    clearTimeout(wait)
    removeEventListener('pointermove', go)
    removeEventListener('pointerup', stop)
    removeEventListener('pointercancel', stop)
    removeEventListener('keydown', stop, true)
    removeEventListener('contextmenu', quiet, true)
    if (!pulled) return
    document.body.classList.remove('carrying')
    const done = m instanceof PointerEvent && m.type === 'pointerup' ? m : null
    end(moved ? done : null)
    if (done && !moved) still?.()
  }
  addEventListener('pointermove', go)
  addEventListener('pointerup', stop)
  addEventListener('pointercancel', stop)
  addEventListener('keydown', stop, true)
  if (finger) addEventListener('contextmenu', quiet, true)
}

/**
 * Something is dragged with the mouse or a finger and lies under it as a picture. This is not the dragging of the browser: in the program for Linux
 * the first press after that one goes nowhere.
 * {@link aim} shows where it would go and tells whether it can go there; null when it is over.
 */
export function carry(press: Press, look: () => HTMLElement, aim: (at: PointerEvent | null) => boolean, drop: (at: PointerEvent) => void, still?: () => void): void {
  let ghost: HTMLElement
  pull(press, () => {
    ghost = look()
    ghost.classList.add('carried')
    document.body.append(ghost)
  }, (m) => {
    ghost.style.translate = `${m.clientX}px ${m.clientY}px`
    ghost.classList.toggle('off', !aim(m))
  }, (m) => {
    ghost.remove()
    const fits = m && aim(m)
    aim(null)
    if (fits) drop(m)
  }, still)
}

/** One of a bar goes along it, and the others make room. {@link drop} gets the place where it was let go. */
export function slide(press: Press, mine: HTMLElement, drop: (to: number) => void): void {
  const bar = mine.parentElement!, all = [...bar.children] as HTMLElement[], from = all.indexOf(mine)
  let places: DOMRect[], began: number, now = press.clientX, x = 0, to = from, frame = 0
  const place = (): void => {
    const me = places[from]!, b = bar.getBoundingClientRect(), over = Math.min(0, now - b.left - 28) + Math.max(0, now - b.right + 28)
    // near an edge the bar scrolls along
    if (over) bar.scrollLeft += Math.max(-10, Math.min(10, over / 3))
    x = Math.max(places[0]!.left - me.left, Math.min(places.at(-1)!.right - me.right, now - press.clientX + bar.scrollLeft - began))
    const middle = (i: number): number => (places[i]!.left + places[i]!.right) / 2
    to = from
    while (to > 0 && me.left + x < middle(to - 1)) to--
    if (to === from) while (to < all.length - 1 && me.right + x > middle(to + 1)) to++
    const room = me.width + (places[1] ? places[1].left - places[0]!.right : 0)
    all.forEach((el, i) => (el.style.translate = `${i === from ? x : i > from && i <= to ? -room : i < from && i >= to ? room : 0}px`))
    frame = requestAnimationFrame(place)
  }
  pull(press, () => {
    places = all.map((el) => el.getBoundingClientRect())
    began = bar.scrollLeft
    bar.classList.add('sliding')
    mine.classList.add('held')
    frame = requestAnimationFrame(place)
  }, (m) => { now = m.clientX }, (m) => {
    cancelAnimationFrame(frame)
    if (m) place(), cancelAnimationFrame(frame)
    bar.classList.remove('sliding')
    mine.classList.remove('held')
    for (const el of all) el.style.translate = ''
    const me = places[from]!, slot = !m ? 0 : to > from ? places[to]!.right - me.right : places[to]!.left - me.left
    if (m) drop(to)
    // from the mouse into its place
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) mine.animate([{ translate: `${x - slot}px`, zIndex: 1 }, { translate: '0px', zIndex: 1 }], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  })
}
