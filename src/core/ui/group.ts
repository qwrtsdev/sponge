import type { El } from './build.ts'
import { isAuto } from './auto.ts'
import { freeButton } from './free.ts'

/**
 * Groups, as in other design tools: a click picks the whole group, a double click goes into it. A group is a panel with "$grouped",
 * which the game ignores. With false it is a frame: what lies in it is picked by itself. Buttons, switches and auto layouts are groups by
 * nature.
 */
const CONTROLS = new Set(['button', 'toggle', 'dropdown', 'slider', 'edit_box'])
export const groupedOf = (el: El): boolean | null => { const v = el.chain.findLast((p) => typeof p.body.$grouped === 'boolean')?.body.$grouped; return typeof v === 'boolean' ? v : null }
/** Whether it was grouped by somebody, or came as one piece from the library. */
export const isGroup = (el: El): boolean => groupedOf(el) === true
export const isWhole = (el: El): boolean => groupedOf(el) ?? (CONTROLS.has(el.type) || isAuto(el) || freeButton(el) === el)

/** What a double click goes into. Pictures and texts of a button are opened at once instead. */
export const goesInto = (el: El): boolean => isGroup(el) || isAuto(el)

/** The groups around an element and itself, the outermost first. A frame ends the search. */
export function groupsOf(el: El): El[] {
  const out: El[] = []
  for (let at: El | null = el; at; at = at.parent) {
    if (at !== el && groupedOf(at) === false) break
    if (isWhole(at)) out.unshift(at)
  }
  return out
}
const above = (a: El, b: El | null | undefined): boolean => { for (let at = b?.parent; at; at = at.parent) if (at === a || at.id === a.id) return true; return false }

/** What a click on {@link el} means, while {@link chosen} is selected: the outermost group that nobody has gone into yet. */
export function pickOf(el: El, chosen: El | undefined): El {
  const groups = groupsOf(el)
  return groups[groups.findLastIndex((g) => above(g, chosen)) + 1] ?? el
}
/** One step into what is selected. */
export function stepInto(el: El, chosen: El): El {
  return groupsOf(el).find((g) => above(chosen, g)) ?? el
}
/** Whether a press on {@link el} belongs to the selected {@link c}, so that it can be dragged by everything in it. */
export const belongsTo = (el: El, c: El): boolean => c.id === el.id || (isWhole(c) ? groupsOf(el).some((g) => g.id === c.id) : above(c, el) && groupsOf(el).every((g) => above(g, c)))
/** The next thing around an element that can be picked. */
export const aroundOf = (el: El): El | null => groupsOf(el).findLast((g) => g !== el) ?? el.parent

/** Where something new goes while this is selected: into the frame of a group, or beside a group that has none. */
export function roomIn(el: El): El {
  if (!isGroup(el)) return el
  for (const todo = [...el.children]; todo.length; ) { const e = todo.shift()!; if (groupedOf(e) === false && e.visible && !e.offState) return e; todo.push(...e.children) }
  return el.parent ?? el
}
