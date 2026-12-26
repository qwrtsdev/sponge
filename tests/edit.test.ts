import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Pack } from '../src/core/pack/pack.ts'
import { addChild, addPixels, duplicateEl, freeName, moveEl, removeEl, renameEl, setProps, targetOf, type Edits } from '../src/core/ui/edit.ts'
import { createPack } from '../src/core/pack/create.ts'
import { Library, splitKey } from '../src/core/ui/library.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { builtinLibrary, drawnOn, findEl, openScreen, packSources } from '../src/core/ui/screen.ts'
import { relocate, unwrap, wrapThem } from '../src/core/ui/wrap.ts'

const GAME = '{"namespace":"server_form","form@common.x":{"size":[9,9],"controls":[{"title":{"type":"label","text":"a"}}]},"other":{"type":"panel"}}'
const MINE = `{
  "namespace": "m",
  // my menu
  "root": {
    "type": "panel",
    "controls": [
      { "a": { "type": "panel", "size": ["100% - 4px", 10] } }, // first
      { "b@m.tile": {} },
      { "form@server_form.form": {} }
    ]
  },
  "tile": { "type": "panel", "size": [5, 5], "controls": [{ "deep": { "type": "image" } }] }
}
`
function setup(files: Record<string, string> = { 'ui/mine.json': MINE }) {
  const pack = new Pack(Object.entries(files).map(([p, t]) => [p, new TextEncoder().encode(t)]))
  const base = new Library([{ path: 'ui/common.json', text: '{"namespace":"common","x":{"type":"panel"}}', origin: 'vanilla' }, { path: 'ui/server_form.json', text: GAME, origin: 'vanilla' }])
  const library = new Library(packSources(pack), base)
  const root = openScreen(library, 'm.root', { width: 100, height: 100, sample: { values: {}, collections: {} } }).root!
  const el = (...n: string[]) => findEl(root, ...n)!
  const apply = (e: Edits) => {
    for (const [p, t] of e) pack.editText(p, 'Edit', t)
    return [...e.values()].join('\n---\n')
  }
  return { pack, library, root, el, apply }
}

