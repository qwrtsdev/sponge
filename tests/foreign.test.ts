import { describe, expect, it } from 'vitest'
import { isNewer, menusOf, ownFile, readOwn } from '../src/editor/ui/found.ts'
import { createPack } from '../src/core/pack/create.ts'
import { renameEl } from '../src/core/ui/edit.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, openScreen, packSources } from '../src/core/ui/screen.ts'
import { sampleOf } from '../src/editor/ui/scenes.ts'

/** As people write it by hand: one window for all menus, a code in the title for each, and further codes that only choose a color. */
const foreign = () => {
  const pack = createPack('T', '')
  const seen = (mark: string) => [{ binding_type: 'view', source_control_name: 'root', source_property_name: `(not ((#title_text - ${mark}) = #title_text))`, target_property_name: '#visible' }]
  pack.editTexts('x', [
    ['ui/_ui_defs.json', '{ "ui_defs": ["ui/own.json"] }'],
    ['ui/server_form.json', JSON.stringify({ namespace: 'server_form', main_screen_content: { type: 'panel', modifications: [{ array_name: 'controls', operation: 'insert_front', value: [{ own_factory: { type: 'panel', factory: { name: 'server_form_factory', control_ids: { long_form: '@own.root' } } } }] }] } })],
    ['ui/own.json', JSON.stringify({ namespace: 'own', root: { type: 'panel', bindings: [{ binding_name: '#title_text' }], controls: [{ 'shop@own.frame': { $layout: 'a|shop|' } }, { 'warp@own.frame': { $layout: 'a|warp|' } }] },
      frame: { type: 'panel', size: [100, 100], bindings: seen('$layout'), controls: [{ 'red@own.line': { $code: 'red|' } }, { 'blue@own.line': { $code: 'blue|' } }] },
      line: { type: 'image', size: [10, 2], texture: 'textures/ui/White', bindings: seen('$code') } }, null, 2)],
  ])
  return pack
}

describe('A pack that somebody wrote by hand', () => {
  it('has a menu for every window, and none for a color', () => {
    expect(menusOf(foreign()).map((s) => s.title)).toEqual(['a|shop|MENU', 'a|warp|MENU'].map((t) => expect.stringMatching(new RegExp(t.replaceAll('|', '\\|'), 'i'))))
  })
  it('stays whole when the element that all bindings look at is renamed', () => {
    const pack = foreign(), [first] = menusOf(pack), { sample, root } = sampleOf(first!, {}), open = () => openScreen(new Library(packSources(pack), builtinLibrary()), root, { width: 480, height: 270, sample })
    const shown = () => open().all.filter((e) => e.visible && ['shop', 'warp'].includes(e.name)).map((e) => e.name)
    expect(shown()).toEqual(['shop'])
    pack.editTexts('x', [...renameEl(pack, open().all.find((e) => e.name === 'root')!, 'menus', null).edits])
    expect(pack.text('ui/own.json')).not.toContain('"root"')
    expect(pack.text('ui/server_form.json')).toContain('@own.menus')
    expect(shown()).toEqual(['shop'])
  })
})

it('an export says which Sponge made it, and only a version with new things counts as newer', () => {
  expect(readOwn(new TextDecoder().decode(ownFile({ menus: null, layers: {}, made: '1.13.0' }))).made).toBe('1.13.0')
  expect(readOwn('{"sponge":5}').made).toBeUndefined()
  expect([isNewer('1.13.0', '1.12.4'), isNewer('2.0.0', '1.12.0'), isNewer('1.12.9', '1.12.0'), isNewer('1.9.0', '1.12.0'), isNewer('x', '1.12.0')]).toEqual([true, true, false, false, false])
})
