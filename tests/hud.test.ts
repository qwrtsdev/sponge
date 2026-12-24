import { describe, expect, it } from 'vitest'
import { newScene, sampleOf } from '../src/app/scenes.ts'
import { createPack } from '../src/core/pack/create.ts'
import type { Pack } from '../src/core/pack/pack.ts'
import { HUD_PIECES, hudMarks, putHudPiece } from '../src/core/templates/hud.ts'
import { addHud } from '../src/core/templates/menus.ts'
import { SKINS } from '../src/core/templates/skins.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, findEl, openScreen, packSources, type Screen } from '../src/core/ui/screen.ts'

const library = (pack: Pack): Library => new Library(packSources(pack), builtinLibrary())
/** The screen after these titles, the last one sent first. */
const show = (pack: Pack, ...titles: string[]): Screen => {
  const scenes = titles.map((title) => newScene({ kind: 'hud', title })), { sample, root } = sampleOf(scenes[0]!, {}, scenes.slice(1))
  return openScreen(library(pack), root, { width: 480, height: 270, sample })
}
const piece = (id: string) => HUD_PIECES.find((p) => p.id === id)!
const words = (s: Screen, name: string): string => (findEl(s.root, name, 'text') && s.layout.boxes.get(findEl(s.root, name, 'text')!)?.lines?.map((l) => l.glyphs.map((g) => g.char).join('')).join('|')) ?? ''

describe('pieces for the screen', () => {
  it.each(Object.values(SKINS))('go onto the screen without a mistake, twice, and leave what is there: $id', (skin) => {
    const pack = createPack('A', '')
    addHud(pack)
    const before = pack.history.done
    for (const p of [...HUD_PIECES, ...HUD_PIECES]) putHudPiece(pack, p, skin)
    expect(pack.history.done).toBe(before + 6)
    expect(hudMarks(pack)).toEqual(['coins:', 'bar:', 'note:', 'coins2:', 'bar2:', 'note2:'])
    expect(checkPack(pack, library(pack), isVanillaFile, false).filter((f) => f.level !== 'info').map((f) => f.message)).toEqual([])
    expect(pack.text('ui/hud_screen.json')).toContain('hud_actionbar_text')
    for (let i = 0; i < 6; i++) pack.undo()
    expect([pack.has('ui/pieces.json'), hudMarks(pack)]).toEqual([false, []])
  })
  it('keep their value when other titles come, and only marked titles are hidden', () => {
    const pack = createPack('A', ''), coins = putHudPiece(pack, piece('value'), SKINS.sponge), bar = putHudPiece(pack, piece('bar'), SKINS.sponge), note = putHudPiece(pack, piece('message'), SKINS.sponge)
    const s = show(pack, 'note:Hello', 'bar:25', 'coins:7', 'coins:5')
    expect(words(s, coins.name)).toBe('7')
    expect(s.builder.value(findEl(s.root, bar.name, 'fill')!, '#clip_ratio')).toBe(0.75)
    expect([words(s, note.name), findEl(s.root, note.name)!.visible]).toEqual(['Hello', true])
    const big = (x: Screen) => findEl(x.root, 'hud_title_text')?.visible ?? x.all.find((e) => e.chain.some((c) => c.path[0] === 'hud_title_text'))?.visible
    expect([big(s), big(show(pack, 'VICTORY', 'coins:7'))]).toEqual([false, true])
    expect(words(show(pack, 'VICTORY', 'coins:7'), coins.name)).toBe('7')
    expect(findEl(show(pack, 'VICTORY').root, note.name)!.visible).toBe(false)
  })
})
