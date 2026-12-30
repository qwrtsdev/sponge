import { describe, expect, it } from 'vitest'
import { zipSync } from 'fflate'
import { readFileSync } from 'node:fs'
import { createPack, spongeIcon } from '../src/core/pack/create.ts'
import { describePack, setFact, setVersion, checkPath, kindOf, manifestOf, Pack, raiseVersion } from '../src/core/pack/pack.ts'
import { findPacks, subFiles, unzip, zipPack } from '../src/core/pack/zip.ts'

const bytes = (s: string) => new TextEncoder().encode(s)

describe('pack', () => {
  it('creates a pack the game accepts', () => {
    const pack = createPack('Test', 'A test')
    expect(manifestOf(pack)).toMatchObject({ name: 'Test', version: '1.0.0', uuid: expect.stringMatching(/^[0-9a-f-]{36}$/) })
    const m = pack.json('manifest.json') as { header: { uuid: string }; modules: { uuid: string }[] }
    expect(m.modules[0]!.uuid).not.toBe(m.header.uuid)
    expect(pack.bitmap('pack_icon.png')!.width).toBe(64)
  })
  it('survives a trip through a .mcpack', async () => {
    const pack = createPack('Test', '')
    pack.write('.hidden', bytes('x'))
    pack.write('ui/a.json', bytes('{}'))
    const files = await unzip(await zipPack(pack))
    expect([...files.keys()].sort()).toEqual(['manifest.json', 'pack_icon.png', 'ui/a.json'])
    expect(files.get('manifest.json')).toEqual(pack.bytes('manifest.json'))
  })
  it('finds the pack inside an addon', async () => {
    const resources = bytes('{"modules":[{"type": "resources"}]}'), data = bytes('{"modules":[{"type": "data"}]}')
    const files = await unzip(zipSync({ 'bp/manifest.json': data, 'rp/manifest.json': resources, 'rp/ui/x.json': bytes('{}'), 'rp/subpacks/a/manifest.json': resources }))
    expect(findPacks(files)).toEqual(['rp/', 'rp/subpacks/a/'])
    expect([...subFiles(files, 'rp/').keys()]).toContain('ui/x.json')
  })
  it('never takes paths that lead outside', async () => {
    const files = await unzip(zipSync({ '../evil.txt': bytes('x'), 'a/../../b': bytes('x'), 'ok.txt': bytes('x') }))
    expect([...files.keys()]).toEqual(['ok.txt'])
    for (const p of ['', '/a', 'a//b', '..', 'a\\b', 'C:x']) expect(() => checkPath(p)).toThrow()
    await expect(unzip(bytes('hello world, not a zip'))).rejects.toThrow('not a zip')
  })
  it('undoes text changes, also of new and deleted files', () => {
    const pack = new Pack([['a.json', bytes('1')]])
    pack.editText('a.json', 'Edit', '2')
    pack.editText('b.json', 'New file', '{}')
    pack.editText('a.json', 'Delete', null)
    expect(pack.paths()).toEqual(['b.json'])
    pack.undo()
    pack.undo()
    expect([pack.text('a.json'), pack.has('b.json')]).toEqual(['2', false])
    pack.redo()
    expect(pack.paths()).toEqual(['a.json', 'b.json'])
    pack.undo()
    pack.undo()
    expect([pack.text('a.json'), pack.canUndo]).toEqual(['1', false])
  })
  it('counts a change of several files as one step, and knows which step was saved', () => {
    const pack = new Pack([['a', bytes('0')], ['b', bytes('0')]]), both = () => [pack.text('a'), pack.text('b')]
    expect(pack.history).toEqual({ steps: [], done: 0, savedAtStart: true })
    pack.editTexts('Move', [['a', '1'], ['b', '1']])
    pack.markSaved(['a', 'b'])
    pack.editTexts('Move', [['b', '2']], null, true) // does not join a step that is on the disk
    expect(pack.history.steps.map((s) => [s.label, s.paths, s.saved])).toEqual([['Move', ['a', 'b'], true], ['Move', ['b'], false]])
    pack.undo()
    expect(both()).toEqual(['1', '1'])
    pack.undo()
    expect([both(), pack.history.done, pack.history.savedAtStart]).toEqual([['0', '0'], 0, false])
    pack.redo()
    expect(both()).toEqual(['1', '1'])
    pack.editText('a', 'Edit', '3')
    expect(pack.history.steps.map((s) => s.label)).toEqual(['Move', 'Edit'])
  })
  it('undoes changes of pictures and deleted files too', () => {
    const pack = new Pack([['a.png', bytes('old')], ['b.png', bytes('b')], ['t.txt', bytes('text')]]), read = (p: string) => pack.has(p) ? new TextDecoder().decode(pack.bytes(p)) : null
    pack.editTexts('Recolor', [['a.png', bytes('new')], ['b.png', null], ['c.png', bytes('c')], ['t.txt', null]])
    expect(['a.png', 'b.png', 'c.png', 't.txt'].map(read)).toEqual(['new', null, 'c', null])
    pack.undo()
    expect(['a.png', 'b.png', 'c.png', 't.txt'].map(read)).toEqual(['old', 'b', null, 'text'])
    pack.redo()
    expect(['a.png', 'b.png', 'c.png', 't.txt'].map(read)).toEqual(['new', null, 'c', null])
  })
  it('makes one step of a bigger work', () => {
    const pack = new Pack([['a', bytes('0')]])
    pack.editText('a', 'Edit', '1')
    pack.together('Add menu', () => {
      pack.editText('a', 'x', '2')
      pack.editText('b', 'y', 'new')
      pack.editText('a', 'z', '3')
    })
    expect(pack.history.steps.map((s) => [s.label, s.paths])).toEqual([['Edit', ['a']], ['Add menu', ['a', 'b']]])
    pack.undo()
    expect([pack.text('a'), pack.has('b')]).toEqual(['1', false])
    pack.redo()
    expect([pack.text('a'), pack.text('b')]).toEqual(['3', 'new'])
    pack.forgetSteps()
    expect([pack.canUndo, pack.history.savedAtStart]).toEqual([false, true])
  })
  it('joins the steps of one drag', () => {
    const pack = new Pack([['a', bytes('0')]])
    for (const n of '123') pack.editText('a', 'Move', n, null, true)
    pack.undo()
    expect(pack.text('a')).toBe('0')
    pack.redo()
    expect(pack.text('a')).toBe('3')
  })
  it('raises the version, but not a placeholder', () => {
    const pack = createPack('T', '')
    expect(raiseVersion(pack)).toBe(true)
    expect(pack.json('manifest.json')).toMatchObject({ header: { version: [1, 0, 1] }, modules: [{ version: [1, 0, 1] }] })
    expect(raiseVersion(new Pack([['manifest.json', bytes('{"header": {"version": "@VERSION@"}}')]]))).toBe(false)
  })
  it('knows kinds of files', () => {
    const has = (p: string) => p === 'textures/ui/a.png'
    expect(['ui/a.json', 'textures/ui/a.json', 'textures/item_texture.json', 'font/glyph_E1.png', 'textures/x.tga', 'texts/en_US.lang'].map((p) => kindOf(p, has))).toEqual(['ui', 'nineslice', 'json', 'glyphs', 'texture', 'lang'])
  })
})

