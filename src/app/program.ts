import { keyOf } from '../core/keys.ts'
import { inProgram } from '../storage/desktop.ts'

/** Takes away what belongs to a page and not to a program: the menu with Back and Reload, the keys for it, and printing. */
export function asProgram(): void {
  if (!inProgram) return
  document.documentElement.dataset.program = ''
  addEventListener('contextmenu', (e: MouseEvent) => {
    // fields and marked texts keep theirs, for copy and paste
    if (!(e.target as Element).closest('input, textarea, [contenteditable]') && !String(getSelection())) e.preventDefault()
  })
  addEventListener('keydown', (e: KeyboardEvent) => {
    const key = keyOf(e).toLowerCase()
    if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && (key === 'r' || key === 'p')) || (e.altKey && /^Arrow(Left|Right)$/.test(e.key))) e.preventDefault()
  }, true)
}
