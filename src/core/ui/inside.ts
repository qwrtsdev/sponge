import type { Json, JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import type { El } from './build.ts'
import { addChild, ownValue, setProps, targetOf, type Edits } from './edit.ts'
import { isObject, type Library } from './library.ts'

/**
 * What a person wants to change about a piece usually sits deep inside it: the text of a button is there three times, once for each
 * look, and the name of a tab is a variable. This finds the texts and pictures below an element, takes equal ones together, and
 * writes a new value to every place at once.
 */
export interface Inside {
  kind: 'text' | 'texture' | 'clip_ratio'
  value: string | number
  places: { el: El; prop: string }[]
}

const MOST = 12

export function insideOf(pack: Pack, el: El): Inside[] {
  const found = new Map<string, Inside>(), seen = new Set<string>()
  const visit = (e: El): void => {
    if (found.size > MOST) return
    const bar = e.type === 'image' && typeof ownValue(pack, e, 'clip_ratio') === 'number' && !targetOf(pack, e)?.borrowed
    if (bar) found.set(e.id, { kind: 'clip_ratio', value: ownValue(pack, e, 'clip_ratio') as number, places: [{ el: e, prop: 'clip_ratio' }] })
    const prop = e.type === 'label' ? 'text' : e.type === 'image' && !bar ? 'texture' : null, place = prop && placeOf(pack, e, prop)
    if (place) {
      const t = targetOf(pack, place.el)!, at = `${t.file}/${t.path.join('/')}/${place.prop}`, value = ownValue(pack, place.el, place.prop)
      if (!seen.has(at) && typeof value === 'string' && value && !/^[#$(]/.test(value)) {
        seen.add(at)
        const key = `${prop} ${value}`, group = found.get(key) ?? { kind: prop as Inside['kind'], value, places: [] }
        group.places.push(place)
        found.set(key, group)
      }
    }
    e.children.forEach(visit)
  }
  el.children.forEach(visit)
  // what people change most comes first
  const order = ['text', 'clip_ratio', 'texture']
  return [...found.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)).slice(0, MOST)
}

/** Where a value is written: in the element itself or, for "$text", at the element around it that gives the variable. */
function placeOf(pack: Pack, el: El, prop: string): { el: El; prop: string } | null {
  const mine = (e: El, name: string): Json | undefined => (targetOf(pack, e)?.borrowed === false ? ownValue(pack, e, name) : undefined), raw = mine(el, prop) ?? el.chain.findLast((p) => p.body[prop] !== undefined)?.body[prop]
  if (typeof raw !== 'string') return null
  if (/^\$\w+$/.test(raw)) {
    for (let e: El | null = el; e; e = e.parent) if (mine(e, raw) !== undefined) return { el: e, prop: raw }
    return null
  }
  return mine(el, prop) === undefined ? null : { el, prop }
}

export function setInside(pack: Pack, library: Library, group: Inside, value: string | number): Edits {
  const edits: Edits = new Map()
  for (const { el, prop } of group.places) setProps(pack, library, el, { [prop]: value }, edits)
  return edits
}

// ---- tabs ----

const all = (el: El): El[] => [el, ...el.children.flatMap(all)]

/** The tabs in or around an element, if a page can be added to them. */
export function tabsOf(pack: Pack, el: El): { tabs: El[]; pages: El[] } | null {
  // most screens have none, and looking for them around every element takes a while
  let top = el
  while (top.parent) top = top.parent
  if (!all(top).some((t) => t.type === 'toggle' && t.parent?.type === 'stack_panel')) return null
  for (let e: El | null = el; e; e = e.parent) {
    const inside = all(e), found = inside.filter((t) => t.type === 'toggle' && typeof ownValue(pack, t, '$index') === 'number' && t.parent?.type === 'stack_panel')
    // one group only, and only from where its pages are in sight too
    const tabs = found.filter((t) => t.props.toggle_name === found[0]!.props.toggle_name)
    const pages = tabs.map((t) => inside.find((p) => Array.isArray(p.props.bindings) && p.props.bindings.some((b) => isObject(b) && b.source_control_name === t.name && b.target_property_name === '#visible')))
    if (tabs.length && pages.every((p) => p !== undefined)) return { tabs, pages: pages as El[] }
  }
  return null
}

/** Adds one more tab with an empty page. All tabs get the same width. */
export function addTab(pack: Pack, library: Library, { tabs, pages }: { tabs: El[]; pages: El[] }, text: string): void {
  const last = tabs.at(-1)!, page = pages.at(-1)!, index = 1 + Math.max(...tabs.map((t) => Number(ownValue(pack, t, '$index')))), names = new Set(tabs.map((t) => t.name))
  const base = last.name.replace(/\d+$/, '') || 'tab', key = String(targetOf(pack, last)!.path.at(-1)), from = key.includes('@') ? key.slice(key.indexOf('@')) : ''
  let name = `${base}${index}`
  for (let n = index + 1; names.has(name); n++) name = `${base}${n}`
  const width = [`${Math.floor(1000 / (tabs.length + 1)) / 10}%`, '100%'], bindings = (page.props.bindings as JsonObject[]).map((b) => (b.source_control_name === last.name ? { ...b, source_control_name: name } : b))
  const body: JsonObject = { ...(ownBody(pack, last) as JsonObject), $index: index, $text: text, size: width }
  pack.together('Add a tab', () => {
    const put = (edits: Edits): void => pack.editTexts('Add a tab', [...edits])
    for (const t of tabs) put(setProps(pack, library, t, { size: width }))
    put(addChild(pack, library, last.parent!, name + from, body).edits)
    put(addChild(pack, library, page.parent!, `page${index}`, { type: 'panel', bindings, controls: [{ text: { type: 'label', text, color: [1, 1, 1], shadow: true } }] }).edits)
  })
}

function ownBody(pack: Pack, el: El): Json | undefined {
  const t = targetOf(pack, el)!
  let v: Json | undefined = pack.json(t.file)
  for (const s of t.path) v = Array.isArray(v) ? v[s as number] : isObject(v) ? v[s] : undefined
  return v
}
