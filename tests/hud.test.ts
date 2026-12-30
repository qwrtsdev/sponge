import { describe, expect, it } from 'vitest'
import { newScene, sampleOf } from '../src/editor/ui/scenes.ts'
import { createPack } from '../src/core/pack/create.ts'
import type { Pack } from '../src/core/pack/pack.ts'
import { HUD_PIECES, hudMarks, putHudPiece } from '../src/core/templates/hud.ts'
import { npcCode } from '../src/core/templates/npc.ts'
import { addHud, GAME_PARTS, putPart } from '../src/core/templates/parts.ts'
import { qrCode } from '../src/core/pixel/qr.ts'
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
    expect(hudMarks(pack)).toEqual(['', '2'].flatMap((n) => ['coins', 'gold', 'quest', 'bar', 'note', 'time', 'status', 'money', 'gems', 'kills', 'tap', 'map', 'alert'].map((m) => `${m}${n}:`)))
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
      const pack = createPack('A', ''), [quest, coins, logo] = ['quest', 'coins', 'logo'].map((id) => putHudPiece(pack, piece(id), skin)) as unknown as [{ name: string }, { name: string }, { name: string; mark: string }]
      expect([logo.mark, hudMarks(pack)]).toEqual(['', ['quest:', 'gold:']])
      const s = show(pack, 'gold:7', 'quest:One\nTwo'), box = (...at: string[]) => s.layout.boxes.get(findEl(s.root, ...at)!)!
      expect([words(s, quest.name), words(s, coins.name)]).toEqual(['One|Two', '7'])
      const [outer, picture, text] = [box(coins.name), box(coins.name, 'image'), box(coins.name, 'text')] as const
      expect([picture.x >= outer.x, picture.x + picture.w <= text.x, text.x + text.w <= outer.x + outer.w]).toEqual([true, true, true])
      expect(Math.abs(picture.y + picture.h / 2 - (text.y + text.h / 2))).toBeLessThanOrEqual(1)
      expect(findEl(s.root, logo.name)!.visible).toBe(true)
    }
  })
  it('a row has a title for each value, and a map moves its dot', () => {
    const pack = createPack('A', ''), row = putHudPiece(pack, piece('values'), SKINS.sponge), map = putHudPiece(pack, piece('map'), SKINS.sponge)
    expect([row.also, map.mark]).toEqual([['gems:', 'kills:'], 'map:'])
    const s = show(pack, 'map:025050Forest', 'money:10K', 'kills:3'), box = (...at: string[]) => s.layout.boxes.get(findEl(s.root, ...at)!)!
    // what was not sent takes no place
    const said = (...at: string[]): string => s.layout.boxes.get(findEl(s.root, ...at)!)?.text ?? ''
    expect([said(`${row.name}_1`, 'text'), said(`${row.name}_2`, 'text'), said(`${row.name}_3`, 'text'), said(map.name, 'place')]).toEqual(['§r10K', '', '§r3', '§rForest'])
    const land = box(map.name, 'land'), dot = box(map.name, 'dot')
    expect([(dot.x + dot.w / 2 - land.x) / land.w, (dot.y + dot.h / 2 - land.y) / land.h].map((n) => Math.round(n * 100))).toEqual([25, 50])
  })
  it('new parts make room for each other', () => {
    const pack = createPack('A', ''), names = ['logo', 'value', 'bar', 'coins', 'map', 'map', 'status', 'timer'].map((id) => putHudPiece(pack, piece(id), SKINS.sponge).name), all = pack.json('ui/pieces.json') as Record<string, { offset: number[]; size: (number | string)[]; anchor_from: string }>
    const at = names.map((n) => all[n]!).map((e) => ({ edge: e.anchor_from, y: e.offset[1]!, h: typeof e.size[1] === 'number' ? e.size[1] : 36 }))
    for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) if (a.edge === b.edge) expect([a, b, a.y + a.h <= b.y || b.y + b.h <= a.y]).toEqual([a, b, true])
  })
  it('a time bar is full at first and lasts as long as its title', () => {
    const pack = createPack('A', ''), bar = putHudPiece(pack, piece('timer'), SKINS.sponge), s = show(pack, 'time:Go'), left = findEl(s.root, bar.name, 'left')!
    expect([words(s, bar.name), s.layout.boxes.get(left)!.w]).toEqual(['Go', 120])
    expect((pack.json('ui/pieces.json') as Record<string, unknown>)[`${bar.name}_time`]).toMatchObject({ duration: '$title_stay_time', from: ['100%', '100%'], to: [0, '100%'] })
    expect(findEl(show(pack, 'VICTORY').root, bar.name)!.visible).toBe(false)
  })
})

