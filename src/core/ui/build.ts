import { tr } from '../i18n.ts'
import { bare, type Json, type JsonObject, type Path } from '../json.ts'
import { atRest, motionsIn, type Motion } from './animate.ts'
import { evaluate, ExprError, parseExpr, str, truthy, type Value } from './expr.ts'
import { copiedFrom, isObject, mergeParts, splitKey, type Def, type Library, type Part } from './library.ts'

/**
 * Turns element definitions into the tree the game would build for one screen: inheritance, variables, repeated children, and the
 * values that come from the server. Sizes and positions come later, in layout.ts.
 */

/** What the server or the game would send: "#title_text" and lists such as "form_buttons". */
export interface Sample {
  values: Record<string, Value>
  collections: Record<string, Record<string, Value>[]>
  /** Children that the game's code makes: factory name to what it adds. "control" picks one of "control_ids". */
  factories?: Record<string, { control: string; values?: Record<string, Value>; vars?: JsonObject }[]>
  /** Things that depend on values nobody knows here are hidden. For screens of the game, where most parts only show at times. */
  hideUnknown?: boolean
  /** Titles that were sent before. Elements that keep a value take the last one that is meant for them. */
  kept?: string[]
  /** Variables the game sets for the device, such as "$touch". */
  vars?: JsonObject
}

export interface Where {
  file: string
  path: Path
}

export interface Note {
  level: 'error' | 'warning'
  message: string
  where: Where | null
}

export interface El {
  /** Stable while the structure stays the same: names from the root down. */
  id: string
  name: string
  type: string
  props: JsonObject
  parent: El | null
  children: El[]
  depth: number
  /** Where this very element is written, or null for children the game would make. */
  where: Where | null
  /** All definitions it inherits from, the most basic one first; its own body is the last. */
  chain: Part[]
  scope: Scope
  /** Values of "#" names. */
  bag: Map<string, Value>
  visible: boolean
  enabled: boolean
  /** Hidden because the button is not hovered, pressed and so on. */
  offState: boolean
  /** Animations of this element. Its properties hold the value at rest. */
  motions: Motion[]
}

export interface Built {
  root: El | null
  notes: Note[]
  /** Every element, parents before children. */
  all: El[]
}

export interface BuildOptions {
  sample: Sample
  /** Element ids that the mouse is over or holds down. */
  hover?: string | null
  pressed?: string | null
  /** Toggles that were pressed: the chosen number of a group by its name, 0 or 1 of a single one by its id. */
  chosen?: ReadonlyMap<string, number>
}

const MOST_ELEMENTS = 20_000
const MOST_DEPTH = 120

// ---- variables ----

// most elements have no variables of their own, and there are thousands of elements
const NOTHING: ReadonlyMap<string, Json> = new Map(), NOBODY: ReadonlySet<string> = new Set()
/** Whether there is a variable anywhere in a value. What has none is the same for every element, so it does not have to be copied. */
const variable = new WeakMap<object, boolean>()
function hasVariable(v: Json): boolean {
  if (typeof v === 'string') return v.includes('$')
  if (v === null || typeof v !== 'object') return false
  let found = variable.get(v)
  if (found === undefined) variable.set(v, (found = Array.isArray(v) ? v.some(hasVariable) : Object.values(v).some(hasVariable)))
  return found
}

export class Scope {
  private own: ReadonlyMap<string, Json> = NOTHING
  /** From "$name|default". Any plain value further out wins over these. */
  private defaults: ReadonlyMap<string, Json> = NOTHING
  private ready: ReadonlyMap<string, Json | undefined> = NOTHING
  private busy: ReadonlySet<string> = NOBODY
  readonly parent: Scope | null

  constructor(parent: Scope | null) {
    this.parent = parent
  }

