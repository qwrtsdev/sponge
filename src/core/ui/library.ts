import { parse, type Json, type JsonObject, type Path } from '../json.ts'

export type Origin = 'builtin' | 'vanilla' | 'pack'

/** One element as it stands in one file. */
export interface Part {
  file: string
  path: Path
  origin: Origin
  body: JsonObject
  /** From a key such as "panel/title": the names below the element that this part changes. */
  inside?: string[]
}

/** Everything known under one name, such as "common.button". The last part wins where parts disagree. */
export interface Def {
  /** "namespace.name" */
  id: string
  namespace: string
  name: string
  /** What stands behind the "@", or null. */
  base: string | null
  parts: Part[]
}

export interface SourceFile {
  path: string
  text: string
  origin: Origin
}

export const splitKey = (key: string): { name: string; base: string | null } => {
  const at = key.indexOf('@')
  return at < 0 ? { name: key, base: null } : { name: key.slice(0, at), base: key.slice(at + 1) }
}

export const isObject = (v: Json | undefined): v is JsonObject => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The elements of all UI files together, merged the way the game does it: by namespace, later files over earlier ones. */
export class Library {
  readonly defs: Map<string, Def>
  readonly globals: JsonObject
  /** File to its namespace. */
  readonly namespaces: Map<string, string>
  private readonly borrowed: ReadonlyMap<string, Def> | null

  /** {@link base} holds the game's own files. It is never changed, so it is read once and used for every edit of the pack. */
  constructor(files: Iterable<SourceFile>, base?: Library) {
    this.defs = new Map(base?.defs)
    this.globals = Object.assign(Object.create(null) as JsonObject, base?.globals)
    this.namespaces = new Map(base?.namespaces)
    this.borrowed = base?.defs ?? null
    for (const f of files) this.add(f)
  }

  private add(file: SourceFile): void {
    const root = parse(file.text).value
    if (!isObject(root)) return
    if (file.path.endsWith('_global_variables.json')) {
      Object.assign(this.globals, root)
      return
    }
    if (file.path.endsWith('_ui_defs.json')) return
    // a file at the place of one of the game's files belongs to the same namespace, whatever it says
    const namespace = this.namespaces.get(file.path) ?? (typeof root.namespace === 'string' ? root.namespace : '')
    this.namespaces.set(file.path, namespace)
    for (const [key, body] of Object.entries(root)) {
      if (key === 'namespace' || !isObject(body)) continue
      const { name: full, base } = splitKey(key), [name = '', ...inside] = full.split('/'), id = `${namespace}.${name}`
      const part: Part = { file: file.path, path: [key], origin: file.origin, body, ...(inside.length ? { inside } : {}) }
      const known = this.defs.get(id)
      if (inside.length && !known) continue
      if (known && !inside.length && base && base !== known.base) {
        // a different "@" is a new definition, nothing of the old one stays
        this.defs.set(id, { id, namespace, name, base, parts: [part] })
        continue
      }
      if (known && this.borrowed?.get(id) === known) this.defs.set(id, { ...known, base: base ?? known.base, parts: [...known.parts, part] })
      else if (known) {
        known.parts.push(part)
        if (base) known.base = base
      } else this.defs.set(id, { id, namespace, name, base, parts: [part] })
    }
  }

  /** "name" alone means the own namespace. */
  find(reference: string, namespace: string): Def | undefined {
    return reference.includes('.') ? this.defs.get(reference) : this.defs.get(`${namespace}.${reference}`)
  }
}

/** Puts later parts over earlier ones. Lists such as "controls" are replaced, except where "modifications" says how to change them. */
export function mergeParts(parts: Part[]): JsonObject {
  if (parts.length === 1 && !parts[0]!.body.modifications) return parts[0]!.body
  const out: JsonObject = Object.create(null) as JsonObject
  for (const p of parts) {
    if (p.inside) {
      changeInside(out, p.inside, p.body)
      continue
    }
    for (const [k, v] of Object.entries(p.body)) if (k !== 'modifications') out[k] = v
    if (Array.isArray(p.body.modifications)) for (const m of p.body.modifications) if (isObject(m)) modify(out, m)
  }
  return out
}

