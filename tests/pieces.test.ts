import { describe, expect, it } from 'vitest'
import { createPack } from '../src/core/pack/create.ts'
import type { Pack } from '../src/core/pack/pack.ts'
import { CARD_ART } from '../src/core/templates/art.ts'
import { freeNumber, PIECES } from '../src/core/templates/pieces.ts'
import { SKINS, type SkinId } from '../src/core/templates/skins.ts'
import { putComponent } from '../src/core/ui/components.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { addTab, insideOf, setInside, tabsOf } from '../src/core/ui/inside.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, findEl, openScreen, packSources, type Screen } from '../src/core/ui/screen.ts'

const start = (): Pack => {
  const pack = createPack('A', '')
  pack.editTexts('x', [['ui/own.json', '{ "namespace": "own", "root": { "type": "panel", "size": [300, 200], "controls": [] } }'], ['ui/_ui_defs.json', '{ "ui_defs": ["ui/own.json"] }']])
  return pack
}
const library = (pack: Pack): Library => new Library(packSources(pack), builtinLibrary())
const open = (pack: Pack, chosen = new Map<string, number>()): Screen => openScreen(library(pack), 'own.root', { width: 480, height: 270, sample: { values: {}, collections: {} }, chosen })
/** The game has nothing like these, so they are ours in both looks. */
const OWN: Record<string, string[]> = { stripes: ['stripes'], drawer: ['menu'], speech: ['speech', 'tail'], ribbon: ['ribbon'], point: ['arrow'], rays: ['rays'], card_rarity: CARD_ART.toSorted(), card_state: CARD_ART.toSorted() }
const add = (pack: Pack, id: string, style: SkinId = 'sponge'): string => putComponent(pack, library(pack), open(pack).root!, PIECES.find((p) => p.id === id)!.make(freeNumber(pack), SKINS[style]))

