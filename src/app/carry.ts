/**
 * Follows a press until it is let go. One that does not move is a click, and nothing of this is called. The end gets null when it was
 * broken off, for example with Escape.
 */
function pull(press: { clientX: number; clientY: number }, begin: () => void, move: (at: PointerEvent) => void, end: (at: PointerEvent | null) => void): void {
  let pulled = false
  const go = (m: PointerEvent): void => {
    if (!pulled) {
      if (Math.hypot(m.clientX - press.clientX, m.clientY - press.clientY) < 6) return
      pulled = true
      document.body.classList.add('carrying')
      begin()
    }
    move(m)
  }
  const stop = (m: PointerEvent | KeyboardEvent): void => {
    if (m instanceof KeyboardEvent && m.key !== 'Escape') return
    removeEventListener('pointermove', go)
    removeEventListener('pointerup', stop)
    removeEventListener('pointercancel', stop)
    removeEventListener('keydown', stop, true)
    if (!pulled) return
    document.body.classList.remove('carrying')
    end(m instanceof PointerEvent && m.type === 'pointerup' ? m : null)
  }
  addEventListener('pointermove', go)
  addEventListener('pointerup', stop)
  addEventListener('pointercancel', stop)
  addEventListener('keydown', stop, true)
}

/**
 * Something is dragged with the mouse and lies under it as a picture. This is not the dragging of the browser: in the program for Linux
 * the first press after that one goes nowhere.
 * {@link aim} shows where it would go and tells whether it can go there; null when it is over.
 */
export function carry(press: { clientX: number; clientY: number }, look: () => HTMLElement, aim: (at: PointerEvent | null) => boolean, drop: (at: PointerEvent) => void): void {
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
  })
}

/** One of a bar goes along it with the mouse, and the others make room. {@link drop} gets the place where it was let go. */
export function slide(press: { clientX: number; clientY: number }, mine: HTMLElement, drop: (to: number) => void): void {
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
