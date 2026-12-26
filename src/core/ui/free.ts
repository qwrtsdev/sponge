import { parse, set, type Json, type JsonObject, type Path } from '../json.ts'
import type { El } from './build.ts'
import { isObject, splitKey } from './library.ts'

/**
 * A free menu: its buttons stand anywhere, and the server only knows them by their number. Nobody should have to count, so the
 * numbers follow from what is there: see {@link renumber}. The container says with "$free" which title it belongs to.
 */
export const isFree = (body: Json | undefined): body is JsonObject => isObject(body) && typeof body.$free === 'string'
const written = (el: El | null): boolean => !!el && el.chain.some((p) => isFree(p.body))
/** The whole button around something in it. It may stand in a stack or panel of the menu. */
export function freeButton(el: El | null): El | null {
  for (let at = el; at; at = at.parent) if (typeof at.props.collection_index === 'number' && BASE.test(splitKey(String(at.where?.path.at(-1) ?? '')).base ?? '')) return at
  return null
}
export const isFreeBody = written

export interface Renumbered {
  /** The beginning of the title. */
  mark: string
  /** For every number the one it had before. Null: it is new. */
  from: (number | null)[]
}

/** Gives the buttons of all free menus in a file the numbers 0, 1, 2 … A copy and a new one come last. */
export function renumber(text: string, before = ''): { text: string; moves: Renumbered[] } {
  if (!text.includes('"$free"')) return { text, moves: [] }
  const old = new Map(all(parse(before || '{}').value).map(({ body }) => [body.$free as string, buttonsOf(body).length])), moves: Renumbered[] = []
  for (const { path, body } of all(parse(text).value)) {
    const buttons = buttonsOf(body), seen = new Set<number>(), order: { at: number; from: number | null }[] = []
    const kept = buttons.map((b) => { const n = typeof b.body.collection_index === 'number' && b.body.collection_index >= 0 && !seen.has(b.body.collection_index) ? b.body.collection_index : null; if (n !== null) seen.add(n); return { ...b, n } })
    for (const b of kept.filter((x) => x.n !== null).sort((x, y) => x.n! - y.n!)) order.push({ at: b.at, from: b.n })
    // a copy begins with the text of the one it was made from
    for (const b of kept.filter((x) => x.n === null)) order.push({ at: b.at, from: typeof b.body.collection_index === 'number' && b.body.collection_index >= 0 ? b.body.collection_index : null })
    order.forEach((o, n) => { const b = buttons.find((x) => x.at === o.at)!; if (b.body.collection_index !== n) text = set(text, [...path, ...b.path, 'collection_index'], n) })
    // only what is directly in a container with this name is one of the server's buttons
    for (const c of holders(body)) {
      if (c.body.collection_name === undefined) text = set(text, [...path, ...c.path, 'collection_name'], 'form_buttons')
      if (c.body.type === 'panel') text = set(text, [...path, ...c.path, 'type'], 'collection_panel')
    }
    const from = order.map((o) => o.from)
    if (from.some((f, n) => f !== n) || (old.get(body.$free as string) ?? from.length) !== from.length) moves.push({ mark: body.$free as string, from })
  }
  return { text, moves }
}

const BASE = /(^|\.)(mc_)?(card_)?free_button$/
interface Found { at: number; path: Path; body: JsonObject }
/** Every element that is in the menu, without looking into its buttons. */
const inside = (body: JsonObject, path: Path = []): { path: Path; key: string; body: JsonObject }[] => (Array.isArray(body.controls) ? body.controls : []).flatMap((c, i) => {
  const [key, b] = isObject(c) ? (Object.entries(c)[0] ?? []) : []
  if (!key || !isObject(b)) return []
  const here = { path: [...path, 'controls', i, key], key, body: b }
  return isButton(key) ? [here] : [here, ...inside(b, here.path)]
})
const isButton = (key: string): boolean => BASE.test(splitKey(key).base ?? '')
const buttonsOf = (body: JsonObject): Found[] => inside(body).filter((x) => isButton(x.key)).map((x, at) => ({ at, path: x.path, body: x.body }))
/** The containers in the menu that hold buttons themselves. */
const holders = (body: JsonObject) => inside(body).filter((x) => !isButton(x.key) && Array.isArray(x.body.controls) && x.body.controls.some((c) => isObject(c) && isButton(Object.keys(c)[0] ?? '')))
function all(v: Json | undefined, path: Path = []): { path: Path; body: JsonObject }[] {
  if (Array.isArray(v)) return v.flatMap((x, i) => all(x, [...path, i]))
  if (!isObject(v)) return []
  return [...(isFree(v) ? [{ path, body: v }] : []), ...Object.entries(v).flatMap(([k, x]) => all(x, [...path, k]))]
}
/** How many buttons the free menu with this mark has. */
export const freeCount = (text: string, mark: string): number => { const f = all(parse(text).value).find(({ body }) => body.$free === mark); return f ? buttonsOf(f.body).length : 0 }