describe('what players read about a pack', () => {
  it('keeps authors, address and license, and takes them away again', () => {
    const pack = createPack('A', ''), before = pack.text('manifest.json')
    setFact(pack, 'authors', 'Alex,  Sam ,')
    setFact(pack, 'url', 'https://example.org')
    setFact(pack, 'license', 'MIT')
    setFact(pack, 'game', '1.21.90')
    expect(pack.json('manifest.json')).toMatchObject({ header: { min_engine_version: [1, 21, 90] }, metadata: { authors: ['Alex', 'Sam'], url: 'https://example.org', license: 'MIT' } })
    expect(manifestOf(pack)).toMatchObject({ authors: 'Alex, Sam', url: 'https://example.org', license: 'MIT', game: '1.21.90' })
    for (const f of ['authors', 'url', 'license'] as const) setFact(pack, f, '')
    setFact(pack, 'game', '1.21.0')
    expect(pack.text('manifest.json')).toBe(before)
  })
  const packOf = (header: object, lang = '') => {
    const pack = createPack('Old', 'About')
    pack.editText('manifest.json', 'x', JSON.stringify({ format_version: 2, header, modules: [{ type: 'resources', version: [1, 0, 0] }] }))
    if (lang) pack.editText('texts/en_US.lang', 'x', lang)
    return pack
  }
  it('changes the name where it is written', () => {
    const plain = packOf({ name: 'A', version: [1, 0, 0] }), named = packOf({ name: 'pack.name', version: [1, 0, 0] }, 'pack.name=A\npack.description=B\n')
    describePack(plain, 'name', 'New $& one')
    describePack(named, 'name', 'New $& one')
    expect([manifestOf(plain)!.name, manifestOf(named)!.name]).toEqual(['New $& one', 'New $& one'])
    expect(named.text('texts/en_US.lang')).toBe('pack.name=New $& one\npack.description=B\n')
    expect(named.text('manifest.json')).toContain('"pack.name"')
  })
  it('sets the version for the pack and its modules, in the way it was written', () => {
    const list = packOf({ name: 'A', version: [1, 0, 0] }), text = packOf({ name: 'A', version: '1.0.0' })
    setVersion(list, '2.3.4')
    setVersion(text, '2.3.4')
    expect((list.json('manifest.json') as any).header.version).toEqual([2, 3, 4])
    expect((list.json('manifest.json') as any).modules[0].version).toEqual([2, 3, 4])
    expect((text.json('manifest.json') as any).header.version).toBe('2.3.4')
  })
})

