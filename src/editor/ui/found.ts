import { parse, type Json } from '../../core/json.ts'
import type { Files, Pack } from '../../core/pack/pack.ts'
import type { Cells, Layer } from '../../core/pixel/doc.ts'
import { layoutOf, markOf } from '../../core/templates/menus.ts'
import type { El } from '../../core/ui/build.ts'
import { isObject, Library } from '../../core/ui/library.ts'
import { builtinLibrary, openScreen, packSources } from '../../core/ui/screen.ts'
import { BLANK, HUD, linked, sceneFor } from '../start/kits.ts'
import { DEFAULT_SCENES, freeSceneName, newScene, sampleOf, titleMarks, type Scene } from './scenes.ts'

/**
 * The words of the menus and what their buttons open are sent by the server, and a PNG has no layers. So an exported pack carries
 * them in a file of its own. The game does not read it, and without it a pack that is opened again would have lost them.
 */
export const OWN_FILE = 'sponge.json'
/** The layers of one picture. {@link of} is the checksum of the file that they belong to: somebody else may have changed it. */
export interface KeptLayers { of: number; cells?: Cells; layers: (Pick<Layer, 'name' | 'visible' | 'locked' | 'opacity'> & { png: string })[] }
export interface Own { menus: Scene[] | null; layers: Record<string, KeptLayers>; /** The version of Sponge that wrote it. */ made?: string }
export const ownFile = ({ menus, layers, made }: Own): Uint8Array => new TextEncoder().encode(`${JSON.stringify({ ...(made ? { sponge: made } : {}), about: 'Words and arrows of the menus and layers of the pictures, for Sponge. Minecraft does not read this file.', ...(menus ? { menus } : {}), ...(Object.keys(layers).length ? { layers } : {}) }, null, 1)}\n`)

/** What may be in it, because packs come from anywhere. "?" may be missing, "*" is any name, and a list has one shape for all. */
const WORDS = { '*': '' }, SHAPE = {
  name: '', kind: '', title: '', 'text?': '', 'element?': '', 'subtitle?': '', 'actionbar?': '', 'chat?': [''], 'spot?': [0], 'extra?': WORDS, 'values?': WORDS, 'flags?': { '*': true }, 'lists?': { '*': [WORDS] },
  'sidebar?': { title: '', lines: [''] }, 'boss?': { text: '', fill: 0, color: '' }, 'inputs?': [{ kind: '', text: '', 'value?': '', 'options?': [''] }],
  'buttons?': [{ text: '', picture: '', 'kind?': '', 'to?': '', 'when?': '', 'each?': '', 'card?': { 'second?': '', 'price?': '', 'tag?': '', 'count?': '', 'note?': '', 'rarity?': 0, 'state?': '' } }],
}
const fits = (v: unknown, as: unknown): boolean => Array.isArray(as) ? Array.isArray(v) && v.every((x) => fits(x, as[0]))
  : isObject(as as Json) ? isObject(v as Json) && Object.entries(as as object).every(([k, shape]) => k === '*' ? Object.values(v as object).every((x) => fits(x, shape)) : (v as Record<string, unknown>)[k.replace('?', '')] === undefined ? k.endsWith('?') : fits((v as Record<string, unknown>)[k.replace('?', '')], shape))
  : typeof v === typeof as
const LAYERS = { '*': { of: 0, 'cells?': { kind: '', w: 0, h: 0, 'fps?': 0 }, layers: [{ name: '', visible: true, locked: true, opacity: 0, png: '' }] } }
const KINDS = 'form confirm input chest hud toast npc loading pause element'.split(' ')

