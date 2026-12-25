import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { JsonObject } from '../src/core/json.ts'
import { ease, valueAt } from '../src/core/ui/animate.ts'
import type { Sample } from '../src/core/ui/build.ts'
import { EASINGS } from '../src/core/ui/data/schema.ts'
import { Library } from '../src/core/ui/library.ts'
import { drawList } from '../src/core/ui/paint.ts'
import { builtinLibrary, findEl, guiSize, openScreen, type Screen } from '../src/core/ui/screen.ts'

const nothing: Sample = { values: {}, collections: {} }
const TL = { anchor_from: 'top_left', anchor_to: 'top_left' }

/** A 100 x 100 panel with these children. */
function screen(controls: object[], more: object = {}, others: object = {}, sample = nothing): Screen {
  const file = { namespace: 't', root: { type: 'panel', size: [100, 100], ...more, controls }, ...others }
  return openScreen(new Library([{ path: 'ui/t.json', text: JSON.stringify(file), origin: 'pack' }], builtinLibrary()), 't.root', { width: 100, height: 100, sample })
}
function box(s: Screen, ...names: string[]): number[] {
  const el = findEl(s.root, ...names), b = el && s.layout.boxes.get(el)
  if (!b) throw new Error(`no ${names.join('/')}`)
  return [b.x, b.y, b.w, b.h].map((n) => Math.round(n * 100) / 100)
}
const panel = (size: unknown, more: object = {}) => ({ type: 'panel', size, ...more })

describe('places and sizes', () => {
  it('follows the reference cases', () => {
    expect(box(screen([{ a: panel([20, 10]) }]), 'a')).toEqual([40, 45, 20, 10])
    expect(box(screen([{ a: panel([20, 10], { anchor_from: 'bottom_right', anchor_to: 'bottom_right', offset: [-2, -3] }) }]), 'a')).toEqual([78, 87, 20, 10])
    expect(box(screen([{ a: panel(['100% - 4px', '50%'], TL) }]), 'a')).toEqual([0, 0, 96, 50])
    expect(box(screen([{ a: panel(['100%c', '100%cm'], { ...TL, controls: [{ x: panel([20, 10]) }, { y: panel([30, 25]) }] }) }]), 'a')).toEqual([0, 0, 50, 25])
    expect(box(screen([{ a: panel([50, '50%x'], TL) }]), 'a')).toEqual([0, 0, 50, 25])
    expect(box(screen([{ a: panel(['100%y', 40], TL) }]), 'a')).toEqual([0, 0, 40, 40])
    expect(box(screen([{ a: panel([30, 10], TL) }, { b: panel(['100%sm + 4px', 10], TL) }]), 'b')).toEqual([0, 0, 34, 10])
    expect(box(screen([{ a: panel([10, '100%c - 16px + 2px'], { ...TL, controls: [{ x: panel([1, 16]) }, { y: panel([1, 30]) }] }) }]), 'a')).toEqual([0, 0, 10, 32])
    expect(box(screen([{ a: panel([60, 60], { ...TL, max_size: [40, 40], min_size: [50, 0] }) }]), 'a')).toEqual([0, 0, 40, 40])
    expect(box(screen([{ a: panel(['fill', '10'], TL) }]), 'a')).toEqual([0, 0, 0, 0])
  })
  it('stacks', () => {
    const row = screen([{ s: { type: 'stack_panel', orientation: 'horizontal', size: [100, 10], ...TL, controls: [{ a: panel([20, 10]) }, { b: panel(['fill', 10]) }, { c: panel([30, 5], { offset: [9, 9] }) }] } }])
    expect([box(row, 'b'), box(row, 'c')]).toEqual([[20, 0, 50, 10], [70, 0, 30, 5]])
    const column = screen([{ s: { type: 'stack_panel', size: [100, 'default'], ...TL, controls: [{ a: panel([20, 10], { visible: false }) }, { b: panel([20, 10]) }, { c: panel([20, 10]) }] } }])
    expect([box(column, 's'), box(column, 'b')]).toEqual([[0, 0, 100, 20], [0, 0, 20, 10]])
  })
  it('does not hang on sizes that need each other', () => {
    expect(box(screen([{ a: panel(['100%c', 10], { ...TL, controls: [{ x: panel(['50%', 10]) }] }) }]), 'a')[2]).toBe(0)
    expect(box(screen([{ a: panel(['100%y', '100%x'], TL) }]), 'a')).toEqual([0, 0, 0, 0])
  })
  it('breaks and shortens text', () => {
    const s = screen([{ a: { type: 'label', text: 'aaa aaa', size: [20, 'default'], ...TL } }, { b: { type: 'label', text: 'aaa aaa aaa', size: [20, 10], ...TL } }])
    expect(box(s, 'a')).toEqual([0, 0, 20, 20])
    expect(s.layout.boxes.get(findEl(s.root, 'b')!)!.lines!.map((l) => l.glyphs.map((g) => g.char).join(''))).toEqual(['aa...'])
  })
  it('fills grids', () => {
    const s = screen([{ g: { type: 'grid', size: [90, 40], grid_dimensions: [3, 2], grid_item_template: 't.cell', collection_name: 'c', ...TL } }], {}, { cell: panel(['100%', '100%']) })
    expect(box(s, 'g', 'cell')).toEqual([0, 0, 30, 20])
    expect(s.root!.children[0]!.children).toHaveLength(6)
    expect(s.layout.boxes.get(s.root!.children[0]!.children[4]!)).toMatchObject({ x: 30, y: 20 })
  })
})

