import { expect, it } from 'vitest'
import type { JsonObject } from '../src/core/json.ts'
import { createPack } from '../src/core/pack/create.ts'
import { autoLayout, autoOf, isAuto, setAuto, stackThem, swapEntries, tidyStacks } from '../src/core/ui/auto.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { moveEl, removeEl, type Edits } from '../src/core/ui/edit.ts'
import { Library } from '../src/core/ui/library.ts'
import { belongsTo, groupsOf, pickOf, roomIn, stepInto } from '../src/core/ui/group.ts'
import { relocate, unwrap, wrapThem } from '../src/core/ui/wrap.ts'
import { builtinLibrary, findEl, openScreen, packSources } from '../src/core/ui/screen.ts'

const box = (w: number, h: number, x: number, y: number, more = {}) => ({ type: 'panel', size: [w, h], anchor_from: 'top_left', anchor_to: 'top_left', offset: [x, y], ...more })
const start = (controls: object[]) => {
  const pack = createPack('T', '')
  pack.editText('ui/_ui_defs.json', 'x', '{"ui_defs": ["ui/a.json"]}')
  pack.editText('ui/a.json', 'x', JSON.stringify({ namespace: 'a', all: { type: 'panel', size: [200, 100], controls } }, null, 2))
  const open = () => openScreen(new Library(packSources(pack), builtinLibrary()), 'a.all', { width: 200, height: 100, sample: { values: {}, collections: {}, factories: {} } })
  const el = (name: string) => findEl(open().root, name)!
  /** Position and size on the screen. */
  const at = (name: string) => { const s = open(), b = s.layout.boxes.get(findEl(s.root, name)!)!; return [b.x, b.y, b.w, b.h] }
  const put = (edits: Edits) => { for (const [k, v] of edits) pack.editText(k, 'x', tidyStacks(v)) }
  const stack = (...names: string[]) => { const s = open(); const r = stackThem(pack, names.map((n) => findEl(s.root, n)!), (e) => s.layout.boxes.get(e), 'stack')!; put(r.edits); return r }
  return { pack, open, el, at, put, stack, body: () => ((pack.json('ui/a.json') as JsonObject).all as JsonObject).controls as JsonObject[] }
}
const three = () => start([{ a: box(20, 10, 10, 20) }, { other: box(5, 5, 0, 0) }, { c: box(20, 10, 10, 52) }, { b: box(20, 10, 10, 36) }])

it('elements go into a stack in the order they are seen, and nothing moves', () => {
  const t = three(), before = ['a', 'b', 'c'].map(t.at)
  expect(t.stack('a', 'b', 'c').id).toBe('all/stack')
  expect(['a', 'b', 'c'].map(t.at)).toEqual(before)
  expect(t.body().map((c) => Object.keys(c)[0])).toEqual(['other', 'stack'])
  expect(autoOf(Object.values(t.body()[1]!)[0]!)).toEqual({ direction: 'vertical', gap: 6, padding: 0, align: 'middle' })
  expect(isAuto(t.el('stack'))).toBe(true)
  // the game takes all of it
  expect(checkPack(t.pack, new Library(packSources(t.pack), builtinLibrary()), isVanillaFile, false).filter((f) => f.level !== 'info')).toEqual([])
})

