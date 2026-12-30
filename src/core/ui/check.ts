import { tr } from '../../i18n/tr.ts'
import { bare, parse, remove, rename, set, stringify, type Json, type JsonObject, type Path } from '../json.ts'
import { kindOf, type Pack } from '../pack/pack.ts'
import { ExprError, parseExpr } from './expr.ts'
import { freeName } from './edit.ts'
import { isObject, mergeParts, modify, splitKey, type Def, type Library, type Origin } from './library.ts'
import { ANCHORS, ANIMATIONS, BINDING_CONDITIONS, BINDING_TYPES, COLORS, EASINGS, isKnown, OPERATIONS, PROPERTIES, TYPES, WRONG_TYPES } from './data/schema.ts'
import { parseLength } from './size.ts'
import { bodyOf } from './build.ts'
import { pngSize } from '../pixel/png.ts'

/** A change that solves a finding, on one click. */
export interface Fix {
  label: string
  /** Only one thing can be meant, so it may be done together with all others of this kind. */
  safe: boolean
  /** The new text of every file that changes. */
  make: (pack: Pack) => Map<string, string>
}

export interface Finding {
  level: 'error' | 'warning' | 'info'
  message: string
  /** What to do about it. */
  hint?: string
  file: string
  path: Path
  /** Place in the text, for mistakes that keep the file from being read. */
  at?: { from: number; to: number }
  fix?: Fix
}

const quoted = (v: Json): string => (typeof v === 'string' ? `"${v}"` : stringify(v))
/** Writes a value at a place of a file. */
export const setting = (file: string, path: Path, value: Json, safe = false, label = tr('Change to {0}', quoted(value))): Fix => ({ label, safe, make: (pack) => new Map([[file, set(pack.text(file)!, path, value)]]) })
export const dropping = (file: string, path: Path, safe = false): Fix => ({ label: tr('Remove it'), safe, make: (pack) => new Map([[file, remove(pack.text(file)!, path)]]) })
const naming = (file: string, path: Path, key: string, safe = false): Fix => ({ label: tr('Rename to {0}', key), safe, make: (pack) => new Map([[file, rename(pack.text(file)!, path, key)]]) })
const DEFS = 'ui/_ui_defs.json'
const listing = (file: string): Fix => ({ label: tr('Add it to {0}', DEFS), safe: true, make: (pack) => {
  const text = pack.text(DEFS) ?? '{\n  "ui_defs": []\n}\n', now = (parse(text).value as { ui_defs?: Json[] } | undefined)?.ui_defs
  return new Map([[DEFS, set(text, ['ui_defs'], [...(Array.isArray(now) ? now : []), file])]])
} })

/** Names of files in the game itself. Known without Mojang's files, so that "is this listed?" can be answered. */
export type IsVanilla = (path: string) => boolean

/** Folders in which the game has pictures. */
const GAME_FOLDERS = /^textures\/ui\/(bubble|default_cast|game_tip_animations|sidebar_icons)\//

const CHESTS = ['ui/chest_screen.json', 'ui/pocket_containers.json']
/** Computers and phones have a chest screen each. Whoever changes only one leaves half of the players with the old one. */
function halfChest(pack: Pack): Finding[] {
  const [there, missing] = CHESTS.map((f) => pack.has(f))[0] ? CHESTS : [...CHESTS].reverse()
  if (!pack.has(there!) || pack.has(missing!) || !/"modifications"|"ignored"|"controls"/.test(pack.text(there!)!)) return []
  return [{ level: 'warning', message: missing === CHESTS[1] ? tr('This chest looks like that only on computers') : tr('This chest looks like that only on phones'), hint: tr('The other ones use {0}', missing!), file: there!, path: [] }]
}

