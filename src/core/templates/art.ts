import { insert, parse, remove, set, stringify, type Json, type JsonObject, type Path } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { createBitmap, fromHsv, parseHex, paste, toHsv, type Bitmap } from '../pixel/image.ts'
import { encodePng } from '../pixel/png.ts'
import { RARITIES } from './rarities.ts'
import { ART, logoAt, rebrand, SKINS, type Skin, type SkinId } from './skins.ts'

/**
 * The pictures of our look, written as rows of letters. Every letter is a tone of one of three colors, so a menu theme gives all of
 * them other colors and corners without drawing anything anew.
 */
const line = (c: string, n: number): string => c.repeat(n)

/** The edge on top is light, the one below is thick and dark, like a block. The number is the border that does not stretch. */
export const MENU_ART: Record<string, [string, number]> = {
  window: ['kkkkkkkkkkkk kaaaaaaaaaak kabbbbbbbbak kabbbbbbbbak kabbbbbbbbak kabbbbbbbbak kabbbbbbbbak kabbbbbbbbak kabbbbbbbbak kaaaaaaaaaak kccccccccccc kkkkkkkkkkkk'.replace('kccccccccccc', 'kcccccccccck'), 4],
  bar: ['yyyyyyyy yYYYYYYy yYYYYYYy yYYYYYYy yYYYYYYy yYYYYYYy zzzzzzzz zzzzzzzz', 3],
  button: ['kkkkkkkkkk kddddddddk keeeeeeeek keeeeeeeek keeeeeeeek keeeeeeeek keeeeeeeek kffffffffk kffffffffk kkkkkkkkkk', 4],
  button_hover: ['yyyyyyyyyy yggggggggy yhhhhhhhhy yhhhhhhhhy yhhhhhhhhy yhhhhhhhhy yhhhhhhhhy yiiiiiiiiy yiiiiiiiiy yyyyyyyyyy', 4],
  button_pressed: ['yyyyyyyyyy yiiiiiiiiy yiiiiiiiiy yjjjjjjjjy yjjjjjjjjy yjjjjjjjjy yjjjjjjjjy yjjjjjjjjy yjjjjjjjjy yyyyyyyyyy', 4],
  slot: ['kkkkkkkk kllllllk kllllllk kllllllk kllllllk kllllllk kllllllk mmmmmmmm', 2],
}
const knob = (on: boolean): string => Array.from({ length: 10 }, (_, y) => {
  if (y === 0 || y === 9) return line('k', 20)
  const track = line(on ? 'Y' : 'l', 10), k = y === 1 ? line(on ? 'y' : 'g', 8) : y >= 7 ? line(on ? 'z' : 'h', 8) : line(on ? 'y' : 'g', 8)
  return `k${on ? track + k : k + track}k`
}).join(' ')
export const SWITCH_ART: Record<string, [string, number]> = { switch_on: [knob(true), 0], switch_off: [knob(false), 0] }

