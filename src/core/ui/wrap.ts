import { tr } from '../../i18n/tr.ts'
import { nodeAt, parse, set, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { asState, loose, measured, neighbors, SPACE, tidyStacks } from './auto.ts'
import type { El } from './build.ts'
import { entryOf, freeName, isState, listTarget, mayLeave, namesIn, targetOf, type Edits } from './edit.ts'
import { isObject, splitKey, type Library } from './library.ts'
import type { Box } from './layout.ts'

/** "reveal" is a window that opens to the right when the menu does, so that what is in it appears from the left. */
export type Around = 'group' | 'panel' | 'scroll' | 'button' | 'reveal'
type BoxOf = (el: El) => Box | undefined

/** Whether what is written here also stands in a box of another size, or in one that is hidden now, so that nobody knows. */
function differs(parent: El, child: El, outer: Box, boxOf: BoxOf): boolean {
  const same = (a: El): boolean => !!a.where && a.where.file === child.where?.file && a.where.path.join('/') === child.where.path.join('/')
  let top = parent
  while (top.parent) top = top.parent
  const visit = (e: El): boolean => {
    const box = e !== parent && e.children.some(same) ? boxOf(e) : outer
    return !box || Math.abs(box.w - outer.w) > 0.5 || Math.abs(box.h - outer.h) > 0.5 || e.children.some(visit)
  }
  return visit(top)
}

/** Puts something around elements that stand beside each other. They stay where they are seen. */
export function wrapThem(pack: Pack, library: Library, els: readonly El[], boxOf: BoxOf, around: Around): { edits: Edits; id: string } {
  const found = neighbors(pack, els, boxOf)
  if (!found) throw new Error(tr('Only for elements of your pack that have the same parent'))
  const { parent, outer, all, file, list, array } = found, name = asState(all) ?? freeName(new Set(parent.children.map((c) => c.name)), around), stacked = parent.type === 'stack_panel'
  const x = Math.min(...all.map(({ box }) => box.x)), y = Math.min(...all.map(({ box }) => box.y)), w = Math.round(Math.max(...all.map(({ box }) => box.x + box.w)) - x), h = Math.round(Math.max(...all.map(({ box }) => box.y + box.h)) - y)
  const one = all.length === 1 ? all[0]! : null, place: JsonObject = {}
  let size: Json = [w, h], inside: Json[]
  if (one && around !== 'reveal') {
    // what is around it takes over its place and its size, also a size in percent
    const body = { ...one.body }
    for (const k of ['anchor_from', 'anchor_to', 'offset', 'layer']) if (body[k] !== undefined) (place[k] = body[k]!), delete body[k]
    // what it inherits counts for the box too, and no longer inside of it
    const { props } = one.el, stand = place.anchor_to ?? props.anchor_to ?? 'center'
    for (const k of ['anchor_from', 'anchor_to', 'offset']) if (place[k] === undefined && props[k] !== undefined && !stacked) (place[k] = props[k]!), (body[k] = k === 'offset' ? [0, 0] : stand)
    const said = body.size ?? props.size, along = props.orientation === 'horizontal' ? 0 : 1, was = said ?? [0, 1].map((n) => (['label', 'grid'].includes(one.el.type) || (one.el.type === 'stack_panel' && n === along) ? 'default' : '100%'))
    // the box is as big as what is in it, or that fills the box, so both keep their size in every place that shares them
    if (Array.isArray(was) && was.length === 2) {
      const own = was.map((v) => /%(c|x|y)|default/.test(String(v))), hugs = around === 'group' || around === 'panel'
      // a limit such as "100% - 40px" counts from what is around it, so the box takes it over, and the text stands in it as before
      const most = ['max_size', 'min_size'].map((k) => body[k] ?? props[k]).map((v) => [0, 1].map((n) => (Array.isArray(v) && /%(?![cxys])/.test(String(v[n])) ? v[n]! : null))) as [Json[], Json[]], limit = own.map((o, n) => (o ? most[0][n]! : null))
      // a button and a scroll area have more in them than this one, so they get what is seen here
      size = was.map((v, n) => (!own[n] ? v : !hugs ? (n ? h : w) : (limit[n] ?? '100%c')))
      if (said !== undefined && own.includes(false)) body.size = was.map((v, n) => (own[n] ? v : '100%'))
      if (hugs && limit.some((l) => l !== null)) Object.assign(body, { anchor_from: stand, anchor_to: stand })
      for (const [i, k] of ['max_size', 'min_size'].entries()) if (hugs && most[i]!.some((l) => l !== null)) {
        const outside = most[i]!.map((l, n) => (l === null || own[n] ? 'default' : l))
        if (outside.some((l) => l !== 'default')) place[k] = outside
        body[k] = ((body[k] ?? props[k]) as Json[]).map((v, n) => (most[i]![n] === null ? v : '100%'))
      }
    }
    inside = [{ [one.key]: body }]
  } else if ((around === 'group' || around === 'panel') && !stacked && (differs(parent, els[0]!, outer, boxOf) || all.some(({ box }) => [box.x - outer.x, box.y - outer.y, box.w, box.h].some((v) => Math.abs(v - Math.round(v)) > 0.01)))) {
    // places of another size share this, or something stands between two pixels. A box over all of it moves nothing
    size = ['100%', '100%']
    inside = all.map((a) => ({ [a.key]: a.body }))
  } else {
    inside = all.map((a) => ({ [a.key]: { ...loose(a.body, a.el, a.box, { x, y }), ...(around === 'reveal' ? { size: [Math.round(a.box.w), Math.round(a.box.h)] } : {}) } }))
    if (!stacked) Object.assign(place, { anchor_from: 'top_left', anchor_to: 'top_left', offset: [Math.round(x - outer.x), Math.round(y - outer.y)] })
  }
  let text = pack.text(file)!, key: string = name, body: JsonObject
  if (around === 'button') {
    key += '@common.button'
    const face = (color: number[], alpha: number): JsonObject => ({ type: 'image', texture: 'textures/ui/White', color, alpha, keep_ratio: false, layer: 20 })
    body = { size, $pressed_button_name: 'button.form_button_click', ...place, controls: [{ content: { type: 'panel', size: ['100%', '100%'], controls: inside } }, { default: { type: 'panel' } }, { hover: face([1, 1, 1], 0.15) }, { pressed: face([0, 0, 0], 0.25) }] }
  } else if (around === 'scroll') {
    // the game wants what is scrolled by its name, so it gets a place of its own in the file
    const ns = library.namespaces.get(file), root = parse(text).value as JsonObject, content = freeName(new Set(Object.keys(root).map((k) => splitKey(k).name)), `${name}_content`)
    if (!ns) throw new Error(tr('Only works inside your own elements'))
    key += '@common.scrolling_panel'
    // the bar needs room of its own
    body = { size: one ? size : [w + 8, h], $show_background: false, $scrolling_content: `${ns}.${content}`, $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 8px', '100%'], ...place }
    // a stack grows with what is in it, so what is scrolled does too
    const grows = one?.el.type === 'stack_panel'
    if (grows) ((inside[0] as JsonObject)[one!.key] as JsonObject).size = ['100%', '100%c']
    text = set(text, [content], { type: 'panel', size: ['100%', grows ? '100%c' : h], anchor_from: 'top_left', anchor_to: 'top_left', controls: inside })
  } else if (around === 'reveal') {
    const ns = library.namespaces.get(file), anim = freeName(new Set(Object.keys(parse(text).value as JsonObject).map((k) => splitKey(k).name)), `${name}_open`)
    body = { type: 'panel', size, ...place, controls: [{ window: { type: 'panel', clips_children: true, anchor_from: 'left_middle', anchor_to: 'left_middle', size: `@${ns}.${anim}`, controls: inside } }] }
    text = set(text, [anim], { anim_type: 'size', from: [0, '100%'], to: ['100%', '100%'], duration: 0.8, easing: 'out_cubic' })
  } else body = { type: 'panel', ...(around === 'group' ? { $grouped: true } : {}), size, ...place, controls: inside }
  const gone = new Set(all.map((a) => a.index)), last = Math.max(...gone)
  text = set(text, list, array.flatMap((c, i) => [...(gone.has(i) ? [] : [c]), ...(i === last ? [{ [key]: body }] : [])]))
  return { edits: new Map([[file, tidyStacks(text)]]), id: `${parent.id}/${name}` }
}

/** The opposite: what is in a box goes to its place in the list, and the box is gone. */
export function unwrap(pack: Pack, el: El, boxOf: BoxOf): { edits: Edits; ids: string[] } {
  const t = targetOf(pack, el), entry = t && entryOf(t.path), parent = el.parent, outer = parent && boxOf(parent)
  if (!t || t.borrowed || !entry || !parent || !outer) throw new Error(tr('Only works inside your own elements'))
  const text = pack.text(t.file)!, list = entry.slice(0, -1), own = nodeAt(parse(text).root, [...t.path, 'controls'])
  const inner = own ? (valueOf(text, [...t.path, 'controls']) as Json[]).filter((c) => isObject(c) && !SPACE.test(splitKey(Object.keys(c)[0] ?? '').name)) as JsonObject[] : []
  if (!inner.length) throw new Error(tr('There is nothing in it that could be taken out'))
  // the only thing in the state of a button can take its place, but several cannot
  const state = isState(el)
  if (state && inner.length > 1) mayLeave(el)
  const used = namesIn(text, list), ids: string[] = []
  used.delete(el.name)
  const out = inner.map((c) => {
    const [key, was] = Object.entries(c)[0]!, { name, base } = splitKey(key), child = el.children.find((x) => x.name === name), box = child && boxOf(child), next = state ? el.name : freeName(used, name)
    used.add(next)
    ids.push(`${parent.id}/${next}`)
    const body = isObject(was) ? was : {}
    return { [next + (base === null ? '' : `@${base}`)]: child && box && parent.type !== 'stack_panel' ? loose(body, child, box, outer) : body }
  })
  const array = valueOf(text, list) as Json[], at = Number(entry.at(-1))
  return { edits: new Map([[t.file, tidyStacks(set(text, list, [...array.slice(0, at), ...out, ...array.slice(at + 1)]))]]), ids }
}
const valueOf = (text: string, path: readonly (string | number)[]): Json => path.reduce<Json>((v, s) => (Array.isArray(v) ? v[s as number]! : (v as JsonObject)[s]!), parse(text).value!)

/**
 * Takes elements out of where they are and puts them into another box: at their place on the screen, moved by some pixels, or at a place
 * in the order of a stack.
 */
export function relocate(pack: Pack, els: readonly El[], into: El, boxOf: BoxOf, to: { dx: number; dy: number } | { index: number }): { edits: Edits; ids: string[] } {
  for (const el of els) if (into.id !== el.parent?.id) mayLeave(el)
  const t = listTarget(pack, into), all = els.map((el) => ({ el, box: boxOf(el), at: targetOf(pack, el) })), outer = boxOf(into)
  if (!t || t.borrowed || !outer || all.some(({ at, box }) => !at || at.borrowed || !box || !entryOf(at.path))) throw new Error(tr('The game decides about this place. Elements that you add yourself can be moved'))
  const roots = new Map<string, JsonObject>(), touched = new Set<string>(), root = (file: string): JsonObject => { if (!roots.has(file)) roots.set(file, structuredClone(parse(pack.text(file)!).value) as JsonObject); return roots.get(file)! }
  const at = (v: Json, path: readonly (string | number)[]): Json => path.reduce<Json>((x, s) => (Array.isArray(x) ? x[s as number]! : (x as JsonObject)[s]!), v), touch = (file: string, path: readonly (string | number)[]): void => void touched.add(JSON.stringify([file, path[0]]))
  const box = at(root(t.file), t.path) as JsonObject, list = (Array.isArray(box.controls) ? box.controls : (box.controls = [])) as Json[], used = new Set(into.children.filter((c) => !els.some((e) => e.id === c.id)).map((c) => c.name)), ids: string[] = []
  const old = all.map(({ el, box: b, at: place }) => {
    const path = entryOf(place!.path)!, from = at(root(place!.file), path.slice(0, -1)) as Json[], entry = from[Number(path.at(-1))]!, [key, was] = Object.entries(entry as JsonObject)[0]!, { base } = splitKey(key), name = freeName(used, el.name)
    used.add(name)
    ids.push(`${into.id}/${name}`)
    touch(place!.file, path)
    const body = isObject(was) ? was : {}, moved = 'index' in to ? { ...measured(body, el, b!) } : loose(body, el, { ...b!, x: b!.x + to.dx, y: b!.y + to.dy }, outer)
    if ('index' in to) for (const k of ['offset', 'anchor_from', 'anchor_to']) delete moved[k]
    return { from, entry, next: { [name + (base === null ? '' : `@${base}`)]: moved } }
  })
  list.splice('index' in to ? to.index : list.length, 0, ...old.map((o) => o.next))
  // afterwards, so that the place in the order was still right
  for (const o of old) o.from.splice(o.from.indexOf(o.entry), 1)
  touch(t.file, t.path)
  const edits: Edits = new Map()
  for (const [file, key] of [...touched].map((x) => JSON.parse(x) as [string, string])) edits.set(file, set(edits.get(file) ?? pack.text(file)!, [key], roots.get(file)![key]!))
  for (const [file, text] of edits) edits.set(file, tidyStacks(text))
  return { edits, ids }
}
