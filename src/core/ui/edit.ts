import { tr } from '../../i18n/tr.ts'
import { insert, move, nodeAt, parse, remove, rename, set, type Json, type JsonObject, type Path } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { isAuto, SPACE } from './auto.ts'
import type { El, Where } from './build.ts'
import { isFree } from './free.ts'
import { isObject, splitKey, type Library } from './library.ts'

/** Text of files that change together. */
export type Edits = Map<string, string>

/** Where changes to an element are written. */
export interface Target {
  file: string
  path: Path
  /** The element belongs to the game. The pack only notes what is different. */
  borrowed: boolean
}

/** Where the element is written, or its definition if the game creates it. */
export const placeOfEl = (el: El): Where | null => el.where ?? (el.chain.length ? { file: el.chain.at(-1)!.file, path: el.chain.at(-1)!.path } : null)

/**
 * Elements of the pack are changed where they stand. For elements of the game the pack gets a file with the same path that only holds
 * the difference, with keys such as "long_form/title" that reach into the element.
 */
export function targetOf(pack: Pack, el: El): Target | null {
  const w = placeOfEl(el)
  return w && targetAt(pack, w)
}

function targetAt(pack: Pack, w: Where): Target | null {
  if (nodeAt(parse(pack.text(w.file) ?? '').root, w.path)) return { ...w, borrowed: false }
  const names = w.path.filter((s): s is string => typeof s === 'string' && s !== 'controls').map((s) => splitKey(s).name)
  if (names.some((n) => n.startsWith('$')) || w.path.includes('modifications')) return null
  const key = names.join('/'), root = parse(pack.text(w.file) ?? '').value
  // the pack may change this element already, perhaps with another "@"
  const known = isObject(root) ? Object.keys(root).find((k) => splitKey(k).name === key) : undefined
  return { file: w.file, path: [known ?? key], borrowed: true }
}

/** The file as it is, or a new one for changes to one of the game's files. */
function open(pack: Pack, library: Library, t: Target, edits: Edits): string {
  const text = edits.get(t.file) ?? pack.text(t.file)
  if (text !== undefined && text.trim()) return text
  return `{\n  "namespace": ${JSON.stringify(library.namespaces.get(t.file) ?? '')}\n}\n`
}

/**
 * A part of the game often shows what it gets from the element that uses it: its text is "$button_text". If that element is of the
 * pack, the value belongs there. In the part itself it would count for everything in the game that is made of it.
 */
function giverOf(pack: Pack, el: El, key: string, borrowed: boolean): { el: El; name: string } | null {
  let name = el.chain.findLast((p) => key in p.body)?.body[key], closest: { el: El; name: string } | null = null
  for (let at = el.parent; at && typeof name === 'string' && /^\$\w+$/.test(name); at = at.parent) {
    const from = name, part = at.chain.findLast((p) => from in p.body || `${from}|default` in p.body), own = targetOf(pack, at)?.borrowed === false
    if (own && part) return { el: at, name }
    if (own) closest ??= { el: at, name }
    if (part) name = part.body[from] ?? part.body[`${from}|default`]
  }
  return borrowed ? closest : null
}

/** Sets several properties at once. Undefined takes a property away, so that the inherited value counts again. */
export function setProps(pack: Pack, library: Library, el: El, props: Record<string, Json | undefined>, edits: Edits = new Map()): Edits {
  const t = targetOf(pack, el)
  if (!t) throw new Error(tr('"{0}" cannot be changed here', el.name))
  // a text in the pack that is a variable is the one of a button for all its states
  for (const [k, v] of Object.entries(props)) {
    const by = v === undefined || !(t.borrowed || k === 'text') ? null : giverOf(pack, el, k, t.borrowed)
    if (!by) continue
    const { [k]: _, ...rest } = props
    setProps(pack, library, by.el, { [by.name]: v }, edits)
    return Object.keys(rest).length ? setProps(pack, library, el, rest, edits) : edits
  }
  let text = open(pack, library, t, edits)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined) text = remove(text, [...t.path, k])
    else text = set(text, [...t.path, k], v)
  }
  // an override that says nothing any more is taken out again
  const left = nodeAt(parse(text).root, t.path)
  if (t.borrowed && left?.type === 'object' && !left.children?.length) text = remove(text, t.path)
  return edits.set(t.file, text)
}

