import { tr } from '../../i18n/tr.ts'
import { checkPath, kindOf, type Content, type Pack } from './pack.ts'

/** Files that the game finds by their name, and the folder where it looks. The empty one is the top of the pack. */
const HOMES: Record<string, string> = {
  'pack_icon.png': '', 'sounds.json': '', 'blocks.json': '', 'biomes_client.json': '',
  '_ui_defs.json': 'ui', '_global_variables.json': 'ui',
  'sound_definitions.json': 'sounds', 'music_definitions.json': 'sounds',
  'item_texture.json': 'textures', 'terrain_texture.json': 'textures', 'flipbook_textures.json': 'textures',
  'languages.json': 'texts', 'language_names.json': 'texts',
}
/** Folders with a purpose of their own. In others, such as "assets", somebody may keep whatever the pack names there. */
const TAKEN = new Set(['', 'ui', 'texts', 'sounds', 'forms', 'textures', 'font'])

const known = new WeakMap<Pack, Set<string>>()
/**
 * Whether the pack names something in this folder. That looks through all of its texts, where some packs write every letter as a number,
 * so a folder that is named once is not looked for again.
 */
function uses(pack: Pack, folder: string): boolean {
  const all = known.get(pack) ?? new Set()
  known.set(pack, all)
  if (all.has(folder)) return true
  const at = new RegExp(`[^\\w/]${folder.replace(/\W/g, '\\$&')}/`), plain = (t: string): string => t.replace(/\\u([0-9a-f]{4})/gi, (_, n: string) => String.fromCharCode(parseInt(n, 16))).replaceAll('\\/', '/')
  const found = pack.paths().some((p) => p.endsWith('.json') && at.test(plain(pack.text(p)!)))
  if (found) all.add(folder)
  return found
}

/** Files that lie where the game, or whoever reads the pack, does not look for them, and why. */
export function misplaced(pack: Pack): Map<string, string> {
  const out = new Map<string, string>()
  for (const path of pack.paths()) {
    const inner = path.replace(/^subpacks\/[^/]+\//, ''), before = path.slice(0, path.length - inner.length), parts = inner.split('/'), name = parts.pop()!, folder = parts.join('/'), top = parts[0] ?? ''
    const home = HOMES[name] ?? (/^glyph_[0-9A-F]{2}\.(png|tga)$/i.test(name) ? 'font' : /\.lang$/i.test(name) ? 'texts' : undefined)
    // languages have letters of their own, such as texts/ja_JP/font
    if (home !== undefined && folder !== home && !/^texts\/\w+\/font$/.test(folder) && !pack.has(`${before}${home && `${home}/`}${name}`)) {
      out.set(path, home ? tr('{0} belongs in the folder {1}', name, home) : tr('{0} belongs outside of all folders', name))
      continue
    }
    if (home !== undefined || path === 'manifest.json') continue
    const kind = kindOf(inner), away = (right: string): boolean => top !== right && (TAKEN.has(top) || !uses(pack, top))
    if (kind === 'texture' || /\.jpe?g$/i.test(name)) {
      if (top !== 'font' && away('textures')) out.set(path, tr('Pictures belong in the folder {0}', 'textures'))
    } else if (kind === 'sound') {
      if (away('sounds')) out.set(path, tr('Sounds belong in the folder {0}', 'sounds'))
    } else if (/\.json$/i.test(name) && TAKEN.has(top)) {
      const text = pack.text(path)!
      if (/"namespace"\s*:/.test(text)) {
        if (top !== 'ui') out.set(path, tr('Menus belong in the folder {0}', 'ui'))
      } else if (folder !== 'forms' && /"rows"\s*:/.test(text) && /"kind"\s*:\s*"(custom|message)"/.test(text)) out.set(path, tr('Forms belong in the folder {0}', 'forms'))
    }
  }
  return out
}

/** The JSON files that name a picture or a sound, also with a name that is put together from a piece and something that counts. */
export function namedIn(pack: Pack, path: string): string[] {
  const bare = path.replace(/\.\w+$/, '')
  return pack.paths().filter((p) => {
    if (!p.endsWith('.json') || p === path) return false
    const text = pack.text(p)!
    return text.includes(`"${bare}"`) || text.includes(`"${path}"`) || [...text.matchAll(/'([^'"\n]*\/[^'"\n]*)'/g)].some(([, piece]) => bare.startsWith(piece!))
  })
}

/**
 * What changes when files go somewhere else: they themselves, the borders that belong to a picture, and every place of the pack that
 * names them. {@link places} is how many these are. {@link lost} is a picture that a menu does not find any more: its name is put
 * together from a piece, such as 'textures/ui/menus/state_' and a number, and others with this piece stay where they are.
 */
export function moving(pack: Pack, wanted: Iterable<readonly [string, string]>): { moves: Map<string, string>; edits: Map<string, Content>; places: number; lost: string | null } {
  const moves = new Map(wanted), bare = (path: string): string => path.replace(/\.\w+$/, ''), names = new Map<string, string>(), edits = new Map<string, Content>()
  for (const [from, to] of [...moves]) if (kindOf(from) === 'texture') {
    const [a, b] = [`${bare(from)}.json`, `${bare(to)}.json`]
    if (!moves.has(a) && !pack.has(b) && /"nineslice_size"/.test(pack.text(a) ?? '')) moves.set(a, b)
  }
  for (const [from, to] of moves) {
    if (from === 'manifest.json') throw new Error(tr('{0} belongs outside of all folders', from))
    if (pack.has(checkPath(to)) && !moves.has(to)) throw new Error(tr('{0} exists already', to))
    names.set(from, to)
    // menus and sounds name a file without its ending
    if (['texture', 'sound'].includes(kindOf(from))) names.set(bare(from), bare(to))
  }
  let places = 0, lost: string | null = null
  const pieces = (value: string): string => value.replace(/'([^']*\/[^']*)'/g, (all, piece: string) => {
    const hits = pack.paths().filter((p) => p.startsWith(piece) && ['texture', 'sound'].includes(kindOf(p))), moved = hits.find((p) => moves.has(p))
    if (!moved) return all
    const end = moved.slice(piece.length), to = moves.get(moved)!, next = names.get(piece) ?? to.slice(0, to.length - end.length)
    if (!names.has(piece) && !hits.every((p) => moves.get(p) === next + p.slice(piece.length))) return (lost ??= moved), all
    places++
    return `'${next}'`
  })
  for (const path of pack.paths()) {
    if (!path.endsWith('.json')) continue
    const text = pack.text(path)!
    const next = text.replace(/("(?:[^"\\\n]|\\.)*"\s*:\s*)?"((?:[^"\\\n]|\\.)*)"/g, (all, key: string | undefined, value: string) => {
      const to = names.get(value)
      // a name without a folder can be anything, but not where a picture is asked for
      if (to === undefined) return value.includes("'") ? `${key ?? ''}"${pieces(value)}"` : all
      return !value.includes('/') && !/texture/.test(key ?? '') ? all : (places++, `${key ?? ''}"${to}"`)
    })
    if (next !== text) edits.set(moves.get(path) ?? path, next)
  }
  for (const [from, to] of moves) if (!edits.has(to)) edits.set(to, pack.bytes(from)!)
  for (const from of moves.keys()) if (!edits.has(from)) edits.set(from, null)
  return { moves, edits, places, lost }
}