describe('changing elements', () => {
  it('touches only one line of the file', () => {
    const { pack, library, el, apply } = setup()
    expect(apply(setProps(pack, library, el('a'), { size: ['100% - 2px', 12] }))).toBe(MINE.replace('["100% - 4px", 10]', '["100% - 2px", 12]'))
  })
  it('writes at the place of use, not into the shared element', () => {
    const { pack, library, el, apply } = setup()
    expect(apply(setProps(pack, library, el('b'), { layer: 3 }))).toContain('"b@m.tile": {\n        "layer": 3')
    expect(targetOf(pack, el('b', 'deep'))).toMatchObject({ path: ['tile', 'controls', 0, 'deep'] })
  })
  it('notes only the difference for elements of the game', () => {
    const { pack, library, el, apply } = setup()
    apply(setProps(pack, library, el('form', 'title'), { text: 'b' }))
    expect(pack.json('ui/server_form.json')).toEqual({ namespace: 'server_form', 'form/title': { text: 'b' } })
    const again = setup({ 'ui/mine.json': MINE, 'ui/server_form.json': pack.text('ui/server_form.json')! })
    expect(again.el('form', 'title').props.text).toBe('b')
    again.apply(setProps(again.pack, again.library, again.el('form', 'title'), { text: undefined }))
    expect(again.pack.json('ui/server_form.json')).toEqual({ namespace: 'server_form' })
  })
  it('adds to the game without replacing its list', () => {
    const { pack, library, el, apply } = setup()
    apply(addChild(pack, library, el('form'), 'extra', { type: 'panel' }).edits)
    expect(pack.json('ui/server_form.json')).toEqual({ namespace: 'server_form', form: { modifications: [{ array_name: 'controls', operation: 'insert_back', value: { extra: { type: 'panel' } } }] } })
    const again = setup({ 'ui/mine.json': MINE, 'ui/server_form.json': pack.text('ui/server_form.json')! })
    expect(again.el('form').children.map((c) => c.name)).toEqual(['title', 'extra'])
    expect(targetOf(again.pack, again.el('form', 'extra'))).toMatchObject({ borrowed: false })
  })
  it('adds to a shared element where its list is', () => {
    const { pack, library, el, apply } = setup()
    apply(addChild(pack, library, el('b'), 'x', { type: 'label' }).edits)
    expect((pack.json('ui/mine.json') as { tile: { controls: object[] } }).tile.controls).toEqual([{ deep: { type: 'image' } }, { x: { type: 'label' } }])
  })
  it('adds, copies, moves, renames and removes', () => {
    const names = (s: ReturnType<typeof setup>) => setup({ 'ui/mine.json': s.pack.text('ui/mine.json')! }).root.children.map((c) => c.name)
    let s = setup()
    s.apply(addChild(s.pack, s.library, s.root, 'new', { type: 'panel' }, 1).edits)
    expect(names(s)).toEqual(['a', 'new', 'b', 'form'])
    s = setup()
    s.apply(duplicateEl(s.pack, s.el('b')).edits)
    expect(names(s)).toEqual(['a', 'b', 'b2', 'form'])
    s = setup()
    s.apply(moveEl(s.pack, s.el('form'), s.root, 0))
    expect(names(s)).toEqual(['form', 'a', 'b'])
    s = setup()
    s.apply(renameEl(s.pack, s.el('b'), 'c', 'm.tile').edits)
    expect(names(s)).toEqual(['a', 'c', 'form'])
    s = setup()
    expect(s.apply(removeEl(s.pack, s.library, s.el('b')))).toContain('// first')
    expect(names(s)).toEqual(['a', 'form'])
  })
  it('counts names and pixels', () => {
    expect(freeName(new Set(['a', 'a2']), 'a')).toBe('a3')
    expect([addPixels(5, 2), addPixels('100%', -4), addPixels('100% - 4px', 4), addPixels('50%c + 1px', 2), addPixels('8px', 1), addPixels('fill', 3, 20)]).toEqual([7, '100% - 4px', '100%', '50%c + 3px', 9, 23])
  })
})

describe('looking for mistakes', () => {
  const read = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8')
  const check = (files: Record<string, string>) => {
    const pack = new Pack(Object.entries(files).map(([p, t]) => [p, new TextEncoder().encode(t)]))
    return checkPack(pack, new Library(packSources(pack), builtinLibrary()), isVanillaFile, false)
  }
  const listed = { 'ui/_ui_defs.json': '{"ui_defs":["ui/t.json"]}' }
  const messages = (root: object) => check({ ...listed, 'ui/t.json': JSON.stringify({ namespace: 't', root }) }).map((f) => f.message)

  it('has nothing to say about a good pack', () => {
    expect(check({ 'ui/_ui_defs.json': '{"ui_defs":["ui/nr.json"]}', 'ui/nr.json': read('menu.json'), 'ui/server_form.json': read('server_form.json') }).filter((f) => f.level !== 'info')).toEqual([])
  })
  it('finds what the game would silently ignore', () => {
    expect(check({ 'ui/t.json': '{"namespace":"t"}' })[0]!.message).toContain('never loads')
    expect(check({ ...listed, 'ui/t.json': '{"namespace":"t","a":{"type":"panel",}}' })[0]!.message).toContain('comma')
    expect(check({ 'ui/_ui_defs.json': '{"ui_defs":["ui/T.json"]}', 'ui/t.json': '{"namespace":"t"}' })[0]!.message).toContain('differently')
    expect(messages({ size: [1, 1] })).toEqual(['"root" has no "type"'])
    expect(messages({ type: 'text' })[0]).toContain('does not know the type')
    expect(messages({ type: 'panel', size: ['10', '100% - 5'] })).toHaveLength(2)
    expect(messages({ type: 'panel', visble: true })[0]).toContain('"visble"')
    expect(messages({ type: 'panel', visible: '(#a >= 1)' })[0]).toContain('>=')
    expect(messages({ type: 'panel', visible: '(#a > 0.5)' })[0]).toContain('reads 0.5 as 0')
    expect(messages({ type: 'panel', bindings: [{ binding_type: 'view', source_property_name: '#a' }] })[0]).toContain('target_property_name')
    expect(messages({ type: 'panel', modifications: [] })[0]).toContain('only work')
    expect(messages({ type: 'stack_panel', controls: [{ a: { type: 'panel', offset: [1, 1] } }] })[0]).toContain('does nothing inside a stack')
    expect(messages({ type: 'panel', controls: [{ 'a@t.rot': {} }] })[0]).toContain('no element "t.rot"')
  })
})

