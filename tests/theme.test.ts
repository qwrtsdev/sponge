import { expect, test } from 'vitest'
import { parse, type JsonObject } from '../src/core/json.ts'
import { createPack } from '../src/core/pack/create.ts'
import { createBitmap, parseHex, toHex } from '../src/core/pixel/image.ts'
import { CORNERS, DEFAULT_THEME, drawnByHand, MENU_ART, pictureOf, PICTURES, setLogo, setTheme, skinOf, themeOf, tooLight } from '../src/core/templates/art.ts'
import { frameComponent } from '../src/core/templates/frames.ts'
import { addMenu } from '../src/core/templates/menus.ts'
import { HUD_PIECES, putHudPiece } from '../src/core/templates/hud.ts'
import { addHud, GAME_PARTS, putPart } from '../src/core/templates/parts.ts'
import { SKINS } from '../src/core/templates/skins.ts'

const make = () => { const p = createPack('Test', '', () => 'x'); addMenu(p, 'grid'); return p }
const at = (name: string, x: number, y: number, theme = DEFAULT_THEME) => { const { bitmap: b } = pictureOf(name, theme); return toHex(b.px[y * b.width + x]!).slice(0, 7) }
const RED = { main: '#cc1122', end: null, panel: '#202024', button: '#33333a', corners: 'square' } as const

test('a theme paints every picture, and the default one changes nothing', () => {
  expect(at('bar', 3, 3)).toBe('#8a7226')
  expect(at('bar', 3, 3, RED)).toBe('#cc1122')
  expect(at('window', 5, 5, RED)).toBe('#202024')
  expect(at('button', 5, 5, RED)).toBe('#33333a')
  // gold stays gold
  expect(at('coin', 4, 4, RED)).toBe(at('coin', 4, 4))
  for (const name of Object.keys(PICTURES)) expect(pictureOf(name, { ...DEFAULT_THEME }).bitmap.px).toEqual(pictureOf(name).bitmap.px)
})

