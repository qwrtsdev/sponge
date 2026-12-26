import type { Json, JsonObject } from '../json.ts'
import { ART, type Skin } from './skins.ts'

/**
 * Several values in one button. A server can only send one text for each, so it puts all of them into that text, each with a fixed
 * length, and the pack cuts it apart. Players without the pack see the values one after the other.
 */
export interface Card {
  second?: string
  price?: string
  tag?: string
  count?: string
  note?: string
  rarity?: number
  state?: State
}
export const STATES = ['normal', 'locked', 'chosen', 'done'] as const
export type State = (typeof STATES)[number]

/** In bytes, as the game counts: "§" has two, letters of Thai and icons have three. The note at the end is as long as it likes. */
export const WIDTHS = { name: 61, second: 61, price: 25, tag: 25, count: 19 } as const
export type Field = keyof typeof WIDTHS
export const FIELDS = Object.keys(WIDTHS) as Field[]
/** "§3§6": the rarity and the state, as colors that nobody sees. */
const CODES = 6
const bytes = (s: string): number => new TextEncoder().encode(s).length
/** How much of a field is left. "§r" in front of it takes three, and keeps "042" and "#1" from being read as something else. */
export const roomIn = (field: Field, text: string): number => WIDTHS[field] - 3 - bytes(text)

/** Exactly as many bytes as the field has: too long is cut, too short is filled. An odd rest gets another "§r", because the pack takes the spaces away in pairs. */
function fit(text: string, width: number): string {
  let s = `§r${text}`
  while (bytes(s) > width) s = [...s].slice(0, -1).join('')
  // half a color code would color the next field
  s = s.replace(/§$/, '')
  if ((width - bytes(s)) % 2 && width - bytes(s) > 2) s += '§r'
  return s + ' '.repeat(width - bytes(s))
}
export const codesOf = (card: Card): string => `§${Math.max(0, Math.min(5, card.rarity ?? 0))}§${6 + STATES.indexOf(card.state ?? 'normal')}`
/** What the server sends for a card. Its name is the text that the button has anyway. */
export const cardText = (name: string, card: Card): string => codesOf(card) + fit(name, WIDTHS.name) + FIELDS.slice(1).map((f) => fit(card[f as Exclude<Field, 'name'>] ?? '', WIDTHS[f])).join('') + (card.note ?? '')

// ---- the elements ----

const NS = 'menus'
const TEXT: JsonObject = { binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' }
const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, ...(x || y ? { offset: [x, y] } : {}) })
const first = (n: number): string => `('%.${n}s' * #form_button_text)`
const begin = (f: Field): number => CODES + FIELDS.slice(0, FIELDS.indexOf(f)).reduce((n, x) => n + WIDTHS[x], 0)
const END = CODES + FIELDS.reduce((n, f) => n + WIDTHS[f], 0)
/** A field without the spaces it was filled with. */
export const fieldOf = (f: Field): string => `((${first(begin(f) + WIDTHS[f])} - ${first(begin(f))}) - '  ')`
const view = (source: string, target: string): JsonObject => ({ binding_type: 'view', source_property_name: source, target_property_name: target })
const isState = (s: State): string => `(not ((${first(CODES)} - '§${6 + STATES.indexOf(s)}') = ${first(CODES)}))`
const shown = (test: string): { bindings: JsonObject[] } => ({ bindings: [TEXT, view(test, '#visible')] })
const own = (name: string, more: JsonObject = {}): JsonObject => ({ type: 'image', texture: ART + name, ...more })

