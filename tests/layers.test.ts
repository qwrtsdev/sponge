import { describe, expect, it } from 'vitest'
import { createPack } from '../src/core/pack/create.ts'
import { Pack } from '../src/core/pack/pack.ts'
import type { El } from '../src/core/ui/build.ts'
import { frontFirst, isPlaced, relayer, type Way } from '../src/core/ui/layers.ts'
import { Library } from '../src/core/ui/library.ts'
import { drawList } from '../src/core/ui/paint.ts'
import { builtinLibrary, openScreen, packSources, type Screen } from '../src/core/ui/screen.ts'
import { addMenu, PLACES, type LayoutId } from '../src/core/templates/menus.ts'
import { placeOfEl } from '../src/core/ui/edit.ts'
import { sceneFor } from '../src/editor/start/kits.ts'
import { sampleOf } from '../src/editor/ui/scenes.ts'

const image = (layer?: number, more: object = {}) => ({ type: 'image', texture: 'textures/ui/White', size: [20, 20], ...(layer === undefined ? {} : { layer }), ...more })
const named = (o: Record<string, object>) => Object.entries(o).map(([k, v]) => ({ [k]: v }))
const open = (pack: Pack): Screen => openScreen(new Library(packSources(pack), builtinLibrary()), 'm.root', { width: 200, height: 200, sample: { values: {}, collections: {} } })
function setup(controls: Record<string, object>, more: object = {}) {
  const pack = new Pack([['ui/m.json', new TextEncoder().encode(JSON.stringify({ namespace: 'm', root: { type: 'panel', size: [200, 200], controls: named(controls) }, ...more }, null, 2))]])
  const find = (name: string, s = open(pack)): El => s.all.find((e) => e.name === name)!
  const go = (names: string, way: Way | [side: 'front' | 'behind', of: string]) => {
    const s = open(pack), els = names.split(' ').map((n) => find(n, s))
    const r = relayer(pack, new Library(packSources(pack), builtinLibrary()), s, els, Array.isArray(way) ? { side: way[0], of: find(way[1], s) } : way)
    pack.editTexts('Change layer', r.edits)
    return r
  }
  /** What is drawn, back to front. */
  const drawn = (): string => { const s = open(pack); return drawList(s.root!, s.layout).map((i) => i.el.name).join(' ') }
  const layers = (): string => find('root').children.map((e) => `${e.name}${Number(e.props.layer ?? 0)}`).join(' ')
  return { pack, go, drawn, layers, find }
}

describe('layers', () => {
  it('goes to the front, to the back, and one step', () => {
    const t = setup({ a: image(), b: image(), c: image(), d: image() })
    t.go('a', 'front')
    expect([t.drawn(), t.layers()]).toEqual(['b c d a', 'a1 b0 c0 d0'])
    t.go('a', 'backward')
    expect(t.drawn()).toBe('b c a d')
    t.go('a', 'back')
    expect(t.drawn()).toBe('a b c d')
    t.go('b', 'forward')
    expect(t.drawn()).toBe('a c b d')
    expect(t.go('d', 'forward').edits.size).toBe(0)
    expect(t.go('a', 'backward').edits.size).toBe(0)
  })
  it('goes right before and behind another one', () => {
    const t = setup({ a: image(3), b: image(5), c: image(9) })
    t.go('c', ['behind', 'b'])
    expect(t.drawn()).toBe('a c b')
    t.go('a', ['front', 'b'])
    expect(t.drawn()).toBe('c b a')
    expect(t.go('a', ['front', 'b']).edits.size).toBe(0)
  })
  it('counts what is inside: a low number can cover a higher one', () => {
    const t = setup({ a: { type: 'panel', size: [20, 20], controls: named({ deep: image(9), low: image() }) }, b: image(2) })
    expect(t.drawn()).toBe('low b deep')
    t.go('b', 'front')
    expect(t.drawn()).toBe('low deep b')
    t.go('b', 'back')
    expect(t.drawn()).toBe('b low deep')
  })
  it('never goes behind the box around it', () => {
    const t = setup({ window: { type: 'image', texture: 'textures/ui/White', size: [100, 100], layer: 4, controls: named({ x: image(1), y: image(2) }) } })
    t.go('y', 'back')
    expect(t.drawn()).toBe('window y x')
    expect(JSON.stringify(t.pack.json('ui/m.json'))).not.toContain('"layer":-')
  })
  it('moves several together and keeps their order', () => {
    const t = setup({ a: image(), b: image(1), c: image(2), d: image(3) })
    t.go('a b', 'front')
    expect(t.drawn()).toBe('c d a b')
    t.go('b a', ['behind', 'd'])
    expect(t.drawn()).toBe('c a b d')
  })
  it('changes no place in the file', () => {
    const t = setup({ a: image(), b: image(), c: image() }), names = () => t.find('root').children.map((e) => e.name).join(' ')
    for (const w of ['front', 'backward', 'back', 'forward'] as const) t.go('b', w)
    expect(names()).toBe('a b c')
  })
  it('says when something elsewhere changes sides, and only then', () => {
    const t = setup({ list: { type: 'panel', size: [50, 50], layer: 1, controls: named({ a: image(), b: image(5) }) }, badge: image(4), far: image(2, { anchor_from: 'top_left', anchor_to: 'top_left' }) })
    expect(t.drawn()).toBe('a far badge b')
    expect(t.go('a', 'front').crossed).toEqual({ over: 'list', under: 'badge' })
    expect(setup({ list: { type: 'panel', size: [50, 50], layer: 1, controls: named({ a: image(), b: image(1) }) }, badge: image(9) }).go('a', 'front').crossed).toBeNull()
  })
  it('leaves a template and a variable alone, and says why', () => {
    const tile = { tile: { type: 'image', texture: 'textures/ui/White', size: [9, 9] } }
    const t = setup({ 'a@m.tile': {}, 'b@m.tile': {} }, tile)
    t.go('a', 'front') // each place can have its own number
    expect(t.drawn()).toBe('b a')
    const f = setup({ list: { type: 'panel', size: [50, 50], factory: { name: 'x', control_name: 'm.row' }, collection_name: 'none' }, v: { ...image(), layer: '$up', $up: 3 }, w: image(5) })
    expect(() => f.go('v', 'front')).toThrow('$up')
  })
  it('lists the one in front first, and stacks as they stand', () => {
    const t = setup({ a: image(2), b: image(), c: image(2), s: { type: 'stack_panel', controls: named({ one: image(5), two: image(9) }) } })
    expect(frontFirst(t.find('root')).map((e) => e.name)).toEqual(['c', 'a', 's', 'b'])
    expect(frontFirst(t.find('s')).map((e) => e.name)).toEqual(['one', 'two'])
  })
})