describe('building', () => {
  it('replaces lists of the base and lets plain variables beat defaults', () => {
    const s = screen([{ 'a@t.base': { controls: [{ own: panel([1, 1]) }] } }, { 'b@t.sized': {} }], { $w: 9 }, { base: panel([5, 5], { controls: [{ old: panel([1, 1]) }] }), sized: panel(['$w', 1], { '$w|default': 2 }) })
    expect(findEl(s.root, 'a')!.children.map((c) => c.name)).toEqual(['own'])
    expect(box(s, 'b')[2]).toBe(9)
  })
  it('passes a variable on under its own name', () => {
    const s = screen([{ 'a@t.outer': { $text: 'hello' } }], {}, { outer: panel([9, 9], { controls: [{ 'b@t.inner': { $text: '$text' } }] }), inner: { type: 'label', text: '$text' } })
    expect(findEl(s.root, 'b')!.props.text).toBe('hello')
  })
  it('leaves out ignored elements and takes conditional variables', () => {
    const s = screen([{ a: panel([1, 1], { ignored: '(not $touch)' }) }, { b: panel(['$w', 1], { '$w|default': 1, variables: [{ requires: '$desktop_screen', $w: 7 }, { requires: '$touch', $w: 8 }] }) }])
    expect(findEl(s.root, 'a')).toBeUndefined()
    expect(box(s, 'b')[2]).toBe(7)
  })
  it('changes the files of the game with modifications', () => {
    const base = new Library([{ path: 'ui/x.json', text: '{"namespace":"x","p":{"type":"panel","controls":[{"a@x.q":{}},{"b":{"type":"panel"}}]},"q":{"type":"label"}}', origin: 'vanilla' }])
    const change = (m: JsonObject[]) => {
      const lib = new Library([{ path: 'ui/x.json', text: JSON.stringify({ p: { modifications: m } }), origin: 'pack' }], base)
      return openScreen(lib, 'x.p', { width: 9, height: 9, sample: nothing }).root!.children.map((c) => c.name)
    }
    const c = { c: { type: 'panel' } }
    expect(change([{ array_name: 'controls', operation: 'insert_front', value: c }])).toEqual(['c', 'a', 'b'])
    expect(change([{ control_name: 'a', operation: 'insert_after', value: [c] }])).toEqual(['a', 'c', 'b'])
    expect(change([{ control_name: 'a', operation: 'remove' }])).toEqual(['b'])
    expect(change([{ control_name: 'a', operation: 'move_after', target_control: 'b' }])).toEqual(['b', 'a'])
    expect(change([{ control_name: 'a', operation: 'swap', target_control: 'b' }])).toEqual(['b', 'a'])
    expect(change([{ control_name: 'a', operation: 'replace', value: c }])).toEqual(['c', 'b'])
    expect(openScreen(base, 'x.p', { width: 9, height: 9, sample: nothing }).root!.children).toHaveLength(2)
  })
  it('reaches into elements with a path and starts anew with another base', () => {
    const base = new Library([{ path: 'ui/x.json', text: '{"namespace":"x","p@x.q":{"size":[1,1],"controls":[{"a":{"type":"panel","controls":[{"b":{"type":"label","text":"old"}}]}}]},"q":{"type":"panel"},"r":{"type":"image"}}', origin: 'vanilla' }])
    const root = (file: object) => openScreen(new Library([{ path: 'ui/x.json', text: JSON.stringify(file), origin: 'pack' }], base), 'x.p', { width: 9, height: 9, sample: nothing }).root!
    expect(findEl(root({ 'p/a/b': { text: 'new' } }), 'b')!.props.text).toBe('new')
    expect(root({ 'p@x.r': {} })).toMatchObject({ type: 'image', children: [] })
  })
  it('lets the game create elements, whatever way their name is written', () => {
    for (const id of ['@t.made', 't.made', 'made@t.made']) {
      const s = screen([{ f: { type: 'factory', control_ids: { x: id } } }], {}, { made: panel([1, 1]) }, { ...nothing, factories: { f: [{ control: 'x' }] } })
      expect(findEl(s.root, 'made')?.type).toBe('panel')
    }
  })
  it('stops when an element contains or inherits itself', () => {
    expect(screen([{ 'a@t.a': {} }], {}, { a: panel([1, 1], { controls: [{ 'b@t.a': {} }] }) }).notes.some((n) => n.message.includes('contain itself'))).toBe(true)
    expect(screen([{ 'x@t.a': {} }], {}, { 'a@t.b': {}, 'b@t.a': {} }).notes.some((n) => n.message.includes('inherits from itself'))).toBe(true)
  })
  it('knows where every element is written', () => {
    const s = screen([{ 'a@t.x': { layer: 1 } }], {}, { x: panel([1, 1], { controls: [{ deep: panel([1, 1]) }] }) })
    expect(findEl(s.root, 'a')!.where).toEqual({ file: 'ui/t.json', path: ['root', 'controls', 0, 'a@t.x'] })
    expect(findEl(s.root, 'deep')!.where).toEqual({ file: 'ui/t.json', path: ['x', 'controls', 0, 'deep'] })
  })
})

