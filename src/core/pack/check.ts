import { tr } from '../i18n.ts'
import { parse, set, type Json, type JsonObject, type Path } from '../json.ts'
import { dropping, setting, type Finding, type Fix } from '../ui/check.ts'
import { isObject } from '../ui/library.ts'
import type { Pack } from './pack.ts'
import { misplaced } from './places.ts'

/** Languages the game has itself. Others need a name in texts/language_names.json. */
export const LANGUAGES = new Set('en_US en_GB de_DE es_ES es_MX fr_FR fr_CA it_IT ja_JP ko_KR pt_BR pt_PT ru_RU zh_CN zh_TW nl_NL bg_BG cs_CZ da_DK el_GR fi_FI hu_HU id_ID nb_NO pl_PL sk_SK sv_SE tr_TR uk_UA'.split(' '))
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, SEMVER = /^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/
/** Filled in by a build script, such as "@VERSION@". */
const isPlaceholder = (v: Json | undefined): boolean => typeof v === 'string' && /^(@.*@|\$\{.*\}|\{\{.*\}\})$/.test(v)
const newId = (): string => crypto.randomUUID()

/** The files names are easily written wrongly, and then the game never looks at them. */
const PLACES = ['textures/item_texture.json', 'textures/terrain_texture.json', 'textures/flipbook_textures.json', 'textures/textures_list.json', 'sounds/sound_definitions.json', 'sounds/music_definitions.json', 'texts/languages.json', 'texts/language_names.json']