/** What the element itself says about a property, without what it inherits. */
export function ownValue(pack: Pack, el: El, name: string): Json | undefined {
  const t = targetOf(pack, el)
  let v: Json | undefined = t ? pack.json(t.file) : undefined
  for (const s of t?.path ?? []) v = Array.isArray(v) ? v[s as number] : isObject(v) ? v[s] : undefined
  return isObject(v) ? v[name] : undefined
}

/** The definition a value comes from, the closest one first. */
export function sourceOf(el: El, name: string): { id: string; file: string; path: Path } | null {
  for (let i = el.chain.length - 1; i >= 0; i--) {
    const p = el.chain[i]!
    if (p.body[name] !== undefined) return { id: splitKey(String(p.path[p.path.length - 1] ?? '')).name, file: p.file, path: p.path }
  }
  return null
}

// ---- children ----

/**
 * Where the list of an element's children is written. An element that inherits its children gets new ones in the definition they come
 * from: a list of its own would hide them. An empty list says nothing, but a free menu keeps its buttons there, also the first one.
 */
export function listTarget(pack: Pack, el: El): Target | null {
  const own = targetOf(pack, el)
  if (own && nodeAt(parse(pack.text(own.file) ?? '').root, [...own.path, 'controls'])) return own
  const part = el.chain.findLast((p) => Array.isArray(p.body.controls) && (p.body.controls.length > 0 || isFree(p.body)))
  return part ? targetAt(pack, part) : own
}

/** Adds a child at a place in the list; -1 is the end. */
export function addChild(pack: Pack, library: Library, parent: El, key: string, body: JsonObject, index = -1): { edits: Edits; path: Path | null } {
  const t = listTarget(pack, parent), edits: Edits = new Map()
  if (!t) throw new Error(tr('Nothing can be put into "{0}"', parent.name))
  const text = open(pack, library, t, edits), list = nodeAt(parse(text).root, [...t.path, 'controls'])
  if (t.borrowed && !list) {
    // a "controls" list here would replace the game's whole list, so the child goes in as a modification
    const entry: JsonObject = { array_name: 'controls', operation: index === 0 ? 'insert_front' : 'insert_back', value: { [key]: body } }
    const at = nodeAt(parse(text).root, [...t.path, 'modifications'])?.children?.length ?? 0
    edits.set(t.file, insert(text, [...t.path, 'modifications'], at, entry))
    return { edits, path: null }
  }
  const count = list?.children?.length ?? 0, at = index < 0 ? count : Math.min(index, count)
  edits.set(t.file, insert(text, [...t.path, 'controls'], at, { [key]: body }))
  return { edits, path: [...t.path, 'controls', at, key] }
}

/** The list entry around an element: ["a", "controls", 2] for ["a", "controls", 2, "title"]. Null for definitions. */
export const entryOf = (path: Path): Path | null => (path.length >= 3 && typeof path[path.length - 2] === 'number' ? path.slice(0, -1) : null)

/** Takes an element away. One that belongs to the game is hidden instead, because removing it can break the screen. */
export function removeEl(pack: Pack, library: Library, el: El, edits: Edits = new Map()): Edits {
  const t = targetOf(pack, el)
  if (!t) throw new Error(tr('"{0}" cannot be removed here', el.name))
  if (t.borrowed) return setProps(pack, library, el, { visible: false }, edits)
  const text = open(pack, library, t, edits)
  return edits.set(t.file, remove(text, entryOf(t.path) ?? t.path))
}

export function duplicateEl(pack: Pack, el: El): { edits: Edits; path: Path } {
  const t = targetOf(pack, el), entry = t && entryOf(t.path)
  if (!t || t.borrowed || !entry) throw new Error(tr('"{0}" cannot be copied here', el.name))
  const text = pack.text(t.file)!, list = entry.slice(0, -1), index = Number(entry[entry.length - 1])
  const body = nodeValue(text, t.path), { base } = splitKey(String(t.path[t.path.length - 1]))
  const key = freeName(namesIn(text, list), el.name) + (base === null ? '' : `@${base}`)
  return { edits: new Map([[t.file, insert(text, list, index + 1, { [key]: body })]]), path: [...list, index + 1, key] }
}