it('draws by summed layers, not by nesting', () => {
  const s = screen([{ a: panel([9, 9], { layer: 2, controls: [{ x: { type: 'image', texture: 'a', layer: 3 } }] }) }, { y: { type: 'image', texture: 'b', layer: 4 } }])
  expect(drawList(s.root!, s.layout).map((i) => i.el.name)).toEqual(['y', 'x'])
})

it('knows the sizes of real screens', () => {
  expect(guiSize(1920, 1080, true)).toEqual({ scale: 4, w: 480, h: 270 })
  expect(guiSize(1366, 768, true)).toEqual({ scale: 3, w: 456, h: 256 })
  expect(guiSize(2400, 1080, false)).toEqual({ scale: 5, w: 480, h: 216 })
})

describe('a real server menu', () => {
  const read = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8')
  const library = new Library([{ path: 'ui/nr.json', text: read('menu.json'), origin: 'pack' }, { path: 'ui/server_form.json', text: read('server_form.json'), origin: 'pack' }], builtinLibrary())
  const open = (title: string, texts: string[], scroll?: Map<string, number>) =>
    openScreen(library, 'server_form.main_screen_content', {
      width: 480,
      height: 270,
      ...(scroll ? { scroll } : {}),
      sample: { values: { '#title_text': title, '#form_text': 'Hello' }, collections: { form_buttons: texts.map((t) => ({ '#form_button_text': t, '#form_button_texture': 'textures/x' })) }, factories: { server_form_factory: [{ control: 'long_form' }] } },
    })

  it('shows the grid at the reference places', () => {
    const s = open('nr|g|p|GAMES', ['Bed Wars', 'Duels', '', '', '', '', '', '', ''])
    expect(s.notes).toEqual([])
    expect(box(s, 'grid')).toEqual([90, 35, 300, 200])
    expect(box(s, 'grid', 'close')).toEqual([371, 32, 21, 21])
    expect(box(s, 'grid', 'purple')).toEqual([90, 53, 278, 2])
    expect(box(s, 'grid', 'back')).toEqual([90, 58, 300, 177])
    expect(box(s, 'grid', 't0', 'hit')).toEqual([98, 66, 92, 51])
    expect(s.layout.boxes.get(findEl(s.root, 'grid', 'title')!)).toMatchObject({ y: 33, text: 'GAMES' })
    expect(['grid', 'split', 'confirm', 'shop', 'long_form'].map((n) => findEl(s.root, n)!.visible)).toEqual([true, false, false, false, false])
    expect(findEl(s.root, 'grid', 't2')!.visible).toBe(false)
  })
  it('scrolls a long list', () => {
    const texts = Array.from({ length: 8 }, (_, i) => `Mode ${i}`), s = open('nr|s|r|PLAY', texts)
    const view = findEl(s.root, 'split', 'scroll_view')!
    expect(s.layout.scrolls.get(view)).toEqual({ content: 288, view: 165 })
    const row = box(s, 'split', 'list_button')
    const moved = open('nr|s|r|PLAY', texts, new Map([[view.id, 50]]))
    expect(box(moved, 'split', 'list_button')).toEqual([row[0], row[1]! - 50, row[2], row[3]])
    expect(box(open('nr|s|r|PLAY', ['One']), 'split', 'list_button')[2]).toBeGreaterThan(row[2]!) // no bar, more room
  })
  it('cuts a scrolled list only at its window', () => {
    const texts = Array.from({ length: 8 }, (_, i) => `Mode ${i}`), id = findEl(open('nr|s|r|PLAY', texts).root, 'split', 'scroll_view')!.id
    for (const by of [0, 20, 50, 1000]) {
      const s = open('nr|s|r|PLAY', texts, new Map([[id, by]])), port = s.layout.boxes.get(findEl(s.root, 'split', 'view_port')!)!, last = s.all.filter((e) => e.name === 'list_button').map((e) => s.layout.boxes.get(e)!)
      for (const b of last) expect([b.clip!.y, b.clip!.h]).toEqual([port.y, port.h])
      // all the way down, the end of the last one is at the end of the window
      if (by === 1000) expect(Math.max(...last.map((b) => b.y + b.h))).toBeLessThanOrEqual(port.y + port.h)
    }
  })
  it('leaves normal forms to the game', () => {
    const s = open('Shop', ['A'])
    expect(findEl(s.root, 'long_form')!.visible).toBe(true)
    expect(findEl(s.root, 'grid')!.visible).toBe(false)
  })
})

