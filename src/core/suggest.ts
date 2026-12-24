import { tr } from './i18n.ts'
import { insert, parse, pathAt, set, type Json, type JsonObject, type Path } from './json.ts'
import { kindOf, type Pack } from './pack/pack.ts'
import { BINDING_RECIPES } from './ui/data/recipes.ts'
import { ANCHORS, ANIMATIONS, BINDING_CONDITIONS, BINDING_TYPES, BINDINGS, COLORS, EASINGS, propertiesFor, propertyOf, TYPES, type Property } from './ui/data/schema.ts'
import { isVanillaFile } from './ui/data/vanilla.ts'
import { freeName } from './ui/edit.ts'
import { isObject, mergeParts, splitKey, type Library } from './ui/library.ts'

export interface Suggestion {
  label: string
  help: string
  /** The file with it. */
  write: (text: string) => string
  /** Where the new thing is afterwards. */
  path: Path
}
export interface Group {
  title: string
  kind: 'value' | 'property' | 'child' | 'recipe'
  items: Suggestion[]
}

/** New elements, small but complete. */
export const CHILDREN: Record<string, JsonObject> = {
  panel: { type: 'panel', size: ['100%', '100%'] },
  text: { type: 'label', text: 'Text', layer: 1 },
  picture: { type: 'image', texture: '', size: [16, 16], layer: 1 },
  stack: { type: 'stack_panel', orientation: 'vertical', size: ['100%', '100%c'], controls: [] },
}
const CHILD_HELP: Record<string, string> = { panel: 'panel', text: 'label', picture: 'image', stack: 'stack_panel' }

