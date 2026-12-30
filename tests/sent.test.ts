import { expect, it } from 'vitest'
import { sceneFor } from '../src/editor/start/kits.ts'
import { newScene, sampleOf, type Scene } from '../src/editor/ui/scenes.ts'
import { allSent, rowOf, sentTo, sortRow } from '../src/editor/ui/sent.ts'
import { createPack } from '../src/core/pack/create.ts'
import { HUD_PIECES, putHudPiece } from '../src/core/templates/hud.ts'
import { addMenu, type LayoutId } from '../src/core/templates/menus.ts'
import { SKINS } from '../src/core/templates/skins.ts'
import type { El } from '../src/core/ui/build.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, openScreen, packSources } from '../src/core/ui/screen.ts'

const open = (pack: ReturnType<typeof createPack>, scene: Scene) => {
  const lib = new Library(packSources(pack), builtinLibrary()), { sample, root } = sampleOf(scene, {}), size = { width: 480, height: 270 }, screen = openScreen(lib, root, { ...size, sample })
  return { screen, sent: (el: El) => sentTo(el, scene, [], pack, lib, { root, ...size, vars: {} }) }
}
const words = (screen: ReturnType<typeof open>['screen'], text: string): El => {
  const seen = (e: El | null): boolean => !e || (e.visible && !e.offState && seen(e.parent))
  return screen.all.find((e) => e.type === 'label' && seen(e) && screen.layout.boxes.get(e)?.text?.includes(text))!
}

it.each<[LayoutId, string, string]>([['confirm', 'Delete this home', 'title'], ['confirm', 'The place disappears', 'text'], ['confirm', 'Keep', 'button1'], ['grid', 'Duels', 'button1'], ['quests', 'Break 10 beds', 'button1'], ['shop', 'Iron   ', 'text'], ['input', 'Nickname', 'input1'], ['list', 'Protect your bed', 'text']])('in "%s" the text "%s" comes from %s, and gets another one', (id, text, from) => {
  const pack = createPack('T', ''), scene = sceneFor(id)
  addMenu(pack, id)
  const { screen, sent } = open(pack, scene), found = sent(words(screen, text)).filter((f) => f.kind === 'text')
  expect(found.map((f) => f.id)).toEqual([from])
  const after = open(pack, found[0]!.put(scene, 'My own words')).screen
  expect(words(after, 'My own words'), 'is seen').toBeDefined()
  // the menu is still the same one, because its mark was kept
  expect(after.all.length).toBeGreaterThan(20)
})

it('gives a title without its mark, and keeps the mark and the bar of a quest', () => {
  const pack = createPack('T', '')
  addMenu(pack, 'quests')
  const scene = sceneFor('quests'), all = allSent(scene, pack), of = (id: string) => all.find((f) => f.id === id)!
  expect(of('title').value).toBe('Quests')
  expect(of('title').put(scene, 'Mine').title).toBe('ui:quests:Mine')
  expect(of('button0').put(scene, 'New').buttons[0]!.text).toBe('§0§6§7§rNew')
})

it('knows the value of a piece on the screen, and what is written in the pack', () => {
  const pack = createPack('T', ''), piece = HUD_PIECES.find((p) => p.id === 'coins')!, { mark } = putHudPiece(pack, piece, SKINS.sponge)
  const { screen, sent } = open(pack, newScene({ name: 'S', kind: 'hud', title: `${mark}340` })), found = sent(words(screen, '340'))
  expect(found.map((f) => [f.id, f.value])).toEqual([['title', '340']])
  expect(sent(screen.root!.children[0]!)).toEqual([])
})

it('sorts the rows of the example', () => {
  const pack = createPack('T', ''), scene = newScene({ name: 'S', title: 'Menu', buttons: [{ text: 'A', picture: '' }, { text: 'B', picture: '', kind: 'header' }, { text: 'C', picture: '' }] })
  const { screen } = open(pack, scene), order = (s: Scene) => s.buttons.map((b) => b.text).join('')
  let at: El | null = words(screen, 'B')
  while (at && !rowOf(screen.builder, at, scene)) at = at.parent
  expect(rowOf(screen.builder, at!, scene)).toEqual({ list: 'buttons', index: 1 })
  expect([0, 1, 2, 3].map((to) => order(sortRow(scene, { list: 'buttons', index: 1 }, to)))).toEqual(['BAC', 'ABC', 'ABC', 'ACB'])
})