/** A switch: a frame, a track, and a knob on the left or right. */
const TICK = ['........', '.......y', '......yy', 'y....yy.', 'yy..yy..', '.yyyy...', '..yy....', '........']
const STAR = '....y.... ....y.... ...yyy... yyyyyyyyy .yyyyyyy. ..yyyyy.. ..yyzyy.. .yyz.zyy. .yz...zy.'
const box = (on: boolean): string => [line('k', 10), ...TICK.map((r) => `k${on ? r.replaceAll('.', 'l') : line('l', 8)}k`), line('k', 10)].join(' ')
const COIN = '..kkkkkk.. .kyyyyyyk. kyyyyyyyYk kyyYYYyyYk kyyYyyyyYk kyyYyyyyYk kyyYYYyyYk kyyyyyyyYk .kYYYYYYk. ..kkkkkk..'
/** Eight pictures beside each other: dots in a circle, and the bright one goes round. */
const RING = ((dots, tones) => Array.from({ length: 14 }, (_, y) => Array.from({ length: 8 * 14 }, (_, x) => {
  const at = dots.findIndex(([dx, dy]) => [0, 1].includes((x % 14) - dx!) && [0, 1].includes(y - dy!))
  return at < 0 ? '.' : tones[(Math.floor(x / 14) - at + 8) % 8]
}).join('')).join(' '))([[6, 0], [10, 2], [12, 6], [10, 10], [6, 12], [2, 10], [0, 6], [2, 2]], 'yyYYzzzz')
/** Diagonal stripes that fit to themselves on all sides. */
const STRIPES = Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => ((x + y) % 16 < 8 ? 'w' : '.')).join('')).join(' ')
/** Rays that become fainter to the outside. */
const RAYS = Array.from({ length: 96 }, (_, y) => Array.from({ length: 96 }, (_, x) => { const dx = x - 47.5, dy = y - 47.5, far = Math.hypot(dx, dy) / 48; return far > 1 || Math.floor(((Math.atan2(dy, dx) / Math.PI + 1) * 8 + 0.25) % 1 * 2) ? '.' : far < 0.4 ? 'A' : far < 0.65 ? 'B' : 'C' }).join('')).join(' ')
export const PICTURES: Record<string, [string, number]> = { ...MENU_ART, ...SWITCH_ART, check_on: [box(true), 0], check_off: [box(false), 0], star: [STAR, 0], coin: [COIN, 0], ring: [RING, 0], stripes: [STRIPES, 0], rays: [RAYS, 0],
  // speech: a box and the tail that hangs on it. ribbon: a band whose ends are folded back. dots: a page of a list
  speech: ['.3333333. 311111113 311111113 311111113 311111113 311111113 311111113 311111113 .3333333.', 3], tail: ['1111113 3111113 .311113 ..31113 ...3113 ....313 .....33', 0],
  ribbon: ['...kkkkkkkkkkkk... ...kyyyyyyyyyyk... ...kYYYYYYYYYYk... kkkkYYYYYYYYYYkkkk kzzkYYYYYYYYYYkzzk .kzkYYYYYYYYYYkzk. .kzkYYYYYYYYYYkzk. kzzkYYYYYYYYYYkzzk kzzkzzzzzzzzzzkzzk kkkkkkkkkkkkkkkkkk', 5], menu: ['1111111111 1111111111 .......... .......... 1111111111 1111111111 .......... .......... 1111111111 1111111111', 0],
  bubble: ['..3333333333.. .311111111113. 31111111111113 31133113311113 31133113311113 31111111111113 31111111111113 .311111111113. ..3111333333.. ..31133....... ..3133........ ..333.........', 0], gem: ['..333333.. .3VVVVVV3. 3V1VVVVUU3 3VVVVVVUU3 .3VVVVUU3. ..3VVUU3.. ...3VU3... ....33....', 0], blade: ['.......333 ......3113 .....3113. ....3113.. 33.3113... 313113.... .3113..... 32313..... 3233.3.... .3........', 0], arrow: ['...kkkkkk... ...kyyyyk... ...kyYYyk... ...kyYYyk... ...kyYYyk... kkkkyYYykkkk kyyyyYYyyyyk .kyYYYYYYyk. ..kyYYYYyk.. ...kyYYyk... ....kyyk.... .....kk.....', 0], fill: ['yyyy yyyy yyyy yyyy', 0], line: ['q', 0],
  // white ones get their color where they are used
  over: ['yyyyyyyy y......y y......y y......y y......y y......y y......y yyyyyyyy', 3], band: [STRIPES.replaceAll('w', 'y'), 0],
  frame: ['wwwwwwww w......w w......w w......w w......w w......w w......w wwwwwwww', 3],
  tag: ['KKKKKKKK KSSSSSSK KRRRRRRK KRRRRRRK KRRRRRRK KRRRRRRK KRRRRRRK KKKKKKKK', 3],
  lock: ['..333333.. .31111113. .31333313. .313..313. 3313333133 3111111113 3112332113 3112332113 3111221113 3222222223 .33333333.', 0],
  done: ['.........3 ........31 .......313 33....313. 313..313.. .313313... ..3113.... ...33..... ..........'.replaceAll('1', 'G'), 0] }

