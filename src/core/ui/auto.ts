import { tr } from '../../i18n/tr.ts'
import { nodeAt, parse, set, type Json, type JsonObject, type Path } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import type { El } from './build.ts'
import { entryOf, freeName, isState, targetOf, type Edits } from './edit.ts'
import { isObject, splitKey } from './library.ts'
import type { Box } from './layout.ts'

/**
 * Auto layout: a stack that keeps its elements apart. The game's stacks know no gap and no padding, so both are empty panels between
 * and around the elements. What was chosen stands in variables of the stack, which the game does not mind, and everything else
 * follows from them after each change: see {@link tidyStacks}.
 */
export interface Auto {
  direction: 'vertical' | 'horizontal'
  gap: number
  padding: number
  align: 'start' | 'middle' | 'end'
}

export const SPACE = /^(gap|pad)_\d+$/
const ANCHOR = { vertical: { start: 'top_left', middle: 'top_middle', end: 'top_right' }, horizontal: { start: 'top_left', middle: 'left_middle', end: 'bottom_left' } } as const
const number = (v: Json | undefined): number => (typeof v === 'number' && v > 0 ? Math.round(v) : 0)

export const autoOf = (body: Json | undefined): Auto | null => !isObject(body) || typeof body.$gap !== 'number' ? null
  : { direction: body.orientation === 'horizontal' ? 'horizontal' : 'vertical', gap: number(body.$gap), padding: number(body.$padding), align: body.$align === 'start' || body.$align === 'end' ? body.$align : 'middle' }
/** Whether an element is one, or written as one. */
export const isAuto = (el: El | null): boolean => !!el && el.type === 'stack_panel' && el.chain.some((p) => typeof p.body.$gap === 'number')
export const autoBody = (a: Auto): JsonObject => ({ orientation: a.direction, use_child_anchors: true, $gap: a.gap, $padding: a.padding, $align: a.align })

/** How everything in such a stack has to be written. */
function tidy(body: JsonObject): JsonObject {
  const a = autoOf(body)!, across = a.direction === 'vertical' ? 0 : 1, items = (body.controls as Json[]).filter((c) => isObject(c) && !SPACE.test(splitKey(Object.keys(c)[0] ?? '').name)) as JsonObject[]
  const space = (name: string, n: number): JsonObject => ({ [name]: { type: 'panel', size: a.direction === 'vertical' ? [0, n] : [n, 0] } })
  const controls: JsonObject[] = []
  if (a.padding && items.length) controls.push(space('pad_1', a.padding))
  items.forEach((c, i) => {
    if (i && a.gap) controls.push(space(`gap_${i}`, a.gap))
    const [key, was] = Object.entries(c)[0]!, old = isObject(was) ? was : {}, item: JsonObject = { ...old, anchor_from: ANCHOR[a.direction][a.align], anchor_to: ANCHOR[a.direction][a.align] }
    // away from the edge it stands at
    const by = a.align === 'start' ? a.padding : a.align === 'end' ? -a.padding : 0
    if (by) item.offset = across ? [0, by] : [by, 0]
    else delete item.offset
    // as wide as the stack means as wide as the room in it
    if (Array.isArray(old.size) && /^100%( - \d+px)?$/.test(String(old.size[across]))) item.size = old.size.map((s, n) => (n === across ? (a.padding ? `100% - ${2 * a.padding}px` : '100%') : s))
    controls.push({ [key]: item })
  })
  if (a.padding && items.length) controls.push(space('pad_2', a.padding))
  // a side that follows its content goes on doing so, a fixed one stays
  const size = Array.isArray(body.size) ? body.size : ['100%c', '100%c'], follows = (n: number): boolean => /%c/.test(String(size[n]))
  const out = [0, 1].map((n) => (!follows(n) ? size[n]! : n === across ? `100%cm${a.padding ? ` + ${2 * a.padding}px` : ''}` : '100%c'))
  return { ...body, use_child_anchors: true, size: out, controls }
}

/** Puts gaps, padding and alignment of all such stacks in a file right, whatever was added, taken away or sorted. */
export function tidyStacks(text: string): string {
  // ponytail: reads the file again after every stack it changes. Fine for the few there are in a file
  for (let round = 0; round < 200 && text.includes('"$gap"'); round++) {
    const root = parse(text).value, found = root === undefined ? null : wrong(root, [])
    if (!found) break
    for (const k of ['use_child_anchors', 'size', 'controls']) if (JSON.stringify(found.now[k]) !== JSON.stringify(found.body[k])) text = set(text, [...found.path, k], found.now[k]!)
  }
  return text
}
function wrong(v: Json, path: Path): { path: Path; body: JsonObject; now: JsonObject } | null {
  if (Array.isArray(v)) {
    for (const [i, x] of v.entries()) { const f = wrong(x, [...path, i]); if (f) return f }
    return null
  }
  if (!isObject(v)) return null
  if (v.type === 'stack_panel' && autoOf(v) && Array.isArray(v.controls)) {
    const now = tidy(v)
    if (JSON.stringify([now.use_child_anchors, now.size, now.controls]) !== JSON.stringify([v.use_child_anchors, v.size, v.controls])) return { path, body: v, now }
  }
  for (const k in v) { const f = wrong(v[k]!, [...path, k]); if (f) return f }
  return null
}