  get(name: string): Json | undefined {
    if (this.ready.has(name)) return this.ready.get(name)
    let sure = true
    for (let at: Scope | null = this; at; at = at.parent) {
      // "$text": "$text" means the one further out, so a name that is being looked up is passed over
      if (at.busy.has(name)) sure = false
      else if (at.own.has(name)) return this.keep(name, at.work(name, at.own.get(name)!), sure)
    }
    for (let at: Scope | null = this; at; at = at.parent) if (at.defaults.has(name)) return this.keep(name, at.work(name, at.defaults.get(name)!), sure)
    return undefined
  }

  private keep(name: string, v: Json | undefined, sure: boolean): Json | undefined {
    if (sure && !this.busy.size) (this.ready === NOTHING ? (this.ready = new Map()) : (this.ready as Map<string, Json | undefined>)).set(name, v)
    return v
  }

  private work(name: string, raw: Json): Json | undefined {
    if (this.ready.has(name)) return this.ready.get(name)
    if (typeof raw !== 'object' && !(typeof raw === 'string' && raw.includes('$'))) return raw
    if (this.busy.has(name)) return undefined
    const busy = (this.busy === NOBODY ? (this.busy = new Set<string>()) : this.busy) as Set<string>
    busy.add(name)
    const v = this.fill(raw)
    busy.delete(name)
    return v
  }

  set(name: string, value: Json): void {
    if (this.own === NOTHING) this.own = new Map()
    ;(this.own as Map<string, Json>).set(name, value)
    this.ready = NOTHING
  }

  setDefault(name: string, value: Json): void {
    if (this.defaults === NOTHING) this.defaults = new Map()
    ;(this.defaults as Map<string, Json>).set(name, value)
    this.ready = NOTHING
  }

  /** Replaces variables in any value. Expressions that only need variables are calculated; the ones with "#" wait for the data. */
  fill(v: Json): Json | undefined {
    if (typeof v === 'string') return this.fillText(v)
    if (!hasVariable(v)) return v
    if (Array.isArray(v)) return v.map((i) => this.fill(i) ?? null)
    if (!isObject(v)) return v
    const out = bare()
    for (const [k, i] of Object.entries(v)) {
      const f = this.fill(i)
      if (f !== undefined) out[k] = f
    }
    return out
  }

  private fillText(text: string): Json | undefined {
    if (!text.includes('$')) return text
    if (/^\$[\w.]+$/.test(text)) return this.get(text)
    if (text.trimStart().startsWith('(')) {
      const put = text.replace(/\$[\w.]+/g, (name) => {
        const v = this.get(name)
        if (typeof v === 'string') return v.startsWith('#') || v.startsWith('(') ? v : `'${v.replace(/['\\]/g, '\\$&')}'`
        return v === undefined ? 'false' : typeof v === 'object' ? "''" : String(v)
      })
      if (put.includes('#')) return put
      try {
        const v = evaluate(parseExpr(put), () => undefined)
        return v ?? ''
      } catch {
        return put
      }
    }
    // "100% - $padding" and "$width - 4px"
    return text.replace(/\$[\w.]+/g, (name) => {
      const v = this.get(name)
      return v === undefined ? name : typeof v === 'object' ? JSON.stringify(v) : String(v)
    })
  }
}

// ---- building ----

/** Which entry of a list the children belong to. */
type Indices = Readonly<Record<string, number>> & { readonly ''?: number }

interface Level {
  body: JsonObject
  namespace: string
}

const merged = new WeakMap<Def, { count: number; body: JsonObject }>()
export function bodyOf(def: Def): JsonObject {
  let m = merged.get(def)
  if (!m || m.count !== def.parts.length) merged.set(def, (m = { count: def.parts.length, body: mergeParts(def.parts) }))
  return m.body
}

export class Builder {
  readonly notes: Note[] = []
  readonly all: El[] = []
  private readonly library: Library
  private readonly o: BuildOptions
  private readonly indices = new Map<El, Indices>()
  private readonly local = new Map<El, Record<string, Value>>()
  private readonly byName = new Map<string, El[]>()
  private readonly waiting = new Map<El, Map<string, JsonObject>>()
  private readonly saidOnce = new Set<string>()

  constructor(library: Library, o: BuildOptions) {
    this.library = library
    this.o = o
  }

