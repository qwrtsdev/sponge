import { insert, nodeAt, parse, set, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { isObject } from '../ui/library.ts'
import { listFile } from './menus.ts'
import { filesFor, freeNumber } from './pieces.ts'
import type { Skin } from './skins.ts'

/**
 * Pieces for the screen while playing. The server sends an ordinary title that begins with a mark such as "coins:". The pack shows
 * the rest in a piece of its own and hides the big title. Titles without a mark stay as they are. All of this was tried in the game.
 */
export interface HudPiece {
  id: string
  name: string
  help: string
  words: string
  /** What the server sends for an example. */
  mark: string
  value: string
  /** The element by itself, for its picture in the library. */
  shot: (skin: Skin) => JsonObject
  /** {@link name} is free in the pack, {@link mark} too. Definitions, and what goes onto the screen. */
  make: (name: string, mark: string, skin: Skin) => { parts: Record<string, Json>; screen: JsonObject[] }
}

const NS = 'pieces', FILE = 'ui/hud_screen.json'
const label = (text: string, more: JsonObject = {}): JsonObject => ({ type: 'label', text, color: [1, 1, 1], shadow: true, layer: 1, ...more })
const top = (y: number): JsonObject => ({ anchor_from: 'top_right', anchor_to: 'top_right', offset: [-6, y] })

/**
 * Remembers the last title with its mark, also when the title is gone and others follow. An element without a size that is only
 * "visible" for a moment, because the game takes a value over when that changes.
 */
const LATCH: JsonObject = { type: 'panel', size: [0, 0], property_bag: { '#saved': '' }, bindings: [
  { binding_name: '#hud_title_text_string' }, { binding_name: '#hud_title_text_string', binding_name_override: '#saved', binding_condition: 'visibility_changed' },
  { binding_type: 'view', source_property_name: '((($cut * #hud_title_text_string) = $key) and (not (#hud_title_text_string = #saved)))', target_property_name: '#visible' },
] }
const latch = (name: string, mark: string): JsonObject => ({ [`${name}_latch@${NS}.latch`]: { $key: mark, $cut: `%.${new TextEncoder().encode(mark).length}s` } })
const from = (name: string, expression: string, to: string): JsonObject => ({ binding_type: 'view', source_control_name: `${name}_latch`, source_property_name: expression, target_property_name: to })
const fill = (skin: Skin, more: JsonObject): JsonObject => ({ ...skin.bar.full, layer: 1, clip_direction: 'left', ...more })

export const HUD_PIECES: HudPiece[] = [
  {
    id: 'value', name: 'Value that stays', help: 'Coins, points or a level. Changes when the server sends a new one', words: 'coins score level counter', mark: 'coins:', value: '§e120 coins',
    shot: (skin) => skin.box({ size: [70, 16], controls: [{ text: label('§e120 coins') }] }),
    make: (name, mark, skin) => ({ parts: { latch: LATCH, [name]: skin.box({ size: ['100%c + 12px', 16], ...top(40), controls: [{ text: label('#t', { localize: false, bindings: [from(name, `('§r' + (#saved - '${mark}'))`, '#t')] }) }] }) }, screen: [latch(name, mark), { [`${name}@${NS}.${name}`]: {} }] }),
  },
  {
    id: 'bar', name: 'Bar with a value', help: 'Fills up from 0 to 100, as the server says', words: 'health progress energy level', mark: 'bar:', value: '65',
    shot: (skin) => ({ ...skin.bar.empty, size: [skin.bar.size[0], skin.bar.size[1]], controls: [{ fill: fill(skin, { clip_ratio: 0.35 }) }] }),
    make: (name, mark, skin) => ({ parts: { latch: LATCH, [name]: { ...skin.bar.empty, size: skin.bar.size, ...top(60), controls: [{ fill: fill(skin, { bindings: [from(name, `((#saved - '${mark}') - 0)`, '#n'), { binding_type: 'view', source_property_name: '((100 - #n) * .01)', target_property_name: '#clip_ratio' }] }) }] } }, screen: [latch(name, mark), { [`${name}@${NS}.${name}`]: {} }] }),
  },
  {
    id: 'message', name: 'Message that slides in', help: 'Comes from the top, stays three seconds and leaves', words: 'notification toast popup news', mark: 'note:', value: '§aQuest done',
    shot: (skin) => skin.box({ size: [110, 26], controls: [{ text: label('§aQuest done') }] }),
    make: (name, mark, skin) => ({
      parts: {
        [name]: skin.box({ size: ['100%c + 24px', 26], anchor_from: 'top_middle', anchor_to: 'top_middle', layer: 60, visible: `(not (($title_text - '${mark}') = $title_text))`, anims: [`@${NS}.${name}_in`], controls: [{ text: label(`($title_text - '${mark}')`) }] }),
        [`${name}_in`]: { anim_type: 'offset', easing: 'out_cubic', from: [0, -40], to: [0, 6], duration: 0.25, next: `@${NS}.${name}_wait` },
        [`${name}_wait`]: { anim_type: 'wait', duration: 3, next: `@${NS}.${name}_out` },
        [`${name}_out`]: { anim_type: 'offset', easing: 'in_cubic', from: [0, 6], to: [0, -40], duration: 0.25, destroy_at_end: 'hud_title_text' },
      },
      // the game makes this element anew for every title, so the movement begins again each time
      screen: [{ [`${name}_place`]: { type: 'panel', size: ['100%', '100%'], factory: { name: 'hud_title_text_factory', control_ids: { hud_title_text: `${name}@${NS}.${name}` } } } }],
    }),
  },
]

/** Titles with one of these marks belong to a piece. */
export const hudMarks = (pack: Pack): string[] => [...(/"source_property_name": "(\(+#hud_title_text_string - [^"]*)"/.exec(pack.text(FILE) ?? '')?.[1] ?? '').matchAll(/- '([^']*)'/g)].map((m) => m[1]!)

/** Puts a piece onto the screen. Returns the name of its element and its mark. */
export function putHudPiece(pack: Pack, piece: HudPiece, skin: Skin): { name: string; mark: string } {
  const marks = hudMarks(pack), n = freeNumber(pack), name = `${piece.id}${n}`, word = piece.mark.slice(0, -1)
  let mark = piece.mark
  for (let i = 2; marks.includes(mark); i++) mark = `${word}${i}:`
  const { parts, screen } = piece.make(name, mark, skin), label = 'Add to the screen'
  pack.together(label, () => {
    // its definitions
    let own = pack.text('ui/pieces.json') ?? `{\n  "namespace": "${NS}"\n}\n`
    for (const [k, v] of Object.entries(parts)) if (!nodeAt(parse(own).root, [k])) own = set(own, [k], v)
    pack.editText('ui/pieces.json', label, own)
    listFile(pack, 'ui/pieces.json', label)
    for (const [path, bytes] of filesFor(Object.values(parts))) if (!pack.has(path)) pack.editTexts(label, [[path, path.endsWith('.json') ? new TextDecoder().decode(bytes) : bytes]])
    // onto the screen, beside everything the game has there
    let text = pack.text(FILE) ?? '{\n  "namespace": "hud"\n}\n'
    const into = (element: string, array: string, value: Json[], ours: (v: Json) => boolean, replace: boolean): void => {
      const list = (parse(text).value as JsonObject)[element], all = isObject(list) && Array.isArray(list.modifications) ? list.modifications : [], at = all.findIndex((m) => isObject(m) && m.array_name === array && m.operation === 'insert_back' && Array.isArray(m.value) && (!replace || m.value.some(ours)))
      if (at < 0) text = insert(text, [element, 'modifications'], all.length, { array_name: array, operation: 'insert_back', value })
      else if (replace) text = set(text, [element, 'modifications', at, 'value'], value)
      else for (const v of value) text = insert(text, [element, 'modifications', at, 'value'], ((all[at] as JsonObject).value as Json[]).length + value.indexOf(v), v)
    }
    into('root_panel', 'controls', screen, () => true, false)
    // the big title of the game is hidden for every mark
    const test = `(${[...marks, mark].reduce((t, m) => `(${t} - '${m}')`, '#hud_title_text_string')} = #hud_title_text_string)`
    into('hud_title_text', 'bindings', [{ binding_name: '#hud_title_text_string' }, { binding_type: 'view', source_property_name: test, target_property_name: '#visible' }], (v) => isObject(v) && v.binding_name === '#hud_title_text_string', true)
    pack.editText(FILE, label, text)
  })
  return { name, mark }
}