type Field = [name: string, help: string, value: () => Json]
const id = (): string => crypto.randomUUID()
export const FIELDS: { file: RegExp; at: (path: Path) => boolean; fields: Field[] }[] = [
  { file: /^manifest\.json$/, at: (p) => !p.length, fields: [['format_version', 'Which rules the file follows. 2 is what almost all packs use', () => 2], ['header', 'What players see: name, description, version', () => ({ name: 'Pack', description: '', uuid: id(), version: [1, 0, 0], min_engine_version: [1, 21, 0] })], ['modules', 'What is in the pack', () => [{ type: 'resources', uuid: id(), version: [1, 0, 0] }]], ['metadata', 'Authors, license and address', () => ({ authors: [''] })], ['subpacks', 'Versions of the pack for weak and strong devices', () => [{ folder_name: '', name: '', memory_tier: 1 }]], ['capabilities', 'Abilities the pack needs, such as "pbr"', () => []], ['dependencies', 'Other packs this one needs', () => [{ uuid: '', version: [1, 0, 0] }]]] },
  { file: /^manifest\.json$/, at: (p) => p.length === 1 && p[0] === 'header', fields: [['name', 'Name in the list of packs', () => 'Pack'], ['description', 'Text below the name', () => ''], ['uuid', 'Number that belongs to this pack alone', id], ['version', 'Players only load the pack again when it is higher', () => [1, 0, 0]], ['min_engine_version', 'Oldest version of the game it is for', () => [1, 21, 0]], ['pack_scope', 'Where players can switch it on: global, world or any', () => 'any']] },
  { file: /^manifest\.json$/, at: (p) => p.length === 2 && p[0] === 'modules', fields: [['type', 'A resource pack has "resources"', () => 'resources'], ['uuid', 'Number that belongs to this pack alone', id], ['version', 'Players only load the pack again when it is higher', () => [1, 0, 0]]] },
  { file: /^manifest\.json$/, at: (p) => p.length === 1 && p[0] === 'metadata', fields: [['authors', 'Who made it', () => ['']], ['license', 'What others may do with it', () => ''], ['url', 'Its page on the internet', () => 'https://']] },
  { file: /^textures\/(item|terrain)_texture\.json$/, at: (p) => !p.length, fields: [['resource_pack_name', 'Any name', () => 'pack'], ['texture_name', 'atlas.items or atlas.terrain', () => 'atlas.items'], ['texture_data', 'Short names and their pictures', () => ({})]] },
  { file: /^textures\/terrain_texture\.json$/, at: (p) => !p.length, fields: [['padding', 'Free pixels around each picture', () => 8], ['num_mip_levels', 'Smaller copies for the distance', () => 4]] },
  { file: /^textures\/(item|terrain)_texture\.json$/, at: (p) => p.length === 2 && p[0] === 'texture_data', fields: [['textures', 'Path of the picture, without its ending', () => 'textures/']] },
  { file: /^textures\/flipbook_textures\.json$/, at: (p) => p.length === 1, fields: [['flipbook_texture', 'Picture with all frames below each other', () => 'textures/'], ['atlas_tile', 'Short name in terrain_texture.json', () => ''], ['ticks_per_frame', 'How long a frame stays. 20 are one second', () => 2], ['frames', 'Order of the frames', () => [0, 1]], ['blend_frames', 'Fades from frame to frame', () => false], ['replicate', 'Repeats the picture on the block', () => 2], ['atlas_index', 'Which one, when the short name has several', () => 0]] },
  { file: /^sounds\/sound_definitions\.json$/, at: (p) => p.length === 2 && p[0] === 'sound_definitions', fields: [['category', 'Which volume control it obeys', () => 'ui'], ['sounds', 'One is chosen by chance', () => [{ name: 'sounds/' }]], ['min_distance', 'Full volume up to here', () => 4.5], ['max_distance', 'Silent from here', () => 16.5]] },
  { file: /^sounds\/sound_definitions\.json$/, at: (p) => p.length === 4 && p[2] === 'sounds', fields: [['name', 'Path of the sound, without its ending', () => 'sounds/'], ['volume', 'How loud', () => 1], ['pitch', 'How high', () => 1], ['weight', 'How often it is chosen', () => 1], ['stream', 'Reads it while it plays. For long sounds', () => true], ['is3D', 'Comes from a place in the world', () => false], ['load_on_low_memory', 'Also on weak devices', () => true]] },
  { file: /\.texture_set\.json$/, at: (p) => p.length === 1, fields: [['color', 'Picture with the colors, beside this file', () => ''], ['normal', 'Picture with the direction of the surface', () => ''], ['heightmap', 'Picture with heights, instead of "normal"', () => ''], ['metalness_emissive_roughness', 'Picture or three numbers: metal, light, roughness', () => [0, 0, 255]]] },
]
const VALUES: { file: RegExp; key: string; of: string[] }[] = [
  { file: /^manifest\.json$/, key: 'type', of: ['resources'] },
  { file: /^manifest\.json$/, key: 'pack_scope', of: ['global', 'world', 'any'] },
  { file: /^textures\/item_texture/, key: 'texture_name', of: ['atlas.items'] },
  { file: /^textures\/terrain_texture/, key: 'texture_name', of: ['atlas.terrain'] },
  { file: /^sounds\/sound_definitions/, key: 'category', of: ['ambient', 'block', 'bottle', 'hostile', 'music', 'neutral', 'player', 'record', 'ui', 'weather'] },
]
export const SIDECAR: Field[] = [['nineslice_size', 'Borders that keep their size: one number, or left, top, right, bottom', () => 4], ['base_size', 'The size the borders are measured in', () => [16, 16]]]
export const ANIMATION: Field[] = [['anim_type', 'What changes', () => 'alpha'], ['from', 'Start', () => 0], ['to', 'End', () => 1], ['duration', 'Seconds', () => 0.2], ['easing', 'Course', () => 'out_cubic'], ['next', 'Animation that follows', () => '']]
export const BINDING: Field[] = [['binding_type', 'Where the value comes from', () => 'global'], ['binding_name', 'Name of the value, such as #form_text', () => '#form_text'], ['binding_name_override', 'Property that receives the value', () => '#visible'], ['binding_condition', 'How often it is asked for', () => 'visible'], ['binding_collection_name', 'List the value is in', () => 'form_buttons'], ['source_property_name', 'What is read, also calculated', () => '#visible'], ['source_control_name', 'Element it is read from', () => ''], ['target_property_name', 'What is written', () => '#visible']]

/** What a property gets when it is added: something that shows, and otherwise what the game takes anyway. */
function first(p: Property, body: JsonObject, pack: Pack): Json {
  const e = p.editor, own = Array.isArray(body.controls) ? body.controls.flatMap((c) => (isObject(c) ? Object.keys(c).map((k) => splitKey(k).name) : [])) : []
  switch (e.kind) {
    case 'flag': return p.standard !== true
    case 'number': return typeof p.standard === 'number' ? p.standard : (e.min ?? 0)
    case 'choice': return e.of.find((v) => v !== p.standard) ?? ''
    case 'size': return p.name === 'size' ? ['100%', '100%'] : [100, 100]
    case 'offset': case 'pair': return Array.isArray(p.standard) ? p.standard : [0, 0]
    case 'anchor': return 'top_left'
    case 'color': return [1, 1, 1]
    case 'texture': return pack.paths().find((f) => kindOf(f) === 'texture' && f !== 'pack_icon.png')?.replace(/\.\w+$/, '') ?? 'textures/'
    case 'slices': return 4
    case 'child': return own.find((n) => p.name.startsWith(n)) ?? own[0] ?? ''
    case 'animation': return ''
    case 'text': return typeof p.standard === 'string' ? p.standard : ''
    case 'json': return p.name === 'factory' ? { name: 'buttons', control_ids: { button: '@' } } : /^(property_bag|control_ids)$/.test(p.name) ? {} : []
  }
}