  build(reference: string): Built {
    const top = new Scope(null)
    for (const [k, v] of Object.entries({ ...DEVICE, ...this.library.globals, ...this.o.sample.vars })) top.set(k.replace(/\|default$/, ''), v)
    const def = this.library.find(reference, '')
    if (!def) return { root: null, notes: [{ level: 'error', message: tr('There is no element "{0}"', reference), where: null }], all: [] }
    const root = this.element(`${def.name}@${def.id}`, null, null, def.namespace, top, null, {}, '')
    for (const el of this.all) this.bind(el)
    // what lies in something hidden is not worth calculating: a pack with many menus shows one of them. Values are still there when asked for
    const away = new Set<El>()
    for (const el of this.all) if (el.parent && (away.has(el.parent) || !el.parent.visible || el.parent.offState)) away.add(el)
      else this.states(el)
    return { root, notes: this.notes, all: this.all }
  }

  private note(level: Note['level'], message: string, where: Where | null): void {
    const key = message + (where ? where.file + where.path.join() : '')
    if (this.saidOnce.has(key)) return
    this.saidOnce.add(key)
    this.notes.push({ level, message, where })
  }

  private readonly chains = new Map<string, { levels: Level[]; parts: Part[] }>()
  /** The definitions behind a reference, the most basic one first. The same few are asked for thousands of times. */
  private chain(reference: string, namespace: string, where: Where | null): { levels: Level[]; parts: Part[] } | null {
    const key = `${namespace}@${reference}`, known = this.chains.get(key)
    if (known) return known
    const made = this.follow(reference, namespace, where)
    if (made) this.chains.set(key, made)
    return made
  }
  private follow(reference: string, namespace: string, where: Where | null): { levels: Level[]; parts: Part[] } | null {
    const levels: Level[] = [], parts: Part[] = [], seen = new Set<string>()
    let def = this.library.find(reference, namespace)
    if (!def) {
      this.note('error', tr('There is no element "{0}"', reference), where)
      return null
    }
    while (def) {
      if (seen.has(def.id)) {
        this.note('error', tr('"{0}" inherits from itself', def.id), where)
        break
      }
      seen.add(def.id)
      levels.unshift({ body: bodyOf(def), namespace: def.namespace })
      parts.unshift(...def.parts)
      if (!def.base) break
      const next: Def | undefined = def.base.startsWith('$') ? undefined : this.library.find(def.base, def.namespace)
      if (!next && !def.base.startsWith('$')) this.note('error', tr('There is no element "{0}"', def.base), { file: def.parts.at(-1)!.file, path: def.parts.at(-1)!.path })
      def = next
    }
    return { levels, parts }
  }