it('the logo of the page is the one that new packs get', () => {
  for (const [file, scale] of [['icon', 4], ['icon-512', 32]] as const) expect(Buffer.from(spongeIcon(scale)).equals(readFileSync(`public/${file}.png`))).toBe(true)
})

it('a change beside the files is a step like any other', () => {
  const p = createPack('T', ''), order: string[] = []
  let now = 'a'
  const to = (next: string, join = false) => { const was = now; now = next; p.note('Example', { undo: () => void (now = was), redo: () => void (now = next) }, null, join) }
  p.forgetSteps()
  to('b')
  to('c', true) // still the same change, so it goes back to the start at once
  p.editText('ui/x.json', 'File', '{}')
  to('d')
  expect(p.history.steps.map((s) => s.label)).toEqual(['Example', 'File', 'Example'])
  p.undo()
  expect([now, p.has('ui/x.json')]).toEqual(['c', true])
  p.undo()
  p.undo()
  expect([now, p.has('ui/x.json'), p.canUndo]).toEqual(['a', false, false])
  while (p.redo()) order.push(now)
  expect(order).toEqual(['c', 'c', 'd'])
  // together with a file it is one
  p.together('Both', () => { p.editText('ui/y.json', 'File', '{}'); to('e') })
  p.undo()
  expect([now, p.has('ui/y.json')]).toEqual(['d', false])
})

describe('one step of several', () => {
  const small = () => new Pack([['a.txt', new TextEncoder().encode('0')]])
  it('stays one step when the history is full', () => {
    const p = small()
    for (let i = 1; i <= 600; i++) p.editText('a.txt', 'Edit', String(i))
    p.together('Both', () => (p.editText('a.txt', 'Edit', 'x'), p.editText('b.txt', 'Edit', 'y')))
    p.undo()
    expect([p.text('a.txt'), p.has('b.txt')]).toEqual(['600', false])
  })
  it('that does nothing keeps what can be done again', () => {
    const p = small()
    p.editText('a.txt', 'Edit', '1')
    p.undo()
    p.together('Nothing', () => {})
    expect([p.history.done, p.canRedo, p.text('a.txt')]).toEqual([0, true, '0'])
    p.redo()
    expect(p.text('a.txt')).toBe('1')
  })
  it('that fails in the middle leaves nothing behind', () => {
    const p = small()
    expect(() => p.together('Both', () => { p.editText('a.txt', 'Edit', '1'); throw new Error('no') })).toThrow('no')
    expect([p.text('a.txt'), p.history.steps.length]).toEqual(['0', 0])
  })
})

it('what was changed back is not unsaved, also when it happens while the pack is saved', () => {
  const pack = new Pack([['a', bytes('0')], ['b', bytes('0')]]), open = () => [...pack.unsaved].sort()
  pack.editText('a', 'x', '1')
  pack.editText('c', 'x', 'new')
  expect(open()).toEqual(['a', 'c'])
  pack.undo()
  expect(open()).toEqual(['a'])
  pack.undo()
  expect(open()).toEqual([])
  pack.redo()
  // it is written as "1", and changed back before that is done
  const written = new Map([['a', pack.bytes('a')]])
  pack.undo()
  expect(open()).toEqual([])
  pack.markSaved(['a'], written)
  expect([open(), new TextDecoder().decode(pack.saved('a')!)]).toEqual([['a'], '1'])
  pack.redo()
  expect(open()).toEqual([])
})