/** Values that make sense for a property. */
function valuesOf(name: string, pack: Pack, library: Library): [Json, string][] {
  const p = propertyOf.get(name), words = (of: readonly string[], help: Record<string, string> = {}): [Json, string][] => of.map((v) => [v, help[v] ? tr(help[v]) : ''])
  if (name === 'type') return words(Object.keys(TYPES), TYPES)
  if (name === 'anim_type') return words(Object.keys(ANIMATIONS), ANIMATIONS)
  if (name === 'easing') return words(EASINGS)
  if (name === 'binding_type') return words(BINDING_TYPES)
  if (name === 'binding_condition') return words(BINDING_CONDITIONS)
  if (/^(binding_name|binding_name_override|target_property_name|source_property_name)$/.test(name)) return words(Object.keys(BINDINGS), BINDINGS)
  if (/^(anims|next)$/.test(name)) return words([...library.defs.values()].filter((d) => d.parts.at(-1)?.body.anim_type !== undefined && d.parts.at(-1)?.origin === 'pack').map((d) => `@${d.id}`))
  switch (p?.editor.kind) {
    case 'flag': return [[true, ''], [false, '']]
    case 'choice': return words(p.editor.of)
    case 'anchor': return words(ANCHORS)
    case 'color': return words(COLORS.filter((c) => c !== 'nil' && c !== 'gray'))
    case 'size': return [[['100%', '100%'], tr('As big as its parent')], [['100%c', '100%c'], tr('As big as its children')], [['100%', '100%c'], tr('Full width, as high as its children')], [['100%', 'fill'], tr('Full width and the rest of the stack')], [[100, 20], tr('In pixels')]]
    case 'texture': return words(pack.paths().filter((f) => kindOf(f) === 'texture' && f !== 'pack_icon.png').map((f) => f.replace(/\.\w+$/, '')).slice(0, 40))
    case 'text': return name === 'text' ? words(Object.keys(BINDINGS).filter((b) => /text|name|title/.test(b)), BINDINGS) : []
    default: return []
  }
}

/** The element a place belongs to, or null outside of all of them. */
function elementAt(path: Path): Path | null {
  for (let n = path.length; n > 0; n--) {
    const p = path.slice(0, n)
    if (n === 1 || (typeof p[n - 1] === 'string' && typeof p[n - 2] === 'number' && (p[n - 3] === 'controls' || p[n - 3] === 'value'))) return p
  }
  return null
}

const written = (v: Json): string => (typeof v === 'string' ? v : JSON.stringify(v).replaceAll(',', ', '))

