import { inProgram } from '../storage/desktop.ts'

/** Also for the wiki, so this file asks for nothing that it would have to load first, such as the texts of the editor.
 *
 * Takes away what belongs to a page and not to a program: the menu with Back and Reload, the keys for it, and printing. */
export function asProgram(): void {
  if (!inProgram) return
  document.documentElement.dataset.program = ''
  addEventListener('contextmenu', (e: MouseEvent) => {
    // fields and marked texts keep theirs, for copy and paste
    if (!(e.target as Element).closest('input, textarea, [contenteditable]') && !String(getSelection())) e.preventDefault()
  })
  addEventListener('keydown', (e: KeyboardEvent) => {
    // the place of the key counts too, because a Thai keyboard has other letters there
    const letter = /^[rp]$/i.test(e.key) || (e.key > '~' && /^Key[RP]$/.test(e.code))
    if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && letter) || (e.altKey && /^Arrow(Left|Right)$/.test(e.key))) e.preventDefault()
  }, true)
}
