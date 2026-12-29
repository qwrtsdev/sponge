/**
 * Something is dragged with the mouse and lies under it as a picture. A press that does not move is a click. This is not the dragging
 * of the browser: in the program for Linux the first press after that one goes nowhere.
 * {@link aim} shows where it would go and tells whether it can go there; null when it is over.
 */
export function carry(press: { clientX: number; clientY: number }, look: () => HTMLElement, aim: (at: PointerEvent | null) => boolean, drop: (at: PointerEvent) => void): void {
  let ghost: HTMLElement | null = null
  const move = (m: PointerEvent): void => {
    if (!ghost) {
      if (Math.hypot(m.clientX - press.clientX, m.clientY - press.clientY) < 6) return
      ghost = look()
      ghost.classList.add('carried')
      document.body.append(ghost)
      document.body.classList.add('carrying')
    }
    ghost.style.translate = `${m.clientX}px ${m.clientY}px`
    ghost.classList.toggle('off', !aim(m))
  }
  const end = (m: PointerEvent | KeyboardEvent): void => {
    if (m instanceof KeyboardEvent && m.key !== 'Escape') return
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', end)
    removeEventListener('pointercancel', end)
    removeEventListener('keydown', end, true)
    if (!ghost) return
    ghost.remove()
    document.body.classList.remove('carrying')
    const fits = m instanceof PointerEvent && m.type === 'pointerup' && aim(m)
    aim(null)
    if (fits) drop(m)
  }
  addEventListener('pointermove', move)
  addEventListener('pointerup', end)
  addEventListener('pointercancel', end)
  addEventListener('keydown', end, true)
}
