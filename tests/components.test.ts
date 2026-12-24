import { describe, expect, it } from 'vitest'
import { createPack } from '../src/core/pack/create.ts'
import { addMenu } from '../src/core/templates/menus.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { putComponent, takeComponent } from '../src/core/ui/components.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, findEl, openScreen, packSources } from '../src/core/ui/screen.ts'
import type { Pack } from '../src/core/pack/pack.ts'

const open = (pack: Pack, root: string, title = '') => {
  const library = new Library(packSources(pack), builtinLibrary())
  return { library, screen: openScreen(library, root, { width: 480, height: 270, sample: { values: { '#title_text': title }, collections: { form_buttons: Array.from({ length: 9 }, () => ({ '#form_button_text': 'x' })) }, factories: { server_form_factory: [{ control: 'long_form' }] } } }) }
}
describe('my components', () => {
  const from = createPack('A', '')
  addMenu(from, 'grid')
  const a = open(from, 'server_form.main_screen_content', 'ui:grid:Games'), window = findEl(a.screen.root, 'grid', 'close')!.parent!
  const c = takeComponent(from, a.library, window, 'Window')!
  it('take everything along that they are made from', () => {
    expect(c.key).toMatch(/@menus\./)
    expect(Object.keys(c.parts)).toEqual(['menus'])
    expect(c.files.map(([p]) => p)).toEqual(expect.arrayContaining(['textures/ui/menus/window.png', 'textures/ui/menus/window.json']))
  })
  it('work in an empty pack, without mistakes, and as one step', () => {
    const to = createPack('B', '')
    to.editText('ui/own.json', 'x', '{\n  "namespace": "own",\n  "root": { "type": "panel", "controls": [] }\n}\n')
    to.editText('ui/_ui_defs.json', 'x', '{\n  "ui_defs": ["ui/own.json"]\n}\n')
    const b = open(to, 'own.root'), before = to.history.done
    let name = ''
    to.together('Add component', () => (name = putComponent(to, b.library, b.screen.root!, c)))
    expect(to.history.done).toBe(before + 1)
    const after = open(to, 'own.root', 'ui:grid:Games')
    expect(findEl(after.screen.root, name)?.children.length).toBeGreaterThan(2)
    expect(checkPack(to, after.library, isVanillaFile, false).filter((f) => f.level === 'error')).toEqual([])
    // a second one gets its own name and does not copy the parts again
    const text = to.text('ui/menus.json')
    expect(putComponent(to, after.library, after.screen.root!, c)).toBe(`${name}2`)
    expect(to.text('ui/menus.json')).toBe(text)
  })
})
