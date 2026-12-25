import { tr } from '../i18n.ts'
import { nodeAt, parse, set, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { loose, neighbors, SPACE, tidyStacks } from './auto.ts'
import type { El } from './build.ts'
import { entryOf, freeName, namesIn, targetOf, type Edits } from './edit.ts'
import { isObject, splitKey, type Library } from './library.ts'
import type { Box } from './layout.ts'

/** "reveal" is a window that opens to the right when the menu does, so that what is in it appears from the left. */
export type Around = 'panel' | 'scroll' | 'button' | 'reveal'
type BoxOf = (el: El) => Box | undefined

/** Puts something around elements that stand beside each other. They stay where they are seen. */
export function wrapThem(pack: Pack, library: Library, els: readonly El[], boxOf: BoxOf, around: Around): { edits: Edits; id: string } {
  const found = neighbors(pack, els, boxOf)
  if (!found) throw new Error(tr('Only for elements of your pack that stand beside each other'))
  const { parent, outer, all, file, list, array } = found, name = freeName(new Set(parent.children.map((c) => c.name)), around), stacked = parent.type === 'stack_panel'
  const x = Math.min(...all.map(({ box }) => box.x)), y = Math.min(...all.map(({ box }) => box.y)), w = Math.round(Math.max(...all.map(({ box }) => box.x + box.w)) - x), h = Math.round(Math.max(...all.map(({ box }) => box.y + box.h)) - y)
  const one = all.length === 1 ? all[0]! : null, place: JsonObject = {}
  let size: Json = [w, h], inside: Json[]
  if (one && around !== 'reveal') {
    // what is around it takes over its place and its size, also a size in percent
    const body = { ...one.body }
    for (const k of ['anchor_from', 'anchor_to', 'offset', 'layer']) if (body[k] !== undefined) (place[k] = body[k]!), delete body[k]
    if (Array.isArray(body.size ?? one.el.props.size) && !/%[cxys]|default/.test(JSON.stringify(body.size ?? one.el.props.size))) (size = (body.size ?? one.el.props.size)!), (body.size = ['100%', '100%'])
    inside = [{ [one.key]: body }]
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
  } else body = { type: 'panel', size, ...place, controls: inside }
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
  const used = namesIn(text, list), ids: string[] = []
  used.delete(el.name)
  const out = inner.map((c) => {
    const [key, was] = Object.entries(c)[0]!, { name, base } = splitKey(key), child = el.children.find((x) => x.name === name), box = child && boxOf(child), next = freeName(used, name)
    used.add(next)
    ids.push(`${parent.id}/${next}`)
    const body = isObject(was) ? was : {}
    return { [next + (base === null ? '' : `@${base}`)]: child && box && parent.type !== 'stack_panel' ? loose(body, child, box, outer) : body }
  })
  const array = valueOf(text, list) as Json[], at = Number(entry.at(-1))
  return { edits: new Map([[t.file, tidyStacks(set(text, list, [...array.slice(0, at), ...out, ...array.slice(at + 1)]))]]), ids }
}
const valueOf = (text: string, path: readonly (string | number)[]): Json => path.reduce<Json>((v, s) => (Array.isArray(v) ? v[s as number]! : (v as JsonObject)[s]!), parse(text).value!)