describe('another name', () => {
  const files = {
    'ui/m.json': { namespace: 'm', tile: { type: 'panel' }, 'big@tile': {}, menu: { type: 'button', hover_control: 'over', controls: [{ over: { type: 'image' } }, { 'a@m.tile': {} }, { text: { type: 'label', bindings: [{ binding_type: 'view', source_control_name: 'a', source_property_name: '#x', target_property_name: '#y' }] } }] } },
    'ui/n.json': { namespace: 'n', x: { type: 'panel', $body: 'm.tile', controls: [{ 'y@m.tile': {} }, { list: { type: 'stack_panel', factory: { name: 'f', control_name: 'm.tile' } } }] } },
  }
  const open = (): Pack => { const pack = createPack('A', ''); for (const [k, v] of Object.entries(files)) pack.editText(k, 'x', JSON.stringify(v, null, 2)); return pack }
  const go = (pack: Pack, root: string, name: string, to: string) => { const s = openScreen(new Library(packSources(pack), builtinLibrary()), root, { width: 100, height: 100, sample: { values: {}, collections: {} } }), el = s.all.find((e) => e.name === name)!; const r = renameEl(pack, el, to, splitKey(String(targetOf(pack, el)!.path.at(-1))).base); for (const [f, t] of r.edits) pack.editText(f, 'x', t) }
  it('goes along in bindings and in the button around it', () => {
    const pack = open()
    go(pack, 'm.menu', 'a', 'buy')
    go(pack, 'm.menu', 'over', 'lit')
    const menu = (pack.json('ui/m.json') as Record<string, any>).menu
    expect([menu.hover_control, menu.controls.map((c: object) => Object.keys(c)[0]), menu.controls[2].text.bindings[0].source_control_name]).toEqual(['lit', ['lit', 'buy@m.tile', 'text'], 'buy'])
  })
  it('goes along in every file for something that others are based on', () => {
    const pack = open()
    go(pack, 'm.tile', 'tile', 'card')
    expect(Object.keys(pack.json('ui/m.json') as object)).toEqual(['namespace', 'card', 'big@card', 'menu'])
    expect(pack.text('ui/m.json')).toContain('"a@m.card"')
    const x = (pack.json('ui/n.json') as Record<string, any>).x
    expect([x.$body, Object.keys(x.controls[0])[0], x.controls[1].list.factory.control_name]).toEqual(['m.card', 'y@m.card', 'm.card'])
  })
  it('is refused if it is there already', () => {
    expect(() => go(open(), 'm.menu', 'a', 'text')).toThrow(/already an element "text"/)
  })
})

