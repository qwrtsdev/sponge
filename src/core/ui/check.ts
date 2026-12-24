import { tr } from '../i18n.ts'
import { parse, type Json, type JsonObject, type Path } from '../json.ts'
import { kindOf, type Pack } from '../pack/pack.ts'
import { ExprError, parseExpr } from './expr.ts'
import { isObject, modify, splitKey, type Library, type Origin } from './library.ts'
import { ANCHORS, ANIMATIONS, BINDING_CONDITIONS, BINDING_TYPES, COLORS, EASINGS, isKnown, OPERATIONS, PROPERTIES, TYPES, WRONG_TYPES } from './data/schema.ts'
import { parseLength } from './size.ts'
import { bodyOf } from './build.ts'

export interface Finding {
  level: 'error' | 'warning' | 'info'
  message: string
  /** What to do about it. */
  hint?: string
  file: string
  path: Path
  /** Place in the text, for mistakes that keep the file from being read. */
  at?: { from: number; to: number }
}

/** Names of files in the game itself. Known without Mojang's files, so that "is this listed?" can be answered. */
export type IsVanilla = (path: string) => boolean

/** Looks for everything the game would silently ignore or fail on. */
export function checkPack(pack: Pack, library: Library, isVanilla: IsVanilla, vanillaLoaded: boolean): Finding[] {
  const out: Finding[] = [], ui = pack.paths().filter((p) => kindOf(p) === 'ui')
  const listed = new Set<string>(), defs = pack.json('ui/_ui_defs.json')
  if (isObject(defs) && Array.isArray(defs.ui_defs)) {
    defs.ui_defs.forEach((d, i) => {
      if (typeof d !== 'string') return
      listed.add(d)
      const say = (level: Finding['level'], message: string) => out.push({ level, message, file: 'ui/_ui_defs.json', path: ['ui_defs', i] })
      if (pack.has(d)) return
      const other = ui.find((p) => p.toLowerCase() === d.toLowerCase())
      if (other) say('error', tr('"{0}" is written differently from the file "{1}"', d, other))
      else if (!isVanilla(d)) say('warning', tr('The file "{0}" does not exist', d))
    })
  }
  const owners = new Map<string, string>()
  for (const file of ui) {
    const text = pack.text(file)!, parsed = parse(text)
    for (const p of parsed.problems) out.push({ level: 'error', message: p.message, hint: tr('The game ignores the whole file until this is fixed'), file, path: [], at: { from: p.from, to: p.to } })
    const comma = trailingComma(text)
    if (comma >= 0) out.push({ level: 'error', message: tr('A comma stands before a closing bracket'), hint: tr('The game refuses files with such a comma. Remove it'), file, path: [], at: { from: comma, to: comma + 1 } })
    if (!isObject(parsed.value) || file.endsWith('_ui_defs.json') || file.endsWith('_global_variables.json')) continue
    const vanilla = isVanilla(file)
    if (!vanilla && !listed.has(file)) out.push({ level: 'error', message: tr('The game never loads this file'), hint: tr('Add it to ui/_ui_defs.json'), file, path: [] })
    if (!vanilla && typeof parsed.value.namespace !== 'string') out.push({ level: 'error', message: tr('The file has no "namespace"'), file, path: [] })
    const checker = new Checker(out, file, String(library.namespaces.get(file) ?? parsed.value.namespace ?? ''), library, pack, vanilla, vanillaLoaded)
    for (const [key, body] of Object.entries(parsed.value)) {
      if (key === 'namespace') continue
      const id = `${checker.namespace}.${splitKey(key).name}`, owner = owners.get(id)
      if (owner && owner !== file) checker.say('error', tr('"{0}" also exists in {1}', id, owner), [key], tr('One of the two is ignored. Give the files different namespaces'))
      owners.set(id, file)
      if (isObject(body)) checker.element(key, body, [key], null, true)
    }
  }
  return out
}