/** A button shows one of its states, and knows them by their names: "default_control": "default". A scroll area does the same with its parts. */
export const isState = (el: El): boolean => !!el.parent && Object.entries(el.parent.props).some(([k, v]) => v === el.name && /control$|^scroll/.test(k))
/** For whatever would take a state away from its button, which would then show nothing. */
export function mayLeave(el: El): void {
  if (isState(el)) throw new Error(tr('"{0}" is a state of "{1}", which needs it. Move what is inside it instead', el.name, el.parent!.name))
}

/** Moves an element into another list, or to another place in the same one. */
export function moveEl(pack: Pack, el: El, into: El, index: number): Edits {
  if (into.id !== el.parent?.id) mayLeave(el)
  const from = targetOf(pack, el), to = listTarget(pack, into), entry = from && entryOf(from.path)
  if (!from || !to || from.borrowed || to.borrowed || !entry) throw new Error(tr('The game decides about this place. Elements that you add yourself can be moved'))
  if (from.file !== to.file) {
    const key = String(from.path[from.path.length - 1]), body = nodeValue(pack.text(from.file)!, from.path)
    return new Map([
      [from.file, remove(pack.text(from.file)!, entry)],
      [to.file, insert(pack.text(to.file)!, [...to.path, 'controls'], index, { [key]: body })],
    ])
  }
  return new Map([[from.file, move(pack.text(from.file)!, entry, [...to.path, 'controls'], index)]])
}

/** Where bindings are written that read from this element on the screen that is open. The game takes the first one of a name, from the top. */
function readersOf(el: El): Set<string> {
  let top = el
  while (top.parent) top = top.parent
  const every: El[] = [], collect = (e: El): void => { every.push(e); e.children.forEach(collect) }, reads = (v: Json | undefined): JsonObject[] => (Array.isArray(v) ? v.filter(isObject).filter((b) => b.source_control_name === el.name) : [])
  collect(top)
  const named = every.filter((e) => e.name === el.name).sort((a, b) => a.depth - b.depth), key = (w: Where | null | undefined): string => (w ? `${w.file}/${w.path.join('/')}` : ''), within = (e: El, box: El | null): boolean => { for (let at: El | null = e; at; at = at.parent) if (at === box) return true; return false }
  const out = new Set<string>()
  for (const e of every) for (const b of reads(e.props.bindings)) {
    const from = b.resolve_sibling_scope === true ? named.find((n) => within(n, e.parent)) : named[0]
    if (from && key(placeOfEl(from)) === key(placeOfEl(el))) for (const p of e.chain) if (reads(p.body.bindings).length) out.add(key(p))
  }
  return out
}