describe('animations', () => {
  const fade = { anim_type: 'alpha', from: 0, to: 1, duration: 0.5, easing: 'linear', next: '@t.stay' }
  const others = { fade, stay: { anim_type: 'wait', duration: 1, next: '@t.leave' }, leave: { anim_type: 'alpha', from: 1, to: 0, duration: 1 }, slide: { anim_type: 'offset', from: [0, '10%'], to: [20, '0px'], duration: 1 }, strip: { anim_type: 'flip_book', frame_count: 3, frame_step: 16, fps: 2, orientation: 'vertical', initial_uv: [0, 0] }, blink: { anim_type: 'alpha', from: 1, to: 0, duration: 1, next: '@t.back' }, back: { anim_type: 'alpha', from: 0, to: 1, duration: 1, next: '@t.blink' } }
  const s = screen([{ a: { type: 'image', alpha: '@t.fade', anims: ['@t.slide'], uv: '@t.strip' } }, { b: { type: 'image', alpha: '@t.blink' } }], {}, others)
  const el = findEl(s.root, 'a')!, at = (e: typeof el, prop: string, t: number) => valueAt(e.motions.find((m) => m.prop === prop)!, t)

  it('shows elements as they are after coming in', () => expect(el.props).toMatchObject({ alpha: 1, offset: [20, '0px'], uv: [0, 0] }))
  it('plays one after the other', () => {
    expect([0, 0.25, 0.5, 1.4, 2, 9].map((t) => at(el, 'alpha', t))).toEqual([0, 0.5, 1, 1, 0.5, 0])
    expect(at(el, 'offset', 0.5)).toEqual([10, '5% + 0px'])
    expect([0, 0.5, 1, 1.5].map((t) => at(el, 'uv', t))).toEqual([[0, 0], [0, 16], [0, 32], [0, 0]])
  })
  it('repeats when the last one leads to the first', () => expect([0.5, 1.5, 2.5].map((t) => at(findEl(s.root, 'b')!, 'alpha', t))).toEqual([0.5, 0.5, 0.5]))
  it('a hold before coming in is not how it looks at rest, and one that goes round begins with it', () => {
    const more = { hold: { anim_type: 'alpha', from: 0, to: 0, duration: 0.2, next: '@t.come' }, come: { anim_type: 'alpha', from: 0, to: 1 }, stay0: { anim_type: 'offset', from: [0, 0], to: [0, 0], duration: 2, next: '@t.go' }, go: { anim_type: 'offset', from: [0, 0], to: [0, -10], duration: 1, next: '@t.stay0' }, late: { anim_type: 'wait', duration: 1, next: '@t.come' } }
    const t = screen([{ a: { type: 'image', alpha: '@t.hold', offset: '@t.stay0' } }, { b: { type: 'image', alpha: 0.7, anims: ['@t.late'] } }], {}, more), a = findEl(t.root, 'a')!, b = findEl(t.root, 'b')!
    expect(a.props).toMatchObject({ alpha: 1, offset: [0, 0] })
    // no duration means one second
    expect([0.1, 0.7, 1.2].map((x) => Math.round(Number(at(a, 'alpha', x)) * 100))).toEqual([0, 50, 100])
    // while it waits, the game shows what is written
    expect([0.5, 1.5].map((x) => at(b, 'alpha', x))).toEqual([0.7, 0.5])
  })
  it('has easings that begin at 0 and end at 1', () => {
    for (const e of EASINGS) expect([Math.abs(ease(e, 0)) < 0.002, Math.abs(ease(e, 1) - 1) < 0.002]).toEqual([true, true])
  })
})