describe('states of a button', () => {
  const file = JSON.stringify({ namespace: 'm', root: { type: 'panel', controls: [{ press: { type: 'button', size: [50, 20], default_control: 'default', hover_control: 'hover', controls: [{ default: { type: 'image', texture: 'a', size: [10, 10] } }, { hover: { type: 'image', texture: 'b', size: [10, 10] } }, { words: { type: 'label', text: 'x', size: [9, 9] } }] } }, { aside: { type: 'panel', size: [20, 20] } }] } }, null, 2)
  const open = (pack: Pack) => { const library = new Library(packSources(pack), builtinLibrary()); return { library, s: openScreen(library, 'm.root', { width: 100, height: 100, sample: { values: {}, collections: {} } }) } }
  const start = () => { const pack = new Pack([['ui/m.json', new TextEncoder().encode(file)]]), o = open(pack), el = (n: string) => o.s.all.find((e) => e.name === n)!; return { pack, ...o, el, box: (e: Parameters<typeof o.s.layout.boxes.get>[0]) => o.s.layout.boxes.get(e) } }
  it('a box around one takes over its name, and unwrapping gives it back', () => {
    const t = start(), before = drawnOn(t.s)
    t.pack.editTexts('x', wrapThem(t.pack, t.library, [t.el('default')], t.box, 'group').edits)
    const now = open(t.pack), group = now.s.all.find((e) => e.name === 'default')!
    expect([group.type, group.children[0]!.type, group.offState]).toEqual(['panel', 'image', false])
    expect(drawnOn(now.s)).toEqual(before)
    t.pack.editTexts('x', unwrap(t.pack, group, (e) => now.s.layout.boxes.get(e)).edits)
    expect(drawnOn(open(t.pack).s)).toEqual(before)
  })
  it('it cannot leave the button, or go into one box with what is always there', () => {
    const t = start()
    expect(() => wrapThem(t.pack, t.library, [t.el('default'), t.el('words')], t.box, 'group')).toThrow('only shown at times')
    expect(() => moveEl(t.pack, t.el('default'), t.el('aside'), 0)).toThrow('needs it')
    expect(() => relocate(t.pack, [t.el('hover')], t.el('aside'), t.box, { dx: 0, dy: 0 })).toThrow('needs it')
    expect(moveEl(t.pack, t.el('words'), t.el('aside'), 0).size).toBe(1)
  })
})

it('a new name reaches the bindings of the same part, also when another part has something of that name', () => {
  const pack = new Pack([['ui/m.json', new TextEncoder().encode(JSON.stringify({ namespace: 'm', list: { type: 'panel' }, root: { type: 'panel', controls: [{ 'list@m.list': {} }, { t: { type: 'label', text: '#a', bindings: [{ binding_type: 'view', source_control_name: 'list', source_property_name: '#x', target_property_name: '#a' }] } }] } }))]])
  const s = openScreen(new Library(packSources(pack), builtinLibrary()), 'm.root', { width: 100, height: 100, sample: { values: {}, collections: {} } })
  pack.editTexts('x', renameEl(pack, s.all.find((e) => e.name === 'list')!, 'games', 'm.list').edits)
  expect(pack.text('ui/m.json')).toContain('"source_control_name":"games"')
  expect(pack.text('ui/m.json')).toContain('"list":{"type":"panel"}')
})

describe('a box around one element moves nothing, also where the part is used in another size', () => {
  const file = JSON.stringify({ namespace: 'm', root: { type: 'panel', controls: [{ 'a@m.card': { size: [80, 40], anchor_from: 'top_left', anchor_to: 'top_left' } }, { 'b@m.card': { size: [50, 60] } }] },
    base: { type: 'image', texture: 't', anchor_from: 'top_left', anchor_to: 'top_left', offset: [3, 4] },
    card: { type: 'panel', controls: [{ words: { type: 'label', text: 'Some words', max_size: ['100% - 10px', 10], offset: [2, 1], anchor_from: 'bottom_middle', anchor_to: 'bottom_middle' } }, { 'back@m.base': {} }, { 'corner@m.base': { size: ['50%', 8] } }, { wide: { type: 'label', text: 'x', size: ['100% - 6px', 'default'], max_size: ['100% - 6px', 20] } }] } })
  const open = (pack: Pack) => { const library = new Library(packSources(pack), builtinLibrary()); return { library, s: openScreen(library, 'm.root', { width: 200, height: 100, sample: { values: {}, collections: {} } }) } }
  it.each([['words'], ['back'], ['corner'], ['wide'], ['words', 'corner']])('%s %s', (...names) => {
    const pack = new Pack([['ui/m.json', new TextEncoder().encode(file)]]), { s, library } = open(pack), first = s.all.find((e) => e.name === 'a')!
    pack.editTexts('x', wrapThem(pack, library, first.children.filter((c) => names.includes(c.name)), (e) => s.layout.boxes.get(e), 'group').edits)
    const now = open(pack).s
    expect(now.all.filter((e) => e.name === 'group')).toHaveLength(2)
    expect(drawnOn(now)).toEqual(drawnOn(s))
  })
})
