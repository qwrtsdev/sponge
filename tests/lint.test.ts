import { describe, expect, it } from 'vitest'
import { checkFiles } from '../src/core/pack/check.ts'
import { createPack } from '../src/core/pack/create.ts'
import type { Pack } from '../src/core/pack/pack.ts'
import { createBitmap } from '../src/core/pixel/image.ts'
import { addMenu } from '../src/core/templates/menus.ts'
import { openingOf, setOpening } from '../src/core/templates/opening.ts'
import { addHud } from '../src/core/templates/parts.ts'
import { checkPack, type Finding } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, packSources } from '../src/core/ui/screen.ts'

const all = (p: Pack): Finding[] => [...checkPack(p, new Library(packSources(p), builtinLibrary()), isVanillaFile, false), ...checkFiles(p)]
const pack = (files: Record<string, unknown>): Pack => {
  const p = createPack('T', '')
  for (const [k, v] of Object.entries(files)) p.editText(k, 'x', typeof v === 'string' ? v : JSON.stringify(v, null, 2))
  return p
}
const ui = (body: object): Pack => pack({ 'ui/_ui_defs.json': { ui_defs: ['ui/a.json'] }, 'ui/a.json': { namespace: 'a', ...body } })
/** The one finding with this in its message. After its fix it must be gone, and nothing new may be there. */
const solve = (p: Pack, words: RegExp): Pack => {
  const before = all(p), f = before.filter((x) => words.test(x.message))
  expect(f.map((x) => x.message)).toHaveLength(1)
  expect(f[0]!.fix, 'has a fix').toBeDefined()
  for (const [file, text] of f[0]!.fix!.make(p)) p.editText(file, 'fix', text)
  const after = all(p)
  expect(after.filter((x) => words.test(x.message))).toEqual([])
  // a picture of the game may be missing afterwards, which is only worth a note
  expect(after.filter((x) => x.level !== 'info').length).toBeLessThanOrEqual(before.filter((x) => x.level !== 'info').length - (f[0]!.level === 'info' ? 0 : 1))
  return p
}