/** Elements of one list of the pack, with their place in it. Null: they are not in one list, or belong to the game. */
export function neighbors(pack: Pack, els: readonly El[], boxOf: (el: El) => Box | undefined) {
  const parent = els[0]?.parent, outer = parent && boxOf(parent), found = els.map((el) => ({ el, box: boxOf(el)!, at: targetOf(pack, el) }))
  if (!parent || !outer || found.some(({ el, box, at }) => !box || !at || at.borrowed || !entryOf(at.path) || el.parent !== parent)) return null
  const file = found[0]!.at!.file, list = entryOf(found[0]!.at!.path)!.slice(0, -1)
  if (found.some(({ at }) => at!.file !== file || JSON.stringify(entryOf(at!.path)!.slice(0, -1)) !== JSON.stringify(list))) return null
  const root = parse(pack.text(file)!).value as Json, all = found.map(({ el, box, at }) => {
    const was = path(root, at!.path)
    return { el, box, key: String(at!.path.at(-1)), index: Number(entryOf(at!.path)!.at(-1)), body: { ...(isObject(was) ? was : {}) } as JsonObject }
  }).sort((a, b) => a.index - b.index)
  return { parent, outer, file, list, array: path(root, list) as Json[], all }
}
/**
 * A button finds its states by name, so a box around one takes over the name. With others in one box, they would only be there at times.
 * Null: there is no state among them.
 */
export function asState(all: { el: El; key: string }[]): string | null {
  const state = all.find(({ el }) => isState(el))
  if (!state) return null
  const { name, base } = splitKey(state.key)
  if (all.length > 1) throw new Error(tr('"{0}" is a state of "{1}" and only shown at times, so it cannot be in one box with others', name, state.el.parent!.name))
  state.key = `${name}_inside${base === null ? '' : `@${base}`}`
  return name
}
/** Parts of what was around it mean something else in another box, so such a size becomes what is seen. */
export function measured(body: JsonObject, el: El, box: Box): JsonObject {
  const size = body.size ?? el.props.size
  return Array.isArray(size) && size.some((s) => /%(?![cxys])|fill/.test(String(s))) ? { ...body, size: size.map((s, i) => (/%(?![cxys])|fill/.test(String(s)) ? Math.round(i ? box.h : box.w) : s)) } : body
}
/** The same element at the same place on the screen, in a box that begins at {@link from}. */
export const loose = (body: JsonObject, el: El, box: Box, from: { x: number; y: number }): JsonObject => ({ ...measured(body, el, box), anchor_from: 'top_left', anchor_to: 'top_left', offset: [Math.round(box.x - from.x), Math.round(box.y - from.y)] })

/**
 * Puts elements that stand beside each other into a new stack, in the order they are seen, as far apart as they are now.
 * Null: they are not in one list of the pack.
 */
export function stackThem(pack: Pack, els: readonly El[], boxOf: (el: El) => Box | undefined, name: string): { edits: Edits; id: string } | null {
  const found = neighbors(pack, els, boxOf)
  if (!found) return null
  const { parent, outer, file, list, array, all } = found
  name = asState(all) ?? name
  const middle = (b: Box, n: 0 | 1): number => (n ? b.y + b.h / 2 : b.x + b.w / 2), range = (f: (b: Box) => number): number => Math.max(...all.map(({ box }) => f(box))) - Math.min(...all.map(({ box }) => f(box)))
  const vertical = els.length > 1 && range((b) => middle(b, 1)) >= range((b) => middle(b, 0)), n = vertical ? 1 : 0, across = vertical ? 0 : 1
  const start = (b: Box, k: number): number => (k ? b.y : b.x), long = (b: Box, k: number): number => (k ? b.h : b.w)
  all.sort((a, b) => start(a.box, n) - start(b.box, n))
  const gaps = all.slice(1).map(({ box }, i) => start(box, n) - start(all[i]!.box, n) - long(all[i]!.box, n)).sort((a, b) => a - b)
  const same = (f: (b: Box) => number): boolean => range(f) < 1.5
  const align = same((b) => middle(b, across)) ? 'middle' : same((b) => start(b, across) + long(b, across)) ? 'end' : 'start'
  const text = pack.text(file)!, controls = all.map(({ key, el, box, body }) => ({ [key]: measured(body, el, box) }))
  const x = Math.min(...all.map(({ box }) => box.x)), y = Math.min(...all.map(({ box }) => box.y)), gone = new Set(all.map((a) => a.index)), last = Math.max(...gone)
  const stack: JsonObject = { type: 'stack_panel', ...autoBody({ direction: vertical ? 'vertical' : 'horizontal', gap: gaps.length ? Math.max(0, Math.round(gaps[Math.floor((gaps.length - 1) / 2)]!)) : 4, padding: 0, align }), size: ['100%c', '100%c'], anchor_from: 'top_left', anchor_to: 'top_left', offset: [Math.round(x - outer.x), Math.round(y - outer.y)], controls }
  // in a stack, its order is the place
  if (parent.type === 'stack_panel') for (const k of ['anchor_from', 'anchor_to', 'offset']) delete stack[k]
  const next = array.flatMap((c, i) => [...(gone.has(i) ? [] : [c]), ...(i === last ? [{ [name]: stack }] : [])])
  return { edits: new Map([[file, tidyStacks(set(text, list, next))]]), id: `${parent.id}/${name}` }
}
const path = (v: Json | undefined, at: Path): Json | undefined => at.reduce<Json | undefined>((x, s) => (Array.isArray(x) ? x[s as number] : isObject(x) ? x[s] : undefined), v)