/** Checks everything in a pack that is not a menu. */
export function checkFiles(pack: Pack): Finding[] {
  const out: Finding[] = [], paths = pack.paths(), strays = misplaced(pack)
  const say: Say = (level, file, where, message, hint, fix) => out.push({ level, file, message, ...('from' in where ? { path: [], at: where } : { path: where }), ...(hint ? { hint } : {}), ...(fix ? { fix } : {}) })

  for (const [file, why] of strays) say('warning', file, [], why)
  for (const file of paths) {
    const lower = file.toLowerCase()
    if (/(^|\/)(thumbs\.db|\.ds_store|desktop\.ini)$/.test(lower)) say('warning', file, [], tr('This file does not belong into a pack'), tr('Your system made it. Delete it'))
    if (file.length > 255) say('error', file, [], tr('The path is too long: {0} characters, 255 are allowed', file.length))
    else if (file.split('/').length > 9) say('warning', file, [], tr('More than 8 folders deep'), tr('Mojang’s own check refuses it'))
    if (file.includes('$')) say('error', file, [], tr('A path must not contain "$"'))
    else if (/^textures\/.*[ A-Z].*\.(png|tga|jpg)$/.test(file)) say('info', file, [], tr('Capital letters or spaces are in the path'), tr('Use small letters and _, some devices tell them apart'))
    const wanted = PLACES.find((p) => p !== file && p.split('/').pop()!.replace(/s?\.json$/, '') === lower.split('/').pop()!.replace(/s?\.json$/, '') && /^(textures?|sounds?|texts?)\//.test(lower) && lower.split('/').length === 2)
    if (wanted && !pack.has(wanted) && !strays.has(file)) say('error', file, [], tr('The game does not look for this name'), tr('It has to be {0}', wanted))
    if (!lower.endsWith('.json') || /^ui\//.test(lower)) continue
    const text = pack.text(file) ?? ''
    if (text.startsWith('\uFEFF')) say('error', file, [], tr('An invisible mark at the start breaks this file'), undefined, { label: tr('Remove it'), safe: true, make: (p) => new Map([[file, p.text(file)!.replace(/^\uFEFF/, '')]]) })
    for (const p of parse(text.replace(/^\uFEFF/, ' ')).problems) say('error', file, { from: p.from, to: p.to }, p.message)
  }

  manifest(pack, say)
  languages(pack, paths, say)
  textures(pack, paths, say)
  sounds(pack, say)
  pictures(pack, paths, say)
  memory(pack, paths, say)
  return out
}
/** A place is a path in JSON, or a part of the text in other files. */
type Say = (level: Finding['level'], file: string, where: Path | { from: number; to: number }, message: string, hint?: string, fix?: Fix) => void
const adding = (file: string, path: Path, value: Json): Fix => setting(file, path, value, false, tr('Add {0}', `"${String(path.at(-1))}"`))

function manifest(pack: Pack, say: Say): void {
  const file = 'manifest.json', m = pack.json(file)
  if (!pack.has(file)) return say('error', file, [], tr('Without manifest.json the game does not see the pack'))
  if (!isObject(m)) return
  const format = m.format_version, header = isObject(m.header) ? m.header : null, modules = Array.isArray(m.modules) ? m.modules : []
  if (format !== 1 && format !== 2 && format !== 3) say('error', file, ['format_version'], tr('"format_version" must be 2 or 3'), undefined, setting(file, ['format_version'], 2))
  if (!header) return say('error', file, [], tr('The manifest needs a "header"'), undefined, adding(file, ['header'], { name: 'Pack', description: '', uuid: newId(), version: [1, 0, 0], min_engine_version: [1, 21, 0] }))

  const wanted: Record<string, () => Json> = { name: () => 'Pack', description: () => '', uuid: newId, version: () => (format === 3 ? '1.0.0' : [1, 0, 0]), min_engine_version: () => (format === 3 ? '1.21.130' : [1, 21, 0]) }
  for (const [k, value] of Object.entries(wanted)) if (header[k] === undefined) say(k === 'min_engine_version' ? 'warning' : 'error', file, ['header'], tr('The header needs "{0}"', k), undefined, adding(file, ['header', k], value()))

  const version = (v: Json | undefined, path: Path): void => {
    if (v === undefined || isPlaceholder(v)) return
    const list = Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && (n as number) >= 0), text = typeof v === 'string' && SEMVER.test(v)
    const numbers = String(Array.isArray(v) ? v.join('.') : v).match(/\d+/g)?.slice(0, 3).map(Number) ?? [1, 0, 0], whole = [...numbers, 0, 0].slice(0, 3)
    if (format === 3 && !text) say('error', file, path, tr('"format_version" 3 needs a text such as "1.0.0"'), undefined, setting(file, path, whole.join('.'), list))
    else if (!list && !text) say('error', file, path, tr('A version has three numbers, such as [1, 0, 0]'), undefined, setting(file, path, whole))
  }
  version(header.version, ['header', 'version'])
  version(header.min_engine_version, ['header', 'min_engine_version'])

  const ids = new Map<string, Path>()
  const id = (v: Json | undefined, path: Path): void => {
    if (v === undefined || isPlaceholder(v)) return
    const other = ids.get(String(v).toLowerCase())
    if (typeof v !== 'string' || !UUID.test(v)) say('error', file, path, tr('Invalid uuid: the pack does not show up'), undefined, setting(file, path, newId(), false, tr('Make a new one')))
    else if (other) say('error', file, path, tr('Two parts of the manifest have the same uuid'), tr('The game then reports a duplicate pack'), setting(file, path, newId(), true, tr('Make a new one')))
    else ids.set(v.toLowerCase(), path)
  }
  id(header.uuid, ['header', 'uuid'])
  if (!modules.length) say('error', file, [], tr('A module of type "resources" is missing'), undefined, adding(file, ['modules'], [{ type: 'resources', uuid: newId(), version: header.version ?? [1, 0, 0] }]))
  const types = modules.map((x) => (isObject(x) ? x.type : undefined))
  modules.forEach((x, i) => {
    if (!isObject(x)) return
    id(x.uuid, ['modules', i, 'uuid'])
    version(x.version, ['modules', i, 'version'])
    for (const k of ['type', 'uuid', 'version'] as const) if (x[k] === undefined) say('error', file, ['modules', i], tr('A module needs "{0}"', k), undefined, adding(file, ['modules', i, k], k === 'type' ? 'resources' : k === 'uuid' ? newId() : (header.version ?? [1, 0, 0])))
    if (x.type !== undefined && x.type !== 'resources' && types.includes('resources')) say('error', file, ['modules', i, 'type'], tr('"resources" and "{0}" cannot be in one pack', String(x.type)), tr('Make two packs of it'))
  })
  if (format === 3 && !(isObject(m.metadata) && Array.isArray(m.metadata.authors) && m.metadata.authors.length)) say('error', file, isObject(m.metadata) ? ['metadata'] : [], tr('"format_version" 3 needs "authors" in "metadata"'), undefined, adding(file, ['metadata', ...(isObject(m.metadata) ? ['authors'] : [])], isObject(m.metadata) ? [''] : { authors: [''] }))
  if (format !== 3 && m.settings !== undefined) say('warning', file, ['settings'], tr('The game only reads "settings" with "format_version" 3'))
  if (header.pack_scope !== undefined && !['global', 'world', 'any'].includes(String(header.pack_scope))) say('error', file, ['header', 'pack_scope'], tr('"pack_scope" is global, world or any'), undefined, setting(file, ['header', 'pack_scope'], 'any'))
  const lit = pack.paths().find((p) => /\.texture_set\.json$/.test(p))
  if (lit && !(Array.isArray(m.capabilities) && m.capabilities.includes('pbr'))) say('warning', file, [], tr('Without "pbr" in "capabilities" the game ignores {0}', lit), undefined, adding(file, ['capabilities'], [...(Array.isArray(m.capabilities) ? m.capabilities : []), 'pbr']))
  if (Array.isArray(m.subpacks)) {
    const seen = new Set<string>()
    m.subpacks.forEach((x, i) => {
      if (!isObject(x) || typeof x.folder_name !== 'string') return
      if (seen.has(x.folder_name)) say('error', file, ['subpacks', i, 'folder_name'], tr('Two subpacks use the folder "{0}"', x.folder_name))
      seen.add(x.folder_name)
      if (!pack.paths().some((p) => p.startsWith(`subpacks/${x.folder_name as string}/`))) say('warning', file, ['subpacks', i, 'folder_name'], tr('There is no folder subpacks/{0}', x.folder_name))
    })
  }
}

/** What Mojang allows for all pictures together: every pixel counts four bytes. The smallest devices have room for 300 MB. */
const ROOM = 300 * 1024 * 1024
function memory(pack: Pack, paths: readonly string[], say: Say): void {
  const all = paths.filter((p) => /^textures\/.*\.png$/i.test(p)).map((p) => { const s = sizeOf(pack.bytes(p)); return { p, bytes: s ? s.w * s.h * 4 : 0 } }), sum = all.reduce((n, a) => n + a.bytes, 0)
  if (sum <= ROOM) return
  const big = all.sort((a, b) => b.bytes - a.bytes)[0]!
  say('warning', big.p, [], tr('All pictures together need {0} MB, small devices have 300', Math.round(sum / 1024 / 1024)), tr('This is the biggest one: {0} MB', Math.round(big.bytes / 1024 / 1024)))
}

function languages(pack: Pack, paths: readonly string[], say: Say): void {
  const file = 'texts/languages.json', there = paths.filter((p) => /^texts\/\w+\.lang$/.test(p)).map((p) => p.slice(6, -5)), list = pack.json(file)
  if (there.length && !pack.has(file)) say('warning', `texts/${there[0]!}.lang`, [], tr('Not used without texts/languages.json'), undefined, { label: tr('Make it'), safe: true, make: () => new Map([[file, `${JSON.stringify([...new Set(['en_US', ...there])], null, 2)}\n`]]) })
  if (Array.isArray(list)) {
    if (!list.includes('en_US')) say('warning', file, [], tr('"en_US" is missing. The game falls back to it'), undefined, { label: tr('Add {0}', '"en_US"'), safe: false, make: (p) => new Map([[file, set(p.text(file)!, [], ['en_US', ...(p.json(file) as Json[])])]]) })
    list.forEach((code, i) => typeof code === 'string' && !there.includes(code) && say('warning', file, [i], tr('There is no file texts/{0}.lang', code), undefined, dropping(file, [i])))
    const named = pack.json('texts/language_names.json')
    for (const code of there) {
      if (!list.includes(code)) say('warning', file, [], tr('texts/{0}.lang is not listed and not used', code), undefined, { label: tr('Add {0}', `"${code}"`), safe: true, make: (p) => new Map([[file, set(p.text(file)!, [(p.json(file) as Json[]).length], code)]]) })
      else if (!LANGUAGES.has(code) && !(Array.isArray(named) && named.some((n) => Array.isArray(n) && n[0] === code))) say('warning', file, [list.indexOf(code)], tr('Unknown language {0}. Name it in texts/language_names.json', code))
    }
  }
  for (const code of there) {
    const name = `texts/${code}.lang`, text = pack.text(name) ?? '', seen = new Map<string, number>()
    let at = 0
    for (const line of text.split('\n')) {
      const from = at, clean = line.replace(/\r$/, '')
      at += line.length + 1
      if (!clean.trim() || /^\s*#/.test(clean)) continue
      const key = clean.slice(0, clean.indexOf('=')).trim(), place = { from, to: from + clean.length }
      if (!clean.includes('=')) say('warning', name, place, tr('This line has no "=", so it is skipped'))
      else if (seen.has(key)) say('warning', name, place, tr('"{0}" stands here twice', key))
      seen.set(key, from)
    }
  }
}
function textures(pack: Pack, paths: readonly string[], say: Say): void {
  const lower = new Map(paths.map((p) => [p.toLowerCase().replace(/\.\w+$/, ''), p.replace(/\.\w+$/, '')]))
  /** A path of a picture as these files write it: without ending, in the right case. The game's own pictures are not known here. */
  const picture = (file: string, path: Path, v: Json | undefined): void => {
    if (typeof v !== 'string' || !v) return
    const bare = v.replace(/\.(png|tga|jpe?g)$/i, '')
    if (bare === v && pack.texturePath(v)) return
    const other = lower.get(bare.toLowerCase())
    if (bare !== v) say('warning', file, path, tr('Write the path of a picture without its ending'), undefined, setting(file, path, other ?? bare, true))
    else if (other) say('error', file, path, tr('The file is called "{0}"', other), tr('Big and small letters count'), setting(file, path, other, true))
    else say('info', file, path, tr('The pack has no picture "{0}"', v), tr('Fine if it is one of the game'))
  }
  for (const file of ['textures/item_texture.json', 'textures/terrain_texture.json']) {
    const j = pack.json(file)
    if (!isObject(j)) continue
    if (!isObject(j.texture_data)) {
      say('error', file, [], tr('The file needs "{0}"', 'texture_data'), undefined, adding(file, ['texture_data'], {}))
      continue
    }
    for (const [k, v] of Object.entries(j.texture_data)) {
      const at = ['texture_data', k, 'textures'], t = isObject(v) ? v.textures : undefined
      if (t === undefined) say('warning', file, ['texture_data', k], tr('"{0}" has no "textures"', k))
      else (Array.isArray(t) ? t : [t]).forEach((one, i) => picture(file, [...at, ...(Array.isArray(t) ? [i] : []), ...(isObject(one) ? ['path'] : [])], isObject(one) ? one.path : one))
    }
  }
  const terrain = pack.json('textures/terrain_texture.json'), book = pack.json('textures/flipbook_textures.json'), flip = 'textures/flipbook_textures.json'
  if (Array.isArray(book)) book.forEach((b, i) => {
    if (!isObject(b)) return
    for (const k of ['flipbook_texture', 'atlas_tile']) if (typeof b[k] !== 'string') say('error', flip, [i], tr('The entry needs "{0}"', k))
    picture(flip, [i, 'flipbook_texture'], b.flipbook_texture)
    if (typeof b.replicate === 'number' && b.replicate <= 0) say('error', flip, [i, 'replicate'], tr('Zero or less breaks the animation'), undefined, dropping(flip, [i, 'replicate'], true))
    if (typeof b.atlas_tile === 'string' && isObject(terrain) && isObject(terrain.texture_data) && terrain.texture_data[b.atlas_tile] === undefined) say('info', flip, [i, 'atlas_tile'], tr('terrain_texture.json of the pack has no "{0}"', b.atlas_tile), tr('Fine if it is one of the game'))
    const own = typeof b.flipbook_texture === 'string' ? pack.texturePath(b.flipbook_texture) : null, size = own && sizeOf(pack.bytes(own))
    if (size && size.h % size.w) say('warning', flip, [i, 'flipbook_texture'], tr('Frames do not fit: height {0}, width {1}', size.h, size.w))
  })
  const list = pack.json('textures/textures_list.json'), listed = 'textures/textures_list.json'
  if (Array.isArray(list)) list.forEach((v, i) => {
    if (typeof v !== 'string') return
    if (/\.(png|tga|jpe?g)$/i.test(v)) picture(listed, [i], v)
    else if (!pack.texturePath(v)) say('warning', listed, [i], tr('The file "{0}" does not exist', v), undefined, dropping(listed, [i]))
  })
  for (const file of paths.filter((p) => p.endsWith('.texture_set.json'))) {
    const j = pack.json(file), s = isObject(j) ? j['minecraft:texture_set'] : undefined
    if (!isObject(s)) {
      say('error', file, [], tr('The file needs "{0}"', 'minecraft:texture_set'))
      continue
    }
    const inside = (k: string): Path => ['minecraft:texture_set', k]
    if (s.color === undefined) say('error', file, ['minecraft:texture_set'], tr('The file needs "{0}"', 'color'), undefined, adding(file, inside('color'), file.split('/').pop()!.replace('.texture_set.json', '')))
    if (s.normal !== undefined && s.heightmap !== undefined) say('error', file, inside('heightmap'), tr('"{0}" and "{1}" exclude each other', 'normal', 'heightmap'), undefined, dropping(file, inside('heightmap')))
    if (s.metalness_emissive_roughness !== undefined && s.metalness_emissive_roughness_subsurface !== undefined) say('error', file, inside('metalness_emissive_roughness'), tr('"{0}" and "{1}" exclude each other', 'metalness_emissive_roughness', 'metalness_emissive_roughness_subsurface'), undefined, dropping(file, inside('metalness_emissive_roughness')))
    for (const [k, v] of Object.entries(s)) if (typeof v === 'string' && !v.startsWith('#') && !pack.texturePath(`${file.slice(0, file.lastIndexOf('/') + 1)}${v}`)) say('error', file, inside(k), tr('There is no picture "{0}" beside this file', v))
  }
}

function sounds(pack: Pack, say: Say): void {
  const file = 'sounds/sound_definitions.json', j = pack.json(file)
  if (!isObject(j)) return
  const all = isObject(j.sound_definitions) ? j.sound_definitions : j, root: string[] = all === j ? [] : ['sound_definitions']
  for (const [id, d] of Object.entries(all)) {
    if (id === 'format_version' || !isObject(d)) continue
    if (!Array.isArray(d.sounds)) {
      say('error', file, [...root, id], tr('"{0}" has no list "sounds"', id))
      continue
    }
    d.sounds.forEach((x, i) => {
      const name = isObject(x) ? x.name : x, at: Path = [...root, id, 'sounds', i, ...(isObject(x) ? ['name'] : [])]
      if (typeof name !== 'string') return
      if (/\.(ogg|wav|fsb)$/i.test(name)) return say('warning', file, at, tr('Write the path of a sound without its ending'), undefined, setting(file, at, name.replace(/\.\w+$/, ''), true))
      const own = ['.ogg', '.wav', '.fsb'].map((e) => name + e).find((p) => pack.has(p))
      if (!own) say('info', file, at, tr('The pack has no sound "{0}"', name), tr('Fine if it is one of the game'))
      else if ((pack.bytes(own)?.length ?? 0) > 500_000 && !(isObject(x) && x.stream === true)) say('info', file, [...root, id, 'sounds', i], tr('Big sound: use "stream" to save memory'), undefined, setting(file, [...root, id, 'sounds', i], { ...(isObject(x) ? (x as JsonObject) : { name }), stream: true }, true, tr('Add {0}', '"stream": true')))
    })
  }
}

/** Width and height of a PNG, without unpacking it. */
export function sizeOf(bytes: Uint8Array | undefined): { w: number; h: number } | null {
  if (!bytes || bytes.length < 24 || bytes[0] !== 137 || bytes[1] !== 80) return null
  const v = new DataView(bytes.buffer, bytes.byteOffset)
  return { w: v.getUint32(16), h: v.getUint32(20) }
}

function pictures(pack: Pack, paths: readonly string[], say: Say): void {
  if (!pack.has('pack_icon.png')) say('info', 'manifest.json', [], tr('No pack_icon.png: the game shows a gray picture'))
  for (const file of paths) {
    if (!file.endsWith('.png')) continue
    const size = sizeOf(pack.bytes(file))
    if (!size) say('error', file, [], tr('This is not a PNG file, whatever its name says'))
    else if (/^font\/glyph_[0-9A-F]{2}\.png$/i.test(file) && (size.w !== size.h || size.w % 16)) say('error', file, [], tr('Glyph sheets must be square, with a side divisible by 16'))
    else if (file === 'pack_icon.png' && size.w !== size.h) say('warning', file, [], tr('The icon of a pack should be square'))
    else if (Math.max(size.w, size.h) > 4096) say('warning', file, [], tr('{0} x {1} is too big for many devices (4096 at most)', size.w, size.h))
  }
}