  private element(key: string, body: JsonObject | null, where: Where | null, namespace: string, outer: Scope, parent: El | null, indices: Indices, suffix: string, vars?: JsonObject): El | null {
    if (this.all.length >= MOST_ELEMENTS || (parent?.depth ?? 0) >= MOST_DEPTH) {
      this.note('error', this.all.length >= MOST_ELEMENTS ? tr('More than 20,000 elements, the rest is left out') : tr('Nested too deep. Does one contain itself?'), where)
      return null
    }
    const scope = new Scope(outer)
    const own: Level[] = body ? [{ body, namespace }] : []
    // "$button_layout": {} stands for the name together with what it inherits from
    const whole = /^\$[^@]+$/.test(key) ? outer.get(key) : undefined, parts = splitKey(typeof whole === 'string' ? whole : key)
    if (vars) for (const [k, v] of Object.entries(vars)) scope.set(k, v)
    let base = parts.base
    if (base?.startsWith('$')) {
      this.addVariables(scope, own)
      const v = scope.get(base)
      if (typeof v !== 'string' || !v) {
        this.note('error', tr('{0} has no value, so "{1}" inherits nothing', base, parts.name), where)
        return null
      }
      base = v.replace(/^@/, '')
    }
    const found = base ? this.chain(base, namespace, where) : { levels: [], parts: [] }
    if (!found) return null
    const levels = [...found.levels, ...own]
    this.addVariables(scope, levels)

    const raw = bare()
    let controlsOf = namespace, controlsWhere = where
    for (const l of levels) {
      for (const k in l.body) {
        if (k.charCodeAt(0) === 36 || k === 'modifications') continue
        raw[k] = l.body[k]!
        if (k === 'controls') controlsOf = l.namespace
      }
    }
    const blocks = levels.findLast((l) => l.body.variables !== undefined)
    if (blocks) for (const [k, v] of conditional(blocks.body, scope)) if (!k.startsWith('$')) raw[k] = v
    if (raw.ignored !== undefined) {
      // the variables around the element count, not the ones it sets itself
      const names = typeof raw.ignored === 'string' ? (raw.ignored.match(/\$[\w.]+/g) ?? []) : []
      const from = names.every((n) => outer.get(n) !== undefined) ? outer : scope
      if (truthy(asValue(this.calculated(from.fill(raw.ignored), where)))) return null
    }

    const props = bare()
    for (const k in raw) {
      if (k === 'controls' || k === 'variables' || k === 'ignored') continue
      const v = raw[k]!, f = scope.fill(v)
      if (f !== undefined) props[k] = f
      else if (typeof v === 'string' && k !== 'text') this.note('warning', tr('The variable {0} has no value', v), where && { file: where.file, path: body && k in body ? [...where.path, k] : where.path })
    }
    const name = String(scope.fill(parts.name) ?? parts.name)
    const el: El = {
      id: (parent ? `${parent.id}/` : '') + name + suffix,
      name,
      type: typeof props.type === 'string' ? props.type : 'panel',
      props,
      parent,
      children: [],
      depth: (parent?.depth ?? 0) + 1,
      where,
      chain: body && where ? [...found.parts, { file: where.file, path: where.path, origin: 'pack', body }] : found.parts,
      scope,
      bag: new Map(),
      visible: true,
      enabled: true,
      offState: false,
      motions: [],
    }
    el.motions = motionsIn(this.library, props, controlsOf, (v) => scope.fill(v))
    for (const m of el.motions) {
      const rest = atRest(m)
      if (rest === undefined) delete props[m.prop]
      else props[m.prop] = rest
    }
    if (typeof props.type !== 'string' && (body || base)) this.note('warning', tr('"{0}" has no "type"', name), where ?? (found.parts.at(-1) as Where | undefined) ?? null)
    this.all.push(el)
    const same = this.byName.get(name)
    if (same) same.push(el)
    else this.byName.set(name, [el])

    let mine = indices
    if (typeof props.collection_index === 'number') {
      const list = this.collectionAbove(parent)
      mine = { ...indices, '': props.collection_index, ...(list ? { [list]: props.collection_index } : {}) }
    }
    this.indices.set(el, mine)
    if (isObject(props.property_bag)) for (const [k, v] of Object.entries(props.property_bag)) el.bag.set(k, asValue(v))

    // the game also takes the whole list from a variable, for example for what is in a dropdown
    if (typeof raw.controls === 'string') raw.controls = scope.get(raw.controls) ?? []
    // where the list of children is written: in the own body, or in the definition it comes from
    if (Array.isArray(raw.controls)) {
      const owner = body?.controls === raw.controls ? where : placeOf(found.parts, raw.controls)
      controlsWhere = owner
      raw.controls.forEach((c, i) => {
        if (!isObject(c)) return this.note('error', tr('Every entry of "controls" must be an object with one name'), controlsWhere && { file: controlsWhere.file, path: [...controlsWhere.path, 'controls', i] })
        for (const [k, b] of Object.entries(c)) {
          if (!isObject(b)) continue
          const at = this.originalPlace(found.parts, body, where, c, k) ?? (controlsWhere ? { file: controlsWhere.file, path: [...controlsWhere.path, 'controls', i, k] } : null)
          this.adopt(el, this.element(k, b, at, controlsOf, scope, el, mine, ''))
        }
      })
    }
    this.repeat(el, scope, mine, levels.at(-1)?.namespace ?? namespace)
    return el
  }

