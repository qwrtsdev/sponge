import { execFileSync } from 'node:child_process'
import { expect, test } from 'vitest'
import { sampleOf } from '../src/editor/ui/scenes.ts'
import { createPack } from '../src/core/pack/create.ts'
import { cardText, FIELDS, fieldOf, roomIn, STATES, type Card } from '../src/core/templates/cards.ts'
import { flowCode } from '../src/core/templates/flow.ts'
import { addMenu, takesCards, type LayoutId } from '../src/core/templates/menus.ts'
import { evaluate, parseExpr } from '../src/core/ui/expr.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, openScreen, packSources } from '../src/core/ui/screen.ts'
import { LAYOUT_NAMES, sceneFor } from '../src/editor/start/kits.ts'
import type { El } from '../src/core/ui/build.ts'

const bytes = (s: string) => new TextEncoder().encode(s).length
const cut = (text: string, f: (typeof FIELDS)[number]) => String(evaluate(parseExpr(fieldOf(f)), (n) => (n === '#form_button_text' ? text : undefined)))
const CARDS: [string, Card][] = [
  ['SkyWars', { second: '§749 playing', price: '§e400', tag: 'New!', count: 'x3', rarity: 4, state: 'chosen', note: 'Map changes\nin 47 minutes' }],
  ['ดาบไฟแห่งขุนเขา', { second: '§7ราคาพิเศษ', price: '042', count: '1 / 4' }],
  ['A', {}], ['Ab', { price: '#1' }],
  ['A name that is much longer than there is room for in one of these cards, really', { second: '§6' + 'x'.repeat(56) + '§a' }],
]

test('a text with every value comes apart again, exactly', () => {
  for (const [name, card] of CARDS) {
    const text = cardText(name, card), room = (f: (typeof FIELDS)[number], s: string) => roomIn(f, s) >= 0
    for (const f of FIELDS) { const v = f === 'name' ? name : (card[f] ?? ''); if (room(f, v)) expect(cut(text, f)).toMatch(new RegExp(`^§r${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(§r)? ?$`)) }
    // nothing moves, however long the values are
    expect(bytes(text) - bytes(card.note ?? '')).toBe(197)
    expect(text.slice(0, 4)).toBe(`§${card.rarity ?? 0}§${6 + STATES.indexOf(card.state ?? 'normal')}`)
  }
})

const FULL: LayoutId[] = ['lobby', 'store', 'pass', 'featured', 'news', 'stats', 'reward', 'sections', 'map']
test.each(FULL)('the menu "%s" shows the values of its cards', (id) => {
  for (const style of ['sponge', 'minecraft'] as const) {
    const pack = createPack('Test', '', () => 'x'), mark = addMenu(pack, id, style), scene = sceneFor(id, style), s = { ...scene, title: scene.title.replace(/^ui:\w+:/, mark) }
    expect(takesCards(pack, s.title)).toBe(true)
    const { sample, root } = sampleOf(s, {}), screen = openScreen(new Library(packSources(pack), builtinLibrary()), root, { width: 590, height: 410, sample })
    const seen: string[] = [], look = (e: El): void => { if (!e.visible || e.offState) return; const t = e.type === 'label' ? screen.layout.boxes.get(e)?.text : undefined; if (t) seen.push(t.replace(/§./g, '').trim()); e.children.forEach(look) }
    look(screen.root!)
    const has = (t: string | undefined) => t && !seen.some((x) => x === t.replace(/§./g, '').trim()) ? t : null
    // a point on the map has its words at the pointer, a category only a picture, and the crown of the news belongs to a button
    const names = id === 'map' ? [] : s.buttons.filter((b, i) => b.text && !(id === 'store' && i < 8)).map((b) => b.text)
    expect(names.map(has).filter(Boolean)).toEqual([])
    if (id !== 'store' && id !== 'news' && id !== 'reward' && id !== 'map') expect(s.buttons.flatMap((b) => [b.card?.tag]).map(has).filter(Boolean)).toEqual([])
    // no code and no filling can be seen
    expect(seen.filter((t) => / {2}/.test(t))).toEqual([])
  }
})

test('the code of the servers makes the same text', () => {
  const scene = sceneFor('news'), all = [scene]
  expect(Object.keys(LAYOUT_NAMES)).toContain('news')
  const code = flowCode(all, scene, 'js'), helper = code.slice(code.indexOf('function card('), code.indexOf('export function'))
  const card = new Function(`${helper}; return card`)() as (...a: unknown[]) => string
  const python = flowCode(all, scene, 'python'), from = python.indexOf('def card('), py = python.slice(from, python.indexOf('\ndef open', from))
  for (const [name, c] of CARDS) {
    const args = [name, c.second ?? '', c.price ?? '', c.tag ?? '', c.count ?? '', c.rarity ?? 0, STATES.indexOf(c.state ?? 'normal'), c.note ?? '']
    expect(card(...args)).toBe(cardText(name, c))
    expect(execFileSync('python3', ['-I', '-c', `import json,sys\n${py}\nsys.stdout.write(card(*json.loads(sys.argv[1])))`, JSON.stringify(args)], { encoding: 'utf8' })).toBe(cardText(name, c))
  }
  for (const e of ['geyser', 'java', 'nukkit', 'js', 'lse', 'php', 'python', 'go'] as const) expect(flowCode(all, scene, e)).toContain('card(')
})
