import { tr } from '../../core/i18n.ts'
import type { Pack } from '../../core/pack/pack.ts'
import { hudMarks } from '../../core/templates/hud.ts'
import { expand } from '../../core/templates/flow.ts'
import { progressOf, withoutProgress, withProgress } from '../../core/templates/menus.ts'
import type { Builder, El } from '../../core/ui/build.ts'
import type { Library } from '../../core/ui/library.ts'
import { openScreen, type Screen } from '../../core/ui/screen.ts'
import { sampleOf, titleMarks, type Scene } from './scenes.ts'

/** What a card says besides its name. */
export const CARD_TEXTS = ['second', 'price', 'count', 'tag', 'note'] as const
export const CARD_NAMES: Record<(typeof CARD_TEXTS)[number], string> = { second: tr('Second line'), price: tr('Price'), count: tr('Count'), tag: tr('Tag'), note: tr('Note at the pointer') }

/** One text or picture that the server sends, and how the example gets another one. */
export interface Sent {
  /** The same as long as the example has the same parts. */
  id: string
  label: string
  kind: 'text' | 'picture'
  value: string
  /** The button it belongs to. */
  button?: number
  put: (s: Scene, value: string) => Scene
  /** The value has a fixed length and may be cut at its end, see cards.ts. */
  cut?: true
}

/** Everything the example has. A title is given without the mark that chooses the menu, so that nobody deletes it by mistake. */
export function allSent(scene: Scene, pack: Pack): Sent[] {
  const out: Sent[] = [], add = (id: string, label: string, value: string, put: Sent['put'], kind: Sent['kind'] = 'text', button?: number) => void (value && out.push({ id, label, kind, value, put, ...(button === undefined ? {} : { button }) }))
  const mark = [...titleMarks(pack), ...hudMarks(pack)].filter((m) => m && scene.title.startsWith(m)).sort((a, b) => b.length - a.length)[0] ?? ''
  add('title', tr('Title'), scene.title.slice(mark.length), (s, v) => ({ ...s, title: mark + v }))
  if (scene.kind !== 'hud' && scene.kind !== 'input' && scene.kind !== 'chest') add('text', tr('Text'), withoutProgress(scene.text), (s, v) => { const bar = progressOf(s.text); return { ...s, text: bar === undefined ? v : withProgress(v, bar) } })
  if (scene.kind === 'hud') {
    add('subtitle', tr('Subtitle'), scene.subtitle, (s, v) => ({ ...s, subtitle: v }))
    add('actionbar', tr('Action bar'), scene.actionbar, (s, v) => ({ ...s, actionbar: v }))
    add('sidebar', tr('Scoreboard title'), scene.sidebar.title, (s, v) => ({ ...s, sidebar: { ...s.sidebar, title: v } }))
    scene.sidebar.lines.forEach((l, i) => add(`line${i}`, tr('Line {0}', i + 1), l, (s, v) => ({ ...s, sidebar: { ...s.sidebar, lines: s.sidebar.lines.map((x, n) => (n === i ? v : x)) } })))
    scene.chat.forEach((l, i) => add(`chat${i}`, tr('Chat'), l, (s, v) => ({ ...s, chat: s.chat.map((x, n) => (n === i ? v : x)) })))
    add('boss', tr('Boss bar'), scene.boss.text, (s, v) => ({ ...s, boss: { ...s.boss, text: v } }))
  } else if (scene.kind === 'input') scene.inputs?.forEach((r, i) => add(`input${i}`, tr('Row {0}', i + 1), r.text, (s, v) => ({ ...s, inputs: s.inputs!.map((x, n) => (n === i ? { ...x, text: v } : x)) })))
  // the items of a chest have fields of their own
  else if (scene.kind !== 'chest') {
    scene.buttons.forEach((b, i) => {
      const change = (s: Scene, more: Partial<typeof b>): Scene => ({ ...s, buttons: s.buttons.map((x, n) => (n === i ? { ...x, ...more } : x)) }), bar = progressOf(b.text)
      add(`button${i}`, b.kind === 'header' ? tr('Heading') : b.kind ? tr('Text') : tr('Button'), withoutProgress(b.text), (s, v) => change(s, { text: bar === undefined ? v : withProgress(v, bar) }), 'text', i)
      if (b.card) {
        out.at(-1)!.cut = true
        for (const f of CARD_TEXTS) if (b.card[f]) out.push({ id: `card${i}.${f}`, label: CARD_NAMES[f], kind: 'text', value: b.card[f]!, button: i, cut: true, put: (s, v) => change(s, { card: { ...s.buttons[i]!.card, [f]: v } }) })
      }
      add(`picture${i}`, tr('Picture'), b.picture, (s, v) => change(s, { picture: v }), 'picture', i)
    })
  }
  return out
}