  private adopt(parent: El, child: El | null): void {
    if (!child) return
    // two children with one name are allowed; their ids must still differ
    if (parent.children.some((c) => c.id === child.id)) child.id += `~${parent.children.length}`
    parent.children.push(child)
  }

  /** "modifications" bring children from another file into a list, so each child is searched where it really stands. */
  private originalPlace(parts: Part[], body: JsonObject | null, where: Where | null, child: JsonObject, key: string): Where | null {
    child = copiedFrom.get(child) ?? child
    const search = (p: { file: string; path: Path; body: JsonObject }): Where | null => {
      const direct = Array.isArray(p.body.controls) ? p.body.controls.indexOf(child) : -1
      if (direct >= 0) return { file: p.file, path: [...p.path, 'controls', direct, key] }
      if (!Array.isArray(p.body.modifications)) return null
      for (let m = 0; m < p.body.modifications.length; m++) {
        const change = p.body.modifications[m]
        if (!isObject(change)) continue
        if (change.value === child) return { file: p.file, path: [...p.path, 'modifications', m, 'value', key] }
        const i = Array.isArray(change.value) ? change.value.indexOf(child) : -1
        if (i >= 0) return { file: p.file, path: [...p.path, 'modifications', m, 'value', i, key] }
      }
      return null
    }
    if (body && where) {
      const own = search({ ...where, body })
      if (own) return own
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const found = search(parts[i]!)
      if (found) return found
    }
    return null
  }

  /** First what the definitions say, then the blocks of "variables" whose condition holds. */
  private addVariables(scope: Scope, levels: Level[]): void {
    let blocks: JsonObject | null = null
    for (const l of levels) {
      for (const k in l.body) {
        if (k === 'variables') blocks = l.body
        if (k.charCodeAt(0) !== 36) continue
        const v = l.body[k]!
        if (k.endsWith('|default')) scope.setDefault(k.slice(0, -8), v)
        else scope.set(k, v)
      }
    }
    if (blocks) for (const [k, v] of conditional(blocks, scope)) if (k.startsWith('$')) scope.set(k.replace(/\|default$/, ''), v)
  }

  // ---- children made by the game ----

  private collectionAbove(el: El | null): string | null {
    for (let at = el; at; at = at.parent) if (typeof at.props.collection_name === 'string') return at.props.collection_name
    return null
  }

  private repeat(el: El, scope: Scope, indices: Indices, namespace: string): void {
    const p = el.props, add = (reference: string, i: number, list: string | null, values?: Record<string, Value>, vars?: JsonObject, within = scope) => {
      const next: Indices = list === null ? indices : { ...indices, '': i, [list]: i }
      // the game names such children after their definition; bindings look for that name
      const base = reference.slice(reference.lastIndexOf('@') + 1), name = base.slice(base.lastIndexOf('.') + 1)
      const child = this.element(`${name}@${base}`, null, null, namespace, within, el, next, `[${i}]`, vars)
      if (child && values) this.local.set(child, values)
      this.adopt(el, child)
    }
    const factory = isObject(p.factory) ? p.factory : el.type === 'factory' ? { name: el.name, control_ids: p.control_ids ?? {} } : null
    if (factory) {
      const ids = isObject(factory.control_ids) ? factory.control_ids : {}, made = this.o.sample.factories?.[String(factory.name)]
      const pick = (which: string | undefined): string | null => {
        const id = (which !== undefined ? ids[which] : undefined) ?? (which === undefined ? Object.values(ids)[0] : undefined)
        return typeof id === 'string' ? id : typeof factory.control_name === 'string' ? factory.control_name : null
      }
      // what the game creates knows nothing of the variables around it, only those that are named for it. Seen in the game
      let top = scope
      while (top.parent) top = top.parent
      const own = new Scope(top)
      // their names as they are written: in the finished properties the values stand there already
      const told = el.chain.findLast((c) => isObject(c.body.factory) && c.body.factory.factory_variables !== undefined)?.body.factory as JsonObject | undefined
      if (Array.isArray(told?.factory_variables)) for (const n of told.factory_variables) { const v = typeof n === 'string' ? scope.get(n) : undefined; if (v !== undefined) own.set(String(n), v) }
      if (made) made.forEach((m, i) => {
        const id = pick(m.control)
        if (id) add(id, i, null, m.values, m.vars, own)
      })
      else if (typeof p.collection_name === 'string') {
        const items = this.o.sample.collections[p.collection_name] ?? []
        items.forEach((item, i) => {
          const id = pick(typeof item['#control'] === 'string' ? item['#control'] : undefined) ?? pick(undefined)
          if (id) add(id, i, String(p.collection_name), undefined, undefined, own)
        })
      }
    }
    if (el.type === 'grid' && typeof p.grid_item_template === 'string') {
      const list = typeof p.collection_name === 'string' ? p.collection_name : null
      const [columns, rows] = gridSize(el, this.o.sample)
      const known = list ? this.o.sample.collections[list]?.length : undefined
      const most = typeof p.maximum_grid_items === 'number' ? p.maximum_grid_items : Infinity
      const count = Math.min(rows ? columns * rows : (known ?? 0), most, 2_000)
      for (let i = 0; i < count; i++) add(p.grid_item_template, i, list)
    }
  }