/** Looks for everything the game would silently ignore or fail on. */
export function checkPack(pack: Pack, library: Library, isVanilla: IsVanilla, vanillaLoaded: boolean): Finding[] {
  const out: Finding[] = halfChest(pack), ui = pack.paths().filter((p) => kindOf(p) === 'ui')
  const listed = new Set<string>(), defs = pack.json('ui/_ui_defs.json')
  if (isObject(defs) && Array.isArray(defs.ui_defs)) {
    defs.ui_defs.forEach((d, i) => {
      if (typeof d !== 'string') return
      listed.add(d)
      const say = (level: Finding['level'], message: string, fix: Fix) => out.push({ level, message, file: DEFS, path: ['ui_defs', i], fix })
      if (pack.has(d)) return
      const other = ui.find((p) => p.toLowerCase() === d.toLowerCase())
      if (other) say('error', tr('"{0}" is written differently from the file "{1}"', d, other), setting(DEFS, ['ui_defs', i], other, true))
      else if (!isVanilla(d)) say('warning', tr('The file "{0}" does not exist', d), dropping(DEFS, ['ui_defs', i]))
    })
  }
  const owners = new Map<string, string>(), copied = copiedIn(library)
  for (const file of ui) {
    const text = pack.text(file)!, parsed = parse(text)
    out.push(...unread(file, text))
    const comma = trailingComma(text)
    if (comma >= 0) out.push({ level: 'error', message: tr('A comma stands before a closing bracket'), hint: tr('The game does not allow this comma'), file, path: [], at: { from: comma, to: comma + 1 }, fix: { label: tr('Remove it'), safe: true, make: (p) => {
      const now = p.text(file)!, at = trailingComma(now)
      return new Map([[file, at < 0 ? now : now.slice(0, at) + now.slice(at + 1)]])
    } } })
    if (!isObject(parsed.value) || file.endsWith('_ui_defs.json') || file.endsWith('_global_variables.json')) continue
    const vanilla = isVanilla(file)
    if (file === 'ui/data_driven_container_screen.json') out.push({ level: 'warning', message: tr('Mojang may change this screen in any update'), hint: tr('They ask packs to leave it alone'), file, path: [] })
    if (GONE.has(file)) out.push({ level: 'warning', message: tr('The game does not show this screen any more'), hint: tr('It has a new one there that packs cannot change'), file, path: [] })
    if (!vanilla && !listed.has(file)) out.push({ level: 'error', message: tr('The game never loads this file'), file, path: [], fix: listing(file) })
    if (!vanilla && typeof parsed.value.namespace !== 'string') out.push({ level: 'error', message: tr('The file has no "namespace"'), file, path: [], fix: setting(file, ['namespace'], file.split('/').pop()!.replace(/\W.*$/, ''), false, tr('Add {0}', '"namespace"')) })
    const checker = new Checker(out, file, String(library.namespaces.get(file) ?? parsed.value.namespace ?? ''), library, pack, vanilla, vanillaLoaded)
    for (const [key, body] of Object.entries(parsed.value)) {
      if (key === 'namespace') continue
      const id = `${checker.namespace}.${splitKey(key).name}`, owner = owners.get(id)
      if (owner && owner !== file) checker.say('error', tr('"{0}" also exists in {1}', id, owner), [key], tr('One of them is ignored. Use different namespaces'))
      owners.set(id, file)
      checker.copied = copied.has(id)
      if (isObject(body)) checker.element(key, body, [key], null, true)
    }
  }
  return out
}

/** Screens that are drawn by the newer part of the game. Their old files still exist and do nothing. */
const GONE = new Set(['death', 'in_bed', 'play', 'settings'].map((n) => `ui/${n}_screen.json`))

/** Names of the elements that a grid or list makes again for every entry. */
function copiedIn(library: Library): Set<string> {
  const out = new Set<string>(), add = (v: Json | undefined, ns: string): void => { const def = typeof v === 'string' && !v.includes('$') ? library.find(v.replace(/^@/, ''), ns) : undefined; if (def) out.add(def.id) }
  const walk = (v: Json, ns: string): void => {
    if (Array.isArray(v)) return v.forEach((x) => walk(x, ns))
    if (!isObject(v)) return
    add(v.grid_item_template, ns)
    if (v.collection_name !== undefined && isObject(v.factory)) for (const f of [v.factory.control_name, ...Object.values(isObject(v.factory.control_ids) ? v.factory.control_ids : {})]) add(f, ns)
    for (const k in v) walk(v[k]!, ns)
  }
  for (const def of library.defs.values()) for (const p of def.parts) if (p.origin === 'pack') walk(p.body, def.namespace)
  return out
}

/** Position of a comma that is followed by } or ], or -1. The game's reader does not allow it. */
/** What keeps the game from reading a file. */
export const unread = (file: string, text: string): Finding[] => parse(text).problems.map((p) => ({
  level: 'error', message: p.message, hint: tr('The game ignores this file until it is fixed'), file, path: [], at: { from: p.from, to: p.to },
  ...(p.extra ? { fix: { label: tr('Remove it'), safe: true, make: (pack: Pack) => {
    const now = pack.text(file)!, at = parse(now).problems.find((x) => x.extra)?.from
    return new Map([[file, at === undefined ? now : now.slice(0, at) + now.slice(at + 1)]])
  } } } : {}),
}))