describe('layers of the ready menus', () => {
  it.each((Object.keys(PLACES) as LayoutId[]).filter((id) => id !== 'real_chest'))('in "%s" every part can go to the front and to the back, and nothing else moves', (id) => {
    const made = createPack('A', '')
    addMenu(made, id)
    const { sample, root } = sampleOf(sceneFor(id), {})
    const show = (pack: Pack): { s: Screen; library: Library } => { const library = new Library(packSources(pack), builtinLibrary()); return { library, s: openScreen(library, root, { width: 480, height: 270, sample }) } }
    const shape = (s: Screen): string[] => s.all.map((e) => { const b = s.layout.boxes.get(e); return `${e.id} ${b ? [b.x, b.y, b.w, b.h].join() : ''}` })
    const { s, library } = show(made), shown = (e: El): boolean => { for (let at: El | null = e; at; at = at.parent) if (!at.visible || at.offState) return false; return true }
    const order = (x: Screen): Map<string, number> => new Map(drawList(x.root!, x.layout).map((i, n) => [i.el.id, n]))
    const parents = s.all.filter((e) => made.has(placeOfEl(e)?.file ?? '') && shown(e) && !isPlaced(e) && e.children.filter(shown).length > 1).slice(0, 5)
    expect(parents.length).toBeGreaterThan(0)
    for (const parent of parents) for (const el of parent.children.filter(shown).slice(0, 4)) for (const way of ['front', 'back'] as const) {
      const { edits } = relayer(made, library, s, [el], way)
      if (!edits.size) continue
      const pack = new Pack(new Map(made.entries()))
      pack.editTexts('Change layer', edits)
      const next = show(pack).s, at = order(next), of = (id: string): number[] => [...at].filter(([k]) => k === id || k.startsWith(`${id}/`)).map(([, n]) => n)
      expect(shape(next), `${el.id} ${way}`).toEqual(shape(s))
      const own = of(el.id)
      if (own.length) for (const other of parent.children) {
        const theirs = other === el ? [] : of(other.id)
        if (theirs.length && placeOfEl(other)?.path.join() !== placeOfEl(el)?.path.join()) expect(way === 'front' ? Math.min(...own) > Math.max(...theirs) : Math.max(...own) < Math.min(...theirs), `${el.id} ${way} ${other.name}`).toBe(true)
      }
      // the picture of the box around it stays behind
      if (own.length && at.has(parent.id)) expect(Math.min(...own)).toBeGreaterThan(at.get(parent.id)!)
    }
  })
})