  // ---- data ----

  private data(el: El, name: string, list: string | null): Value {
    for (let at: El | null = el; at; at = at.parent) {
      const v = this.local.get(at)?.[name]
      if (v !== undefined) return v
    }
    const s = this.o.sample
    if (list !== null) {
      const i = this.indices.get(el)?.[list] ?? this.indices.get(el)?.['']
      const v = s.collections[list]?.[i ?? 0]?.[name]
      if (v !== undefined) return v
    }
    return s.values[name]
  }

  private bind(el: El): void {
    if (!Array.isArray(el.props.bindings)) return
    const all = new Map<string, JsonObject>()
    for (const b of el.props.bindings) {
      if (!isObject(b) || (b.ignored !== undefined && truthy(asValue(this.calculated(b.ignored, el.where))))) continue
      const target = b.target_property_name ?? b.binding_name_override ?? b.binding_name
      if (typeof target === 'string' && b.binding_type !== 'none') all.set(target, b)
    }
    this.waiting.set(el, all)
  }

  /** Which entry of a collection an element belongs to. Without a name: of the closest one around it. */
  indexOf(el: El, collection = ''): number | undefined {
    return this.indices.get(el)?.[collection]
  }

  /** The value of a "#" name of an element. Works out bindings when they are needed, in whatever order that is. */
  value(el: El, name: string): Value {
    return name === '#toggle_state' && el.type in SWITCHES ? this.toggled(el) : this.own(el, name)
  }

  /** Whether a toggle is on. Of a group only one is, and which one is known by its number. */
  private toggled(el: El): Value {
    const p = el.props, chosen = this.o.chosen, { group, index } = this.toggleOf(el)
    if (group !== null) {
      const want = chosen?.get(group) ?? p.toggle_group_default_selected
      if (typeof want === 'number') return index === want
    } else if (chosen?.has(el.id)) return chosen.get(el.id) === 1
    return this.own(el, '#toggle_state') ?? this.data(el, '#toggle_state', null) ?? asValue(p.toggle_default_state)
  }
  toggleOf(el: El): { group: string | null; index: number } {
    const p = el.props
    if (!truthy(asValue(p.radio_toggle_group))) return { group: null, index: 0 }
    const group = String(p.toggle_name ?? ''), all = this.all.filter((e) => e.type === 'toggle' && e.props.toggle_name === p.toggle_name)
    return { group, index: typeof p.toggle_group_forced_index === 'number' ? p.toggle_group_forced_index : (this.indexOf(el) ?? all.indexOf(el)) }
  }

  private own(el: El, name: string): Value {
    const waiting = this.waiting.get(el), b = waiting?.get(name)
    if (b) {
      waiting!.delete(name) // also ends circles
      el.bag.set(name, this.bound(el, b))
    }
    return el.bag.get(name)
  }