describe('parts of the game', () => {
  const example = newScene({ kind: 'hud', title: '', actionbar: 'Line', sidebar: { title: 'Side', lines: ['One', 'Two'] }, chat: ['Hello', 'You'], boss: { text: 'Round 2', fill: 60, color: '#ec3500' } })
  const draw = (pack: Pack, scene = example, vars = {}): Screen => { const { sample, root } = sampleOf(scene, vars); return openScreen(library(pack), root, { width: 480, height: 270, sample }) }
  const seen = (s: Screen): string[] => s.all.filter((e) => { for (let a: typeof e | null = e; a; a = a.parent) if (!a.visible || a.offState || a.props.ignored === true) return false; return e.type === 'label' }).map((e) => s.layout.boxes.get(e)?.text ?? '').filter(Boolean)
  it('are in the preview without any design', () => {
    const s = draw(createPack('A', ''))
    expect(s.notes).toEqual([])
    expect(seen(s)).toEqual(expect.arrayContaining(['Line', 'Side', 'One', 'Two', '2', '1', 'Hello', 'You', 'Round 2']))
    expect(s.builder.value(findEl(s.root, 'bar', 'fill')!, '#clip_ratio')).toBeCloseTo(0.4)
    expect(seen(draw(createPack('A', ''), newScene({ kind: 'toast', title: 'News', text: 'More' })))).toEqual(['News', 'More'])
    // the parts of a game without values are not there
    expect(seen(draw(createPack('A', ''), newScene({ kind: 'hud', title: '' })))).toEqual([])
  })
  it.each(Object.values(SKINS))('get a design one by one, and the rest of a pack stays: $id', (skin) => {
    const pack = createPack('A', '')
    pack.editText('ui/scoreboards.json', 'x', '{ "namespace": "scoreboard", "scoreboard_sidebar/main": { "layer": 7 }, "mine": { "type": "panel" } }')
    const before = pack.history.done
    const parts = GAME_PARTS.filter((p) => !['sidebar_logo', 'npc', 'loading', 'pause'].includes(p.id))
    for (const p of [...parts, ...parts]) putPart(pack, p, skin.id)
    // the second time changes nothing
    expect(pack.history.done).toBe(before + parts.length)
    expect(pack.json('ui/scoreboards.json')).toMatchObject({ mine: { type: 'panel' }, 'scoreboard_sidebar/main': { layer: 7, alpha: 0.9 } })
    expect(checkPack(pack, library(pack), isVanillaFile, false).filter((f) => f.level !== 'info').map((f) => f.message)).toEqual([])
    const s = draw(pack)
    expect(s.notes).toEqual([])
    // no red numbers
    expect(seen(s).sort()).toEqual(['Hello', 'Line', 'One', 'Round 2', 'Side', 'Two', 'You'])
    const box = (...at: string[]) => s.layout.boxes.get(findEl(s.root, ...at)!)!, inside = (a: typeof outer, b: typeof outer) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h, outer = box('scoreboard_sidebar_player') && box('main')
    for (const e of s.all.filter((e) => e.name === 'scoreboard_sidebar_player' || e.name === 'displayed_objective')) expect(inside(s.layout.boxes.get(e)!, outer)).toBe(true)
    expect([inside(box('boss_name'), box('boss_health_panel', 'back')), inside(box('bar', 'fill'), box('boss_health_panel', 'back')), inside(box('chat_text'), box('chat_background'))]).toEqual([true, true, true])
  })
  it.each(Object.values(SKINS))('a logo lies on the scoreboard, and the plain one takes it away again: $id', (skin) => {
    const pack = createPack('A', ''), part = (id: string) => putPart(pack, GAME_PARTS.find((p) => p.id === id)!, skin.id)
    part('sidebar_logo')
    const s = draw(pack), box = (...at: string[]) => s.layout.boxes.get(findEl(s.root, ...at)!)!, frame = box('main'), logo = box('displayed_objective_background'), title = box('displayed_objective')
    expect(checkPack(pack, library(pack), isVanillaFile, false).filter((f) => f.level !== 'info').map((f) => f.message)).toEqual([])
    expect([logo.w, logo.y - frame.y, title.y >= logo.y + logo.h, frame.y + frame.h >= title.y + 10 + 20]).toEqual([skin.id === 'sponge' ? 36 : 32, 5, true, true])
    expect(Math.abs(logo.x + logo.w / 2 - frame.x - frame.w / 2)).toBeLessThanOrEqual(1)
    part('sidebar')
    const t = draw(pack)
    expect(findEl(t.root, 'displayed_objective_background')?.props.ignored ?? true).toBe(true)
    expect(t.layout.boxes.get(findEl(t.root, 'main')!)!.h).toBe(frame.h - 38)
  })
  it.each(Object.values(SKINS))('an NPC speaks and the world loads in our look: $id', (skin) => {
    const pack = createPack('A', ''), part = (id: string) => putPart(pack, GAME_PARTS.find((p) => p.id === id)!, skin.id)
    part('npc')
    part('loading')
    expect(checkPack(pack, library(pack), isVanillaFile, false).filter((f) => f.level !== 'info').map((f) => f.message)).toEqual([])
    const s = draw(pack, newScene({ kind: 'npc', title: 'Mira', text: 'Hello', buttons: ['One', 'Two', 'Three'].map((text) => ({ text, picture: '' })) }))
    expect(s.notes).toEqual([])
    expect(seen(s).sort()).toEqual(['Hello', 'Mira', 'One', 'Three', 'Two'])
    const at = (n: string) => s.layout.boxes.get(findEl(s.root, n)!)!, inside = (_: string, p: { x: number; y: number; w: number; h: number }, q: typeof p) => p.x >= q.x && p.y >= q.y && p.x + p.w <= q.x + q.w && p.y + p.h <= q.y + q.h
    const npc = s.layout.boxes.get(s.root!)!
    expect(['answer0', 'answer2', 'figure', 'words'].map((n) => inside(n, at(n), npc))).toEqual([true, true, true, true])
    expect([at('answer1').y, at('answer2').x, at('answer1').x > at('answer0').x + at('answer0').w]).toEqual([at('answer0').y, at('answer0').x, true])
    const l = draw(pack, newScene({ kind: 'loading', title: 'Joining', text: 'Building terrain' }))
    expect([l.notes, seen(l).sort()]).toEqual([[], ['Building terrain', 'Joining']])
    // the game moves menus in from the edges of a tablet. The background reaches the edges anyway, or the one of the game shows around it
    const t = openScreen(library(pack), 'pieces.loading', { width: 590, height: 410, inset: [15, 4.4], sample: { values: {}, collections: {} } as never }), back = t.layout.boxes.get(findEl(t.root, 'back')!)!
    expect([back.x <= 0, back.y <= 0, back.x + back.w >= 590, back.y + back.h >= 410]).toEqual([true, true, true, true])
  })
  it.each(Object.values(SKINS))('the pause menu keeps what the game needs, and the Discord button opens a window: $id', (skin) => {
    const pack = createPack('A', '')
    putPart(pack, GAME_PARTS.find((p) => p.id === 'pause')!, skin.id, 'https://discord.gg/sponge/')
    expect(checkPack(pack, library(pack), isVanillaFile, false).filter((f) => f.level !== 'info').map((f) => f.message)).toEqual([])
    const text = pack.text('ui/pause_screen.json')!
    // never the whole screen: without these two a player is trapped
    for (const name of ['return_to_game_button', 'quit_button', 'pause_screen"']) expect(text).not.toContain(name)
    const s = draw(pack, newScene({ kind: 'pause', title: '' })), window = (x: Screen) => findEl(x.root, 'links_window')!.visible
    expect([s.notes, seen(s).sort(), window(s)]).toEqual([[], ['Join our Discord', 'Resume Game', 'Save & Quit', 'Settings', 'Store'], false])
    const address = findEl(s.root, 'links_window', 'address')!
    expect(address.props.text).toBe('discord.gg/sponge')
    // the picture is the code with a white border of four dots
    const qr = pack.bitmap('textures/ui/menus/qr.png')!, code = qrCode('https://discord.gg/sponge')!
    expect([qr.width, qr.px[4 * qr.width + 4], qr.px[0]]).toEqual([code.length + 8, 0xff000000, 0xffffffff])
  })
  it('code for the dialog of an NPC, or a menu where there is none', () => {
    const s = { title: 'Mira', text: 'Hello', buttons: [{ text: '§aYes', picture: '' }, { text: 'No', picture: '' }] }
    expect(npcCode(s, 'js')).toMatch(/dialogue open[^]*\['Yes', 'No'\]/)
    expect(npcCode(s, 'java')).toContain('new FormWindowDialog("Mira", "Hello", npc)')
    for (const e of ['php', 'python', 'lse', 'geyser'] as const) expect(npcCode(s, e)).toMatch(/no call for the dialog[^]*Mira/)
  })
  it('hearts of phones are in the corner, others above the hotbar', () => {
    const { sample } = sampleOf(example, { $pocket_screen: true }), { sample: desktop } = sampleOf(example, {})
    expect([sample.values['#hud_visible_centered'], sample.values['#hud_visible_not_centered'], desktop.values['#hud_visible_centered'], desktop.values['#hud_visible_not_centered']]).toEqual([false, true, true, false])
  })
})