describe('fixes in menus', () => {
  const el = (body: object, more: object = {}) => ui({ x: { type: 'panel', ...body }, ...more })
  it.each<[string, Pack, RegExp, RegExp]>([
    ['a comma too many', pack({ 'ui/_ui_defs.json': '{"ui_defs": ["ui/a.json"]}', 'ui/a.json': '{"namespace": "a", "x": {"type": "panel",}}' }), /comma/, /"panel"}}/],
    ['two commas', pack({ 'ui/_ui_defs.json': '{"ui_defs": ["ui/a.json"]}', 'ui/a.json': '{"namespace": "a", "x": {"type": "panel"}, // http://a,b\n , "y": {"type": "panel"}}' }), /comma too many/, /"panel"}, \/\/ http:\/\/a,b\n {2}"y"/],
    ['a comma first', pack({ 'ui/_ui_defs.json': '{"ui_defs": ["ui/a.json"]}', 'ui/a.json': '{"namespace": "a", "x": {"type": "panel", "controls": [, {"y": {"type": "panel"}}]}}' }), /comma too many/, /\[ {"y"/],
    ['a file that is not listed', pack({ 'ui/a.json': { namespace: 'a', x: { type: 'panel' } } }), /never loads/, /namespace/],
    ['a type with another name', el({ type: 'text' }), /know the type/, /"type": "label"/],
    ['a property with a typing mistake', el({ sise: [1, 1] }), /know the property/, /"size"/],
    ['an old name', el({ z_order: 3 }), /know the property/, /"layer": 3/],
    ['a base with a typing mistake', el({}, { 'y@a.xx': {}, xy: { type: 'panel' } }), /no element/, /"y@a\.(x|xy)"/],
    ['a number without unit', el({ size: ['20', 10] }), /without a unit/, /20,/],
    ['an anchor in the wrong order', el({ anchor_from: 'middle_left', anchor_to: 'left_middle' }), /no anchor/, /"left_middle"/],
    ['a color in hex', ui({ x: { type: 'label', text: '', color: '#ff8000' } }), /Unknown color/, /1,\s+0\.502,\s+0/],
    ['a color up to 255', ui({ x: { type: 'label', text: '', color: [255, 0, 0] } }), /Unknown color/, /1,\s+0,\s+0/],
    ['a picture with its ending', ui({ x: { type: 'image', texture: 'textures/ui/White.png' } }), /without its ending/, /"textures\/ui\/White"/],
    ['a bar of a tiny picture', ui({ x: { type: 'image', texture: 'textures/ui/White', clip_direction: 'left', clip_ratio: 0.3 } }), /big steps/, /"clip_pixelperfect": false/],
    ['a variable inside a text', ui({ x: { type: 'image', $n: 'a', texture: 'textures/ui/$n' } }), /only work alone/, /\('textures\/ui\/' \+ \$n\)/],
    ['hidden instead of ignored', el({ visible: false }), /cost time/, /"ignored": true/],
    ['an animation without a known kind', ui({ x: { anim_type: 'alfa', from: 0, to: 1 } }), /know the animation/, /"alpha"/],
    ['two with one name', el({ controls: [{ b: { type: 'panel' } }, { b: { type: 'panel' } }] }), /side by side/, /"b2"/],
  ])('%s', (_, p, words, result) => expect(solve(p, words).text('ui/a.json')).toMatch(result))
  it('finds circles, lost children, dead properties and freezing expressions', () => {
    const p = ui({ 'x@a.y': {}, 'y@a.x': {}, w: { type: 'panel', controls: [{ list: { type: 'panel' } }] }, 'w/lisst': { layer: 1 }, z: { type: 'panel', property_bag: { size: [1, 1] } }, q: { type: 'label', text: '(#form_text / 100)' } })
    const messages = all(p).map((f) => f.message).join('\n')
    for (const m of [/"x" inherits from itself/, /"w" has no child "lisst"/, /"size" has no effect/, /#form_text can freeze/]) expect(messages).toMatch(m)
    expect(solve(p, /no child "lisst"/).text('ui/a.json')).toContain('"w/list"')
  })
})

describe('other files', () => {
  const id = '11111111-1111-4111-8111-111111111111', two = '22222222-2222-4222-8222-222222222222'
  const manifest = (header: object, more: object = {}, module: object = {}) => pack({ 'manifest.json': { format_version: 2, header: { name: 'A', description: '', uuid: id, version: [1, 0, 0], min_engine_version: [1, 21, 0], ...header }, modules: [{ type: 'resources', uuid: two, version: [1, 0, 0], ...module }], ...more } })
  it.each<[string, Pack, RegExp, string, RegExp]>([
    ['one uuid twice', manifest({}, {}, { uuid: id }), /same uuid/, 'manifest.json', new RegExp(id)],
    ['a broken uuid', manifest({ uuid: 'abc' }), /valid uuid/, 'manifest.json', /[0-9a-f]{8}-/],
    ['a version as one number', manifest({ version: '1.2' }), /three numbers/, 'manifest.json', /1,\s+2,\s+0/],
    ['no name', manifest({ name: undefined }), /needs "name"/, 'manifest.json', /"name": "Pack"/],
    ['a language that is not listed', pack({ 'texts/languages.json': ['en_US'], 'texts/en_US.lang': 'a=b', 'texts/th_TH.lang': 'a=c' }), /th_TH.lang is not listed/, 'texts/languages.json', /"th_TH"/],
    ['no list of languages', pack({ 'texts/en_US.lang': 'a=b' }), /Not used without texts/, 'texts/languages.json', /"en_US"/],
    ['a listed picture with ending', pack({ 'textures/item_texture.json': { texture_data: { a: { textures: 'pack_icon.png' } } } }), /without its ending/, 'textures/item_texture.json', /"pack_icon"/],
    ['a sound with ending', pack({ 'sounds/sound_definitions.json': { format_version: '1.14.0', sound_definitions: { a: { sounds: ['sounds/x.ogg'] } } } }), /sound without/, 'sounds/sound_definitions.json', /"sounds\/x"/],
    ['an animation that never moves', pack({ 'textures/flipbook_textures.json': [{ flipbook_texture: 'pack_icon', atlas_tile: 'a', replicate: 0 }] }), /breaks the animation/, 'textures/flipbook_textures.json', /atlas_tile/],
  ])('%s', (_, p, words, file, result) => {
    const before = all(p).find((f) => words.test(f.message))!
    for (const [f, text] of before.fix!.make(p)) p.editText(f, 'fix', text)
    expect(p.text(file)).toMatch(result)
    expect(all(p).filter((f) => f.message === before.message)).toEqual([])
  })
  it('leaves placeholders of build scripts and format version 3 alone when they are right', () => {
    expect(checkFiles(manifest({ version: '@VERSION@' }, {}, { version: '@VERSION@' })).filter((f) => f.level !== 'info')).toEqual([])
    const three = manifest({ version: '1.0.0', min_engine_version: '1.21.130' }, { format_version: 3 }, { version: '1.0.0' })
    expect(checkFiles(three).map((f) => f.message).join()).toContain('"authors"')
  })
  it('knows lines of language files by their place', () => {
    const p = pack({ 'texts/languages.json': ['en_US'], 'texts/en_US.lang': '## note\na=1\nnonsense\na=2\n' }), found = checkFiles(p).filter((f) => f.file.endsWith('.lang'))
    expect(found.map((f) => p.text(f.file)!.slice(f.at!.from, f.at!.to))).toEqual(['nonsense', 'a=2'])
  })
  it('sees glyph sheets that do not fit', () => {
    const p = pack({})
    p.writeBitmap('font/glyph_E1.png', createBitmap(100, 100))
    expect(checkFiles(p).map((f) => f.message).join()).toContain('divisible by 16')
  })
  it('finds pictures that are missing from a folder of the pack', () => {
    // players see a pink and black square there. Folders of the game stay a hint, because the pack may use its pictures
    const image = (texture: string) => ({ type: 'image', texture }), p = pack({ 'ui/a.json': { namespace: 'a', x: { type: 'panel', controls: [{ a: image('textures/ui/own/frme') }, { b: image('textures/ui/other') }, { c: image('textures/ui/own/frame') }, { d: image('textures/ui/bubble/right') }] } }, 'ui/_ui_defs.json': { ui_defs: ['ui/a.json'] } })
    for (const path of ['own/frame', 'mine', 'bubble/left']) p.writeBitmap(`textures/ui/${path}.png`, createBitmap(4, 4))
    expect(all(p).filter((f) => /picture/.test(f.message)).map((f) => [f.level, f.message, f.hint])).toEqual([
      ['error', 'There is no picture "textures/ui/own/frme"', 'Did you mean "textures/ui/own/frame"?'], ['info', 'The pack has no picture "textures/ui/other"', 'Fine if it is one of the game'], ['info', 'The pack has no picture "textures/ui/bubble/right"', 'Fine if it is one of the game'],
    ])
  })
  it('has nothing to say about our own packs', () => {
    const p = createPack('T', '')
    for (const l of ['grid', 'list', 'shop', 'question'] as const) addMenu(p, l)
    addHud(p)
    expect(all(p).filter((f) => f.level !== 'info')).toEqual([])
  })
  it('lists of a child inside an element of the game can be changed', () => {
    const game = new Library([{ path: 'ui/hud_screen.json', text: JSON.stringify({ namespace: 'hud', window: { type: 'panel', controls: [{ body: { type: 'panel', controls: [] } }] } }), origin: 'vanilla' }])
    const said = (name: string) => {
      const p = pack({ 'ui/hud_screen.json': { namespace: 'hud', [name]: { modifications: [{ array_name: 'controls', operation: 'insert_back', value: [{ more: { type: 'panel' } }] }] } } })
      return checkPack(p, new Library(packSources(p), game), isVanillaFile, true).filter((f) => f.level === 'error').map((f) => f.message)
    }
    expect(said('window/body')).toEqual([])
    expect(said('window/bod')).toEqual(['"window" has no child "bod"'])
    expect(said('windo')).toEqual(['The game has no element "hud.windo" to change'])
  })
})

describe('what would be lost in the game without a word', () => {
  const said = (p: Pack, words: RegExp) => all(p).filter((f) => words.test(f.message)).map((f) => [f.level, f.path.join('/')])
  it('a list as high as its rows, with rows as high as the list', () => {
    const list = (...rows: object[]) => ui({ x: { type: 'stack_panel', size: ['100%', '100%c'], controls: rows.map((r, i) => ({ [`r${i}`]: r })) } })
    const row = (size?: unknown) => ({ type: 'panel', ...(size ? { size } : {}) })
    expect(said(list(row(['100%', '100%']), row()), /measure each other/)).toEqual([['warning', 'x/size']])
    // one that knows its size is enough, and a text does
    expect(said(list(row(['100%', '100%']), row(['100%', 20])), /measure each other/)).toEqual([])
    expect(said(list({ type: 'label', text: 'A' }), /measure each other/)).toEqual([])
    expect(said(ui({ x: { type: 'panel', size: ['100%c', 20], controls: [{ a: row(['50%', 20]) }] } }), /measure each other/)).toEqual([['warning', 'x/size']])
  })
  it('items and players that lie too far in front', () => {
    const item = { type: 'custom', renderer: 'inventory_item_renderer', size: [16, 16], layer: 40 }, at = (layer: number) => ui({ x: { type: 'panel', layer, controls: [{ y: { type: 'panel', layer: 30, controls: [{ item }] } }] } })
    expect([said(at(20), /layer 100/), said(at(30), /layer 100/)]).toEqual([[], [['warning', 'x/controls/0/y/controls/0/item/layer']]])
  })
  it('a title of a chest that is compared directly, and bindings that ask each other', () => {
    expect(said(ui({ x: { type: 'panel', visible: "($container_title = 'Loot')" }, y: { type: 'panel', $t: '$container_title', visible: "($t = 'Loot')" } }), /container_title/)).toEqual([['error', 'x/visible']])
    const view = (source: string, target: string) => ({ binding_type: 'view', source_property_name: source, target_property_name: target })
    expect(said(ui({ x: { type: 'panel', bindings: [view('(not #a)', '#b'), view('(not #b)', '#a')] }, y: { type: 'panel', bindings: [view('(#visible)', '#enabled'), view('(#a + 1)', '#visible')] } }), /each other/)).toEqual([['error', 'x/bindings/0']])
  })
  it('files that the game leaves out', () => {
    const p = pack({ [`textures/${'a/'.repeat(9)}b.json`]: {}, [`texts/${'x'.repeat(260)}.txt`]: 'x', 'ui/data_driven_container_screen.json': { namespace: 'data_driven_container' } })
    expect([said(p, /folders deep/).length, said(p, /too long/).map(([l]) => l), said(p, /may change/).map(([l]) => l)]).toEqual([1, ['error'], ['warning']])
  })
  it('lights and metal without their entry in the manifest', () => {
    const p = pack({ 'textures/blocks/a.texture_set.json': { format_version: '1.16.100', 'minecraft:texture_set': { color: 'a' } } })
    p.writeBitmap('textures/blocks/a.png', createBitmap(4, 4))
    expect(said(p, /"pbr"/)).toEqual([['warning', '']])
    p.editText('manifest.json', 'x', JSON.stringify({ ...(p.json('manifest.json') as object), capabilities: ['pbr'] }))
    expect(said(p, /"pbr"/)).toEqual([])
  })
})

describe('movements', () => {
  const step = (more: object = {}) => ({ anim_type: 'alpha', from: 0, to: 1, duration: 1, ...more }), said = (p: Pack) => all(p).filter((f) => f.level !== 'info').map((f) => f.message)
  it('that the game would not show as they look here', () => {
    // every cell of a grid pushes the same chain on
    const cells = (next: object) => ui({ x: { type: 'grid', size: [20, 20], grid_dimensions: [2, 2], grid_item_template: 'a.cell' }, cell: { type: 'image', texture: 'textures/ui/White', size: [10, 10], alpha: '@a.in' }, in: step(next), out: step() })
    expect(said(cells({ next: '@a.out' }))).toEqual([expect.stringMatching(/too fast/)])
    expect(said(cells({}))).toEqual([])
    const color = { anim_type: 'color', from: [1, 0, 0], to: [0, 0, 1], duration: 1 }
    expect(said(ui({ x: { type: 'label', text: 'A', color: '@a.c' }, c: color }))).toEqual([expect.stringMatching(/only works on pictures/)])
    expect(said(ui({ x: { type: 'image', texture: 'textures/ui/White', color: '@a.c' }, c: color }))).toEqual([])
  })
  it('of screens need the event at their end', () => {
    const p = solve(ui({ go: step({ play_event: 'screen.entrance_push' }) }), /Never plays/)
    expect((p.json('ui/a.json') as { go: object }).go).toMatchObject({ end_event: 'screen.entrance_end' })
    expect(said(ui({ go: step({ play_event: 'screen.exit_pop', next: '@a.end' }), end: step({ end_event: 'screen.exit_end' }) }))).toEqual([])
  })
  it('of forms can be chosen, and choosing the ones of the game leaves nothing behind', () => {
    const p = createPack('T', ''), names = () => Object.keys((p.json('ui/server_form.json') ?? {}) as object)
    addMenu(p, 'grid')
    const before = names()
    expect(openingOf(p)).toBe('game')
    for (const how of ['fade', 'none', 'fade'] as const) {
      setOpening(p, how)
      expect(openingOf(p)).toBe(how)
      expect(said(p)).toEqual([])
    }
    setOpening(p, 'game')
    expect([openingOf(p), names()]).toEqual(['game', before])
  })
})

it('files without any effect, and what freezes the game', () => {
  const said = (p: Pack) => all(p).filter((f) => f.level !== 'info').map((f) => f.message)
  expect(said(pack({ 'ui/death_screen.json': { namespace: 'death' } }))).toEqual([expect.stringMatching(/does not show this screen/)])
  expect(said(ui({ x: { type: 'panel', bindings: [{ binding_type: 'view', source_property_name: "('12' / 2)", target_property_name: '#a' }] } }))).toContainEqual(expect.stringMatching(/freeze/))
  expect(said(ui({ x: { type: 'panel', bindings: [{ binding_type: 'view', source_property_name: "('a' + (#b / 2))", target_property_name: '#a' }] } }))).not.toContainEqual(expect.stringMatching(/freeze/))
})

it('a % in a text that the game may translate', () => {
  const said = (more: object) => all(ui({ x: { type: 'label', ...more } })).filter((f) => f.level !== 'info')
  const [one] = said({ text: '50% off' })
  expect(one!.message).toMatch(/leaves out this %/)
  expect(one!.fix).toBeTruthy()
  for (const fine of [{ text: '50% off', localize: false }, { text: 'Press %gui.done' }, { text: "('50%' + #a)" }, { text: '#a' }]) expect(said(fine).map((f) => f.message).join(), JSON.stringify(fine)).not.toMatch(/leaves out/)
})

it('says nothing about what the menus of the game do themselves', () => {
  const said = (el: object) => all(pack({ 'ui/menu.json': { namespace: 'menu', a: { type: 'panel', controls: [el] } }, 'ui/_ui_defs.json': { ui_defs: ['ui/menu.json'] } })).filter((f) => f.level !== 'info').map((f) => f.message)
  expect(said({ 'spacer_9.5': { type: 'panel', size: [1, 9.5] } })).toEqual([])
  expect(said({ $button_layout: {} }).join()).not.toMatch(/has no "type"/)
  expect(said({ bar: { type: 'image', color: '#color', bindings: [{ binding_name: '#color' }] } }).join()).not.toMatch(/Unknown color/)
  expect(said({ bar: { type: 'image', color: '#ff0000' } }).join()).toMatch(/Unknown color/)
})
