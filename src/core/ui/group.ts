import type { El } from './build.ts'
import { isAuto } from './auto.ts'
import { freeButton } from './free.ts'

/**
 * Groups, as in other design tools: a click picks the whole group, a double click goes into it. A group is a panel with "$grouped",
 * which the game ignores. With false it is a frame: what lies in it is picked by itself. Buttons, switches and auto layouts are groups by
 * nature, and so is the window of a menu: its background, bar and title are nothing by themselves, and all menus share them. What stands in
 * the window is picked by itself.
 */
const CONTROLS = new Set(['button', 'toggle', 'dropdown', 'slider', 'edit_box'])
const written = (el: El): boolean | null => { const v = el.chain.findLast((p) => typeof p.body.$grouped === 'boolean')?.body.$grouped; return typeof v === 'boolean' ? v : null }
/** "$mark" says for which title it is, and "$body" what stands in it, see templates/menus.ts. */
export const isWindow = (el: El): boolean => el.chain.some((p) => typeof p.body.$mark === 'string' && typeof p.body.$body === 'string')
export const groupedOf = (el: El): boolean | null => written(el) ?? (isWindow(el) ? true : String(el.where?.path.at(-1) ?? '').endsWith('@$body') ? false : null)
/** Whether it was grouped by somebody, or came as one piece from the library. Only these can be taken apart. */
export const isGroup = (el: El): boolean => written(el) === true
export const isWhole = (el: El): boolean => groupedOf(el) ?? (CONTROLS.has(el.type) || isAuto(el) || freeButton(el) === el)

/** Buttons, switches and the like are one thing for the game. They are whole without being a group. */
export const isControl = (el: El): boolean => CONTROLS.has(el.type) && !isGroup(el)

/** What a double click goes into. Pictures and texts of a button are opened at once instead. */
export const goesInto = (el: El): boolean => isGroup(el) || isWindow(el) || isAuto(el)

/** Whether somebody put it into this window, and it is not a part of the one that all menus have. */
function isPutInto(window: El, el: El): boolean {
  const [a, b] = [window.where, el.where]
  return !!a && !!b && a.file === b.file && a.path.every((k, i) => b.path[i] === k)
}
/** The groups around an element and itself, the outermost first. A frame ends the search. */
export function groupsOf(el: El): El[] {
  const out: El[] = []
  let below = el
  for (let at: El | null = el; at; below = at, at = at.parent) {
    if (at !== el && (groupedOf(at) === false || (isWindow(at) && isPutInto(at, below)))) break
    if (isWhole(at)) out.unshift(at)
  }
  return out
}
const above = (a: El, b: El | null | undefined): boolean => { for (let at = b?.parent; at; at = at.parent) if (at === a || at.id === a.id) return true; return false }

/** What a click on {@link el} means, while {@link chosen} is selected: the outermost group that nobody has gone into yet. */
export function pickOf(el: El, chosen: El | undefined): El {
  // what stands in the frame of a group is not in the group, so nobody has gone into it with that
  const groups = groupsOf(el), into = chosen ? groupsOf(chosen).filter((g) => g.id !== chosen.id) : []
  return groups[groups.findLastIndex((g) => into.some((x) => x.id === g.id)) + 1] ?? el
}
/** One step into what is selected. */
export function stepInto(el: El, chosen: El): El {
  return groupsOf(el).find((g) => above(chosen, g)) ?? el
}
/** Whether a press on {@link el} belongs to the selected {@link c}, so that it can be dragged by everything in it. */
export const belongsTo = (el: El, c: El): boolean => c.id === el.id || (isWhole(c) ? groupsOf(el).some((g) => g.id === c.id) : above(c, el) && groupsOf(el).every((g) => above(g, c)))
/** The next thing around an element that can be picked. */
export function aroundOf(el: El): El | null {
  const group = groupsOf(el).findLast((g) => g !== el), up = el.parent
  if (group || !up || groupedOf(up) !== false) return group ?? up
  // the frame that things stand in is nothing to see, and taking it away would take all of them
  for (let at = up.parent; at; at = at.parent) if (isWhole(at)) return at
  return up
}

/** Where something new goes while this is selected: into the frame of a group, or beside a group that has none. */
export function roomIn(el: El): El {
  if (!isGroup(el) && !isWindow(el)) return el
  for (const todo = [...el.children]; todo.length; ) { const e = todo.shift()!; if (groupedOf(e) === false && e.visible && !e.offState) return e; todo.push(...e.children) }
  return el.parent ?? el
}