// ---- the theme ----

export const CORNERS = ['square', 'round', 'step', 'block'] as const
export interface MenuTheme {
  /** Title bar, chosen things, edges under the mouse. */
  main: string
  /** The title bar runs from the main color to this one. */
  end: string | null
  panel: string
  button: string
  corners: (typeof CORNERS)[number]
}
export const DEFAULT_THEME: MenuTheme = { main: '#8a7226', end: null, panel: '#2f2c24', button: '#524d3f', corners: 'square' }
/** The logo of the pack. It is a picture like any other, and can be drawn in the pixel editor. */
export const LOGO = `${ART}logo.png`
const FILE = `${ART}theme.json`

/** The tones of each color. The first one is the color itself. */
const TONES = { main: 'Yyz', panel: 'bakclmq', button: 'edfghij' } as const
const INKS: Record<string, string> = { k: '17150f', a: '4a463a', b: '2f2c24', c: '211f19', y: 'e0c04c', Y: '8a7226', z: '5e4d18', d: '6a6453', e: '524d3f', f: '37342a', g: '8d8569', h: '6e674f', i: '4b4636', j: '3d3a2f', l: '211f19', m: '4a463a', q: '8c856b' }
/** Colors that no theme changes. */
const ALWAYS: Record<string, string> = { w: 'ffffff', K: '1a0d0d', R: 'b8282c', S: 'dc5a5a', G: '5fdc55', V: 'b98af5', U: '7a3fc0', A: 'fff2b080', B: 'fff2b055', C: 'fff2b02a', 1: 'f2f2f2', 2: '9a9a9a', 3: '2a2a2e' }
const hex = (c: string): number => parseHex(c)!
const unit = (n: number): number => Math.max(0, Math.min(1, n))

function inksOf(theme: MenuTheme, main = hex(theme.main)): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(Object.entries(ALWAYS).map(([k, c]) => [k, hex(c)]))
  for (const part of ['main', 'panel', 'button'] as const) {
    const to = part === 'main' ? main : hex(theme[part]), base = TONES[part][0]!, [, s0, v0] = toHsv(hex(INKS[base]!)), [h, s, v] = toHsv(to)
    // a tone is as much lighter and paler than its color as it was before
    for (const t of TONES[part]) { const [, si, vi] = toHsv(hex(INKS[t]!)); out[t] = to === hex(DEFAULT_THEME[part]) ? hex(INKS[t]!) : t === base ? to : fromHsv(h, unit((s * si) / s0), unit(v + vi - v0)) }
  }
  return out
}
const mix = (a: number, b: number, t: number): number => [0, 8, 16].reduce((c, at) => (c | (Math.round(((a >>> at) & 255) * (1 - t) + ((b >>> at) & 255) * t) << at)) >>> 0, 0xff000000)

/** Things with a border that does not stretch. Switches and signs keep their form. */
const CORNERED = ['window', 'bar', 'button', 'button_hover', 'button_pressed', 'slot', 'frame', 'over']
/** Gold stays gold. */
const FIXED = ['coin', 'star']
const WIDE = 64
function cornered(b: Bitmap, corners: MenuTheme['corners']): void {
  const { width: w, height: h, px } = b, edge = px[Math.floor(h / 2) * w]!
  // read before anything changes: the lightest line at the edge
  const light = [px[w + 4]!, px[4]!, px[(h - 1) * w + 4]!].reduce((a, c) => (toHsv(c)[2] > toHsv(a)[2] ? c : a))
  for (const [ox, dx] of [[0, 1], [w - 1, -1]] as const) for (const [oy, dy] of [[0, 1], [h - 1, -1]] as const) {
    const put = (x: number, y: number, c: number): void => void (px[(oy + dy * y) * w + ox + dx * x] = c)
    if (corners === 'round') put(0, 0, 0)
    if (corners === 'step') for (const [x, y, c] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [2, 1, edge], [1, 2, edge], [2, 2, edge]] as const) put(x, y, c)
    if (corners === 'block') for (const [x, y] of [[1, 1], [2, 1], [1, 2], [2, 2]] as const) put(x, y, light)
  }
}

