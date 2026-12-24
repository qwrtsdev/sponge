import { describe, expect, it } from 'vitest'
import { createPack } from '../src/core/pack/create.ts'
import type { Pack } from '../src/core/pack/pack.ts'
import { freeNumber, PIECES } from '../src/core/templates/pieces.ts'
import { putComponent } from '../src/core/ui/components.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, findEl, openScreen, packSources, type Screen } from '../src/core/ui/screen.ts'

const start = (): Pack => {
  const pack = createPack('A', '')
  pack.editTexts('x', [['ui/own.json', '{ "namespace": "own", "root": { "type": "panel", "size": [300, 200], "controls": [] } }'], ['ui/_ui_defs.json', '{ "ui_defs": ["ui/own.json"] }']])
  return pack
}
const library = (pack: Pack): Library => new Library(packSources(pack), builtinLibrary())
const open = (pack: Pack, chosen = new Map<string, number>()): Screen => openScreen(library(pack), 'own.root', { width: 480, height: 270, sample: { values: {}, collections: {} }, chosen })
const add = (pack: Pack, id: string): string => putComponent(pack, library(pack), open(pack).root!, PIECES.find((p) => p.id === id)!.make(freeNumber(pack)))

describe('pieces', () => {
  it.each(PIECES.map((p) => [p.id]))('%s works twice in one pack, without a mistake', (id) => {
    const pack = start(), names = [add(pack, id), add(pack, id)], s = open(pack)
    expect(new Set(names).size).toBe(2)
    expect(s.notes).toEqual([])
    expect(checkPack(pack, library(pack), isVanillaFile, false).filter((f) => f.level !== 'info').map((f) => f.message)).toEqual([])
    // every picture that is named is there, and everything has a size
    for (const el of s.all) if (typeof el.props.texture === 'string' && el.props.texture.startsWith('textures/ui/menus/')) expect(pack.texturePath(el.props.texture)).toBeTruthy()
    for (const n of names) expect(Math.min(...Object.values(s.layout.boxes.get(findEl(s.root, n)!)!).slice(2, 4) as number[])).toBeGreaterThan(0)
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
  it('a switch is off at first', () => {
    const pack = start()
    add(pack, 'switch')
    const el = findEl(open(pack).root, 'switch1')!
    expect(el.children.map((c) => c.offState)).toEqual([true, false])
    expect(findEl(open(pack, new Map([[el.id, 1]])).root, 'switch1')!.children.map((c) => c.offState)).toEqual([false, true])
  })
})