const lineOf = (el: El): El[] => { const out: El[] = []; for (let at: El | null = el; at; at = at.parent) out.unshift(at); return out }
/** Covers everything around it, so it is a background and not one of the elements. */
const covers = (b: Box, outer: Box): boolean => b.w >= outer.w * 0.9 && b.h >= outer.h * 0.9
/**
 * Auto layout for whatever is selected. Elements from different boxes are arranged by the boxes that stand beside each other, a box by
 * what is in it, and a stack that is there already only gets its settings.
 */
export function autoLayout(pack: Pack, els: readonly El[], boxOf: (el: El) => Box | undefined, shown: (el: El) => boolean): { edits: Edits; id: string } | null {
  const ways = els.map(lineOf), depth = ways[0]!.findIndex((x, i) => ways.some((w) => w[i] !== x)), common = els.length === 1 ? null : ways[0]![(depth < 0 ? Math.min(...ways.map((w) => w.length)) : depth) - 1]!
  // one of them is around the others
  const one = common && els.includes(common) ? common : els.length === 1 ? els[0]! : null
  const convert = (el: El): { edits: Edits; id: string } | null => { const t = targetOf(pack, el); return t && !t.borrowed ? { edits: setAuto(pack, el, isAuto(el) ? {} : { gap: 0 }), id: el.id } : null }
  if (one?.type === 'stack_panel') return convert(one)
  let all = one ? one.children.filter((c) => { const b = boxOf(c), t = targetOf(pack, c); return b && t && !t.borrowed && shown(c) && !covers(b, boxOf(one)!) }) : [...new Set(ways.map((w) => w[ways[0]!.indexOf(common!) + 1]!))]
  if (one && (!all.length || /^(button|toggle|label|image)$/.test(one.type))) all = [one]
  const parent = all[0]!.parent
  if (parent?.type === 'stack_panel' && all.length > 1) return convert(parent)
  return stackThem(pack, all, boxOf, freeName(new Set((parent?.children ?? []).map((c) => c.name)), 'stack'))
}

/** Other settings for a stack that is written in the pack. */
export function setAuto(pack: Pack, el: El, change: Partial<Auto>): Edits {
  const t = targetOf(pack, el)!, old = path(pack.json(t.file), t.path) as JsonObject, now = autoBody({ ...(autoOf(old) ?? { direction: old.orientation === 'horizontal' ? 'horizontal' : 'vertical', gap: 0, padding: 0, align: 'start' }), ...change })
  let text = pack.text(t.file)!
  for (const [k, v] of Object.entries(now)) text = set(text, [...t.path, k], v)
  if (!nodeAt(parse(text).root, [...t.path, 'type'])) text = set(text, [...t.path, 'type'], 'stack_panel')
  return new Map([[t.file, tidyStacks(text)]])
}

/** Two elements of one list take each other's place in it. */
export function swapEntries(pack: Pack, a: El, b: El): Edits {
  const [p, q] = [a, b].map((e) => targetOf(pack, e)), at = p && entryOf(p.path), to = q && entryOf(q.path)
  if (!p || !q || p.borrowed || q.borrowed || p.file !== q.file || !at || !to) throw new Error(tr('The game decides about this place. Elements that you add yourself can be moved'))
  const text = pack.text(p.file)!, root = parse(text).value
  return new Map([[p.file, set(set(text, at, path(root, to)!), to, path(root, at)!)]])
}