export function pictureOf(name: string, theme: MenuTheme = DEFAULT_THEME): { bitmap: Bitmap; slices: number | [number, number, number, number] } {
  if (CARD_ART.includes(name)) return cardPicture(name, theme)
  if (FIXED.includes(name)) theme = DEFAULT_THEME
  const [rows, slices] = PICTURES[name]!
  const lines = rows.split(' '), width = lines[0]!.length, wide = name === 'bar' && theme.end !== null, plain = inksOf(theme)
  const bitmap = createBitmap(wide ? WIDE + 6 : width, lines.length)
  for (let x = 0; x < bitmap.width; x++) {
    const from = !wide || x < 3 ? x : x >= WIDE + 3 ? x - (WIDE + 6 - width) : 3, inks = wide ? inksOf(theme, mix(hex(theme.main), hex(theme.end!), x / (bitmap.width - 1))) : plain
    lines.forEach((r, y) => { const c = r[from]!; bitmap.px[y * bitmap.width + x] = c === '.' ? 0 : inks[c]! })
  }
  if (!CORNERED.includes(name) || theme.corners === 'square') return { bitmap, slices }
  cornered(bitmap, theme.corners)
  return { bitmap, slices: Math.max(3, slices) }
}
/**
 * What the code in front of a card says, as one picture for each digit: rare_0 to rare_5 with the light behind the picture, edge_0 to
 * edge_5 only as a frame, state_6 to state_9 for normal, locked, chosen and done. They can be drawn anew like any other picture.
 */
export const CARD_ART = [...RARITIES.flatMap((_, i) => [`rare_${i}`, `edge_${i}`]), 'state_6', 'state_7', 'state_8', 'state_9']
function cardPicture(name: string, theme: MenuTheme): { bitmap: Bitmap; slices: number | [number, number, number, number] } {
  const [kind, digit] = name.split('_') as [string, string], n = Number(digit)
  if (kind === 'state') {
    const b = createBitmap(24, 24), sign = n === 7 ? 'lock' : n === 9 ? 'done' : null
    if (n === 7) b.px.fill(hex('00000080'))
    if (n === 8) paste(b, scaled(pictureOf('frame', theme).bitmap, 24, 24), 0, 0)
    // the sign stands in a corner that does not stretch
    if (sign) { const s = pictureOf(sign, theme).bitmap; s.px.forEach((c, i) => { if (c >>> 24) b.px[(3 + Math.floor(i / s.width)) * 24 + 3 + (i % s.width)] = c }) }
    return { bitmap: b, slices: [16, 16, 4, 4] }
  }
  const h = kind === 'rare' ? 24 : 8, b = createBitmap(8, h), rare = hex(RARITIES[n]!), dark = hex('0c0c10'), frame = scaled(pictureOf('frame', theme).bitmap, 8, h)
  // the light becomes stronger to the bottom
  if (kind === 'rare') b.px.forEach((_, i) => { if (frame.px[i] !== 0 || (Math.min(i % 8, 7 - (i % 8)) > 1) || (Math.floor(i / 8) > 1 && Math.floor(i / 8) < h - 2)) b.px[i] = mix(dark, rare, 0.1 + (Math.floor(i / 8 / 2) * 2 / h) * 0.34) })
  if (kind === 'rare' || n > 0) frame.px.forEach((c, i) => { if (c) b.px[i] = rare })
  return { bitmap: b, slices: 3 }
}
/** Larger, with borders of three pixels as they are. */
const scaled = (b: Bitmap, w: number, h: number): Bitmap => { const at = (i: number, to: number, from: number): number => (i < 3 ? i : i >= to - 3 ? i - to + from : 3), out = createBitmap(w, h); out.px.forEach((_, i) => { out.px[i] = b.px[at(Math.floor(i / w), h, b.height) * b.width + at(i % w, w, b.width)]! }); return out }