  /**
   * A value that is only taken over when the element appears or disappears. Pieces use that to keep one title after others were sent.
   * Here it is the last title for which the element would be shown.
   */
  private keptBy(el: El, name: string): Value {
    const rule = (el.props.bindings as Json[]).find((b): b is JsonObject => isObject(b) && b.target_property_name === '#visible'), texts = this.o.sample.kept!
    if (typeof rule?.source_property_name !== 'string') return texts[0]
    const expression = parseExpr(rule.source_property_name)
    return texts.find((t) => truthy(evaluate(expression, (n) => (n === name ? t : n.startsWith('$') ? asValue(el.scope.get(n)) : '')))) ?? ''
  }

  private bound(el: El, b: JsonObject): Value {
    const where = el.where
    if (b.binding_condition === 'visibility_changed' && this.o.sample.kept && typeof b.binding_name === 'string') return this.keptBy(el, b.binding_name)
    if (b.binding_type === 'view') {
      let source: El | null = el
      if (typeof b.source_control_name === 'string') {
        source = this.search(el, b.source_control_name, b.resolve_sibling_scope === true)
        if (!source) {
          this.note('warning', tr('"{0}" reads from "{1}", which does not exist', el.name, b.source_control_name), where)
          return undefined
        }
      }
      return this.calculate(source, String(b.source_property_name ?? ''), where, null)
    }
    const list = b.binding_type === 'collection' || b.binding_type === 'collection_details' ? String(b.binding_collection_name ?? this.collectionAbove(el) ?? '') : null
    const name = String(b.binding_name ?? ''), v = this.calculate(el, name, where, list)
    if (v === undefined && this.o.sample.hideUnknown && (b.binding_name_override ?? name) === '#visible') return false
    return v
  }