function trailingComma(text: string): number {
  const m = /("(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|,(?=(?:\s|\/\/[^\n]*\n|\/\*(?:[^*]|\*(?!\/))*\*\/)*[}\]])/g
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
  /** Whether the element is copied for every entry of a list. */
  copied = false

  constructor(out: Finding[], file: string, namespace: string, library: Library, pack: Pack, vanillaFile: boolean, vanillaLoaded: boolean) {
    this.out = out
    this.file = file
    this.namespace = namespace
    this.library = library
    this.pack = pack
    this.vanillaFile = vanillaFile
    this.vanillaLoaded = vanillaLoaded
  }

  say(level: Finding['level'], message: string, path: Path, hint?: string, fix?: Fix): void {
    this.out.push({ level, message, file: this.file, path, ...(hint ? { hint } : {}), ...(fix ? { fix } : {}) })
  }
  /** "Did you mean …" as a hint and as a fix that writes it. */
  private mean(level: Finding['level'], message: string, path: Path, wanted: string | undefined, make: (wanted: string) => Fix): void {
    this.say(level, message, path, wanted ? tr('Did you mean "{0}"?', wanted) : undefined, wanted ? make(wanted) : undefined)
  }
  private set = (path: Path, value: Json, safe = false, label?: string): Fix => setting(this.file, path, value, safe, label)
  private add = (path: Path, value: Json): Fix => setting(this.file, path, value, false, tr('Add {0}', `"${String(path.at(-1))}": ${quoted(value)}`))

  /** Everything the element has, with what it inherits. Null if a part of it is not known. */
  private inherited(base: string | null, body: JsonObject): { props: JsonObject; whole: boolean } {
    const props = bare(), chain: JsonObject[] = [body], seen = new Set<string>()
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
        if (!own && !this.vanillaLoaded) this.say('info', tr('"{0}" is probably an element of the game', base), path, tr('Load the game’s files to see it here'))
        else this.mean('error', tr('There is no element "{0}"', base), path, closest(base, this.library.defs.keys()), (id) => naming(this.file, path, `${key.slice(0, key.indexOf('@'))}@${id}`))
      }
    }
    if (top && name.includes('.') && !name.startsWith('$')) this.say('error', tr('"{0}": names must not contain a point', name), path)
    const { props, whole } = this.inherited(base, body)
    const overrides = top && this.vanillaFile
    if (typeof props.type !== 'string' && whole && !overrides && !name.includes('/') && !(name.startsWith('$') && !base)) this.say('error', tr('"{0}" has no "type"', name), path, tr('The game skips it and everything in it'), this.add([...path, 'type'], Array.isArray(body.controls) ? 'panel' : body.texture !== undefined ? 'image' : body.text !== undefined ? 'label' : 'panel'))
    else if (typeof body.type === 'string' && !body.type.startsWith('$') && !TYPES[body.type]) this.mean('error', tr('The game does not know the type "{0}"', body.type), [...path, 'type'], WRONG_TYPES[body.type] ?? closest(body.type, Object.keys(TYPES)), (t) => this.set([...path, 'type'], t, !!WRONG_TYPES[body.type as string]))
    const type = typeof props.type === 'string' ? props.type : ''

    for (const [k, v] of Object.entries(body)) {
      const at = [...path, k]
      if (k.startsWith('$')) {
        this.expressions(v, at)
        continue
      }
      if (!isKnown(k)) this.mean('warning', tr('The game does not know the property "{0}"', k), at, OLD_NAMES[k] ?? closest(k, PROPERTY_NAMES), (n) => (body[n] === undefined ? naming(this.file, at, n) : dropping(this.file, at)))
      if (typeof v === 'string' && v.startsWith('@')) this.moves(v, at, type)
      this.property(k, v, at, props, type, parentType)
    }
    if (whole) this.measured(body, props, path)
    if (type === 'custom' && /^(inventory_item|live_player)_renderer$/.test(String(props.renderer)) && this.layers(path) >= 95) this.say('warning', tr('Items and players are not drawn from layer 100 on'), [...path, 'layer'], tr('The layers of everything around it are added up'))
    if (Array.isArray(body.bindings)) this.circles(body.bindings, [...path, 'bindings'])
    if (top) this.origin(base, name, path)
    if (top && name.includes('/')) this.inside(name, path)
    if (body.visible === false && body.bindings === undefined && body.ignored === undefined && !this.vanillaFile) this.say('info', tr('Hidden ones cost time, "ignored" ones do not'), [...path, 'visible'], undefined, {
      label: tr('Change to {0}', '"ignored": true'), safe: false, make: (pack) => new Map([[this.file, set(rename(pack.text(this.file)!, [...path, 'visible'], 'ignored'), [...path, 'ignored'], true)]]),
    })
    if (parentType === 'stack_panel' && !this.usesAnchors(path)) for (const k of ['offset', 'anchor_from', 'anchor_to']) if (body[k] !== undefined) {
      this.say('warning', tr('"{0}" does nothing inside a stack', k), [...path, k], tr('Wrap it in a panel, or set "use_child_anchors" on the stack'))
      break
    }
    if ((body.anchor_from === undefined) !== (body.anchor_to === undefined) && !base) this.say('info', tr('Only one anchor is set, the other is the center'), path, undefined, body.anchor_from === undefined ? this.add([...path, 'anchor_from'], body.anchor_to!) : this.add([...path, 'anchor_to'], body.anchor_from))
    if (type === 'image' && props.clip_ratio !== undefined && props.clip_direction === undefined) this.say('warning', tr('"clip_ratio" does nothing without "clip_direction"'), path, undefined, this.add([...path, 'clip_direction'], 'left'))
    if (type === 'image' && !this.vanillaFile && typeof props.clip_direction === 'string' && props.clip_pixelperfect === undefined && this.tiny(props.texture, props.clip_direction)) {
      this.say('warning', tr('This bar moves in big steps or stays empty'), path, tr('The game cuts only between whole pixels of the picture, and it has few'), this.add([...path, 'clip_pixelperfect'], false))
    }
    if (type === 'edit_box' && props.max_length === undefined && whole) this.say('warning', tr('Nothing can be typed without "max_length"'), path, undefined, this.add([...path, 'max_length'], 100))
    if (Array.isArray(body.controls)) this.children(body.controls, [...path, 'controls'], type)
    if (body.modifications !== undefined) this.modifications(name, body.modifications, [...path, 'modifications'])
  }

  /** A box that asks its children how big they are, while all of them ask the box. Both get nothing. */
  private measured(body: JsonObject, props: JsonObject, path: Path): void {
    if (this.vanillaFile || !Array.isArray(props.size) || !Array.isArray(props.controls) || !props.controls.length || body.size === undefined) return
    for (const axis of [0, 1]) {
      if (!/%c(?!m)/.test(String(props.size[axis]))) continue
      const asks = (c: Json): boolean => {
        const [key = '', one] = isObject(c) ? Object.entries(c)[0] ?? [] : []
        // what comes from somewhere else, or knows its size by itself, is left alone
        if (!isObject(one) || splitKey(key).base !== null || !['panel', 'image', 'button', 'input_panel'].includes(String(one.type))) return false
        const size = one.size === undefined ? '100%' : Array.isArray(one.size) ? one.size[axis] : null
        return typeof size === 'string' && /%/.test(size) && !/%c|%x|%y|%sm/.test(size)
      }
      if (props.controls.every(asks)) return this.say('warning', tr('The box and what is in it measure each other, so it stays empty'), [...path, 'size'], tr('Give one of them a size in pixels'))
    }
  }

  /** All layers from the top of the file down to an element. */
  private layers(path: Path): number {
    let v: Json | undefined = this.pack.json(this.file), sum = 0
    for (const step of path) {
      v = Array.isArray(v) ? v[step as number] : isObject(v) ? v[step] : undefined
      if (isObject(v) && typeof v.layer === 'number') sum += v.layer
    }
    return sum
  }

  /** Bindings of one element that calculate a value from each other never come to an end. */
  private circles(list: Json[], path: Path): void {
    const views = list.map((b) => (isObject(b) && b.binding_type === 'view' && b.source_control_name === undefined && typeof b.target_property_name === 'string' ? { to: b.target_property_name, from: new Set(String(b.source_property_name ?? '').match(/#[\w]+/g) ?? []) } : null))
    const reaches = (from: string, to: string, seen: Set<string>): boolean => from === to || (!seen.has(from) && (seen.add(from), views.some((v) => v?.to === from && [...v.from].some((f) => reaches(f, to, seen)))))
    const at = views.findIndex((v) => v && [...v.from].some((f) => f !== v.to && reaches(f, v.to, new Set())))
    if (at >= 0) this.say('error', tr('These bindings ask each other in a circle'), [...path, at], tr('The game stops at the first round'))
  }

  /** A picture with so few pixels that a bar made of it would be seen to jump. */
  private tiny(texture: Json | undefined, side: string): boolean {
    if (typeof texture !== 'string') return false
    if (/^textures\/ui\/(White|experiencebarfull)$/i.test(texture)) return true
    const own = this.pack.texturePath(texture), size = own?.endsWith('.png') ? pngSize(this.pack.bytes(own)!) : null
    return !!size && (side === 'up' || side === 'down' ? size.height : size.width) < 32
  }

  /** An element that ends up at itself again is dropped without a word. */
  private origin(base: string | null, name: string, path: Path): void {
    const self = `${this.namespace}.${name}`, seen = new Set<string>()
    for (let at = base, ns = this.namespace; at && !at.startsWith('$'); ) {
      const def = this.library.find(at, ns)
      if (!def || seen.has(def.id)) return
      if (def.id === self && !this.vanillaFile) return this.say('error', tr('"{0}" inherits from itself', name), path, tr('The game skips it and everything in it'))
      seen.add(def.id)
      ns = def.id.split('.')[0]!
      at = def.base
    }
  }

  /** "window/body/list" changes a child of a child. With a name that is not there, the change is lost. */
  private inside(key: string, path: Path): void {
    const [first = '', ...steps] = key.split('/')
    let def = this.library.find(first, this.namespace), body: JsonObject | null = def ? mergeParts(def.parts.filter((p) => !p.inside)) : null
    // our stand-ins for the game's menus do not have every child
    const real = (d: Def | undefined): boolean => !d?.parts.some((p) => p.origin === 'builtin')
    for (const [i, step] of steps.entries()) {
      // the children may come from what it is based on
      for (let turns = 0; body && !Array.isArray(body.controls) && def?.base && !def.base.startsWith('$') && turns < 20; turns++) {
        def = this.library.find(def.base, def.namespace)
        body = def ? mergeParts(def.parts.filter((p) => !p.inside)) : null
      }
      if (!body || !Array.isArray(body.controls) || !real(def)) return
      const children = body.controls.flatMap((c) => (isObject(c) ? Object.entries(c) : [])), names = children.map(([k]) => splitKey(k).name)
      if (names.some((n) => n.startsWith('$'))) return
      const child = children[names.indexOf(step)]
      if (!child) return this.mean('error', tr('"{0}" has no child "{1}"', [first, ...steps.slice(0, i)].join('/'), step), path, closest(step, names), (n) => naming(this.file, path, key.replace(`/${step}`, `/${n}`)))
      const base = splitKey(child[0]).base
      def = base && !base.startsWith('$') ? this.library.find(base, this.namespace) : undefined
      body = isObject(child[1]) && Array.isArray(child[1].controls) ? child[1] : def ? mergeParts(def.parts) : isObject(child[1]) && !base ? child[1] : null
    }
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
      if (names.has(name) && !name.startsWith('$')) this.say('warning', tr('There are two elements named "{0}" side by side', name), [...path, i, key], tr('Bindings and states only find the first one'), naming(this.file, [...path, i, key], key.replace(name, freeName(names, name))))
      names.add(name)
      if (isObject(body)) this.element(key, body, [...path, i, key], type)
      else this.say('error', tr('"{0}" must be an object', key), [...path, i, key])
    })
  }

  private property(k: string, v: Json, at: Path, props: JsonObject, type: string, parentType: string | null): void {
    if (typeof v === 'string' && v.startsWith('$')) return
    if ((k === 'text' || k === 'texture') && typeof v === 'string' && /^[^($#][^$]*\$[a-z_]\w*/i.test(v)) {
      const [, before = '', name = '', after = ''] = /^([^$]*)(\$\w+)(.*)$/s.exec(v) ?? []
      return this.say('warning', tr('Variables only work alone or in an expression'), at, undefined, after || before.includes("'") ? undefined : this.set(at, `('${before}' + ${name})`))
    }
    // a % before a name with a dot is meant: the game puts the text of that key there
    if (k === 'text' && typeof v === 'string' && !/^[(#]/.test(v) && props.localize !== false && /%(?!\w+\.\w)/.test(v)) return this.say('warning', tr('The game leaves out this %'), at, tr('It is the sign for a translation'), this.add([...at.slice(0, -1), 'localize'], false))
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
          if (!l) return this.say('error', tr('The game cannot read "{0}"', String(one)), [...at, i], tr('Such as 20, "50%", "100% - 4px", "100%c" or "fill"'))
          if (l.loose) this.say('error', tr('"{0}" has a number without a unit', String(one)), [...at, i], tr('Write "px" behind it, or a number without quotes'), /^\s*-?[\d.]+\s*$/.test(String(one)) ? this.set([...at, i], Number(one), true) : undefined)
          if (l.special === 'fill' && k === 'size' && parentType !== null && parentType !== 'stack_panel' && parentType !== '') this.say('warning', tr('"fill" only works in a stack, here it is 0'), [...at, i], undefined, this.set([...at, i], '100%'))
        })
        return
      }
      case 'anchor_from':
      case 'anchor_to':
        if (typeof v !== 'string' || !(ANCHORS as readonly string[]).includes(v)) this.mean('warning', tr('"{0}" is no anchor, so the game takes "center"', String(v)), at, anchorLike(String(v)), (a) => this.set(at, a))
        return
      case 'layer':
        if (typeof v !== 'number' || !Number.isInteger(v)) this.say('warning', tr('"layer" must be a whole number'), at, undefined, Number.isFinite(Number(v)) ? this.set(at, Math.round(Number(v)), true) : undefined)
        return
      case 'color':
      case 'locked_color':
        if (typeof v === 'string' && v.startsWith('@')) return this.reference(v, at)
        // "#color" comes from a binding, but "#ff0000" is a mistake
        if (typeof v === 'string' && /^#/.test(v) && !/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(v)) return
        if (typeof v === 'string' ? !(COLORS as readonly string[]).includes(v) : !Array.isArray(v) || v.length < 3 || v.some((n) => typeof n === 'number' && (n < 0 || n > 1))) {
          this.say('warning', tr('Unknown color, the game uses white'), at, tr('Write [red, green, blue], each from 0 to 1'), this.color(v, at))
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
        if (Array.isArray(v) && v.length !== 4) this.say('warning', tr('"nineslice_size" needs 1 or 4 numbers'), at)
        return
      case 'bindings':
        if (Array.isArray(v)) v.forEach((b, i) => isObject(b) && this.binding(b, [...at, i]))
        return
      case 'variables':
        ;(Array.isArray(v) ? v : [v]).forEach((b, i) => {
          if (isObject(b) && b.requires === undefined) this.say('warning', tr('"variables" need "requires"'), Array.isArray(v) ? [...at, i] : at)
          else if (isObject(b)) this.expressions(b.requires!, [...at, ...(Array.isArray(v) ? [i] : []), 'requires'])
        })
        return
      case 'grid_rescaling_type':
        if (v === 'vertical' && props.grid_item_template !== undefined) this.say('error', tr('"vertical" can crash the game'), at)
        return
      case 'property_bag':
        if (isObject(v)) for (const bad of ['size', 'offset', 'alpha']) if (v[bad] !== undefined) this.say('warning', tr('"{0}" has no effect in "property_bag"', bad), [...at, bad], tr('Write it directly into the element'))
        return
      case 'anims':
        if (Array.isArray(v)) v.forEach((a, i) => typeof a === 'string' && (this.reference(a, [...at, i]), this.moves(a, [...at, i], type)))
        return
      default:
        if (k.endsWith('_control') && typeof v === 'string' && v && (type === 'button' || type === 'toggle')) this.stateChild(k, v, at, props)
        else this.expressions(v, at)
    }
  }

  /** 0 to 255 and "#rrggbb" are what people know from elsewhere. */
  private color(v: Json, at: Path): Fix | undefined {
    const hex = typeof v === 'string' ? /^#?([0-9a-f]{6})$/i.exec(v)?.[1] : undefined, of255 = (n: number) => Math.round((n / 255) * 1000) / 1000
    if (hex) return this.set(at, [0, 2, 4].map((i) => of255(Number.parseInt(hex.slice(i, i + 2), 16))), true)
    if (Array.isArray(v) && v.length >= 3 && v.every((n) => typeof n === 'number' && n >= 0 && n <= 255) && v.some((n) => (n as number) > 1)) return this.set(at, (v as number[]).slice(0, 3).map(of255))
    const name = typeof v === 'string' ? closest(v, COLORS) : undefined
    return name ? this.set(at, name) : undefined
  }

  private stateChild(k: string, v: string, at: Path, props: JsonObject): void {
    if (!Array.isArray(props.controls) || k === 'text_control') return
    const names = props.controls.map((c) => (isObject(c) ? splitKey(Object.keys(c)[0] ?? '').name : ''))
    if (!names.includes(v) && !names.some((n) => n.startsWith('$'))) this.mean('error', tr('There is no child named "{0}"', v), at, closest(v, names), (n) => this.set(at, n))
  }

  private pictures: string[] | null = null
  /** Whether the pack has pictures in the same folder, and the game has none there. */
  private ownFolder(v: string): boolean {
    const folder = v.slice(0, v.lastIndexOf('/') + 1)
    if (!/^textures\/ui\/./.test(folder) || GAME_FOLDERS.test(folder)) return false
    this.pictures ??= this.pack.paths().filter((p) => /^textures\/ui\/.+\.(png|tga|jpe?g)$/i.test(p)).map((p) => p.replace(/\.\w+$/, ''))
    return this.pictures.some((p) => p.startsWith(folder))
  }

  private texture(v: string, at: Path): void {
    if (!v || v.startsWith('#') || v.startsWith('(')) return
    if (this.pack.texturePath(v)) return
    if (/\.(png|tga)$/i.test(v)) return this.say('warning', tr('Write the path of a picture without its ending'), at, undefined, this.set(at, v.replace(/\.(png|tga)$/i, ''), true))
    const other = this.pack.paths().find((p) => p.toLowerCase().replace(/\.\w+$/, '') === v.toLowerCase())
    if (other) this.say('error', tr('The file is called "{0}"', other), at, tr('Big and small letters count'), this.set(at, other.replace(/\.\w+$/, ''), true))
    else if (this.ownFolder(v)) this.mean('error', tr('There is no picture "{0}"', v), at, closest(v, this.pictures!), (n) => this.set(at, n))
    else if (/^textures\/ui\//.test(v) && !this.vanillaLoaded) this.say('info', tr('The pack has no picture "{0}"', v), at, tr('Fine if it is one of the game'))
  }

  private reference(v: string, at: Path): void {
    const name = v.replace(/^@/, '')
    if (name.includes('$') || this.library.find(name, this.namespace)) return
    if (this.vanillaLoaded || this.ownsNamespace(name.split('.')[0]!)) this.mean('error', tr('There is no animation "{0}"', name), at, closest(name, [...this.library.defs.values()].filter((d) => d.parts.at(-1)?.body.anim_type !== undefined).map((d) => d.id)), (n) => this.set(at, `@${n}`))
  }

  /** What an animation cannot do where it is used. */
  private moves(v: string, at: Path, type: string): void {
    const def = v.includes('$') ? undefined : this.library.find(v.replace(/^@/, ''), this.namespace), body = def?.parts.at(-1)?.body
    if (!body) return
    if (type && !type.startsWith('$') && type !== 'image' && ['color', 'uv', 'clip', 'flip_book', 'aseprite_flip_book'].includes(String(body.anim_type))) this.say('warning', tr('This animation only works on pictures'), at, tr('Put a picture behind it and move that one'))
    if (this.copied && typeof body.next === 'string') this.say('warning', tr('Runs too fast in the game: every copy in the list pushes the same animation on'), at, tr('Use an animation with one step'))
  }

  private expressions(v: Json, at: Path): void {
    // tried by others: the game stops answering
    if (typeof v === 'string' && /'[^']*'\s*\/|\/\s*'[^']*'/.test(v)) this.say('error', tr('A text cannot be divided. This can freeze the game'), at)
    if (typeof v !== 'string' || !v.trimStart().startsWith('(')) return
    // seen in the game: the comparison is made before the title is there
    if (/\$container_title\s*=|=\s*\$container_title/.test(v)) this.say('error', tr('"$container_title" cannot be compared directly, this is never true'), at, tr('Put it into a variable of your own first, such as "$t": "$container_title"'))
    try {
      parseExpr(v)
    } catch (e) {
      this.say('error', (e as ExprError).message, at, tr('The game ignores a broken expression'))
    }
    const divided = /(#\w*text\w*)\s*\//i.exec(v.replace(/'[^']*'/g, "''"))
    if (divided) this.say('warning', tr('Dividing a text such as {0} can freeze the game', divided[1]), at)
    const float = /(?<![\w.#$'])(\d+\.\d*[1-9])(?![\w'])/.exec(v.replace(/'[^']*'/g, "''"))
    if (float) this.say('warning', tr('The game reads {0} as {1} in an expression', float[1], Number.parseInt(float[1]!, 10)), at, tr('Write fractions with the point first, such as {0}', float[1]!.startsWith('0') ? float[1]!.slice(1) : '.5'))
    if (/\bnot\s+[#$'][\w.]+\s*=/.test(v)) this.say('warning', tr('"not" only belongs to the next word here'), at, 'Write (not (a = b))')
  }

  private binding(b: JsonObject, at: Path): void {
    const type = typeof b.binding_type === 'string' ? b.binding_type : 'global'
    if (type.startsWith('$')) return
    if (!BINDING_TYPES.includes(type)) this.mean('warning', tr('Unknown binding "{0}", the game uses "global"', type), [...at, 'binding_type'], closest(type, BINDING_TYPES), (t) => this.set([...at, 'binding_type'], t))
    if (typeof b.binding_condition === 'string' && !b.binding_condition.startsWith('$') && !BINDING_CONDITIONS.includes(b.binding_condition)) this.mean('warning', tr('"{0}" is no condition', b.binding_condition), [...at, 'binding_condition'], closest(b.binding_condition, BINDING_CONDITIONS), (c) => this.set([...at, 'binding_condition'], c))
    if (type === 'view') {
      for (const k of ['source_property_name', 'target_property_name']) if (typeof b[k] !== 'string') this.say('error', tr('The binding needs "{0}"', k), at)
      const source = b.source_property_name
      if (typeof source === 'string' && !source.includes('#') && !source.includes('$')) this.say('error', tr('The binding has no name with #'), [...at, 'source_property_name'])
      if (source !== undefined) this.expressions(source, [...at, 'source_property_name'])
    } else if (type === 'collection' && b.binding_collection_name === undefined) this.say('error', tr('The binding needs "binding_collection_name"'), at, undefined, this.add([...at, 'binding_collection_name'], 'form_buttons'))
    else if (type === 'global' && b.binding_name === undefined) this.say('error', tr('The binding needs "binding_name"'), at)
    if (b.binding_name !== undefined) this.expressions(b.binding_name, [...at, 'binding_name'])
  }

  private animation(a: JsonObject, path: Path): void {
    const event = /^screen\.(entrance|exit)_(push|pop)$/.exec(String(a.play_event))?.[1]
    if (event) {
      let at: JsonObject | undefined = a
      for (const seen = new Set<JsonObject>(); at && !seen.has(at) && at.end_event !== `screen.${event}_end`; ) {
        seen.add(at)
        at = typeof at.next === 'string' ? this.library.find(at.next.replace(/^@/, ''), this.namespace)?.parts.at(-1)?.body : undefined
      }
      if (at?.end_event !== `screen.${event}_end`) this.say('error', tr('Never plays: the last step needs "end_event"'), [...path, 'play_event'], undefined, this.add([...path, 'end_event'], `screen.${event}_end`))
    }
    if (['alpha', 'offset', 'size', 'color', 'clip'].includes(String(a.anim_type)) && (a.from === undefined || a.to === undefined)) this.say('warning', tr('The animation needs "from" and "to"'), path)
    if (typeof a.anim_type === 'string' && !a.anim_type.startsWith('$') && !ANIMATIONS[a.anim_type]) this.mean('error', tr('The game does not know the animation "{0}"', a.anim_type), [...path, 'anim_type'], closest(a.anim_type, Object.keys(ANIMATIONS)), (t) => this.set([...path, 'anim_type'], t))
    if (typeof a.easing === 'string' && !a.easing.startsWith('$') && !EASINGS.includes(a.easing)) this.mean('warning', tr('"{0}" is no easing, the game takes "linear"', a.easing), [...path, 'easing'], closest(a.easing, EASINGS), (e) => this.set([...path, 'easing'], e))
    if (typeof a.next === 'string') {
      this.reference(a.next, [...path, 'next'])
      if (a.destroy_at_end !== undefined) this.say('warning', tr('"next" never plays: "destroy_at_end" comes first'), [...path, 'next'], undefined, dropping(this.file, [...path, 'destroy_at_end']))
    }
  }

  /** One wrong entry makes the game throw away the pack's whole file, without a word. */
  private modifications(name: string, list: Json, at: Path): void {
    if (!this.vanillaFile) return this.say('error', tr('"modifications" only work in a file of the game'), at)
    const def = this.library.find(name, this.namespace), vanilla = def?.parts.filter((p) => p.origin !== 'pack') ?? []
    if (!Array.isArray(list)) return this.say('error', tr('"modifications" must be a list'), at)
    const drops = tr('The game then ignores this whole file')
    list.forEach((m, i) => {
      const here = [...at, i]
      if (!isObject(m)) return this.say('error', tr('This entry is not an object'), here, drops)
      if (typeof m.operation !== 'string' || !OPERATIONS.includes(m.operation)) return this.say('error', tr('The game does not know the operation "{0}"', String(m.operation ?? '')), here, drops, typeof m.operation === 'string' && closest(m.operation, OPERATIONS) ? this.set([...here, 'operation'], closest(m.operation, OPERATIONS)!) : undefined)
      if (m.array_name === undefined && m.control_name === undefined) return this.say('error', tr('The entry needs "array_name" or "control_name"'), here, drops)
      if (/insert|replace/.test(m.operation) && m.value === undefined) return this.say('error', tr('"{0}" needs "value"', m.operation), here, drops)
      if (!vanilla.length) {
        // for "window/body", inside() has looked already
        if (this.vanillaLoaded && !name.includes('/')) this.say('error', tr('The game has no element "{0}.{1}" to change', this.namespace, name), here, drops)
      } else if (vanilla.some((p) => p.origin === ('vanilla' satisfies Origin))) {
        const copy: JsonObject = Object.assign(bare(), ...vanilla.map((p) => p.body))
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

const PROPERTY_NAMES = PROPERTIES.map((p) => p.name)
/** Names from old versions of the game, and what does their work today. */
const OLD_NAMES: Record<string, string> = { z_order: 'layer', alignment: 'anchor_from', clip: 'clips_children' }
/** People write "top_center" or "middle_left"; the game has one order of words. */
const anchorLike = (v: string): string | undefined => {
  const words = v.toLowerCase().split(/[^a-z]+/), up = words.find((w) => /^(top|bottom)$/.test(w)), side = words.find((w) => /^(left|right)$/.test(w))
  const guess = up ? `${up}_${side ?? 'middle'}` : side ? `${side}_middle` : words.some((w) => /^(center|centre|middle)$/.test(w)) ? 'center' : undefined
  return guess ?? closest(v, ANCHORS)
}