export interface Shown { root: string; width: number; height: number; vars: Parameters<typeof sampleOf>[1] }
const SIGN = (i: number): string => `⟦${i}⟧`

let marked: { of: unknown[]; all: Sent[]; screen: Screen } | null = null
/** The screen with a mark in every text. The same for all elements, so the next click has it already. */
function withMarks(scene: Scene, others: readonly Scene[], pack: Pack, library: Library, view: Shown): { all: Sent[]; screen: Screen } {
  const of = [scene, others, pack, library, view.root, view.width, view.height, view.vars]
  if (marked && of.every((x, i) => x === marked!.of[i])) return marked
  const all = allSent(scene, pack), { sample, root } = sampleOf(all.reduce((s, x, i) => x.put(s, x.cut ? SIGN(i) + x.value : x.value + SIGN(i)), scene), view.vars, others)
  marked = { of, all, screen: openScreen(library, root || view.root, { width: view.width, height: view.height, sample }) }
  return marked
}
/**
 * What of the example an element shows, itself or inside of it. A mark goes to the end of everything the server sends, and wherever
 * one comes out, that text was shown. So it works in every pack, whatever its bindings and expressions do on the way.
 */
export function sentTo(el: El, scene: Scene, others: readonly Scene[], pack: Pack, library: Library, view: Shown): Sent[] {
  const { all, screen } = withMarks(scene, others, pack, library, view), found = new Set<number>()
  const visit = (e: El): void => {
    if (!e.visible || e.offState) return
    const seen = e.type === 'label' ? screen.layout.boxes.get(e)?.text : e.type === 'image' ? (screen.builder.value(e, '#texture') ?? e.props.texture) : undefined
    if (typeof seen === 'string') for (const m of seen.matchAll(/⟦(\d+)⟧/g)) found.add(Number(m[1]))
    e.children.forEach(visit)
  }
  const at = screen.all.find((e) => e.id === el.id)
  if (at) visit(at)
  return [...found].sort((a, b) => a - b).map((i) => all[i]!)
}

/** Which row of the example an element is, if the server sends a list of them: buttons, or the rows of a form with fields. */
export function rowOf(builder: Builder, el: El, scene: Scene): { list: 'buttons' | 'inputs'; index: number } | null {
  for (const [collection, list] of [['form_buttons', 'buttons'], ['custom_form', 'inputs']] as const) {
    const index = builder.indexOf(el, collection)
    if (index !== undefined && el.parent && builder.indexOf(el.parent, collection) === undefined) return list === 'inputs' ? { list, index } : { list, index: expand(scene)[index]?.from ?? index }
  }
  return null
}

/** Two rows take each other's place. */
export const swapRows = (scene: Scene, a: { list: 'buttons' | 'inputs'; index: number }, b: { index: number }): Scene => {
  const swap = <T>(all: readonly T[]): T[] => all.map((x, i) => (i === a.index ? all[b.index]! : i === b.index ? all[a.index]! : x))
  return a.list === 'buttons' ? { ...scene, buttons: swap(scene.buttons) } : { ...scene, inputs: swap(scene.inputs ?? []) }
}

/** The example with one row in another place. {@link to} is counted before the row is taken out. */
export function sortRow(scene: Scene, { list, index }: { list: 'buttons' | 'inputs'; index: number }, to: number): Scene {
  const move = <T>(all: readonly T[]): T[] => { const rest = all.filter((_, i) => i !== index); rest.splice(to > index ? to - 1 : to, 0, all[index]!); return rest }
  return list === 'buttons' ? { ...scene, buttons: move(scene.buttons) } : { ...scene, inputs: move(scene.inputs ?? []) }
}