/** Everything that can be written at a place of a file, the closest first. */
export function suggest(file: string, text: string, offset: number, pack: Pack, library: Library): Group[] {
  const { root, value } = parse(text), path = pathAt(root, offset), groups: Group[] = []
  const at = (p: Path): Json | undefined => p.reduce<Json | undefined>((v, step) => (Array.isArray(v) ? v[step as number] : isObject(v) ? v[step] : undefined), value)
  const add = (where: Path, name: string, help: string, v: Json): Suggestion => ({ label: name, help, path: [...where, name], write: (t) => set(t, [...where, name], v) })
  const fields = (where: Path, of: Field[], title: string): void => {
    const now = at(where)
    if (isObject(now)) groups.push({ title, kind: 'property', items: of.filter(([n]) => now[n] === undefined).map(([n, help, v]) => add(where, n, tr(help), v())) })
  }
  const values = (where: Path, of: [Json, string][]): void => {
    const now = JSON.stringify(at(where))
    groups.push({ kind: 'value', title: tr('Values for "{0}"', String(where.findLast((s) => typeof s === 'string'))), items: of.filter(([v]) => JSON.stringify(v) !== now).map(([v, help]) => ({ label: written(v), help, path: where, write: (t) => set(t, where, v) })) })
  }
  const key = path.at(-1)

  if (kindOf(file) !== 'ui') {
    if (typeof key === 'string') {
      const v = VALUES.find((x) => x.file.test(file) && x.key === key)
      if (v) values(path, v.of.map((s) => [s, '']))
    }
    for (let n = path.length; n >= 0; n--) for (const s of FIELDS) if (s.file.test(file) && s.at(path.slice(0, n))) fields(path.slice(0, n), s.fields, n ? tr('Add to "{0}"', String(path.slice(0, n).findLast((x) => typeof x === 'string'))) : tr('Add to the file'))
    if (kindOf(file, pack.has) === 'nineslice') fields([], SIDECAR, tr('Add to the file'))
    return groups.filter((g) => g.items.length)
  }

  if (!isObject(value) || file.endsWith('_ui_defs.json') || file.endsWith('_global_variables.json')) return []
  const el = elementAt(path), body = el && at(el)
  // the value of the property the cursor is in
  const prop = [...path].reverse().find((s) => typeof s === 'string' && s !== el?.at(-1)) as string | undefined, propAt = prop === undefined ? null : path.slice(0, path.lastIndexOf(prop) + 1)
  if (propAt && el && propAt.length > el.length) {
    const inList = typeof path[propAt.length] === 'number' && /^anims$/.test(prop!)
    const list = valuesOf(prop!, pack, library)
    if (list.length && !(isObject(at(propAt)) || (Array.isArray(at(propAt)) && /^anims$/.test(prop!) && !inList))) values(inList ? path.slice(0, propAt.length + 1) : propAt, list)
  }
  if (el && isObject(body)) {
    const b = path.lastIndexOf('bindings'), entry = b >= el.length && typeof path[b + 1] === 'number' ? path.slice(0, b + 2) : null
    if (entry) fields(entry, BINDING, tr('Add to the binding'))
    const { name, base } = splitKey(String(el.at(-1)))
    if (b >= el.length) {
      const list = path.slice(0, b + 1), now = at(list)
      if (Array.isArray(now)) groups.push({ kind: 'recipe', title: tr('Ready-made'), items: BINDING_RECIPES.map((r) => ({ label: r.name, help: r.note, path: [...list, now.length], write: (t) => r.bindings.reduce((x, one, i) => insert(x, list, now.length + i, one), t) })) })
    }
    if (body.anim_type !== undefined) fields(el, ANIMATION, tr('Add to "{0}"', name))
    else if (!entry) {
      // its type may come from what it is based on
      let type = typeof body.type === 'string' ? body.type : ''
      const ns = library.namespaces.get(file) ?? String(value.namespace ?? '')
      for (let d = base && !base.startsWith('$') ? library.find(base, ns) : undefined, turns = 0; d && !type && turns < 30; turns++) {
        const t = mergeParts(d.parts.filter((p) => !p.inside)).type
        if (typeof t === 'string') type = t
        d = d.base && !d.base.startsWith('$') ? library.find(d.base, d.namespace) : undefined
      }
      const known = propertiesFor(type).filter((p) => body[p.name] === undefined && (p.name !== 'modifications' || isVanillaFile(file))), special = known.filter((p) => p.on), plain = known.filter((p) => !p.on)
      const own = !type && !base ? [{ label: 'type', help: tr('What kind of element it is'), path: [...el, 'type'], write: (t: string) => set(t, [...el, 'type'], 'panel') }] : []
      groups.push({ kind: 'property', title: tr('Add to "{0}"', name), items: [...own, ...[...special, ...plain].map((p) => add(el, p.name, tr(p.help), first(p, body, pack)))] })
      if (!/^(label|image_cycler|custom)$/.test(type)) {
        const list = [...el, 'controls'], now = Array.isArray(body.controls) ? body.controls : null, used = new Set((now ?? []).flatMap((c) => (isObject(c) ? Object.keys(c).map((k) => splitKey(k).name) : [])))
        groups.push({ kind: 'child', title: tr('Put into "{0}"', name), items: Object.entries(CHILDREN).map(([kind, child]) => {
          const n = freeName(used, kind)
          return { label: kind, help: tr(TYPES[CHILD_HELP[kind]!]!), path: [...list, now?.length ?? 0, n], write: (t) => (now ? insert(t, list, now.length, { [n]: child }) : set(t, list, [{ [n]: child }])) }
        }) })
      }
    }
  }
  const used = new Set(Object.keys(value).map((k) => splitKey(k).name))
  groups.push({ kind: 'child', title: tr('New element in the file'), items: [...(value.namespace === undefined ? [add([], 'namespace', tr('The first part of every name in this file'), file.split('/').pop()!.replace(/\W.*$/, ''))] : []), ...Object.entries(CHILDREN).map(([kind, child]) => {
    const n = freeName(used, kind)
    return { label: kind, help: tr(TYPES[CHILD_HELP[kind]!]!), path: [n], write: (t: string) => set(t, [n], child) }
  })] })
  return groups.filter((g) => g.items.length)
}
