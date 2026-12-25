import { expect, it } from 'vitest'
import { createPack } from '../src/core/pack/create.ts'
import { HUD_PIECES, putHudPiece } from '../src/core/templates/hud.ts'
import { SKINS } from '../src/core/templates/skins.ts'
import { covered, safeOf } from '../src/core/ui/safe.ts'
import { builtinLibrary, findEl, guiSize, openScreen, packSources } from '../src/core/ui/screen.ts'
import { Library } from '../src/core/ui/library.ts'

const TABLET = guiSize(2360, 1640, false, 4), safe = safeOf('touch', TABLET.w, TABLET.h, true)
const near = (box: { x: number; y: number; w: number; h: number }, x: number, y: number, w: number, h: number) => [box.x - x, box.y - y, box.w - w, box.h - h].forEach((d) => expect(Math.abs(d)).toBeLessThan(1.2))
/** A piece on this screen, with its title sent. */
const piece = (id: string) => {
  const pack = createPack('T', ''), p = HUD_PIECES.find((x) => x.id === id)!, { name, mark } = putHudPiece(pack, p, SKINS.sponge)
  const s = openScreen(new Library(packSources(pack), builtinLibrary()), 'hud.root_panel', { width: TABLET.w, height: TABLET.h, inset: safe.inset, sample: { values: { '#hud_title_text_string': mark + p.value }, collections: {}, factories: { hud_title_text_factory: [{ control: 'hud_title_text', vars: { $title_text: mark + p.value } }] }, vars: {}, kept: [mark + p.value] } as never })
  return s.layout.boxes.get(findEl(s.root, name)!)!
}

it('is where the game has it on an iPad, measured in screenshots', () => {
  expect(TABLET).toMatchObject({ w: 590, h: 410 })
  const of = (sign: string) => safe.buttons.filter((b) => b.sign === sign)
  near(of('up')[0]!, 67.5, 205.6, 64.4, 64.4)
  near(of('left')[0]!, 3.5, 269.7, 64.4, 64.4)
  near(of('jump')[0]!, 498, 272.3, 65.7, 65.7)
  near(of('menu')[0]!, 267.3, 5.3, 17.7, 17.7)
  near(of('slot')[0]!, 194.1, 382.3, 20.2, 21.5)
  near(piece('quest'), 20.9, 165.2, 120.1, 39.5)
})

it('says which buttons lie on something', () => {
  expect(covered(safe, [piece('quest')]).size).toBe(0)
  near(piece('message'), 255.5, 26.4, 79, 26)
  expect(covered(safe, [piece('message')]).size, 'the message comes below the buttons at the top').toBe(0)
  expect(covered(safe, [{ x: 250, y: 0, w: 40, h: 20 }]).size).toBe(2)
  expect(covered(safe, [{ x: 250, y: 0, w: 0, h: 20 }]).size).toBe(0)
})

it('knows other screens', () => {
  expect(safeOf('computer', 480, 270, false)).toEqual({ inset: [0, 0], buttons: [], fits: { x: 52, y: 10, w: 376, h: 250 } })
  expect(safeOf('tv', 480, 270, true)).toEqual({ inset: [24, 13.5], buttons: [], fits: null })
  // the walking arrows do not reach the hotbar of a phone, and everything is on the screen
  const phone = safeOf('touch', 480, 216, true)
  for (const b of phone.buttons) expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= 480 && b.y + b.h <= 216).toBe(true)
})