/** A field as a text. With {@link more} it gets its place and size. */
export const text = (f: Field, more: JsonObject = {}): JsonObject => ({ [`${f}@${NS}.card_${f}`]: more })
/** Every element of the cards, by name. All faces read the text of the button that they are in. */
export function cardElements(skin: Skin): Record<string, Json> {
  // without words it takes no room
  const label = (f: Field, more: JsonObject = {}): JsonObject => ({ type: 'label', text: '#part', color: [1, 1, 1], shadow: true, layer: 4, localize: false, bindings: [TEXT, view(fieldOf(f), '#part'), view("(not ((#part = '§r') or (#part = '')))", '#visible')], ...more })
  /** Behind a field, and gone with it. */
  const behind = (f: Field, back: JsonObject, more: JsonObject): JsonObject => ({ ...back, layer: 5, bindings: [TEXT, view(fieldOf(f), '#part'), view("(not ((#part = '§r') or (#part = '')))", '#visible')], ...more })
  /** A picture whose name ends with a digit of the codes. One for all rarities is much lighter than six of which five are hidden. */
  const byCode = (name: string, digit: string, layer: number): JsonObject => ({ type: 'image', layer, bindings: [TEXT, view(`('${ART}${name}_' + ${digit})`, '#texture')] })
  const rarity = `(${first(3)} - '§')`, state = `((${first(CODES)} - ${first(3)}) - '§')`
  /** Words on the button itself, which is light in the look of the game. */
  const ink: JsonObject = skin.id === 'sponge' ? {} : { color: [0.3, 0.3, 0.3], shadow: false }, faint: JsonObject = skin.id === 'sponge' ? {} : { color: [0.33, 0.33, 0.33], shadow: false }
  /** In the middle of a line. A row puts everything at its top. */
  const middle = (inside: JsonObject, width: Json): JsonObject => ({ type: 'panel', size: [width, '100%'], controls: [inside] })
  const [plain, , down] = skin.press(() => ({})).map((c) => { const { controls, ...look } = Object.values(c)[0] as JsonObject, all = (controls as JsonObject[]).filter((x) => Object.keys(x).length); return all.length ? { ...look, controls: all } : look }) as [JsonObject, JsonObject, JsonObject], over = own('frame', { layer: 9, color: skin.id === 'sponge' ? [0.88, 0.75, 0.3] : [1, 1, 1] })
  return {
    card_name: label('name', { max_size: ['100% - 8px', 10] }),
    card_second: label('second', { max_size: ['100% - 8px', 10], color: [0.75, 0.75, 0.75] }),
    card_price: label('price'),
    card_tag: label('tag'),
    card_count: label('count'),
    /** The frame and the light behind the picture in the color of the rarity: rare_0 to rare_5. */
    card_rarity: byCode('rare', rarity, 1),
    /** Locked, chosen or done: state_6 to state_9. */
    card_state: byCode('state', state, 8),
    card_tagged: behind('tag', own('tag'), { size: ['100%c + 8px', 12], ...place('top_right', 1, -1), controls: [text('tag')] }),
    card_paid: behind('price', { type: 'image', texture: 'textures/ui/White', color: [0.05, 0.05, 0.06], alpha: 0.85, keep_ratio: false }, { size: ['100%c + 8px', 12], ...place('bottom_right', -2, -2), controls: [text('price')] }),
    /** The note of a card at the pointer. On a phone it shows while a finger stays on the button. */
    card_note: { type: 'custom', renderer: 'hover_text_renderer', layer: 30, allow_clipping: false, bindings: [TEXT, view(`(#form_button_text - ${first(END)})`, '#hover_text'), view("(not (#hover_text = ''))", '#visible')] },
    /** Locked ones send nothing. The face is there once, and only what is behind it changes. */
    'card_press@common.button': {
      $pressed_button_name: 'button.form_button_click',
      locked_control: 'locked',
      bindings: [{ binding_type: 'collection_details', binding_collection_name: 'form_buttons' }, TEXT, view(`((${first(CODES)} - '§7') = ${first(CODES)})`, '#enabled')],
      controls: [
        { default: plain },
        { hover: { type: 'panel', controls: [{ back: plain }, { over }, { [`note@${NS}.card_note`]: {} }] } },
        { pressed: { type: 'panel', controls: [{ back: down }, { over }] } },
        { locked: plain },
        { 'face@$face': { layer: 2 } },
      ],
    },

    // ---- faces ----
    /** Picture above, words below, price at the bottom. */
    card_face: { type: 'panel', '$icon|default': [32, 32], controls: [
      { [`rarity@${NS}.card_rarity`]: {} },
      { above: { type: 'panel', size: ['100%', '100% - 34px'], ...place('top_middle'), layer: 2, controls: [{ [`icon@${NS}.icon`]: { size: '$icon' } }] } },
      { words: { type: 'stack_panel', size: ['100%', '100%c'], ...place('bottom_middle', 0, -15), layer: 4, controls: [text('name', { size: ['100% - 8px', 'default'], text_alignment: 'center' }), text('second', { size: ['100% - 8px', 'default'], text_alignment: 'center' })] } },
      text('count', place('bottom_left', 5, -4)),
      { [`paid@${NS}.card_paid`]: {} }, { [`tagged@${NS}.card_tagged`]: {} }, { [`state@${NS}.card_state`]: {} },
    ] },
    /** Picture on the left, words beside it, price or count on the right. */
    card_row_face: { type: 'panel', controls: [
      { edge: byCode('edge', rarity, 1) },
      { line: { type: 'stack_panel', orientation: 'horizontal', size: ['100% - 12px', '100%'], layer: 2, controls: [
        { picture: middle({ [`icon@${NS}.icon`]: { size: [20, 20] } }, 25) },
        // the words take what the numbers leave
        { words: middle({ lines: { type: 'stack_panel', size: ['100%', '100%c'], controls: [text('name', { size: ['100%', 'default'], max_size: ['100%', 10], ...ink }), text('second', { size: ['100%', 'default'], max_size: ['100%', 10], ...faint })] } }, 'fill') },
        { numbers: middle({ lines: { type: 'stack_panel', size: ['100%cm', '100%c'], controls: [text('count', ink), text('price', ink)] } }, '100%c') },
      ] } },
      { [`tagged@${NS}.card_tagged`]: {} }, { [`state@${NS}.card_state`]: {} },
    ] },
    /** Only the name, for tabs and small buttons. The chosen one has the color of the title bar. */
    card_tab_face: { type: 'panel', controls: [
      { on: own('bar', { layer: 1, ...shown(isState('chosen')), controls: [text('name', { size: ['100% - 6px', 'default'], text_alignment: 'center' })] }) },
      { off: { type: 'panel', ...shown(`(not ${isState('chosen')})`), controls: [text('name', { size: ['100% - 6px', 'default'], text_alignment: 'center', ...ink })] } }, { [`tagged@${NS}.card_tagged`]: {} },
    ] },
    /** Only the picture, for a narrow column. The name stands at the pointer if the server sends it as a note. */
    card_sign_face: { type: 'panel', controls: [{ on: own('bar', { layer: 1, ...shown(isState('chosen')) }) }, { [`icon@${NS}.icon`]: { size: [16, 16], layer: 2 } }] },
    /** The one button that everybody shall press. */
    card_main_face: { type: 'panel', controls: [
      { back: own('bar', { size: ['100% - 2px', '100% - 2px'], layer: 1 }) },
      { words: { type: 'stack_panel', size: ['100%', '100%c'], layer: 4, controls: [text('name', { size: ['100% - 8px', 'default'], max_size: ['100% - 8px', 16], text_alignment: 'center', font_type: 'MinecraftTen' }), text('second', { size: ['100% - 8px', 'default'], text_alignment: 'center', color: [1, 1, 1] })] } },
      text('count', place('right_middle', -8)),
      { [`tagged@${NS}.card_tagged`]: {} }, { [`state@${NS}.card_state`]: {} },
    ] },
    /** A picture from edge to edge with the words on it, and light that runs over it. */
    card_banner_face: { type: 'panel', controls: [
      { [`rarity@${NS}.card_rarity`]: {} },
      { [`icon@${NS}.icon`]: { size: ['100% - 4px', '100% - 4px'], keep_ratio: false, layer: 2 } },
      { fade: { type: 'custom', renderer: 'gradient_renderer', size: ['100% - 4px', '60%'], ...place('bottom_middle', 0, -2), layer: 3, color1: [0, 0, 0, 0], color2: [0, 0, 0, 0.85], gradient_direction: 'vertical' } },
      { words: { type: 'stack_panel', size: ['100% - 16px', '100%c'], ...place('bottom_left', 8, -7), layer: 4, controls: [text('name', { size: ['100%', 'default'], max_size: ['100%', 16], font_type: 'MinecraftTen' }), text('second', { size: ['100%', 'default'] })] } },
      { many: { type: 'panel', layer: 4, controls: [text('count', place('bottom_right', -8, -7))] } },
      { [`tagged@${NS}.card_tagged`]: {} }, { [`state@${NS}.card_state`]: {} },
    ] },
    /** A name and a number with a line below, for statistics. */
    card_line_face: { type: 'panel', controls: [
      { words: { type: 'stack_panel', orientation: 'horizontal', size: ['100% - 8px', '100%'], controls: [{ what: middle(text('name', { size: ['100%', 'default'], max_size: ['100%', 10], color: [0.78, 0.78, 0.78] }), 'fill') }, { much: middle(text('price'), '100%c') }] } },
      { line: { type: 'image', texture: 'textures/ui/White', color: [1, 1, 1], alpha: 0.18, size: ['100% - 4px', 1], keep_ratio: false, ...place('bottom_middle') } },
    ] },
    /** A point on a map. Its name and note stand beside the pointer. */
    card_point_face: { type: 'panel', controls: [{ [`icon@${NS}.icon`]: { size: [16, 16], layer: 2 } }, { [`state@${NS}.card_state`]: {} }] },
  }
}