describe('as measured in the game', () => {
  it('a slider has its knob at the value, in its normal look, and entries of a list know nothing of the variables around them', () => {
    const image = { type: 'image', texture: 'textures/ui/White', size: ['100%', '100%'] }
    const s = screen([{ list: { type: 'stack_panel', $size: [99, 99], $told: 7, size: [100, '100%c'], factory: { name: 'rows', control_ids: { row: '@t.row' }, factory_variables: ['$told'] } } }, { slide: { type: 'slider', size: [100, 10], slider_box_control: 'knob', progress_control: 'done', property_bag: { '#slider_value': 0.4 }, controls: [
      { knob: { type: 'slider_box', size: [10, 16], default_control: 'default', indent_control: 'indent', controls: [{ default: image }, { indent: image }] } }, { bar: { type: 'panel', controls: [{ done: image }] } },
    ] } }], {}, { row: { type: 'panel', '$size|default': ['100%', 9], '$told|default': 1, size: '$size', layer: '$told' } }, { ...nothing, factories: { rows: [{ control: 'row' }] } })
    const box = (n: string) => s.layout.boxes.get(findEl(s.root, n)!)!, slide = box('slide')
    expect([box('knob').x + 5 - slide.x, box('done').x - slide.x, box('done').w]).toEqual([40, 0, 40])
    expect(findEl(s.root, 'knob')!.children.map((c) => c.offState)).toEqual([false, true])
    expect([box('row').w, box('row').h, findEl(s.root, 'row')!.props.layer]).toEqual([100, 9, 7])
  })
})

it('children from a variable, as in the dropdowns of the game', () => {
  const s = openScreen(new Library([{ path: 'ui/t.json', origin: 'pack', text: JSON.stringify({ namespace: 't', a: { type: 'panel', controls: [{ 'in@t.b': { $list: [{ one: { type: 'label', text: '$said' } }], $said: 'Hi' } }] }, b: { type: 'panel', '$list|default': [], controls: '$list' } }) }], builtinLibrary()), 't.a', { width: 100, height: 100, sample: { values: {}, collections: {} } })
  expect(s.all.map((e) => [e.name, e.props.text])).toEqual([['a', undefined], ['in', undefined], ['one', 'Hi']])
})

it('a child whose name and base come from one variable', () => {
  const s = openScreen(new Library([{ path: 'ui/t.json', origin: 'pack', text: JSON.stringify({ namespace: 't', a: { type: 'panel', $which: 'row@t.b', controls: [{ $which: {} }] }, b: { type: 'label', text: 'Hi' } }) }], builtinLibrary()), 't.a', { width: 100, height: 100, sample: { values: {}, collections: {} } })
  expect([s.notes, s.all.map((e) => [e.name, e.type])]).toEqual([[], [['a', 'panel'], ['row', 'label']]])
})