  private calculate(el: El, text: string, where: Where | null, list: string | null): Value {
    if (!text) return undefined
    const read = (name: string): Value => (name.startsWith('$') ? asValue(el.scope.get(name)) : list === null ? (this.value(el, name) ?? this.data(el, name, null)) : this.data(el, name, list))
    if (/^#[\w.]+$/.test(text)) return read(text)
    try {
      return evaluate(parseExpr(text), read)
    } catch (e) {
      this.note('error', `"${text}": ${(e as ExprError).message}`, where)
      return undefined
    }
  }

  /**
   * Finds the element a binding reads from. The game takes the first one it meets from the top, layer by layer. With
   * "resolve_sibling_scope" it only looks below the parent.
   */
  private search(el: El, name: string, siblings: boolean): El | null {
    const all = this.byName.get(name)
    if (!all) return null
    let best: El | null = null
    for (const c of all) {
      if (siblings) {
        let at: El | null = c
        while (at && at !== el.parent) at = at.parent
        if (!at) continue
      }
      if (!best || c.depth < best.depth) best = c
    }
    return best
  }

  /** Visible, enabled, and which child a button shows. */
  private states(el: El): void {
    const flag = (name: string, fallback: boolean): boolean => {
      const own = el.props[name], bound = this.value(el, `#${name}`)
      if (bound !== undefined) return typeof bound === 'boolean' ? bound : true // anything but true and false counts as true
      if (own === undefined) return fallback
      return truthy(typeof own === 'string' ? this.calculate(el, own, el.where, null) : asValue(own))
    }
    for (const name of [...(this.waiting.get(el)?.keys() ?? [])]) this.value(el, name)
    el.visible = flag('visible', true)
    el.enabled = flag('enabled', true)
    const names = STATES[el.type]
    if (!names) return
    const on = el.type in SWITCHES && truthy(this.value(el, '#toggle_state'))
    const now = !el.enabled ? 'locked' : this.o.pressed === el.id ? 'pressed' : this.o.hover === el.id ? 'hover' : 'default'
    const wanted = names(on, now).map((n) => el.props[n]).find((n) => typeof n === 'string' && n && el.children.some((c) => c.name === n))
    const controlled = new Set(ALL_STATES.map((n) => el.props[n]).filter((n): n is string => typeof n === 'string' && n !== ''))
    for (const c of el.children) if (controlled.has(c.name) && c.name !== wanted) c.offState = true
  }

  private calculated(v: Json | undefined, where: Where | null): Json | undefined {
    if (typeof v !== 'string' || !v.startsWith('(')) return v
    try {
      return evaluate(parseExpr(v), (n) => this.o.sample.values[n]) ?? false
    } catch (e) {
      this.note('error', `"${v}": ${(e as ExprError).message}`, where)
      return false
    }
  }
}

const SWITCHES = { toggle: 1, dropdown: 1 }
/** Which children a control can show, best match first. */
const STATES: Record<string, (on: boolean, now: string) => string[]> = {
  button: (_, now) => (now === 'default' ? ['default_control'] : [`${now}_control`, 'default_control']),
  toggle: (on, now) => {
    const side = on ? 'checked' : 'unchecked'
    return now === 'default' || now === 'pressed' ? [`${side}_control`] : [`${side}_${now}_control`, `${side}_control`]
  },
  dropdown: (on, now) => STATES.toggle!(on, now),
  edit_box: (_, now) => (now === 'default' ? ['default_control'] : [`${now}_control`, 'default_control']),
  slider: (_, now) => (now === 'default' ? ['slider_track_control', 'default_control'] : [`slider_track_${now}_control`, 'default_control']),
  slider_box: (_, now) => (now === 'default' ? ['default_control'] : [now === 'pressed' ? 'indent_control' : `${now}_control`, 'default_control']),
}
const ALL_STATES = ['default_control', 'hover_control', 'pressed_control', 'indent_control', 'locked_control', 'checked_control', 'unchecked_control', 'checked_hover_control', 'unchecked_hover_control', 'checked_locked_control', 'unchecked_locked_control', 'checked_locked_hover_control', 'unchecked_locked_hover_control']

/** Variables the game sets by itself, here for a computer with mouse and keyboard. */
const DEVICE: JsonObject = { $desktop_screen: true, $pocket_screen: false, $touch: false, $win10_edition: true, $is_low_memory_device: false, $console_edition: false, $ignore_3rd_party_servers: false, $fire_tv: false, $is_ps4: false, $education_edition: false, $trial: false, $pre_release: false }

export function asValue(v: Json | undefined): Value {
  return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? v : v === null || v === undefined ? undefined : JSON.stringify(v)
}

/** Entries of "variables" whose condition holds. */
function* conditional(body: JsonObject, scope: Scope): Generator<[string, Json]> {
  if (!Array.isArray(body.variables)) return
  for (const v of body.variables) {
    if (!isObject(v)) continue
    // without a condition the game skips the entry
    const need = v.requires === undefined ? undefined : scope.fill(v.requires)
    if (!truthy(typeof need === 'string' && need.startsWith('(') ? safely(need) : asValue(need))) continue
    for (const [k, i] of Object.entries(v)) if (k !== 'requires') yield [k, i]
  }
}

function safely(text: string): Value {
  try {
    return evaluate(parseExpr(text), () => undefined)
  } catch {
    return undefined
  }
}

function placeOf(parts: Part[], controls: Json[]): Where | null {
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i]!.body.controls === controls) return { file: parts[i]!.file, path: parts[i]!.path }
  return null
}

/** Columns and rows; 0 rows means "as many as needed". */
export function gridSize(el: El, sample: Sample): [number, number] {
  const p = el.props, d = p.grid_dimensions
  if (Array.isArray(d)) return [Math.max(1, Number(d[0]) || 1), Math.max(0, Number(d[1]) || 0)]
  const bound = typeof p.grid_dimension_binding === 'string' ? str(sample.values[p.grid_dimension_binding]) : ''
  const m = /^(\d+)\D+(\d+)$/.exec(bound)
  return m ? [Math.max(1, Number(m[1])), Number(m[2])] : [0, 0]
}

export function buildScreen(library: Library, reference: string, options: BuildOptions): Built {
  return new Builder(library, options).build(reference)
}
