import { expect, it } from 'vitest'
import { sceneFor } from '../src/editor/start/kits.ts'
import { played, sampleOf } from '../src/editor/ui/scenes.ts'
import type { JsonObject } from '../src/core/json.ts'
import { createPack } from '../src/core/pack/create.ts'
import { flowCode } from '../src/core/templates/flow.ts'
import { addMenu, layoutOf, placesOf } from '../src/core/templates/menus.ts'
import { serverCode } from '../src/core/templates/servers.ts'
import { stackThem, tidyStacks } from '../src/core/ui/auto.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { duplicateEl, removeEl } from '../src/core/ui/edit.ts'
import { freeButton, renumber } from '../src/core/ui/free.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, findEl, openScreen, packSources } from '../src/core/ui/screen.ts'

const FILE = 'ui/menus.json'
const start = () => {
  const pack = createPack('T', ''), mark = addMenu(pack, 'free'), scene = sceneFor('free')
  const open = (s = scene) => { const { sample, root } = sampleOf(s, {}); return openScreen(new Library(packSources(pack), builtinLibrary()), root, { width: 480, height: 270, sample }) }
  const seen = (s = scene) => { const o = open(s); return o.all.filter((e) => { for (let a: typeof e | null = e; a; a = a.parent) if (!a.visible || a.offState) return false; return e.type === 'label' }).map((e) => o.layout.boxes.get(e)?.text) }
  const indexes = () => ((pack.json(FILE) as JsonObject).free_body as { controls: JsonObject[] }).controls.map((c) => (Object.values(c)[0] as JsonObject).collection_index)
  return { pack, mark, scene, open, seen, indexes }
}

it('shows every button at its place, and what is sent for it', () => {
  const t = start()
  expect([t.mark, layoutOf('ui:free3:X'), placesOf('ui:free:X', 5)]).toEqual(['ui:free:', 'free', 5])
  expect(t.seen()).toEqual(expect.arrayContaining(['My menu', '§lPlay\n§r§e54 online', 'Shop', 'Friends', 'Rewards', 'Settings']))
  expect(freeButton(t.open().all.find((e) => e.type === 'label' && e.id.includes('friends'))!)?.name).toBe('friends')
  expect(checkPack(t.pack, new Library(packSources(t.pack), builtinLibrary()), isVanillaFile, false).filter((f) => f.level !== 'info')).toEqual([])
})

it('counts the buttons again when one is copied or taken away', () => {
  const t = start(), lib = () => new Library(packSources(t.pack), builtinLibrary()), before = t.pack.text(FILE)!
  const apply = (text: string) => { const r = renumber(text, t.pack.text(FILE)); t.pack.editText(FILE, 'x', r.text); return r.moves }
  expect(renumber(before, before)).toEqual({ text: before, moves: [] })
  // the copy of the second one comes last and has its words
  expect(apply(duplicateEl(t.pack, findEl(t.open().root, 'shop')!).edits.get(FILE)!)).toEqual([{ mark: 'ui:free:', from: [0, 1, 2, 3, 4, 1] }])
  expect(new Set(t.indexes())).toEqual(new Set([0, 1, 2, 3, 4, 5]))
  // without the first one all others move up
  expect(apply(removeEl(t.pack, lib(), findEl(t.open().root, 'play')!).get(FILE)!)).toEqual([{ mark: 'ui:free:', from: [1, 2, 3, 4, 5] }])
  // without the last one nothing gets another number, but the example has one less
  const last = t.open().all.find((e) => e.props.collection_index === 4)!
  expect(apply(removeEl(t.pack, lib(), last).get(FILE)!)).toEqual([{ mark: 'ui:free:', from: [0, 1, 2, 3] }])
})

it('there can be several, and both looks', () => {
  const t = start()
  expect([addMenu(t.pack, 'free'), addMenu(t.pack, 'free', 'minecraft')]).toEqual(['ui:free2:', 'ui:free3:'])
  for (const mark of ['ui:free:', 'ui:free2:', 'ui:free3:']) expect(t.seen({ ...t.scene, title: `${mark}Hello` }).filter((x) => x === 'Hello' || x === 'Shop'), mark).toHaveLength(2)
})

it('a hidden button keeps its number, in the preview and in the code', () => {
  const { scene } = start(), some = { ...scene, flags: { vip: false }, buttons: scene.buttons.map((b, i) => (i === 1 ? { ...b, when: 'vip' } : b)) }
  expect(played(some).buttons.map((b) => b.text.split('\n')[0])).toEqual(['§lPlay', '', 'Friends', 'Rewards', 'Settings'])
  expect(flowCode([some], some, 'js')).toContain("new Menu('ui:free:My menu', '', 5)")
  expect(serverCode(scene, 'js')).not.toContain('places')
})

it('its buttons can stand in a stack or a panel, and the server still knows them', () => {
  const t = start(), s = t.open(), r = stackThem(t.pack, ['rewards', 'settings'].map((n) => findEl(s.root, n)!), (e) => s.layout.boxes.get(e), 'stack')!
  for (const [k, v] of r.edits) t.pack.editText(k, 'x', renumber(tidyStacks(v), t.pack.text(k)).text)
  const o = t.open(), stack = o.all.find((e) => e.name === 'stack')!
  expect(stack.props.collection_name).toBe('form_buttons')
  expect(o.builder.indexOf(findEl(o.root, 'settings')!, 'form_buttons')).toBe(4)
  expect(t.seen()).toEqual(expect.arrayContaining(['Shop', 'Rewards', 'Settings']))
  expect(freeButton(findEl(o.root, 'settings')!)?.name).toBe('settings')
  // a copy in the stack is counted, too
  const more = renumber(tidyStacks(duplicateEl(t.pack, findEl(o.root, 'settings')!).edits.get(FILE)!), t.pack.text(FILE))
  expect(more.moves).toEqual([{ mark: 'ui:free:', from: [0, 1, 2, 3, 4, 4] }])
})
