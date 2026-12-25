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
    expect(pack.history.done).toBe(before + 2 * HUD_PIECES.length)
    expect(hudMarks(pack)).toEqual(['coins:', 'gold:', 'quest:', 'bar:', 'note:', 'time:', 'coins2:', 'gold2:', 'quest2:', 'bar2:', 'note2:', 'time2:'])
    expect(checkPack(pack, library(pack), isVanillaFile, false).filter((f) => f.level !== 'info').map((f) => f.message)).toEqual([])
    expect(pack.text('ui/hud_screen.json')).toContain('hud_actionbar_text')
    for (let i = 0; i < 2 * HUD_PIECES.length; i++) pack.undo()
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
    // nothing before the first value, and nothing after the mark alone
    const there = (...titles: string[]) => [coins, bar].map((p) => findEl(show(pack, ...titles).root, p.name)!.visible)
    expect([there('VICTORY'), there('VICTORY', 'coins:'), there('bar:0', 'coins:7')]).toEqual([[false, false], [false, false], [true, true]])
  })
  it('a quest has several lines, coins stand beside their picture, a logo needs no title', () => {
    for (const skin of Object.values(SKINS)) {
      const pack = createPack('A', ''), [quest, coins, logo] = ['quest', 'coins', 'logo'].map((id) => putHudPiece(pack, piece(id), skin)) as [{ name: string }, { name: string }, { name: string; mark: string }]
      expect([logo.mark, hudMarks(pack)]).toEqual(['', ['quest:', 'gold:']])
      const s = show(pack, 'gold:7', 'quest:One\nTwo'), box = (...at: string[]) => s.layout.boxes.get(findEl(s.root, ...at)!)!
      expect([words(s, quest.name), words(s, coins.name)]).toEqual(['One|Two', '7'])
      const [outer, picture, text] = [box(coins.name), box(coins.name, 'image'), box(coins.name, 'text')] as const
      expect([picture.x >= outer.x, picture.x + picture.w <= text.x, text.x + text.w <= outer.x + outer.w]).toEqual([true, true, true])
      expect(Math.abs(picture.y + picture.h / 2 - (text.y + text.h / 2))).toBeLessThanOrEqual(1)
      expect(findEl(s.root, logo.name)!.visible).toBe(true)
    }
  })
  it('a time bar is full at first and lasts as long as its title', () => {
    const pack = createPack('A', ''), bar = putHudPiece(pack, piece('timer'), SKINS.sponge), s = show(pack, 'time:Go'), left = findEl(s.root, bar.name, 'left')!
    expect([words(s, bar.name), s.layout.boxes.get(left)!.w]).toEqual(['Go', 120])
    expect((pack.json('ui/pieces.json') as Record<string, unknown>)[`${bar.name}_time`]).toMatchObject({ duration: '$title_stay_time', from: ['100%', '100%'], to: [0, '100%'] })
    expect(findEl(show(pack, 'VICTORY').root, bar.name)!.visible).toBe(false)
  })
})