/** Children that a pack changed through a path, and the child in the game's file they come from. */
export const copiedFrom = new WeakMap<JsonObject, JsonObject>()

/** Changes a child, grandchild and so on. Everything on the way is copied, because other elements may use the same objects. */
function changeInside(out: JsonObject, [name, ...rest]: string[], body: JsonObject): void {
  if (!Array.isArray(out.controls)) return
  out.controls = out.controls.map((c) => {
    if (!isObject(c)) return c
    const key = Object.keys(c)[0] ?? '', old = c[key]
    if (splitKey(key).name !== name || !isObject(old)) return c
    const copy: JsonObject = Object.assign(Object.create(null) as JsonObject, old)
    if (rest.length) changeInside(copy, rest, body)
    else {
      for (const [k, v] of Object.entries(body)) if (k !== 'modifications') copy[k] = v
      if (Array.isArray(body.modifications)) for (const m of body.modifications) if (isObject(m)) modify(copy, m)
    }
    const changed: JsonObject = { [key]: copy }
    copiedFrom.set(changed, copiedFrom.get(c) ?? c)
    return changed
  })
}

const items = (v: Json | undefined): Json[] => (Array.isArray(v) ? v : v === undefined ? [] : [v])

/** One entry of "modifications". Unknown operations and targets that do not exist change nothing, as in the game. */
export function modify(out: JsonObject, m: JsonObject): boolean {
  const array = String(m.array_name ?? 'controls'), list = [...(Array.isArray(out[array]) ? (out[array] as Json[]) : [])]
  const nameOf = (i: Json): string => (isObject(i) ? (splitKey(Object.keys(i)[0] ?? '').name) : '')
  const place = (): number => {
    if (typeof m.control_name === 'string') return list.findIndex((i) => nameOf(i) === splitKey(m.control_name as string).name || Object.keys(isObject(i) ? i : {})[0] === m.control_name)
    if (isObject(m.where)) {
      const where = Object.entries(m.where)
      return list.findIndex((i) => isObject(i) && where.every(([k, v]) => JSON.stringify(i[k]) === JSON.stringify(v)))
    }
    return -1
  }
  const at = place(), value = items(m.value)
  switch (m.operation) {
    case 'insert_back':
      list.push(...value)
      break
    case 'insert_front':
      list.unshift(...value)
      break
    case 'insert_after':
    case 'insert_before':
      if (at < 0) return false
      list.splice(at + (m.operation === 'insert_after' ? 1 : 0), 0, ...value)
      break
    case 'replace':
      if (at < 0) return false
      list.splice(at, 1, ...value)
      break
    case 'remove':
      if (at < 0) return false
      list.splice(at, 1)
      break
    case 'move_back':
    case 'move_front': {
      if (at < 0) return false
      const [moved] = list.splice(at, 1)
      if (m.operation === 'move_back') list.push(moved!)
      else list.unshift(moved!)
      break
    }
    case 'move_after':
    case 'move_before': {
      const target = typeof m.target_control === 'string' ? list.findIndex((i) => nameOf(i) === splitKey(m.target_control as string).name) : -1
      if (at < 0 || target < 0) return false
      const [moved] = list.splice(at, 1)
      list.splice((target > at ? target - 1 : target) + (m.operation === 'move_after' ? 1 : 0), 0, moved!)
      break
    }
    case 'swap': {
      const target = typeof m.target_control === 'string' ? list.findIndex((i) => nameOf(i) === splitKey(m.target_control as string).name) : -1
      if (at < 0 || target < 0) return false
      ;[list[at], list[target]] = [list[target]!, list[at]!]
      break
    }
    default:
      return false
  }
  out[array] = list
  return true
}
