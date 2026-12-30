import { tr } from '../../i18n/tr.ts'
import type { Pack } from '../pack/pack.ts'
import type { El } from './build.ts'
import { ownValue, placeOfEl, setProps, type Edits } from './edit.ts'
import { layerOf, type Box } from './layout.ts'
import type { Library } from './library.ts'
import { drawList } from './paint.ts'
import type { Screen } from './screen.ts'

/*
 * What lies in front of what. The game adds the layer of an element to that of everything around it, and what comes later in the file
 * wins between equal ones. So an element with a low number can still cover another one with something inside it. Only "layer" is
 * changed here, never the place of an element in the file.
 */

/** Where the selected ones go: past everything beside them, past one, or right before or behind another one. */
export type Way = 'front' | 'back' | 'forward' | 'backward' | { side: 'front' | 'behind'; of: El }
/** Two parts that do not belong together and changed sides. */
export interface Crossed {
  over: string
  under: string
}

/** In stacks and grids the order in the file is the place on the screen. */
export const isPlaced = (parent: El): boolean => parent.type === 'stack_panel' || parent.type === 'grid'
/** The children as a list of layers shows them, the one in front first. */
export const frontFirst = (parent: El): El[] => (isPlaced(parent) ? parent.children : parent.children.map((el, i) => ({ el, i, layer: layerOf(el) })).sort((a, b) => b.layer - a.layer || b.i - a.i).map((c) => c.el))

const DRAWN = new Set(['image', 'label', 'custom']), seen = (el: El): boolean => el.visible && !el.offState
/** Elements that are written at the same place have the same layer, always. */
const placeKey = (el: El): string => { const w = placeOfEl(el); return w ? `${w.file}/${w.path.join('/')}` : el.id }

interface Sheet { el: El; at: number; low: number; high: number }
/** The lowest and highest layer of all that is drawn in an element, counted from its parent. */
function sheetOf(el: El, at: number): Sheet {
  let low = Infinity, high = -Infinity
  const visit = (e: El, layer: number): void => {
    if (DRAWN.has(e.type)) low = Math.min(low, layer), high = Math.max(high, layer)
    for (const c of e.children) visit(c, layer + layerOf(c))
  }
  visit(el, layerOf(el))
  return low > high ? { el, at, low: layerOf(el), high: layerOf(el) } : { el, at, low, high }
}

/**
 * New layers for {@link els}, which stand beside each other. Everything inside them ends up on the wanted side of everything inside the
 * others. What is in front goes up if there is no number left between, and nothing goes behind the box around it. No edits: it is so already.
 */