/** Whether white letters are hard to read on a color. */
export const tooLight = (color: string): boolean => { const c = hex(color), [r, g, b] = [c & 255, (c >>> 8) & 255, (c >>> 16) & 255].map((n) => ((n / 255 + 0.055) / 1.055) ** 2.4); return 1.05 / (0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05) < 3 }

/** The theme of a pack, or null for our own one. */
export function themeOf(pack: Pack): MenuTheme | null {
  const t = pack.has(FILE) ? (parse(pack.text(FILE) ?? '').value as Partial<MenuTheme> | undefined) : undefined, color = (v: unknown): v is string => typeof v === 'string' && parseHex(v) !== null
  if (!t || typeof t !== 'object') return null
  return { main: color(t.main) ? t.main : DEFAULT_THEME.main, end: color(t.end) ? t.end : null, panel: color(t.panel) ? t.panel : DEFAULT_THEME.panel, button: color(t.button) ? t.button : DEFAULT_THEME.button, corners: CORNERS.includes(t.corners!) ? t.corners! : 'square' }
}

/** Files of our pictures, by their names. The one beside a picture says how it stretches. */
export const artFiles = (names: Iterable<string>, theme?: MenuTheme | null): [string, Uint8Array][] => [...names].flatMap((name) => {
  if (!PICTURES[name] && !CARD_ART.includes(name)) return []
  const { bitmap, slices } = pictureOf(name, theme ?? undefined), side = `${stringify({ nineslice_size: slices, base_size: [bitmap.width, bitmap.height] })}\n`
  return [[`${ART}${name}.png`, encodePng(bitmap)], ...(slices ? [[`${ART}${name}.json`, new TextEncoder().encode(side)]] : [])] as [string, Uint8Array][]
})
/** The pictures of ours that something uses, with the files beside them. */
export const filesFor = (v: Json): [string, Uint8Array][] => artFiles(new Set([...JSON.stringify(v).matchAll(/"textures\/ui\/menus\/(\w+)"/g)].map((m) => m[1]!)))
const nameOf = (path: string): string => (path.startsWith(ART) ? path.slice(ART.length).replace(/\.\w+$/, '') : '')

/** Writes pictures that the pack does not have yet. Our own ones come in the colors of its theme. */
export function putFiles(pack: Pack, label: string, files: [string, Uint8Array][]): void {
  const own = new Map(artFiles(new Set(files.map(([p]) => nameOf(p))), themeOf(pack)))
  for (const [path, bytes] of files) if (!pack.has(path)) pack.editTexts(label, [[path, path.endsWith('.json') ? new TextDecoder().decode(own.get(path) ?? bytes) : own.get(path) ?? bytes]])
}

/** What makes the theme of a pack, for another one that shall look the same. */
export const themeFiles = (pack: Pack): [string, Uint8Array | string][] => [FILE, LOGO].flatMap((p) => (pack.has(p) ? [[p, p === FILE ? pack.text(p)! : pack.bytes(p)!] as [string, Uint8Array | string]] : []))
/** Changes whenever one of them does. */
export const themeKey = (pack: Pack): string => themeFiles(pack).map(([, b]) => (typeof b === 'string' ? b : `${b.length} ${b.reduce((a, x) => (a * 31 + x) | 0, 7)}`)).join(' ')

