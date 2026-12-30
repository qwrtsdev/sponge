import { tr } from '../i18n/tr.ts'

/** All keys of the editor, for its settings and the wiki. */
export const KEYS: [string, [string, string][]][] = [
  ['Everywhere', [[tr('Save'), 'Ctrl S'], [tr('Find anything'), 'Ctrl K'], [tr('Search files'), 'Ctrl Shift F'], [tr('Settings'), 'Ctrl ,'], [tr('Undo'), 'Ctrl Z'], [tr('Redo'), 'Ctrl Shift Z'], [tr('Pan the view'), tr('H, or Space and drag')], [tr('Move a tab'), tr('Drag it, or Ctrl Shift ← →')], [tr('Zoom in, zoom out'), 'Ctrl + -'], [tr('Zoom to fit'), 'Ctrl 0']]],
  [tr('Code'), [[tr('Suggestions'), 'Ctrl Space'], [tr('Next mistake'), 'F8'], [tr('Go to what a name means'), tr('F12, Ctrl and click')], [tr('Find in the file'), 'Ctrl F']]],
  [tr('Menus'), [[tr('Add panel, text, picture, stack, button'), 'R T I S B'], [tr('To the front, to the back'), '] ['], [tr('One forward, one backward'), 'Ctrl ] ['], [tr('Move by one pixel, by ten'), tr('Arrows, Shift')], [tr('Select several: click, or draw a box'), 'Shift'], [tr('Edit picture'), tr('Double click, Enter')], [tr('Duplicate'), 'Ctrl D'], [tr('Rename'), 'F2'], [tr('Copy, cut, paste'), 'Ctrl C X V'], [tr('Delete'), 'Del'], [tr('Scroll a list while editing'), tr('Alt and scroll')], [tr('Lock, hide while editing'), 'L, Shift H'], [tr('Try it'), 'P']]],
  [tr('Drawing'), [[tr('Pencil, eraser, fill, pick color'), 'B E G I'], [tr('Line, rectangle, ellipse, lighten, text'), 'L U O D T'], [tr('Select, freely, by color, move'), 'M Q W V'], [tr('Brush size'), '[ ]'], [tr('Swap colors'), 'X'], [tr('Previous, next frame'), ', .'], [tr('Select all, nothing'), 'Ctrl A, Esc']]],
]

const SIGNS: Record<string, string> = { BracketLeft: '[', BracketRight: ']', Comma: ',', Period: '.', Equal: '=', Minus: '-' }
/** The last letter came from a keyboard with other letters, such as a Thai one. */
let foreign = false
/**
 * The key as on an English keyboard. With a Thai one, Ctrl Z arrives as "ผ" and Ctrl Shift Z as "(", and Caps Lock turns every letter
 * into a big one, although nobody held Shift.
 */
export function keyOf(e: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey'>): string {
  let k = e.key
  const letter = /^Key([A-Z])$/.exec(e.code ?? '')?.[1]
  if (k.length === 1) {
    if (letter && (/[a-z]/i.test(k) || k > '~')) foreign = k > '~'
    if (k > '~') k = letter ?? /^Digit(\d)$/.exec(e.code)?.[1] ?? SIGNS[e.code] ?? k
    else if (foreign && letter) k = letter
  }
  return /^[a-z]$/i.test(k) ? (e.shiftKey ? k.toUpperCase() : k.toLowerCase()) : k
}

/** How much closer Ctrl + and Ctrl - go, or null for another key. The plus stands above the equals sign, and nobody presses Shift for it. */
export function zoomBy(e: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'>): number | null {
  const k = keyOf(e)
  return !(e.ctrlKey || e.metaKey) || e.altKey ? null : k === '+' || k === '=' ? 1.25 : k === '-' || k === '_' ? 0.8 : null
}