it('gap, padding, direction and alignment', () => {
  const t = three()
  t.stack('a', 'b', 'c')
  t.put(setAuto(t.pack, t.el('stack'), { gap: 3, padding: 8 }))
  expect([t.at('stack'), t.at('a'), t.at('b'), t.at('c')]).toEqual([[10, 20, 36, 52], [18, 28, 20, 10], [18, 41, 20, 10], [18, 54, 20, 10]])
  t.put(setAuto(t.pack, t.el('stack'), { direction: 'horizontal', gap: 5 }))
  expect([t.at('stack'), t.at('a'), t.at('b')]).toEqual([[10, 20, 86, 26], [18, 28, 20, 10], [43, 28, 20, 10]])
  // a smaller one shows the alignment
  t.pack.editText('ui/a.json', 'x', t.pack.text('ui/a.json')!.replace(/("b": \{[^]*?"size": \[)\s*20,\s*10/, '$120, 4'))
  for (const [align, y] of [['start', 28], ['middle', 31], ['end', 34]] as const) {
    t.put(setAuto(t.pack, t.el('stack'), { align }))
    expect(t.at('b')[1], align).toBe(y)
  }
})

it('stays right when elements are sorted, taken away or swapped', () => {
  const t = three(), names = () => (Object.values(t.body()[1]!)[0] as { controls: JsonObject[] }).controls.map((c) => Object.keys(c)[0]!)
  t.stack('a', 'b', 'c')
  const stack = t.el('stack')
  t.put(moveEl(t.pack, t.el('a'), stack, stack.children.length))
  expect(names()).toEqual(['b', 'gap_1', 'c', 'gap_2', 'a'])
  t.put(swapEntries(t.pack, t.el('b'), t.el('a')))
  expect(names()).toEqual(['a', 'gap_1', 'c', 'gap_2', 'b'])
  t.put(removeEl(t.pack, new Library(packSources(t.pack), builtinLibrary()), t.el('c')))
  expect(names()).toEqual(['a', 'gap_1', 'b'])
  expect(tidyStacks(t.pack.text('ui/a.json')!)).toBe(t.pack.text('ui/a.json'))
})

it('a part of the room becomes a fixed size, and a full width leaves room for the padding', () => {
  const t = start([{ a: box(0, 10, 0, 0, { size: ['50%', 10] }) }, { b: box(100, 10, 0, 14) }])
  t.stack('a', 'b')
  expect(t.at('a')).toEqual([0, 0, 100, 10])
  const wide = start([{ s: { type: 'stack_panel', size: [100, '100%c'], $gap: 2, controls: [{ a: { type: 'panel', size: ['100%', 10] } }, { b: { type: 'panel', size: ['100%', 10] } }] } }])
  wide.put(setAuto(wide.pack, wide.el('s'), { padding: 5 }))
  expect([wide.at('s').slice(2), wide.at('a').slice(2)]).toEqual([[100, 32], [90, 10]])
})

it('says no to elements that are not beside each other', () => {
  const t = start([{ a: box(20, 10, 0, 0, { controls: [{ c: box(5, 5, 0, 0) }] }) }, { b: box(20, 10, 30, 0) }]), s = t.open()
  expect(stackThem(t.pack, ['b', 'c'].map((n) => findEl(s.root, n)!), (e) => s.layout.boxes.get(e), 'stack')).toBeNull()
})

it.each(['panel', 'scroll', 'button'] as const)('elements go into a %s and out again, and nothing moves', (around) => {
  const t = three(), before = ['a', 'b', 'c'].map(t.at), names = t.body().map((c) => Object.keys(c)[0]), lib = () => new Library(packSources(t.pack), builtinLibrary())
  const wrap = (...els: string[]) => { const s = t.open(), r = wrapThem(t.pack, lib(), els.map((n) => findEl(s.root, n)!), (e) => s.layout.boxes.get(e), around); t.put(r.edits); return r }
  expect(wrap('a', 'b', 'c').id).toBe(`all/${around}`)
  expect(['a', 'b', 'c'].map(t.at)).toEqual(before)
  expect(checkPack(t.pack, lib(), isVanillaFile, false).filter((f) => f.level !== 'info')).toEqual([])
  if (around !== 'panel') return
  const s = t.open(), r = unwrap(t.pack, findEl(s.root, 'panel')!, (e) => s.layout.boxes.get(e))
  t.put(r.edits)
  expect(r.ids).toEqual(['all/a', 'all/c', 'all/b'])
  expect(['a', 'b', 'c'].map(t.at)).toEqual(before)
  expect(t.body().map((c) => Object.keys(c)[0]).sort()).toEqual(names.sort())
})

it('a single element gives its place to the box, and a stack loses its gaps when it is taken apart', () => {
  const t = start([{ a: { type: 'panel', size: ['50%', 10], anchor_from: 'bottom_right', anchor_to: 'bottom_right', layer: 3 } }, { b: box(20, 10, 10, 20) }, { c: box(20, 10, 10, 36) }]), was = t.at('a'), lib = new Library(packSources(t.pack), builtinLibrary())
  let s = t.open()
  t.put(wrapThem(t.pack, lib, [findEl(s.root, 'a')!], (e) => s.layout.boxes.get(e), 'panel').edits)
  expect([t.at('a'), t.at('panel')]).toEqual([was, was])
  expect(Object.values(t.body()[0]!)[0]).toMatchObject({ size: ['50%', 10], anchor_from: 'bottom_right', layer: 3 })
  const before = [t.at('b'), t.at('c')]
  t.stack('b', 'c')
  s = t.open()
  t.put(unwrap(t.pack, findEl(s.root, 'stack')!, (e) => s.layout.boxes.get(e)).edits)
  expect([t.at('b'), t.at('c')]).toEqual(before)
  expect(t.body().map((c) => Object.keys(c)[0])).toEqual(['panel', 'b', 'c'])
})

it('something is uncovered from the left when the menu opens, and stands where it was', () => {
  const t = three(), s = t.open(), before = t.at('a')
  t.put(wrapThem(t.pack, new Library(packSources(t.pack), builtinLibrary()), [findEl(s.root, 'a')!], (e) => s.layout.boxes.get(e), 'reveal').edits)
  expect([t.at('a'), t.at('window')]).toEqual([before, before])
  expect(t.el('window').motions[0]).toMatchObject({ prop: 'size', steps: [{ from: [0, '100%'], to: ['100%', '100%'] }] })
})

it('a click picks the group, a double click goes into it, and then its elements are picked by themselves', () => {
  const t = start([{ g: box(80, 40, 10, 10, { $grouped: true, controls: [{ pic: box(10, 10, 2, 2) }, { inner: box(40, 20, 20, 10, { $grouped: true, controls: [{ deep: box(5, 5, 1, 1) }] }) }, { frame: box(20, 20, 60, 0, { $grouped: false, controls: [{ free: box(5, 5, 1, 1) }] }) }] }) }, { alone: box(5, 5, 0, 0) }])
  const root = t.open().root, el = (n: string) => findEl(root, n)!
  expect(groupsOf(el('deep')).map((g) => g.name)).toEqual(['g', 'inner'])
  expect(['pic', 'deep', 'alone', 'free', 'frame'].map((n) => pickOf(el(n), undefined).name)).toEqual(['g', 'g', 'alone', 'free', 'g'])
  // one step after the other
  expect([stepInto(el('deep'), el('g')).name, stepInto(el('deep'), el('inner')).name, stepInto(el('pic'), el('g')).name]).toEqual(['inner', 'deep', 'pic'])
  // whoever is in the group picks what stands beside
  expect([pickOf(el('deep'), el('pic')).name, pickOf(el('pic'), el('deep')).name, pickOf(el('pic'), el('alone')).name]).toEqual(['inner', 'pic', 'g'])
  expect([belongsTo(el('deep'), el('g')), belongsTo(el('free'), el('g')), belongsTo(el('pic'), el('inner'))]).toEqual([true, false, false])
  // new things go into its frame, or beside a group without one
  expect([roomIn(el('g')).name, roomIn(el('inner')).name, roomIn(el('alone')).name]).toEqual(['frame', 'g', 'alone'])
})

it('auto layout takes whatever is selected', () => {
  const layout = (t: ReturnType<typeof start>, ...names: string[]) => { const s = t.open(), r = autoLayout(t.pack, names.map((n) => findEl(s.root, n)!), (e) => s.layout.boxes.get(e), (e) => e.visible); if (r) t.put(r.edits); return r?.id }
  // from two boxes: the boxes are arranged
  const boxes = () => start([{ left: box(40, 40, 0, 0, { controls: [{ a: box(10, 10, 5, 5) }] }) }, { right: box(40, 40, 60, 0, { controls: [{ b: box(10, 10, 5, 5) }] }) }])
  let t = boxes()
  expect(layout(t, 'a', 'b')).toBe('all/stack')
  expect([t.at('left'), t.at('right')]).toEqual([[0, 0, 40, 40], [60, 0, 40, 40]])
  // one box: what is in it, without its background
  t = start([{ win: box(100, 80, 10, 10, { controls: [{ back: { type: 'panel', size: ['100%', '100%'] } }, { a: box(20, 10, 5, 5) }, { b: box(20, 10, 5, 25) }] }) }])
  expect(layout(t, 'win')).toBe('all/win/stack')
  expect(t.el('stack').children.map((c) => c.name)).toEqual(['a', 'gap_1', 'b'])
  // one element, and once more: only its settings
  t = start([{ a: box(20, 10, 5, 5) }])
  expect(layout(t, 'a')).toBe('all/stack')
  expect(t.at('a')).toEqual([5, 5, 20, 10])
  expect([layout(t, 'stack'), t.at('a')]).toEqual(['all/stack', [5, 5, 20, 10]])
})

it('elements are dragged out of a stack, into it, and into another one', () => {
  const t = three()
  t.stack('a', 'b', 'c')
  const go = (name: string, into: string, to: Parameters<typeof relocate>[4]) => { const s = t.open(), r = relocate(t.pack, [findEl(s.root, name)!], into === 'all' ? s.root! : findEl(s.root, into)!, (e) => s.layout.boxes.get(e), to); t.put(r.edits); return r.ids }
  const before = t.at('b')
  expect(go('b', 'all', { dx: 50, dy: 3 })).toEqual(['all/b'])
  expect(t.at('b')).toEqual([before[0]! + 50, before[1]! + 3, 20, 10])
  expect(t.el('stack').children.map((c) => c.name)).toEqual(['a', 'gap_1', 'c'])
  // and back, to the first place
  expect(go('b', 'stack', { index: 0 })).toEqual(['all/stack/b'])
  expect(t.el('stack').children.map((c) => c.name)).toEqual(['b', 'gap_1', 'a', 'gap_2', 'c'])
  expect(go('b', 'stack', { index: 5 })).toEqual(['all/stack/b'])
  expect(t.el('stack').children.map((c) => c.name)).toEqual(['a', 'gap_1', 'c', 'gap_2', 'b'])
  expect(checkPack(t.pack, new Library(packSources(t.pack), builtinLibrary()), isVanillaFile, false).filter((f) => f.level !== 'info')).toEqual([])
})