test('corners and the gradient of the title bar', () => {
  const clear = (name: string, corners: (typeof CORNERS)[number]) => { const { bitmap: b } = pictureOf(name, { ...RED, corners }); return [...b.px].filter((c) => c === 0).length }
  for (const name of Object.keys(MENU_ART)) {
    expect(clear(name, 'square')).toBe(0)
    expect(clear(name, 'round')).toBe(4)
    expect(clear(name, 'step')).toBe(16)
    expect(pictureOf(name, { ...RED, corners: 'step' }).slices).toBeGreaterThanOrEqual(3)
  }
  const { bitmap: b } = pictureOf('bar', { ...RED, main: '#0066aa', end: '#7700ff' }), row = 3 * b.width
  expect([toHex(b.px[row + 1]!).slice(0, 7), toHex(b.px[row + b.width - 2]!).slice(0, 7)]).toEqual([toHex(b.px[row + 1]!).slice(0, 7), expect.stringMatching(/^#7[4-7]0/)])
  expect(b.width).toBe(70)
})

test('menus that are there change, menus that come later follow, and one undo takes it back', () => {
  const p = make(), before = p.bytes('textures/ui/menus/bar.png')
  setTheme(p, RED)
  const bar = () => toHex(p.bitmap('textures/ui/menus/bar.png')!.px[3 * 8 + 3]!).slice(0, 7)
  expect([bar(), themeOf(p)]).toEqual(['#cc1122', RED])
  addMenu(p, 'input')
  addHud(p)
  expect(toHex(p.bitmap('textures/ui/menus/switch_on.png')!.px[3 * 20 + 3]!).slice(0, 7)).toBe('#cc1122')
  p.undo(); p.undo(); p.undo()
  expect([p.bytes('textures/ui/menus/bar.png'), themeOf(p)]).toEqual([before, null])
})

test('the logo stands beside the title and can go again', () => {
  const p = make(), text = p.text('ui/menus.json'), window = () => (parse(p.text('ui/menus.json')!).value as Record<string, JsonObject>).window!.controls as Record<string, JsonObject>[]
  setLogo(p, createBitmap(60, 20, new Uint32Array(1200).fill(parseHex('ffffff')!)))
  expect(window().map((c) => Object.keys(c)[0])).toEqual(['back', 'bar', 'title', 'logo', 'close@common.light_close_button', 'body'])
  expect(window()[3]!.logo!.size).toEqual([45, 15])
  setLogo(p, createBitmap(40, 40))
  expect([window().filter((c) => c.logo).length, window()[3]!.logo!.size]).toEqual([1, [15, 15]])
  expect(skinOf(p, 'sponge').logo).toEqual([40, 40])
  setLogo(p, null)
  expect(p.text('ui/menus.json')).toBe(text)
})

test('says when white letters would be hard to read', () => expect(['#ffffff', '#e4c4de', '#ffdd33', '#8a7226', '#cc1122', '#2f2c24'].map(tooLight)).toEqual([true, true, true, false, false, false]))

test('a frame of your own brings its pictures, and a second one gets another name', () => {
  const p = make(), look = { color: '#336699', edge: '#ffcc00', end: null, corners: 'step' } as const, b = frameComponent(p, 'button', look, 'Buy now!')
  expect([b.key, b.files.map(([f]) => f)]).toEqual(['buy_now@common.button', ['', '_hover', '_pressed'].flatMap((e) => ['png', 'json'].map((x) => `textures/ui/my/buy_now${e}.${x}`))])
  p.editTexts('x', b.files.map(([f, bytes]) => [f, f.endsWith('.json') ? new TextDecoder().decode(bytes) : bytes]))
  expect(toHex(p.bitmap('textures/ui/my/buy_now.png')!.px[5 * 10 + 5]!).slice(0, 7)).toBe('#336699')
  expect(frameComponent(p, 'bar', { ...look, end: '#ff0000' }, 'Buy now').body.texture).toBe('textures/ui/my/buy_now2')
})

test('a logo that is chosen later reaches every place for one, and leaves again', () => {
  const p = make()
  for (const id of ['loading', 'sidebar_logo', 'pause']) putPart(p, GAME_PARTS.find((x) => x.id === id)!, 'sponge')
  putHudPiece(p, HUD_PIECES.find((x) => x.id === 'logo')!, SKINS.sponge)
  const files = ['ui/pieces.json', 'ui/scoreboards.json', 'ui/pause_screen.json'], before = files.map((f) => p.text(f)), stars = () => files.map((f) => (p.text(f)!.match(/menus\/star"/g) ?? []).length + (p.text(f)!.match(/menus\/logo"/g) ?? []).length * 10)
  setLogo(p, createBitmap(60, 20, new Uint32Array(1200).fill(parseHex('ffffff')!)))
  // the name of the star stays beside it, for the way back
  expect(stars().map((n) => n >= 10)).toEqual([true, true, true])
  setLogo(p, null)
  expect(files.map((f) => p.json(f))).toEqual(before.map((t) => parse(t!).value))
})

test('a theme leaves alone what was drawn by hand, and no gold stays behind', () => {
  const p = make(), b = p.bitmap('textures/ui/menus/slot.png')!
  addMenu(p, 'store')
  p.writeBitmap('textures/ui/menus/slot.png', { ...b, px: b.px.map((c, i) => (i === 9 ? 0xff0000ff : c)) })
  expect(drawnByHand(p)).toEqual(['slot'])
  setTheme(p, RED)
  expect([p.bitmap('textures/ui/menus/slot.png')!.px[9], drawnByHand(p)]).toEqual([0xff0000ff, ['slot']])
  expect(p.text('ui/menus.json')!.replace(/\s/g, '')).not.toContain('[0.88,0.75,0.3]')
})