export function readOwn(text: string | undefined): Own {
  const v = parse(text ?? '').value, all = isObject(v) && Array.isArray(v.menus) ? (v.menus as unknown as Scene[]).filter((s) => fits(s, SHAPE) && KINDS.includes(s.kind) && (!s.spot || s.spot.length === 2)) : []
  return { menus: all.length ? all.map(newScene) : null, layers: isObject(v) && fits(v.layers, LAYERS) ? (v.layers as unknown as Own['layers']) : {}, ...(isObject(v) && typeof v.sponge === 'string' ? { made: v.sponge } : {}) }
}
/** Whether a version has things that the other one does not know. The last number only counts repairs. */
export function isNewer(version: string, than: string): boolean {
  const [a, b] = [version, than].map((v) => /^(\d+)\.(\d+)\./.exec(v)?.slice(1).map(Number))
  return !!a && !!b && (a[0]! - b[0]! || a[1]! - b[1]!) > 0
}
/** Out of the files: in Sponge all of it is kept beside the pack, and a second place would be out of date soon. */
export function takeOwn(files: Files): Own {
  const bytes = files.get(OWN_FILE), own = readOwn(bytes && new TextDecoder().decode(bytes))
  if (own.menus || Object.keys(own.layers).length) files.delete(OWN_FILE)
  return own
}

/** What a pack says about its menus itself: one for every title that it has a design for, with words of ours. */
export function menusOf(pack: Pack, library = new Library(packSources(pack), builtinLibrary())): Scene[] {
  // the beginning of others only says that the window of the game is to go
  const marks = titleMarks(pack).filter((m, _, all) => !all.some((o) => o !== m && o.startsWith(m))).slice(0, 24)
  if (!marks.length) {
    const all = structuredClone(DEFAULT_SCENES)
    if (!pack.has('ui/server_form.json') && pack.has('ui/hud_screen.json')) all.unshift(...all.splice(1, 1))
    return all
  }
  let gray: string | undefined
  const out: Scene[] = [], style = /"mc_/.test(pack.text('ui/menus.json') ?? '') ? 'minecraft' : 'sponge'
  for (const mark of marks) {
    const id = layoutOf(mark), plain = mark.replace(/§./g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    const s = id && id !== 'free' ? sceneFor(id, style) : id ? { ...structuredClone(BLANK), buttons: Array.from({ length: buttonsOf(pack, mark) }, (_, i) => ({ text: `Button ${i + 1}`, picture: '' })) } : { ...structuredClone(DEFAULT_SCENES[0]!), name: plain || 'Menu' }
    const scene = { ...s, name: freeSceneName(out, s.name), title: mark + s.title.replace(id ? markOf(id) : '', '') }
    if (id || own(scene, library) !== (gray ??= own(DEFAULT_SCENES[0]!, library))) out.push(scene)
  }
  if (pack.has('ui/hud_screen.json')) out.push(structuredClone(HUD))
  return linked(out)
}
/** What of a pack is seen, whatever its texts say: other codes in a title only choose a color, and the form of the game stays. */
function own(scene: Scene, library: Library): string {
  const { sample, root } = sampleOf(scene, {}), { all } = openScreen(library, root, { width: 480, height: 270, sample })
  const seen = (e: El): boolean => { for (let at: El | null = e; at; at = at.parent) if (!at.visible || at.offState) return false; return true }
  return all.filter((e) => seen(e) && e.chain.at(-1)?.origin === 'pack').map((e) => e.id).join()
}
/** How many buttons are drawn into a free menu. */
function buttonsOf(pack: Pack, mark: string): number {
  const body = Object.values(pack.json('ui/menus.json') as Record<string, Json>).find((v) => isObject(v) && v.$free === mark)
  return JSON.stringify(body ?? {}).match(/@[\w.]*free_button"/g)?.length ?? 0
}

export function loadScenes(project: string, pack: Pack): Scene[] {
  try {
    const kept = JSON.parse(localStorage.getItem(`sponge:scenes:${project}`) ?? 'null') as Scene[] | null
    if (Array.isArray(kept) && kept.length) return kept.map((s) => newScene(s.inputs && s.title?.startsWith(markOf('input')) ? { ...s, kind: 'input' } : s))
  } catch {
    // what the pack says
  }
  return readOwn(pack.text(OWN_FILE)).menus ?? menusOf(pack)
}