describe('pieces', () => {
  it.each(PIECES.flatMap((p) => [[p.id, 'sponge'], [p.id, 'minecraft']] as [string, SkinId][]))('%s works twice in one pack, without a mistake, as %s', (id, style) => {
    const pack = start(), names = [add(pack, id, style), add(pack, id, style)], s = open(pack)
    // the look of the game needs none of our pictures
    if (style === 'minecraft') expect(pack.paths().filter((p) => p.endsWith('.png') && p !== 'pack_icon.png').sort()).toEqual((OWN[id] ?? []).map((n) => `textures/ui/menus/${n}.png`))
    expect(new Set(names).size).toBe(2)
    expect(s.notes).toEqual([])
    expect(checkPack(pack, library(pack), isVanillaFile, false).filter((f) => f.level !== 'info').map((f) => f.message)).toEqual([])
    // every picture that is named is there, and everything has a size
    for (const el of s.all) if (typeof el.props.texture === 'string' && el.props.texture.startsWith('textures/ui/menus/')) expect(pack.texturePath(el.props.texture)).toBeTruthy()
    // a value of a card has no size before the server sends it
    if (!id.startsWith('card_')) for (const n of names) expect(Math.min(...Object.values(s.layout.boxes.get(findEl(s.root, n)!)!).slice(2, 4) as number[])).toBeGreaterThan(0)
  })
  it('two scroll areas have their own content', () => {
    const pack = start()
    add(pack, 'scroll')
    add(pack, 'scroll')
    const names = Object.keys(pack.json('ui/pieces.json') as object)
    expect(names).toContain('scroll1_content')
    expect(names).toContain('scroll2_content')
  })
  it('one tab is on, and another one after a click', () => {
    const pack = start()
    add(pack, 'tabs')
    const pages = (s: Screen) => ['page0', 'page1'].map((n) => findEl(s.root, n)!.visible), shown = (s: Screen) => ['tabs1_0', 'tabs1_1'].map((n) => findEl(s.root, n)!.children.filter((c) => !c.offState).map((c) => c.name))
    expect([pages(open(pack)), shown(open(pack))]).toEqual([[true, false], [['on'], ['off']]])
    const after = open(pack, new Map([['tabs1', 1]]))
    expect([pages(after), shown(after)]).toEqual([[false, true], [['off'], ['on']]])
  })
  it('a popup is closed, opens with its button and closes with its cross', () => {
    const pack = start()
    add(pack, 'popup')
    const seen = (at?: number) => { const s = open(pack, at === undefined ? undefined : new Map([['popup1', at]])); expect(s.notes).toEqual([]); return findEl(s.root, 'popup1_window')!.visible }
    expect([seen(), seen(1), seen(0)]).toEqual([false, true, false])
    // it is no row of tabs, so no page can be added
    expect(tabsOf(pack, findEl(open(pack).root, 'popup1_open')!)).toBeFalsy()
    expect(insideOf(pack, findEl(open(pack).root, 'popup1')!).filter((g) => g.kind === 'text').map((g) => g.value)).toEqual(['Open', 'Title', 'Text'])
  })
  it('a switch is off at first', () => {
    const pack = start()
    add(pack, 'switch')
    const el = findEl(open(pack).root, 'switch1')!
    expect(el.children.map((c) => c.offState)).toEqual([true, false, true, true])
    expect(findEl(open(pack, new Map([[el.id, 1]])).root, 'switch1')!.children.map((c) => c.offState)).toEqual([false, true, true, true])
  })
  it('equal texts of a button are one, and change together', () => {
    const pack = start()
    add(pack, 'text_button')
    const el = findEl(open(pack).root, 'button1')!, found = insideOf(pack, el).filter((g) => g.kind === 'text')
    expect(found.map((g) => [g.value, g.places.length])).toEqual([['Button', 3]])
    pack.editTexts('x', [...setInside(pack, library(pack), found[0]!, 'Play')])
    expect(insideOf(pack, findEl(open(pack).root, 'button1')!).filter((g) => g.kind === 'text').map((g) => g.value)).toEqual(['Play'])
  })
  it('names of tabs are found although they are variables, and a third tab works', () => {
    const pack = start(), names = () => insideOf(pack, findEl(open(pack).root, 'tabs1')!).filter((g) => g.kind === 'text').map((g) => g.value)
    add(pack, 'tabs')
    expect(names()).toEqual(['First', 'Second', 'First page', 'Second page'])
    const first = insideOf(pack, findEl(open(pack).root, 'tabs1')!)[0]!
    pack.editTexts('x', [...setInside(pack, library(pack), first, 'Shop')])
    const before = pack.history.done
    // from anywhere in it, also from one tab
    addTab(pack, library(pack), tabsOf(pack, findEl(open(pack).root, 'tabs1_0')!)!, 'Third')
    expect(pack.history.done).toBe(before + 1)
    expect(names().slice(0, 3)).toEqual(['Shop', 'Second', 'Third'])
    const s = open(pack, new Map([['tabs1', 2]]))
    expect(s.notes).toEqual([])
    expect(['page0', 'page1', 'page2'].map((n) => findEl(s.root, n)!.visible)).toEqual([false, false, true])
    expect([0, 1, 2].map((i) => Math.round(s.layout.boxes.get(findEl(s.root, `tabs1_${i}`)!)!.w))).toEqual([60, 60, 60])
    expect(tabsOf(pack, findEl(open(pack).root, 'root') ?? open(pack).root!)?.tabs).toHaveLength(3)
  })
  it('the fill of a bar is found', () => {
    const pack = start()
    add(pack, 'progress')
    expect(insideOf(pack, findEl(open(pack).root, 'progress1')!).map((g) => [g.kind, g.value])).toEqual([['clip_ratio', 0.3]])
  })
})

it('every kind counts on, so a second one does not take the content of the first', () => {
  const pack = createPack('A', '')
  pack.editTexts('x', [['ui/own.json', '{ "namespace": "own", "root": { "type": "panel", "size": [300, 200], "controls": [] } }'], ['ui/_ui_defs.json', '{ "ui_defs": ["ui/own.json"] }']])
  for (const p of PIECES.filter((x) => x.group !== 'card')) expect([p.id, new Set([1, 2, 3].map(() => add(pack, p.id))).size]).toEqual([p.id, 3])
})