/** Position of a comma that is followed by } or ], or -1. The game's reader does not allow it. */
function trailingComma(text: string): number {
  const m = /("(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|,(?=(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*[}\]])/g
  for (let r = m.exec(text); r; r = m.exec(text)) if (!r[1]) return r.index
  return -1
}

class Checker {
  private readonly out: Finding[]
  private readonly file: string
  readonly namespace: string
  private readonly library: Library
  private readonly pack: Pack
  private readonly vanillaFile: boolean
  private readonly vanillaLoaded: boolean

  constructor(out: Finding[], file: string, namespace: string, library: Library, pack: Pack, vanillaFile: boolean, vanillaLoaded: boolean) {
    this.out = out
    this.file = file
    this.namespace = namespace
    this.library = library
    this.pack = pack
    this.vanillaFile = vanillaFile
    this.vanillaLoaded = vanillaLoaded
  }

  say(level: Finding['level'], message: string, path: Path, hint?: string): void {
    this.out.push({ level, message, file: this.file, path, ...(hint ? { hint } : {}) })
  }

  /** Everything the element has, with what it inherits. Null if a part of it is not known. */
  private inherited(base: string | null, body: JsonObject): { props: JsonObject; whole: boolean } {
    const props: JsonObject = Object.create(null) as JsonObject, chain: JsonObject[] = [body], seen = new Set<string>()
    let whole = true
    for (let at = base, ns = this.namespace; at; ) {
      if (at.startsWith('$')) {
        whole = false
        break
      }
      const def = this.library.find(at, ns)
      if (!def || seen.has(def.id)) {
        whole = false
        break
      }
      seen.add(def.id)
      chain.unshift(bodyOf(def))
      ns = def.namespace
      at = def.base
    }
    for (const b of chain) for (const k in b) props[k] = b[k]!
    return { props, whole }
  }

  element(key: string, body: JsonObject, path: Path, parentType: string | null, top = false): void {
    const { name, base } = splitKey(key)
    if (body.anim_type !== undefined) return this.animation(body, path)
    if (base !== null && !base.startsWith('$')) {
      if (!base) this.say('error', tr('Nothing stands behind the @ in "{0}"', key), path)
      else if (!this.library.find(base, this.namespace)) {
        const own = !base.includes('.') || this.ownsNamespace(base.split('.')[0]!)
        if (!own && !this.vanillaLoaded) this.say('info', tr('"{0}" is probably an element of the game', base), path, tr('Load the game’s files to check it and to see it here'))
        else this.say('error', tr('There is no element "{0}"', base), path, suggestion(base, this.library))
      }
    }
    if (name.includes('.') && !name.startsWith('$')) this.say('error', tr('"{0}": names must not contain a point', name), path)
    const { props, whole } = this.inherited(base, body)
    const overrides = top && this.vanillaFile
    if (typeof props.type !== 'string' && whole && !overrides && !name.includes('/')) this.say('error', tr('"{0}" has no "type"', name), path, tr('The game leaves it out, together with everything in it'))
    else if (typeof body.type === 'string' && !body.type.startsWith('$') && !TYPES[body.type]) this.say('error', tr('The game does not know the type "{0}"', body.type), [...path, 'type'], WRONG_TYPES[body.type] ? tr('Did you mean "{0}"?', WRONG_TYPES[body.type]) : undefined)
    const type = typeof props.type === 'string' ? props.type : ''

    for (const [k, v] of Object.entries(body)) {
      const at = [...path, k]
      if (k.startsWith('$')) {
        this.expressions(v, at)
        continue
      }
      if (!isKnown(k)) this.say('warning', tr('The game does not know the property "{0}"', k), at, near(k))
      this.property(k, v, at, props, type, parentType)
    }
    if (parentType === 'stack_panel' && !this.usesAnchors(path)) for (const k of ['offset', 'anchor_from', 'anchor_to']) if (body[k] !== undefined) {
      this.say('warning', tr('"{0}" does nothing here, because a stack places its children itself', k), [...path, k], tr('Put the element into a panel, or set "use_child_anchors" on the stack'))
      break
    }
    if ((body.anchor_from === undefined) !== (body.anchor_to === undefined) && !base) this.say('info', tr('Only one of the two anchors is set, the other one is the center'), path)
    if (type === 'image' && props.clip_ratio !== undefined && props.clip_direction === undefined) this.say('warning', tr('"clip_ratio" does nothing without "clip_direction"'), path)
    if (type === 'edit_box' && props.max_length === undefined && whole) this.say('warning', tr('Nothing can be typed without "max_length"'), path)
    if (Array.isArray(body.controls)) this.children(body.controls, [...path, 'controls'], type)
    if (body.modifications !== undefined) this.modifications(name, body.modifications, [...path, 'modifications'])
  }

  private ownsNamespace(ns: string): boolean {
    return this.pack.paths().some((p) => this.library.namespaces.get(p) === ns)
  }

  /** The stack above lets its children use anchors. */
  private usesAnchors(path: Path): boolean {
    let v: Json | undefined = this.pack.json(this.file)
    for (const step of path.slice(0, -3)) v = Array.isArray(v) ? v[step as number] : isObject(v) ? v[step] : undefined
    return isObject(v) && v.use_child_anchors === true
  }

  private children(list: Json[], path: Path, type: string): void {
    const names = new Set<string>()
    list.forEach((c, i) => {
      const keys = isObject(c) ? Object.keys(c) : []
      if (keys.length !== 1) return this.say('error', tr('Every entry of "controls" is an object with exactly one name'), [...path, i])
      const key = keys[0]!, body = (c as JsonObject)[key]!, { name } = splitKey(key)
      if (names.has(name) && !name.startsWith('$')) this.say('warning', tr('There are two elements named "{0}" side by side', name), [...path, i, key], tr('Bindings and states only find the first one'))
      names.add(name)
      if (isObject(body)) this.element(key, body, [...path, i, key], type)
      else this.say('error', tr('"{0}" must be an object', key), [...path, i, key])
    })
  }

  private property(k: string, v: Json, at: Path, props: JsonObject, type: string, parentType: string | null): void {
    if (typeof v === 'string' && v.startsWith('$')) return
    switch (k) {
      case 'size':
      case 'min_size':
      case 'max_size':
      case 'offset': {
        if (typeof v === 'string' && v.startsWith('@')) return this.reference(v, at)
        if (!Array.isArray(v) || v.length !== 2) return this.say('error', tr('"{0}" needs two values: [{1}]', k, k === 'offset' ? tr('right, down') : tr('width, height')), at)
        v.forEach((one, i) => {
          if (typeof one === 'string' && (one.includes('$') || one.startsWith('('))) return this.expressions(one, [...at, i])
          const l = parseLength(one)
          if (!l) return this.say('error', tr('The game cannot read "{0}"', String(one)), [...at, i], tr('Write for example 20, "50%", "100% - 4px", "100%c" or "fill"'))
          if (l.loose) this.say('error', tr('"{0}" has a number without a unit, which the game drops', String(one)), [...at, i], tr('Write "px" behind it, or a number without quotes'))
          if (l.special === 'fill' && k === 'size' && parentType !== null && parentType !== 'stack_panel' && parentType !== '') this.say('warning', tr('"fill" only works inside a stack; here the size becomes 0'), [...at, i], 'Use "100%"')
        })
        return
      }
      case 'anchor_from':
      case 'anchor_to':
        if (typeof v !== 'string' || !(ANCHORS as readonly string[]).includes(v)) this.say('warning', tr('"{0}" is no anchor, so the game takes "center"', String(v)), at)
        return
      case 'layer':
        if (typeof v !== 'number' || !Number.isInteger(v)) this.say('warning', tr('"layer" must be a whole number, otherwise it counts as 0'), at)
        return
      case 'color':
      case 'locked_color':
        if (typeof v === 'string' && v.startsWith('@')) return this.reference(v, at)
        if (typeof v === 'string' ? !(COLORS as readonly string[]).includes(v) : !Array.isArray(v) || v.length < 3 || v.some((n) => typeof n === 'number' && (n < 0 || n > 1))) {
          this.say('warning', tr('The game does not know this color, so it takes white'), at, tr('Write [red, green, blue], each from 0 to 1'))
        }
        return
      case 'texture':
        if (typeof v === 'string') this.texture(v, at)
        return
      case 'alpha':
      case 'uv':
        if (typeof v === 'string' && v.startsWith('@')) this.reference(v, at)
        return
      case 'nineslice_size':
        if (Array.isArray(v) && v.length !== 4) this.say('warning', tr('"nineslice_size" needs one number or four: left, top, right, bottom'), at)
        return
      case 'bindings':
        if (Array.isArray(v)) v.forEach((b, i) => isObject(b) && this.binding(b, [...at, i]))
        return
      case 'variables':
        ;(Array.isArray(v) ? v : [v]).forEach((b, i) => {
          if (isObject(b) && b.requires === undefined) this.say('warning', tr('An entry of "variables" without "requires" is skipped'), Array.isArray(v) ? [...at, i] : at)
          else if (isObject(b)) this.expressions(b.requires!, [...at, ...(Array.isArray(v) ? [i] : []), 'requires'])
        })
        return
      case 'grid_rescaling_type':
        if (v === 'vertical' && props.grid_item_template !== undefined) this.say('error', tr('"vertical" can crash the game'), at)
        return
      case 'anims':
        if (Array.isArray(v)) v.forEach((a, i) => typeof a === 'string' && this.reference(a, [...at, i]))
        return
      default:
        if (k.endsWith('_control') && typeof v === 'string' && v && (type === 'button' || type === 'toggle')) this.stateChild(k, v, at, props)
        else this.expressions(v, at)
    }
  }

  private stateChild(k: string, v: string, at: Path, props: JsonObject): void {
    if (!Array.isArray(props.controls) || k === 'text_control') return
    const names = props.controls.map((c) => (isObject(c) ? splitKey(Object.keys(c)[0] ?? '').name : ''))
    if (!names.includes(v) && !names.some((n) => n.startsWith('$'))) this.say('error', tr('There is no child named "{0}"', v), at)
  }

  private texture(v: string, at: Path): void {
    if (!v || v.startsWith('#') || v.startsWith('(')) return
    if (this.pack.texturePath(v)) return
    if (/\.(png|tga)$/i.test(v)) return this.say('warning', tr('Write the path of a picture without its ending'), at)
    const other = this.pack.paths().find((p) => p.toLowerCase().replace(/\.\w+$/, '') === v.toLowerCase())
    if (other) this.say('error', tr('The file is called "{0}"', other), at, tr('Big and small letters count'))
    else if (/^textures\/ui\//.test(v) && !this.vanillaLoaded) this.say('info', tr('The pack has no picture "{0}"', v), at, tr('Fine if it is one of the game'))
  }

  private reference(v: string, at: Path): void {
    const name = v.replace(/^@/, '')
    if (name.includes('$') || this.library.find(name, this.namespace)) return
    if (this.vanillaLoaded || this.ownsNamespace(name.split('.')[0]!)) this.say('error', tr('There is no animation "{0}"', name), at)
  }

  private expressions(v: Json, at: Path): void {
    if (typeof v !== 'string' || !v.trimStart().startsWith('(')) return
    try {
      parseExpr(v)
    } catch (e) {
      this.say('error', (e as ExprError).message, at, tr('The game treats an expression with a mistake as missing'))
    }
    const float = /(?<![\w.#$'])(\d+\.\d*[1-9])(?![\w'])/.exec(v.replace(/'[^']*'/g, "''"))
    if (float) this.say('warning', tr('The game reads {0} as {1} in an expression', float[1], Number.parseInt(float[1]!, 10)), at, tr('Only numbers that begin with the point keep their fraction, such as {0}', float[1]!.startsWith('0') ? float[1]!.slice(1) : '.5'))
    if (/\bnot\s+[#$'][\w.]+\s*=/.test(v)) this.say('warning', tr('"not" only belongs to the next word here'), at, 'Write (not (a = b))')
  }

  private binding(b: JsonObject, at: Path): void {
    const type = typeof b.binding_type === 'string' ? b.binding_type : 'global'
    if (type.startsWith('$')) return
    if (!BINDING_TYPES.includes(type)) this.say('warning', tr('"{0}" is no kind of binding, the game takes "global"', type), [...at, 'binding_type'])
    if (typeof b.binding_condition === 'string' && !b.binding_condition.startsWith('$') && !BINDING_CONDITIONS.includes(b.binding_condition)) this.say('warning', tr('"{0}" is no condition', b.binding_condition), [...at, 'binding_condition'])
    if (type === 'view') {
      for (const k of ['source_property_name', 'target_property_name']) if (typeof b[k] !== 'string') this.say('error', tr('The binding needs "{0}"', k), at)
      const source = b.source_property_name
      if (typeof source === 'string' && !source.includes('#') && !source.includes('$')) this.say('error', tr('The binding reads no value, because no name with # is in it'), [...at, 'source_property_name'])
      if (source !== undefined) this.expressions(source, [...at, 'source_property_name'])
    } else if (type === 'collection' && b.binding_collection_name === undefined) this.say('error', tr('The binding needs "binding_collection_name"'), at)
    else if (type === 'global' && b.binding_name === undefined) this.say('error', tr('The binding needs "binding_name"'), at)
    if (b.binding_name !== undefined) this.expressions(b.binding_name, [...at, 'binding_name'])
  }

  private animation(a: JsonObject, path: Path): void {
    if (['alpha', 'offset', 'size', 'color', 'clip'].includes(String(a.anim_type)) && (a.from === undefined || a.to === undefined)) this.say('warning', tr('The animation needs "from" and "to"'), path)
    if (typeof a.anim_type === 'string' && !a.anim_type.startsWith('$') && !ANIMATIONS[a.anim_type]) this.say('error', tr('The game does not know the animation "{0}"', a.anim_type), [...path, 'anim_type'])
    if (typeof a.easing === 'string' && !a.easing.startsWith('$') && !EASINGS.includes(a.easing)) this.say('warning', tr('"{0}" is no easing, the game takes "linear"', a.easing), [...path, 'easing'])
    if (typeof a.next === 'string') {
      this.reference(a.next, [...path, 'next'])
      if (a.destroy_at_end !== undefined) this.say('warning', tr('"next" is not played, because "destroy_at_end" removes the element first'), [...path, 'next'])
    }
  }

  /** One wrong entry makes the game throw away the pack's whole file, without a word. */
  private modifications(name: string, list: Json, at: Path): void {
    if (!this.vanillaFile) return this.say('error', tr('"modifications" only work in a file with the same path as one of the game'), at)
    const def = this.library.find(name, this.namespace), vanilla = def?.parts.filter((p) => p.origin !== 'pack') ?? []
    if (!Array.isArray(list)) return this.say('error', tr('"modifications" must be a list'), at)
    const drops = tr('The game then ignores this whole file')
    list.forEach((m, i) => {
      const here = [...at, i]
      if (!isObject(m)) return this.say('error', tr('This entry is not an object'), here, drops)
      if (typeof m.operation !== 'string' || !OPERATIONS.includes(m.operation)) return this.say('error', tr('The game does not know the operation "{0}"', String(m.operation ?? '')), here, drops)
      if (m.array_name === undefined && m.control_name === undefined) return this.say('error', tr('The entry needs "array_name" or "control_name"'), here, drops)
      if (/insert|replace/.test(m.operation) && m.value === undefined) return this.say('error', tr('"{0}" needs "value"', m.operation), here, drops)
      if (!vanilla.length) {
        if (this.vanillaLoaded) this.say('error', tr('The game has no element "{0}.{1}" to change', this.namespace, name), here, drops)
      } else if (vanilla.some((p) => p.origin === ('vanilla' satisfies Origin))) {
        const copy: JsonObject = Object.assign(Object.create(null) as JsonObject, ...vanilla.map((p) => p.body))
        if (!modify(copy, m)) this.say('error', tr('"{0}" is not in the game’s list', String(m.control_name ?? JSON.stringify(m.where ?? ''))), here, drops)
      }
      for (const v of Array.isArray(m.value) ? m.value : [m.value]) {
        if (String(m.array_name ?? 'controls') !== 'controls' || !isObject(v)) continue
        for (const [k, b] of Object.entries(v)) if (isObject(b)) this.element(k, b, [...here, 'value', ...(Array.isArray(m.value) ? [m.value.indexOf(v)] : []), k], '')
      }
    })
  }
}

// ---- "did you mean" ----

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let corner = row[0]!
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const up = row[j]!
      row[j] = Math.min(up + 1, row[j - 1]! + 1, corner + (a[i - 1] === b[j - 1] ? 0 : 1))
      corner = up
    }
  }
  return row[b.length]!
}

function closest(name: string, all: Iterable<string>): string | undefined {
  let best: string | undefined, least = Math.min(3, Math.ceil(name.length / 3)) + 1
  for (const c of all) {
    if (Math.abs(c.length - name.length) >= least) continue
    const d = distance(name, c)
    if (d < least) {
      least = d
      best = c
    }
  }
  return best
}

function near(property: string): string | undefined {
  const c = closest(property, PROPERTY_NAMES)
  return c ? tr('Did you mean "{0}"?', c) : undefined
}
function suggestion(id: string, library: Library): string | undefined {
  const c = closest(id, library.defs.keys())
  return c ? tr('Did you mean "{0}"?', c) : undefined
}
const PROPERTY_NAMES = PROPERTIES.map((p) => p.name)