/** Changes the name of an element or what it is based on, and with the name everything in the pack that calls it by the old one. */
export function renameEl(pack: Pack, el: El, name: string, base: string | null): { edits: Edits; path: Path } {
  const t = targetOf(pack, el)
  if (!t || t.borrowed) throw new Error(tr('Elements of the game cannot be renamed'))
  if (!/^[\w$-]+$/.test(name)) throw new Error(tr('A name may only have letters, numbers and _'))
  const key = name + (base ? `@${base}` : ''), was = splitKey(String(t.path.at(-1))).name, edits: Edits = new Map(), top = t.path.length === 1, own = pack.text(t.file)!
  if (name === was) return { edits: new Map([[t.file, rename(own, t.path, key)]]), path: [...t.path.slice(0, -1), key] }
  // the auto layout writes its gaps anew after every change, and finds them by their names
  if (isAuto(el.parent) && SPACE.test(was)) throw new Error(tr('This gap belongs to the auto layout. Its size is in the settings of the stack'))
  if (isAuto(el.parent) && SPACE.test(name)) throw new Error(tr('The auto layout uses this name for its gaps'))
  if (namesIn(own, t.path.slice(0, -2)).has(name)) throw new Error(tr('There is already an element "{0}" here', name))
  const ns = String((pack.json(t.file) as JsonObject).namespace ?? '')
  // a definition that the game puts in itself, such as by a factory, is an element with this very name
  const named = !top || !el.where, readers = named ? readersOf(el) : new Set<string>()
  for (const file of pack.paths().filter((f) => (top ? /^ui\/.*\.json$/.test(f) : f === t.file || [...readers].some((r) => r.startsWith(`${f}/`))))) {
    const values: [Path, string][] = [], keys: [Path, string][] = [], sources: Path[] = []
    // everywhere in the file, and only in the definition that the element is a part of
    let same = 0, near = 0
    // "@menus.tile", and in its own file also "@tile"
    const called = (ref: string): string | null => (!top ? null : ref === `${ns}.${was}` ? `${ns}.${name}` : file === t.file && ref === was ? name : null)
    const visit = (v: Json, at: Path): void => {
      if (Array.isArray(v)) return v.forEach((x, i) => visit(x, [...at, i]))
      if (typeof v === 'string') {
        const to = v.startsWith('@') ? called(v.slice(1)) : v.includes('.') ? called(v) : null
        if (to) values.push([at, v.startsWith('@') ? `@${to}` : to])
        else if (named && at.at(-1) === 'source_control_name' && v === was) sources.push(at)
        return
      }
      if (!isObject(v)) return
      for (const [k, x] of Object.entries(v)) {
        const s = splitKey(k), to = s.base && called(s.base)
        if (s.name === was && isObject(x)) {
          same++
          if (at.length && at[0] === t.path[0]) near++
        }
        if (to && !(file === t.file && at.length === 0 && k === t.path[0])) keys.push([[...at, k], `${s.name}@${to}`])
        visit(x, [...at, k])
      }
    }
    visit(pack.json(file) ?? null, [])
    // bindings name another element. With two of that name it is not known which one they mean
    for (const at of sources) if ((file === t.file && (same === 1 || (near === 1 && at[0] === t.path[0]))) || readers.has(`${file}/${at.slice(0, -3).join('/')}`)) values.push([at, name])
    // a button calls its looks by name, a scroll area its parts
    if (!top && t.path.at(-3) === 'controls') for (const [k, v] of Object.entries(el.parent?.props ?? {})) if (v === was && /control$|^scroll/.test(k)) values.push([[...t.path.slice(0, -3), k], name])
    let text = pack.text(file)!
    for (const [at, v] of values) text = set(text, at, v)
    if (file === t.file) keys.push([t.path, key])
    // from the inside out, so that the way to the others stays right
    for (const [at, k] of keys.sort((a, b) => b[0].length - a[0].length)) text = rename(text, at, k)
    if (text !== pack.text(file)) edits.set(file, text)
  }
  return { edits, path: [...t.path.slice(0, -1), key] }
}

export function nodeValue(text: string, path: Path): Json {
  let v: Json | undefined = parse(text).value
  for (const s of path) v = Array.isArray(v) ? v[s as number] : isObject(v) ? v[s] : undefined
  return v ?? {}
}

export function namesIn(text: string, list: Path): Set<string> {
  const v = nodeValue(text, list)
  return new Set(Array.isArray(v) ? v.map((c) => splitKey(isObject(c) ? (Object.keys(c)[0] ?? '') : '').name) : isObject(v) ? Object.keys(v).map((k) => splitKey(k).name) : [])
}

/** "title", "title2", "title3" … */
export function freeName(used: ReadonlySet<string>, wanted: string): string {
  if (!used.has(wanted)) return wanted
  const stem = wanted.replace(/\d+$/, '')
  for (let i = 2; ; i++) if (!used.has(stem + i)) return stem + i
}

// ---- numbers in sizes ----

/** Moves a size or offset by some pixels and leaves percentages alone: "100% - 4px" and 2 gives "100% - 2px". */
export function addPixels(v: Json | undefined, by: number, now = 0): Json {
  const round = (n: number) => Math.round(n * 100) / 100
  if (typeof v === 'number') return round(v + by)
  if (typeof v !== 'string' || v === 'default' || v === 'fill' || v.includes('$') || v.includes('(')) return round(now + by)
  const only = /^\s*([+-]?\s*[\d.]+)\s*px\s*$/i.exec(v)
  if (only) return round(Number(only[1]!.replace(/\s/g, '')) + by)
  const last = /\s*([+-])\s*([\d.]+)\s*px\s*$/i.exec(v)
  const px = round((last ? Number(last[2]) * (last[1] === '-' ? -1 : 1) : 0) + by), rest = last ? v.slice(0, last.index) : v.trimEnd()
  return px === 0 ? rest : `${rest} ${px < 0 ? '-' : '+'} ${Math.abs(px)}px`
}