export function relayer(pack: Pack, library: Library, screen: Screen, els: readonly El[], way: Way): { edits: Edits; crossed: Crossed | null } {
  const nothing = { edits: new Map(), crossed: null }, parent = els.at(-1)?.parent
  if (!parent) return nothing
  const chosen = els.filter((e) => e.parent === parent), keys = new Set(chosen.map(placeKey))
  if (typeof way === 'object' && !chosen.includes(way.of) && keys.has(placeKey(way.of))) throw new Error(tr('Both come from the same template, so they have the same layer'))
  // back to front
  const all = parent.children.map(sheetOf).sort((a, b) => layerOf(a.el) - layerOf(b.el) || a.at - b.at)
  const block = all.filter((s) => chosen.includes(s.el)), rest = all.filter((s) => !keys.has(placeKey(s.el)))
  const isBefore = (a: Sheet, b: Sheet): boolean => all.indexOf(a) < all.indexOf(b)
  let at: number
  if (typeof way === 'object') {
    at = rest.findIndex((s) => s.el === way.of)
    if (at < 0) return nothing
    if (way.side === 'front') at++
  } else if (way === 'front' || way === 'back') at = way === 'front' ? rest.length : 0
  else {
    // hidden ones are passed too, or a step would change nothing that can be seen
    const next = way === 'forward' ? rest.find((s) => seen(s.el) && isBefore(block.at(-1)!, s)) : rest.findLast((s) => seen(s.el) && isBefore(s, block[0]!))
    if (!next) return nothing
    at = rest.indexOf(next) + (way === 'forward' ? 1 : 0)
  }
  const behind = rest.slice(0, at), front = rest.slice(at)
  // with the same number, the later one in the file is in front
  const above = (back: Sheet, fore: Sheet): number => back.high + (back.at < fore.at ? 0 : 1) - fore.low
  const need = Math.max(-Infinity, ...block.flatMap((m) => behind.map((n) => above(n, m)))), room = Math.min(Infinity, ...block.flatMap((m) => front.map((n) => -above(m, n))))
  // what nobody sees now is no reason to change numbers at the very front or back
  if ((need <= 0 && room >= 0) || (way === 'front' && !behind.some((n) => seen(n.el))) || (way === 'back' && !front.some((n) => seen(n.el)))) return nothing
  let by = need > room ? need : Math.min(Math.max(0, need), room)
  if (by === -Infinity || by < 0) by = Math.max(by, Math.min(0, -Math.min(...block.map((m) => m.low))))
  const push = Math.max(0, by - room), more = new Map<string, number>(), edits: Edits = new Map()
  for (const [some, n] of [[block, by], [front, push]] as const) for (const { el } of n ? some : []) {
    if (more.has(placeKey(el))) continue
    const own = ownValue(pack, el, 'layer')
    if (typeof own === 'string' && own.startsWith('$')) throw new Error(tr('The layer of "{0}" comes from {1}. Change it where that is set', el.name, own))
    more.set(placeKey(el), n)
    setProps(pack, library, el, { layer: layerOf(el) + n }, edits)
  }
  return { edits, crossed: crossing(screen, parent, keys, more) }
}

/** The first two drawn things that overlap and changed sides, although nobody asked for it: one of them stands somewhere else. */
function crossing(screen: Screen, parent: El, moved: ReadonlySet<string>, more: ReadonlyMap<string, number>): Crossed | null {
  if (!screen.root || !more.size) return null
  const order = new Map<El, number>(), number = (el: El): void => { order.set(el, order.size); el.children.forEach(number) }
  number(screen.root)
  const things = drawList(screen.root, screen.layout).filter((i) => i.el.props.alpha !== 0).map(({ el, box }) => {
    let by = 0, within: El | null = null
    for (let e: El | null = el; e; e = e.parent) {
      by += more.get(placeKey(e)) ?? 0
      if (e.parent === parent) within = e
    }
    return { el, box: visiblePart(box), was: box.layer, now: box.layer + by, by, within, at: order.get(el)! }
  })
  for (const a of things) if (a.by) for (const b of things) {
    if (a.by === b.by || (a.within && b.within && moved.has(placeKey(a.within)) !== moved.has(placeKey(b.within)))) continue
    const over = (la: number, lb: number): boolean => la > lb || (la === lb && a.at > b.at), now = over(a.now, b.now)
    if (over(a.was, b.was) === now || !overlap(a.box, b.box)) continue
    const [x, y] = apart(a.el, b.el)
    return now ? { over: x, under: y } : { over: y, under: x }
  }
  return null
}
type Area = Pick<Box, 'x' | 'y' | 'w' | 'h'>
const common = (a: Area, b: Area): Area => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y); return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y } }
const visiblePart = (b: Box): Area => (b.clip ? common(b, b.clip) : b)
const overlap = (a: Area, b: Area): boolean => { const c = common(a, b); return c.w >= 1 && c.h >= 1 }
/** What both are called where their ways part, because the name of a picture deep inside says little. */
function apart(a: El, b: El): [string, string] {
  const way = (el: El): El[] => { const out: El[] = []; for (let e: El | null = el; e; e = e.parent) out.unshift(e); return out }
  const x = way(a), y = way(b), i = x.findIndex((e, n) => e !== y[n])
  return [(x[i] ?? a).name, (y[i] ?? b).name]
}