/** Pictures of ours that somebody has drawn on. */
export function drawnByHand(pack: Pack): string[] {
  const now = themeOf(pack) ?? DEFAULT_THEME
  return [...Object.keys(PICTURES), ...CARD_ART].filter((n) => { const b = pack.has(`${ART}${n}.png`) ? pack.bitmap(`${ART}${n}.png`) : null; if (!b) return false; const ours = pictureOf(n, now).bitmap; return b.width !== ours.width || b.height !== ours.height || b.px.some((c, i) => c !== ours.px[i] && (c >>> 24 || ours.px[i]! >>> 24)) })
}
/** Paints all of our pictures in the pack, and remembers the colors for the ones that come later. What was drawn by hand stays. */
export const setTheme = (pack: Pack, theme: MenuTheme): void => pack.together('Menu theme', () => {
  const kept = drawnByHand(pack), files = artFiles([...Object.keys(PICTURES), ...CARD_ART].filter((n) => pack.has(`${ART}${n}.png`) && !kept.includes(n)), theme)
  pack.editTexts('Menu theme', [...files.map(([p, bytes]) => [p, p.endsWith('.json') ? new TextDecoder().decode(bytes) : bytes] as const), [FILE, `${stringify({ ...theme })}\n`]])
})

// ---- the logo ----

/** Our look or the one of the game, with the logo of the pack if it has one. */
export function skinOf(pack: Pack, id: SkinId): Skin {
  const skin = SKINS[id], b = pack.has(LOGO) ? pack.bitmap(LOGO) : null
  if (!b) return skin
  const logo: [number, number] = [b.width, b.height]
  return { ...skin, logo, window: (title) => logoAt(skin.window(title), logo), ask: { ...skin.ask, frame: (title) => logoAt(skin.ask.frame(title), logo) } }
}

const brands = (v: Json | undefined, at: Path = []): [Path, JsonObject][] => Array.isArray(v) ? v.flatMap((x, i) => brands(x, [...at, i])) : v && typeof v === 'object' ? [...(Array.isArray((v as JsonObject).$brand) ? [[at, v as JsonObject] as [Path, JsonObject]] : []), ...Object.entries(v as JsonObject).flatMap(([k, x]) => brands(x, [...at, k]))] : []

/** Puts a logo into everything that has a place for one: title bars, loading screen, scoreboard, pause menu. New ones get it from {@link skinOf}. */
export const setLogo = (pack: Pack, logo: Bitmap | null): void => pack.together('Menu theme', () => {
  const file = 'ui/menus.json'
  pack.editTexts('Menu theme', [[LOGO, logo && encodePng(logo)]])
  const size: [number, number] | null = logo && [logo.width, logo.height]
  for (const path of pack.paths().filter((p) => /^ui\/.*\.json$/.test(p) && pack.text(p)!.includes('"$brand"'))) {
    let own = pack.text(path)!
    for (const [at, old] of brands(parse(own).value)) { const now = rebrand(old, size); own = set(set(own, [...at, 'texture'], now.texture!), [...at, 'size'], now.size!) }
    pack.editText(path, 'Menu theme', own)
  }
  let text = pack.text(file)
  if (!text) return
  for (const name of ['window', 'mc_window', 'full', 'mc_full', 'confirm_window', 'mc_confirm_window']) {
    const list = ((parse(text).value ?? {}) as Record<string, JsonObject>)[name]?.controls as JsonObject[] | undefined, at = list?.findIndex((c) => 'title' in c) ?? -1
    if (!list || at < 0) continue
    // it always stands right behind the title
    if (list[at + 1] && 'logo' in list[at + 1]!) text = remove(text, [name, 'controls', at + 1])
    const [title, added] = logoAt([{ title: { max_size: ['100% - 40px', ((list[at] as { title: JsonObject }).title.max_size as Json[])[1]!] } }], size) as [{ title: JsonObject }, JsonObject?]
    text = set(text, [name, 'controls', at, 'title', 'max_size'], title.title.max_size as Json)
    if (added) text = insert(text, [name, 'controls'], at + 1, added)
  }
  pack.editText(file, 'Menu theme', text)
})
